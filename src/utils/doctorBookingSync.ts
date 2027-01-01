import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayISO } from './storage';

export const PAYMENT_BACKEND_URL = 'https://kodimitra-payment.mr-kangala004.workers.dev';
const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

export type ReplyTimeHours = 2 | 4 | 6;
export type DoctorApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type DoctorCaseStatus =
  | 'Payment Done'
  | 'Waiting for Doctor'
  | 'Doctor Replied'
  | 'Completed'
  | 'Refund Pending'
  | 'Refunded';
export type PayoutStatus = 'Payout Pending' | 'Payout Done';
export type AppNotificationType =
  | 'new_case'
  | 'doctor_reply'
  | 'refund'
  | 'approval'
  | 'payout';

export interface VetDoctorProfile {
  id: string;
  ownerUid: string;
  name: string;
  photo: string;
  qualification: string;
  regNumber: string;
  experienceYears: number;
  languages: string;
  clinicName: string;
  village: string;
  mandal: string;
  district: string;
  mobile: string;
  whatsapp: string;
  feeRs: number;
  replyTimeHours: ReplyTimeHours;
  isOnline: boolean;
  status: DoctorApprovalStatus;
  rejectionReason?: string;
  ratingAvg: number;
  ratingCount: number;
  totalEarnings: number;
  pendingPayout: number;
  completedCases: number;
  createdAtDate: string;
  updatedAtDate?: string;
}

export interface VetDoctorRegistrationInput {
  name: string;
  photo: string;
  qualification: string;
  regNumber: string;
  experienceYears: number;
  languages: string;
  clinicName: string;
  village: string;
  mandal: string;
  district: string;
  mobile: string;
  whatsapp: string;
  feeRs: number;
  replyTimeHours: ReplyTimeHours;
  isOnline: boolean;
}

export interface DoctorBookingCase {
  id: string;
  bookingCode: string;
  farmerUid: string;
  farmerName: string;
  farmerArea: string;
  farmerMobile: string;
  doctorId: string;
  doctorOwnerUid: string;
  doctorName: string;
  doctorPhoto?: string;
  doctorQualification: string;
  feeRs: number;
  commissionRs: number;
  doctorAmountRs: number;
  replyTimeHours: ReplyTimeHours;
  replyDeadlineMs: number;
  batchId?: string;
  batchName?: string;
  symptoms: string;
  photos: string[];
  paymentId: string;
  orderId: string;
  paymentStatus: 'paid';
  status: DoctorCaseStatus;
  doctorReply?: string;
  medicineSuggestion?: string;
  repliedAtMs?: number;
  repliedAtDate?: string;
  payoutStatus: PayoutStatus;
  payoutDate?: string;
  refundDate?: string;
  userRating?: number;
  ratingComment?: string;
  ratedAtDate?: string;
  createdAtDate: string;
  createdAtMs: number;
  updatedAtDate?: string;
}

export interface DoctorRatingRecord {
  id: string;
  bookingId: string;
  doctorId: string;
  farmerUid: string;
  stars: number;
  createdAtDate: string;
}

export interface AppNotificationItem {
  id: string;
  recipientUid: string;
  senderUid: string;
  type: AppNotificationType;
  titleEn: string;
  titleTe: string;
  bodyEn: string;
  bodyTe: string;
  refId?: string;
  isRead: boolean;
  createdAtDate: string;
  createdAtMs: number;
}

export interface CommissionBreakdown {
  feeRs: number;
  commissionRs: number;
  doctorAmountRs: number;
}

/** Fixed 10% KodiMitra commission / 90% doctor earnings. Example: 250 -> 25 commission, 225 doctor. */
export function calcDoctorCommission(feeRs: number): CommissionBreakdown {
  const safeFee = Math.max(1, Math.round(Number(feeRs) || 0));
  const commissionRs = Math.round(safeFee * 0.1);
  const doctorAmountRs = safeFee - commissionRs;
  return { feeRs: safeFee, commissionRs, doctorAmountRs };
}

