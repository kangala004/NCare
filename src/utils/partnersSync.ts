import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  PartnerPrivateDocs,
  PartnerRecord,
  PartnerRegistrationInput,
  PartnerStatus,
  PartnerType,
  WeekDayKey,
} from '../types';
import { getTodayISO } from './storage';

const VALID_TYPES = new Set<PartnerType>(['medical_store', 'vet_doctor', 'feed_shop', 'hatchery']);
const VALID_STATUSES = new Set<PartnerStatus>([
  'INCOMPLETE',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
]);
const VALID_DAYS = new Set<WeekDayKey>([
  'none',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]);

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const clean = String(val ?? '').trim();
  if (!clean) return fallback;
  return clean.slice(0, max);
}

function clampNum(val: number | undefined, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanMobile10(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function generateApplicationId(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = String(Date.now()).slice(-5);
  return `KMP-${ts}${rand}`;
}

export function getDedupKey(mobile: string, partnerType: PartnerType): string {
  return `${cleanMobile10(mobile)}_${partnerType}`;
}

function mapDocToPartner(id: string, data: DocumentData): PartnerRecord {
  const partnerType: PartnerType = VALID_TYPES.has(data.partnerType as PartnerType)
    ? (data.partnerType as PartnerType)
    : 'medical_store';
  const status: PartnerStatus = VALID_STATUSES.has(data.status as PartnerStatus)
    ? (data.status as PartnerStatus)
    : 'PENDING_APPROVAL';
  const weeklyHoliday: WeekDayKey = VALID_DAYS.has(data.weeklyHoliday as WeekDayKey)
    ? (data.weeklyHoliday as WeekDayKey)
    : 'none';

  return {
    id,
    applicationId: String(data.applicationId || id),
    ownerUid: String(data.ownerUid || ''),
    partnerType,
    status,
    isComplete: data.isComplete === true,
    isManuallyClosed: data.isManuallyClosed === true,
    ownerName: String(data.ownerName || ''),
    shopName: String(data.shopName || ''),
    mobile: String(data.mobile || ''),
    whatsapp: String(data.whatsapp || ''),
    profilePhoto: String(data.profilePhoto || ''),
    shopPhoto: String(data.shopPhoto || ''),
    state: String(data.state || ''),
    district: String(data.district || ''),
    mandal: String(data.mandal || ''),
    village: String(data.village || ''),
    fullAddress: String(data.fullAddress || ''),
    pincode: String(data.pincode || ''),
    gpsLat: Number(data.gpsLat) || 0,
    gpsLng: Number(data.gpsLng) || 0,
    openingTime: String(data.openingTime || '09:00'),
    closingTime: String(data.closingTime || '20:00'),
    weeklyHoliday,
    homeServiceAvailable: data.homeServiceAvailable === true,
    ratingAvg: typeof data.ratingAvg === 'number' ? data.ratingAvg : 0,
    ratingCount: typeof data.ratingCount === 'number' ? data.ratingCount : 0,
    medicalDetails:
      data.medicalDetails && typeof data.medicalDetails === 'object'
        ? {
            drugLicenseNumber: String(data.medicalDetails.drugLicenseNumber || ''),
            medicinesAvailable: String(data.medicalDetails.medicinesAvailable || ''),
            vaccinesAvailable: data.medicalDetails.vaccinesAvailable === true,
          }
        : undefined,
    vetDetails:
      data.vetDetails && typeof data.vetDetails === 'object'
        ? {
            qualification: String(data.vetDetails.qualification || ''),
            registrationNumber: String(data.vetDetails.registrationNumber || ''),
            experienceYears: Number(data.vetDetails.experienceYears) || 0,
            consultationFee: Number(data.vetDetails.consultationFee) || 0,
            animalsTreated: String(data.vetDetails.animalsTreated || ''),
          }
        : undefined,
    feedDetails:
      data.feedDetails && typeof data.feedDetails === 'object'
        ? {
            gstNumber: data.feedDetails.gstNumber ? String(data.feedDetails.gstNumber) : '',
            feedBrands: String(data.feedDetails.feedBrands || ''),
            deliveryArea: String(data.feedDetails.deliveryArea || ''),
          }
        : undefined,
    hatcheryDetails:
      data.hatcheryDetails && typeof data.hatcheryDetails === 'object'
        ? {
            breedsAvailable: String(data.hatcheryDetails.breedsAvailable || ''),
            chicksAvailable: String(data.hatcheryDetails.chicksAvailable || ''),
            eggCapacity: Number(data.hatcheryDetails.eggCapacity) || 0,
            advanceBooking: data.hatcheryDetails.advanceBooking === true,
          }
        : undefined,
    rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : '',
    createdAtDate: String(data.createdAtDate || getTodayISO()),
    updatedAtDate: typeof data.updatedAtDate === 'string' ? data.updatedAtDate : undefined,
  };
}

/**
 * Subscribe ONLY to APPROVED & 100% complete partners for the public Partner Shop directory.
 * Pending, Rejected, Incomplete, and Suspended partners are blocked by BOTH query and Firestore rules.
 */
export function subscribeApprovedPartners(
  onPartners: (partners: PartnerRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'partners'),
    where('status', '==', 'APPROVED'),
    where('isComplete', '==', true),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToPartner(d.id, d.data()))
        .filter((p) => p.status === 'APPROVED' && p.isComplete);
      onPartners(list);
    },
    (err) => {
      console.error('subscribeApprovedPartners error:', err);
      onError?.(err);
    }
  );
}