export function cleanMobile10(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function isCaseOverdueForRefund(
  booking: Pick<DoctorBookingCase, 'status' | 'replyDeadlineMs'>,
  nowMs: number = Date.now()
): boolean {
  if (booking.status !== 'Payment Done' && booking.status !== 'Waiting for Doctor') {
    return false;
  }
  return nowMs > booking.replyDeadlineMs;
}

export function getEffectiveCaseStatus(
  booking: DoctorBookingCase,
  nowMs: number = Date.now()
): DoctorCaseStatus {
  if (isCaseOverdueForRefund(booking, nowMs)) {
    return 'Refund Pending';
  }
  return booking.status;
}

export function formatCaseStatusLabel(status: DoctorCaseStatus, te: boolean): string {
  if (!te) return status;
  switch (status) {
    case 'Payment Done':
      return 'చెల్లింపు పూర్తయింది';
    case 'Waiting for Doctor':
      return 'డాక్టర్ స్పందన కోసం వేచి ఉంది';
    case 'Doctor Replied':
      return 'డాక్టర్ సమాధానం ఇచ్చారు';
    case 'Completed':
      return 'పూర్తయింది';
    case 'Refund Pending':
      return 'రీఫండ్ పెండింగ్';
    case 'Refunded':
      return 'రీఫండ్ పూర్తయింది';
  }
}

export function formatPayoutStatusLabel(status: PayoutStatus, te: boolean): string {
  if (!te) return status;
  return status === 'Payout Done' ? 'పేఅవుట్ పూర్తయింది' : 'పేఅవుట్ పెండింగ్';
}

export function formatReplyTimeLabel(hours: ReplyTimeHours, te: boolean): string {
  return te ? `${hours} గంటల్లోపు` : `${hours} hours`;
}

const EMERGENCY_KEYWORDS = [
  'sudden death',
  'dying',
  'many dead',
  'mass death',
  'blood',
  'bloody',
  'bleeding',
  'gasping',
  'choking',
  'unable to breathe',
  'breathless',
  'twisted neck',
  'paralysis',
  'convulsion',
  'bird flu',
  'ranikhet',
  'newcastle',
  'ఆకస్మిక మరణం',
  'మరణాలు',
  'చనిపోతున్నాయి',
  'రక్తం',
  'శ్వాస',
  'ఆయాసం',
  'మెడ తిరుగు',
  'పక్షవాతం',
  'అత్యవసరం',
];

export function hasEmergencySymptoms(text: string): boolean {
  const lower = String(text || '').toLowerCase();
  return EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw));
}

export function compressCaseImage(file: File, maxDim = 520, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 150000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.42);
        }
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizeReplyHours(val: unknown): ReplyTimeHours {
  const n = Number(val);
  if (n === 2 || n === 4 || n === 6) return n;
  return 4;
}

function mapDocToDoctor(id: string, data: DocumentData): VetDoctorProfile {
  const statusRaw = String(data.status || 'PENDING_APPROVAL');
  const status: DoctorApprovalStatus =
    statusRaw === 'APPROVED' ||
    statusRaw === 'REJECTED' ||
    statusRaw === 'SUSPENDED' ||
    statusRaw === 'PENDING_APPROVAL'
      ? statusRaw
      : 'PENDING_APPROVAL';

  return {
    id,
    ownerUid: String(data.ownerUid || ''),
    name: String(data.name || ''),
    photo: String(data.photo || ''),
    qualification: String(data.qualification || ''),
    regNumber: String(data.regNumber || ''),
    experienceYears: Number(data.experienceYears) || 0,
    languages: String(data.languages || ''),
    clinicName: String(data.clinicName || ''),
    village: String(data.village || ''),
    mandal: String(data.mandal || ''),
    district: String(data.district || ''),
    mobile: String(data.mobile || ''),
    whatsapp: String(data.whatsapp || ''),
    feeRs: Math.round(Number(data.feeRs) || 0),
    replyTimeHours: normalizeReplyHours(data.replyTimeHours),
    isOnline: data.isOnline === true,
    status,
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    ratingAvg: Number(data.ratingAvg) || 0,
    ratingCount: Number(data.ratingCount) || 0,
    totalEarnings: Number(data.totalEarnings) || 0,
    pendingPayout: Number(data.pendingPayout) || 0,
    completedCases: Number(data.completedCases) || 0,
    createdAtDate: String(data.createdAtDate || ''),
    updatedAtDate: data.updatedAtDate ? String(data.updatedAtDate) : undefined,
  };
}

function mapDocToBooking(id: string, data: DocumentData): DoctorBookingCase {
  const statusRaw = String(data.status || 'Waiting for Doctor');
  const validStatuses: DoctorCaseStatus[] = [
    'Payment Done',
    'Waiting for Doctor',
    'Doctor Replied',
    'Completed',
    'Refund Pending',
    'Refunded',
  ];
  const status: DoctorCaseStatus = validStatuses.includes(statusRaw as DoctorCaseStatus)
    ? (statusRaw as DoctorCaseStatus)
    : 'Waiting for Doctor';
  const payoutStatus: PayoutStatus =
    data.payoutStatus === 'Payout Done' ? 'Payout Done' : 'Payout Pending';
  const feeRs = Math.round(Number(data.feeRs) || 0);
  const { commissionRs, doctorAmountRs } = calcDoctorCommission(feeRs);

  return {
    id,
    bookingCode: String(data.bookingCode || id),
    farmerUid: String(data.farmerUid || ''),
    farmerName: String(data.farmerName || ''),
    farmerArea: String(data.farmerArea || ''),
    farmerMobile: String(data.farmerMobile || ''),
    doctorId: String(data.doctorId || ''),
    doctorOwnerUid: String(data.doctorOwnerUid || ''),
    doctorName: String(data.doctorName || ''),
    doctorPhoto: data.doctorPhoto ? String(data.doctorPhoto) : undefined,
    doctorQualification: String(data.doctorQualification || ''),
    feeRs,
    commissionRs: typeof data.commissionRs === 'number' ? data.commissionRs : commissionRs,
    doctorAmountRs:
      typeof data.doctorAmountRs === 'number' ? data.doctorAmountRs : doctorAmountRs,
    replyTimeHours: normalizeReplyHours(data.replyTimeHours),
    replyDeadlineMs: Number(data.replyDeadlineMs) || 0,
    batchId: data.batchId ? String(data.batchId) : undefined,
    batchName: data.batchName ? String(data.batchName) : undefined,
    symptoms: String(data.symptoms || ''),
    photos: Array.isArray(data.photos)
      ? data.photos.map((p) => String(p)).slice(0, 2)
      : [],
    paymentId: String(data.paymentId || ''),
    orderId: String(data.orderId || ''),
    paymentStatus: 'paid',
    status,
    doctorReply: data.doctorReply ? String(data.doctorReply) : undefined,
    medicineSuggestion: data.medicineSuggestion
      ? String(data.medicineSuggestion)
      : undefined,
    repliedAtMs: typeof data.repliedAtMs === 'number' ? data.repliedAtMs : undefined,
    repliedAtDate: data.repliedAtDate ? String(data.repliedAtDate) : undefined,
    payoutStatus,
    payoutDate: data.payoutDate ? String(data.payoutDate) : undefined,
    refundDate: data.refundDate ? String(data.refundDate) : undefined,
    userRating: typeof data.userRating === 'number' ? data.userRating : undefined,
    ratingComment: data.ratingComment ? String(data.ratingComment) : undefined,
    ratedAtDate: data.ratedAtDate ? String(data.ratedAtDate) : undefined,
    createdAtDate: String(data.createdAtDate || ''),
    createdAtMs: Number(data.createdAtMs) || 0,
    updatedAtDate: data.updatedAtDate ? String(data.updatedAtDate) : undefined,
  };
}