/**
 * Subscribe to the signed-in owner's own partner profiles (all statuses: Pending, Approved, Rejected).
 */
export function subscribeMyPartners(
  ownerUid: string,
  onPartners: (partners: PartnerRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'partners'),
    where('ownerUid', '==', ownerUid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToPartner(d.id, d.data()));
      onPartners(list);
    },
    (err) => {
      console.error('subscribeMyPartners error:', err);
      onError?.(err);
    }
  );
}

/**
 * Subscribe to ALL partner applications for the Admin Approval screen.
 * Security enforced by Firestore rules (isAdmin() only).
 */
export function subscribeAllPartnersForAdmin(
  onPartners: (partners: PartnerRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'partners'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToPartner(d.id, d.data()));
      list.sort((a, b) => (b.createdAtDate || '').localeCompare(a.createdAtDate || ''));
      onPartners(list);
    },
    (err) => {
      console.error('subscribeAllPartnersForAdmin error:', err);
      onError?.(err);
    }
  );
}

/**
 * Fetch private license/certificate document for owner or admin review.
 */
export async function fetchPartnerPrivateDocs(partnerId: string): Promise<PartnerPrivateDocs | null> {
  const path = `partnerPrivate/${partnerId}`;
  try {
    const snap = await getDoc(doc(db, 'partnerPrivate', partnerId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      partnerId,
      ownerUid: String(d.ownerUid || ''),
      partnerType: (d.partnerType as PartnerType) || 'medical_store',
      licensePhoto: typeof d.licensePhoto === 'string' ? d.licensePhoto : undefined,
      certificatePhoto: typeof d.certificatePhoto === 'string' ? d.certificatePhoto : undefined,
      drugLicenseNumber: typeof d.drugLicenseNumber === 'string' ? d.drugLicenseNumber : undefined,
      vetRegistrationNumber: typeof d.vetRegistrationNumber === 'string' ? d.vetRegistrationNumber : undefined,
      gstNumber: typeof d.gstNumber === 'string' ? d.gstNumber : undefined,
      rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
    };
  } catch (err) {
    console.error(`fetchPartnerPrivateDocs failed at ${path}:`, err);
    return null;
  }
}

/**
 * Duplicate check: Same mobile + same partnerType cannot register again.
 */
export async function checkDuplicatePartner(
  mobile: string,
  partnerType: PartnerType
): Promise<boolean> {
  const key = getDedupKey(mobile, partnerType);
  try {
    const snap = await getDoc(doc(db, 'partnerDedup', key));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function submitPartnerRegistration(
  input: PartnerRegistrationInput,
  user: User
): Promise<{ partnerId: string; applicationId: string }> {
  const mobile = cleanMobile10(input.mobile);
  const whatsapp = cleanMobile10(input.whatsapp);
  const isResubmitOrEdit = Boolean(input.existingPartnerId);
  const partnerId = input.existingPartnerId || `prt_${user.uid.slice(0, 8)}_${Date.now()}`;
  const applicationId = input.existingApplicationId || generateApplicationId();
  const dedupKey = getDedupKey(mobile, input.partnerType);
  const today = getTodayISO();

  if (!isResubmitOrEdit) {
    const exists = await checkDuplicatePartner(mobile, input.partnerType);
    if (exists) {
      throw new Error('ALREADY_REGISTERED');
    }
  }

  // Note: Editing an APPROVED partner keeps it APPROVED (or if REJECTED/new, moves to PENDING_APPROVAL)
  const nextStatus: PartnerStatus =
    isResubmitOrEdit && input.existingStatus === 'APPROVED'
      ? 'APPROVED'
      : 'PENDING_APPROVAL';

  const partnerData: Record<string, unknown> = {
    applicationId,
    ownerUid: user.uid,
    partnerType: input.partnerType,
    status: nextStatus,
    isComplete: true,
    isManuallyClosed: false,
    ownerName: clampStr(input.ownerName, 80),
    shopName: clampStr(input.shopName, 100),
    mobile,
    whatsapp,
    profilePhoto: input.profilePhoto,
    shopPhoto: input.shopPhoto,
    state: clampStr(input.state, 60),
    district: clampStr(input.district, 60),
    mandal: clampStr(input.mandal, 80),
    village: clampStr(input.village, 80),
    fullAddress: clampStr(input.fullAddress, 300),
    pincode: String(input.pincode || '').replace(/\D/g, '').slice(0, 6),
    gpsLat: clampNum(input.gpsLat, -90, 90, 0),
    gpsLng: clampNum(input.gpsLng, -180, 180, 0),
    openingTime: clampStr(input.openingTime, 10, '09:00'),
    closingTime: clampStr(input.closingTime, 10, '20:00'),
    weeklyHoliday: VALID_DAYS.has(input.weeklyHoliday) ? input.weeklyHoliday : 'none',
    homeServiceAvailable: input.homeServiceAvailable === true,
    rejectionReason: '',
    updatedAtDate: today,
  };

  if (input.partnerType === 'medical_store' && input.medicalDetails) {
    partnerData.medicalDetails = {
      drugLicenseNumber: clampStr(input.medicalDetails.drugLicenseNumber, 60),
      medicinesAvailable: clampStr(input.medicalDetails.medicinesAvailable, 300),
      vaccinesAvailable: input.medicalDetails.vaccinesAvailable === true,
    };
  }
  if (input.partnerType === 'vet_doctor' && input.vetDetails) {
    partnerData.vetDetails = {
      qualification: clampStr(input.vetDetails.qualification, 100),
      registrationNumber: clampStr(input.vetDetails.registrationNumber, 60),
      experienceYears: Math.round(clampNum(input.vetDetails.experienceYears, 0, 70, 0)),
      consultationFee: Math.round(clampNum(input.vetDetails.consultationFee, 0, 50000, 0)),
      animalsTreated: clampStr(input.vetDetails.animalsTreated, 200),
    };
  }
  if (input.partnerType === 'feed_shop' && input.feedDetails) {
    partnerData.feedDetails = {
      gstNumber: clampStr(input.feedDetails.gstNumber, 30, ''),
      feedBrands: clampStr(input.feedDetails.feedBrands, 300),
      deliveryArea: clampStr(input.feedDetails.deliveryArea, 200),
    };
  }
  if (input.partnerType === 'hatchery' && input.hatcheryDetails) {
    partnerData.hatcheryDetails = {
      breedsAvailable: clampStr(input.hatcheryDetails.breedsAvailable, 250),
      chicksAvailable: clampStr(input.hatcheryDetails.chicksAvailable, 200),
      eggCapacity: Math.round(clampNum(input.hatcheryDetails.eggCapacity, 0, 10000000, 0)),
      advanceBooking: input.hatcheryDetails.advanceBooking === true,
    };
  }

  const privateData: Record<string, unknown> = {
    partnerId,
    ownerUid: user.uid,
    partnerType: input.partnerType,
    licensePhoto: input.licensePhoto || '',
    certificatePhoto: input.certificatePhoto || '',
    drugLicenseNumber: input.medicalDetails?.drugLicenseNumber
      ? clampStr(input.medicalDetails.drugLicenseNumber, 60)
      : '',
    vetRegistrationNumber: input.vetDetails?.registrationNumber
      ? clampStr(input.vetDetails.registrationNumber, 60)
      : '',
    gstNumber: input.feedDetails?.gstNumber ? clampStr(input.feedDetails.gstNumber, 30) : '',
    rejectionReason: '',
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  const partnerRef = doc(db, 'partners', partnerId);
  const privateRef = doc(db, 'partnerPrivate', partnerId);

  if (isResubmitOrEdit) {
    batch.update(partnerRef, {
      ...partnerData,
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, privateData, { merge: true });
  } else {
    partnerData.ratingAvg = 0;
    partnerData.ratingCount = 0;
    partnerData.createdAtDate = today;
    partnerData.createdAt = serverTimestamp();

    const dedupRef = doc(db, 'partnerDedup', dedupKey);
    batch.set(partnerRef, partnerData);
    batch.set(privateRef, privateData);
    batch.set(dedupRef, {
      ownerUid: user.uid,
      partnerId,
      partnerType: input.partnerType,
      mobile,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { partnerId, applicationId };
  } catch (err) {
    handleFirestoreError(
      err,
      isResubmitOrEdit ? OperationType.UPDATE : OperationType.CREATE,
      `partners/${partnerId}`
    );
  }
}

export async function updatePartnerTimingsOrStatus(
  partnerId: string,
  updates: {
    openingTime?: string;
    closingTime?: string;
    weeklyHoliday?: WeekDayKey;
    isManuallyClosed?: boolean;
  }
): Promise<void> {
  const path = `partners/${partnerId}`;
  const payload: Record<string, unknown> = {
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.openingTime === 'string') {
    payload.openingTime = clampStr(updates.openingTime, 10, '09:00');
  }
  if (typeof updates.closingTime === 'string') {
    payload.closingTime = clampStr(updates.closingTime, 10, '20:00');
  }
  if (updates.weeklyHoliday && VALID_DAYS.has(updates.weeklyHoliday)) {
    payload.weeklyHoliday = updates.weeklyHoliday;
  }
  if (typeof updates.isManuallyClosed === 'boolean') {
    payload.isManuallyClosed = updates.isManuallyClosed;
  }

  try {
    await updateDoc(doc(db, 'partners', partnerId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminSetPartnerApproval(
  partnerId: string,
  status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
  rejectionReason = ''
): Promise<void> {
  const path = `partners/${partnerId}`;
  try {
    await updateDoc(doc(db, 'partners', partnerId), {
      status,
      rejectionReason: status === 'REJECTED' ? clampStr(rejectionReason, 300) : '',
      updatedAtDate: getTodayISO(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