export function subscribeApprovedDoctors(
  onData: (doctors: VetDoctorProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'vetDoctors'), where('status', '==', 'APPROVED'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToDoctor(d.id, d.data()));
      list.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeDoctorRatings(
  onData: (map: Record<string, { avg: number; count: number }>) => void
): () => void {
  return onSnapshot(
    collection(db, 'doctorRatings'),
    (snap) => {
      const buckets: Record<string, { sum: number; count: number }> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        const docId = String(data.doctorId || '');
        const stars = Number(data.stars) || 0;
        if (!docId || stars < 1 || stars > 5) return;
        if (!buckets[docId]) buckets[docId] = { sum: 0, count: 0 };
        buckets[docId].sum += stars;
        buckets[docId].count += 1;
      });
      const result: Record<string, { avg: number; count: number }> = {};
      Object.entries(buckets).forEach(([docId, b]) => {
        result[docId] = {
          avg: Math.round((b.sum / b.count) * 10) / 10,
          count: b.count,
        };
      });
      onData(result);
    },
    () => {
      onData({});
    }
  );
}

export function subscribeMyDoctorProfile(
  ownerUid: string,
  onData: (profile: VetDoctorProfile | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'vetDoctors'), where('ownerUid', '==', ownerUid));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(null);
        return;
      }
      const first = snap.docs[0];
      onData(mapDocToDoctor(first.id, first.data()));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAllDoctorsForAdmin(
  onData: (doctors: VetDoctorProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    collection(db, 'vetDoctors'),
    (snap) => {
      const list = snap.docs.map((d) => mapDocToDoctor(d.id, d.data()));
      list.sort((a, b) => b.createdAtDate.localeCompare(a.createdAtDate));
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeFarmerDoctorBookings(
  farmerUid: string,
  onData: (cases: DoctorBookingCase[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'doctorBookings'), where('farmerUid', '==', farmerUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToBooking(d.id, d.data()));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeDoctorAssignedCases(
  doctorOwnerUid: string,
  onData: (cases: DoctorBookingCase[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'doctorBookings'),
    where('doctorOwnerUid', '==', doctorOwnerUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToBooking(d.id, d.data()));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAllDoctorBookingsForAdmin(
  onData: (cases: DoctorBookingCase[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    collection(db, 'doctorBookings'),
    (snap) => {
      const list = snap.docs.map((d) => mapDocToBooking(d.id, d.data()));
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeMyNotifications(
  recipientUid: string,
  onData: (items: AppNotificationItem[]) => void
): () => void {
  const q = query(
    collection(db, 'appNotifications'),
    where('recipientUid', '==', recipientUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: AppNotificationItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipientUid: String(data.recipientUid || ''),
          senderUid: String(data.senderUid || ''),
          type: (data.type as AppNotificationType) || 'new_case',
          titleEn: String(data.titleEn || ''),
          titleTe: String(data.titleTe || ''),
          bodyEn: String(data.bodyEn || ''),
          bodyTe: String(data.bodyTe || ''),
          refId: data.refId ? String(data.refId) : undefined,
          isRead: data.isRead === true,
          createdAtDate: String(data.createdAtDate || ''),
          createdAtMs: Number(data.createdAtMs) || 0,
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list.slice(0, 30));
    },
    () => {
      onData([]);
    }
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  await updateDoc(doc(db, 'appNotifications', notifId), { isRead: true });
}

export async function registerVetDoctor(
  ownerUid: string,
  input: VetDoctorRegistrationInput
): Promise<string> {
  const doctorId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const today = getTodayISO();
  try {
    await setDoc(doc(db, 'vetDoctors', doctorId), {
      ownerUid,
      name: input.name.trim().slice(0, 100),
      photo: (input.photo || '').slice(0, 160000),
      qualification: input.qualification.trim().slice(0, 100),
      regNumber: input.regNumber.trim().slice(0, 60),
      experienceYears: Math.min(70, Math.max(0, Math.round(Number(input.experienceYears) || 0))),
      languages: input.languages.trim().slice(0, 120),
      clinicName: input.clinicName.trim().slice(0, 120),
      village: input.village.trim().slice(0, 80),
      mandal: input.mandal.trim().slice(0, 80),
      district: input.district.trim().slice(0, 80),
      mobile: cleanMobile10(input.mobile),
      whatsapp: cleanMobile10(input.whatsapp || input.mobile),
      feeRs: Math.min(50000, Math.max(1, Math.round(Number(input.feeRs) || 0))),
      replyTimeHours: normalizeReplyHours(input.replyTimeHours),
      isOnline: input.isOnline === true,
      status: 'PENDING_APPROVAL',
      ratingAvg: 0,
      ratingCount: 0,
      totalEarnings: 0,
      pendingPayout: 0,
      completedCases: 0,
      createdAtDate: today,
      createdAt: serverTimestamp(),
    });
    return doctorId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `vetDoctors/${doctorId}`);
    throw err;
  }
}

export async function updateVetDoctorProfile(
  doctorId: string,
  currentStatus: DoctorApprovalStatus,
  input: VetDoctorRegistrationInput
): Promise<void> {
  const nextStatus: DoctorApprovalStatus =
    currentStatus === 'APPROVED' ? 'APPROVED' : 'PENDING_APPROVAL';
  await updateDoc(doc(db, 'vetDoctors', doctorId), {
    name: input.name.trim().slice(0, 100),
    photo: (input.photo || '').slice(0, 160000),
    qualification: input.qualification.trim().slice(0, 100),
    regNumber: input.regNumber.trim().slice(0, 60),
    experienceYears: Math.min(70, Math.max(0, Math.round(Number(input.experienceYears) || 0))),
    languages: input.languages.trim().slice(0, 120),
    clinicName: input.clinicName.trim().slice(0, 120),
    village: input.village.trim().slice(0, 80),
    mandal: input.mandal.trim().slice(0, 80),
    district: input.district.trim().slice(0, 80),
    mobile: cleanMobile10(input.mobile),
    whatsapp: cleanMobile10(input.whatsapp || input.mobile),
    feeRs: Math.min(50000, Math.max(1, Math.round(Number(input.feeRs) || 0))),
    replyTimeHours: normalizeReplyHours(input.replyTimeHours),
    isOnline: input.isOnline === true,
    status: nextStatus,
    rejectionReason: '',
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleDoctorOnlineStatus(
  doctorId: string,
  isOnline: boolean
): Promise<void> {
  await updateDoc(doc(db, 'vetDoctors', doctorId), {
    isOnline,
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  });
}

export async function adminSetDoctorApproval(
  adminUid: string,
  doctor: VetDoctorProfile,
  status: DoctorApprovalStatus,
  rejectionReason = ''
): Promise<void> {
  const today = getTodayISO();
  const batch = writeBatch(db);
  batch.update(doc(db, 'vetDoctors', doctor.id), {
    status,
    rejectionReason: rejectionReason.trim().slice(0, 300),
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  const notifId = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isApproved = status === 'APPROVED';
  const statusTe =
    status === 'APPROVED'
      ? 'ఆమోదించబడింది'
      : status === 'REJECTED'
        ? 'తిరస్కరించబడింది'
        : status === 'SUSPENDED'
          ? 'నిలిపివేయబడింది'
          : 'పెండింగ్';
  batch.set(doc(db, 'appNotifications', notifId), {
    recipientUid: doctor.ownerUid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: isApproved ? 'Doctor Profile Approved' : 'Doctor Profile Updated',
    titleTe: isApproved ? 'డాక్టర్ ప్రొఫైల్ ఆమోదించబడింది' : 'డాక్టర్ ప్రొఫైల్ అప్‌డేట్ చేయబడింది',
    bodyEn: isApproved
      ? 'Your profile is now live in the KodiMitra doctor booking list.'
      : `Your status is now ${status}.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
    bodyTe: isApproved
      ? 'మీ ప్రొఫైల్ ఇప్పుడు KodiMitra డాక్టర్ జాబితాలో కనిపిస్తోంది.'
      : `మీ స్థితి: ${statusTe}.${rejectionReason ? ` కారణం: ${rejectionReason}` : ''}`,
    refId: doctor.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function createPaidDoctorBooking(params: {
  farmerUid: string;
  farmerName: string;
  farmerArea: string;
  farmerMobile: string;
  doctor: VetDoctorProfile;
  batchId?: string;
  batchName?: string;
  symptoms: string;
  photos: string[];
  paymentId: string;
  orderId: string;
}): Promise<string> {
  const nowMs = Date.now();
  const today = getTodayISO();
  const bookingId = `dbk-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
  const bookingCode = `KM${String(nowMs).slice(-6)}`;
  const { feeRs, commissionRs, doctorAmountRs } = calcDoctorCommission(params.doctor.feeRs);
  const replyDeadlineMs = nowMs + params.doctor.replyTimeHours * 60 * 60 * 1000;

  const payload: Record<string, unknown> = {
    bookingCode,
    farmerUid: params.farmerUid,
    farmerName: params.farmerName.trim().slice(0, 80) || 'Farmer',
    farmerArea: params.farmerArea.trim().slice(0, 160),
    farmerMobile: cleanMobile10(params.farmerMobile),
    doctorId: params.doctor.id,
    doctorOwnerUid: params.doctor.ownerUid,
    doctorName: params.doctor.name.slice(0, 100),
    doctorQualification: params.doctor.qualification.slice(0, 100),
    feeRs,
    commissionRs,
    doctorAmountRs,
    replyTimeHours: params.doctor.replyTimeHours,
    replyDeadlineMs,
    symptoms: params.symptoms.trim().slice(0, 1000),
    photos: params.photos.slice(0, 2),
    paymentId: params.paymentId.trim().slice(0, 100),
    orderId: params.orderId.trim().slice(0, 100),
    paymentStatus: 'paid',
    status: 'Waiting for Doctor',
    payoutStatus: 'Payout Pending',
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };
  if (params.doctor.photo && params.doctor.photo.length <= 160000) {
    payload.doctorPhoto = params.doctor.photo;
  }
  if (params.batchId) {
    payload.batchId = params.batchId.slice(0, 128);
  }
  if (params.batchName) {
    payload.batchName = params.batchName.slice(0, 100);
  }

  const notifId = `notif-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'doctorBookings', bookingId), payload);
  batch.set(doc(db, 'appNotifications', notifId), {
    recipientUid: params.doctor.ownerUid,
    senderUid: params.farmerUid,
    type: 'new_case',
    titleEn: `New Paid Case #${bookingCode}`,
    titleTe: `కొత్త చెల్లింపు కేసు #${bookingCode}`,
    bodyEn: `${params.farmerName} (${params.farmerArea || 'Farmer'}) sent a case. Reply within ${params.doctor.replyTimeHours} hours.`,
    bodyTe: `${params.farmerName} (${params.farmerArea || 'రైతు'}) కేసు పంపారు. ${params.doctor.replyTimeHours} గంటల్లోపు సమాధానం ఇవ్వండి.`,
    refId: bookingId,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return bookingId;
}

export async function doctorSubmitReply(params: {
  booking: DoctorBookingCase;
  doctorUid: string;
  replyText: string;
  medicineSuggestion: string;
}): Promise<void> {
  const nowMs = Date.now();
  const today = getTodayISO();
  const notifId = `notif-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'doctorBookings', params.booking.id), {
    doctorReply: params.replyText.trim().slice(0, 1500),
    medicineSuggestion: params.medicineSuggestion.trim().slice(0, 800),
    repliedAtMs: nowMs,
    repliedAtDate: today,
    status: 'Doctor Replied',
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'appNotifications', notifId), {
    recipientUid: params.booking.farmerUid,
    senderUid: params.doctorUid,
    type: 'doctor_reply',
    titleEn: `${params.booking.doctorName} replied`,
    titleTe: `${params.booking.doctorName} సమాధానం ఇచ్చారు`,
    bodyEn: `Your case #${params.booking.bookingCode} has a real doctor reply and medicine suggestion.`,
    bodyTe: `మీ కేసు #${params.booking.bookingCode} కు డాక్టర్ సమాధానం మరియు మందుల సూచన వచ్చింది.`,
    refId: params.booking.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function markBookingRefundPending(bookingId: string): Promise<void> {
  await updateDoc(doc(db, 'doctorBookings', bookingId), {
    status: 'Refund Pending',
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  });
}

export async function completeAndRateBooking(params: {
  booking: DoctorBookingCase;
  farmerUid: string;
  stars: number;
  comment: string;
}): Promise<void> {
  const today = getTodayISO();
  const clampedStars = Math.min(5, Math.max(1, Math.round(params.stars)));
  const batch = writeBatch(db);
  batch.update(doc(db, 'doctorBookings', params.booking.id), {
    status: 'Completed',
    userRating: clampedStars,
    ratingComment: params.comment.trim().slice(0, 300),
    ratedAtDate: today,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'doctorRatings', params.booking.id), {
    bookingId: params.booking.id,
    doctorId: params.booking.doctorId,
    farmerUid: params.farmerUid,
    stars: clampedStars,
    createdAtDate: today,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function markBookingCompletedOnly(bookingId: string): Promise<void> {
  await updateDoc(doc(db, 'doctorBookings', bookingId), {
    status: 'Completed',
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  });
}

export async function adminMarkPayoutDone(
  adminUid: string,
  booking: DoctorBookingCase
): Promise<void> {
  const today = getTodayISO();
  const nowMs = Date.now();
  const notifId = `notif-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'doctorBookings', booking.id), {
    payoutStatus: 'Payout Done',
    payoutDate: today,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'appNotifications', notifId), {
    recipientUid: booking.doctorOwnerUid,
    senderUid: adminUid,
    type: 'payout',
    titleEn: `Payout Done for #${booking.bookingCode}`,
    titleTe: `#${booking.bookingCode} పేఅవుట్ పూర్తయింది`,
    bodyEn: `₹${booking.doctorAmountRs} payout marked done on ${today}.`,
    bodyTe: `₹${booking.doctorAmountRs} పేఅవుట్ ${today} నాడు పూర్తయింది.`,
    refId: booking.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminMarkRefundDone(
  adminUid: string,
  booking: DoctorBookingCase
): Promise<void> {
  const today = getTodayISO();
  const nowMs = Date.now();
  const notifId = `notif-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'doctorBookings', booking.id), {
    status: 'Refunded',
    refundDate: today,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'appNotifications', notifId), {
    recipientUid: booking.farmerUid,
    senderUid: adminUid,
    type: 'refund',
    titleEn: `Refund Done for #${booking.bookingCode}`,
    titleTe: `#${booking.bookingCode} రీఫండ్ పూర్తయింది`,
    bodyEn: `Your refund of ₹${booking.feeRs} has been processed on ${today}.`,
    bodyTe: `మీ ₹${booking.feeRs} రీఫండ్ ${today} నాడు ప్రాసెస్ చేయబడింది.`,
    refId: booking.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

function ensureRazorpayLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof window.Razorpay === 'function') return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      existing.addEventListener('load', () => done(typeof window.Razorpay === 'function'), {
        once: true,
      });
      existing.addEventListener('error', () => done(false), { once: true });
      window.setTimeout(() => done(typeof window.Razorpay === 'function'), 5000);
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export type DoctorPaymentResult =
  | { ok: true; paymentId: string; orderId: string }
  | { ok: false; reason: 'failed' | 'cancelled' | 'worker_unsupported'; detail?: string };

/**
 * Initiates real Razorpay checkout through the existing KodiMitra Cloudflare Worker.
 * Strictly returns ok:true ONLY after /verify returns { ok: true }.
 * NEVER creates a fake booking or bypasses payment verification.
 */
export async function payDoctorFeeWithRazorpay(params: {
  doctor: VetDoctorProfile;
  farmerName: string;
  farmerMobile: string;
  te: boolean;
}): Promise<DoctorPaymentResult> {
  const ready = await ensureRazorpayLoaded();
  if (!ready || typeof window.Razorpay !== 'function') {
    return { ok: false, reason: 'failed', detail: 'Razorpay SDK unavailable' };
  }

  let orderJson: {
    ok?: boolean;
    keyId?: string;
    orderId?: string;
    amount?: number;
    currency?: string;
    error?: string;
    detail?: string;
  };

  try {
    const res = await fetch(`${PAYMENT_BACKEND_URL}/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'doctor_booking',
        amount: Math.round(params.doctor.feeRs),
        doctorId: params.doctor.id,
        doctorName: params.doctor.name,
        name: params.farmerName.trim() || 'Farmer',
        mobile: cleanMobile10(params.farmerMobile),
      }),
    });
    orderJson = (await res.json()) as typeof orderJson;
    if (!res.ok || !orderJson.ok) {
      const errText = String(orderJson.error || '');
      if (errText.toLowerCase().includes('invalid plan')) {
        return {
          ok: false,
          reason: 'worker_unsupported',
          detail: errText,
        };
      }
      return { ok: false, reason: 'failed', detail: errText };
    }
  } catch {
    return { ok: false, reason: 'failed' };
  }

  if (
    !orderJson.keyId ||
    !orderJson.orderId ||
    typeof orderJson.amount !== 'number' ||
    orderJson.amount <= 0
  ) {
    return { ok: false, reason: 'failed' };
  }

  return new Promise<DoctorPaymentResult>((resolve) => {
    let settled = false;
    const finish = (result: DoctorPaymentResult) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    try {
      const rzp = new window.Razorpay!({
        key: orderJson.keyId!,
        amount: Math.round(params.doctor.feeRs * 100),
        currency: orderJson.currency || 'INR',
        name: 'KodiMitra',
        description: params.te
          ? `డాక్టర్ సంప్రదింపు - ${params.doctor.name}`
          : `Doctor Consultation - ${params.doctor.name}`,
        order_id: orderJson.orderId!,
        theme: { color: '#0B4D2E' },
        prefill: {
          name: params.farmerName.trim() || 'Farmer',
          contact: cleanMobile10(params.farmerMobile),
        },
        modal: {
          ondismiss: () => finish({ ok: false, reason: 'cancelled' }),
        },
        handler: async (response) => {
          try {
            const verifyRes = await fetch(`${PAYMENT_BACKEND_URL}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            if (!verifyRes.ok) {
              finish({ ok: false, reason: 'failed' });
              return;
            }
            const verifyData = (await verifyRes.json()) as { ok?: boolean };
            if (verifyData?.ok === true) {
              finish({
                ok: true,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
              });
            } else {
              finish({ ok: false, reason: 'failed' });
            }
          } catch {
            finish({ ok: false, reason: 'failed' });
          }
        },
      });
      rzp.on('payment.failed', () => finish({ ok: false, reason: 'failed' }));
      rzp.open();
    } catch {
      finish({ ok: false, reason: 'failed' });
    }
  });
}
