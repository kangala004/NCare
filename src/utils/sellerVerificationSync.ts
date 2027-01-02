import {
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  SellerVerificationInput,
  SellerVerificationRecord,
  SellerVerificationStatus,
  VerifiedSellerPublic,
} from '../types';
import { getTodayISO } from './storage';

const VERIFICATIONS_COL = 'sellerVerifications';
const PUBLIC_BADGES_COL = 'verifiedSellers';
const NOTIFS_COL = 'appNotifications';

export const SELLER_BREED_OPTIONS: Array<{ key: string; en: string; te: string }> = [
  { key: 'nattu-kodi', en: 'Nattu Kodi', te: 'నాటు కోడి' },
  { key: 'aseel', en: 'Aseel', te: 'అసీల్' },
  { key: 'kadaknath', en: 'Kadaknath', te: 'కడక్‌నాథ్' },
  { key: 'giriraja', en: 'Giriraja', te: 'గిరిరాజా' },
  { key: 'vanaraja', en: 'Vanaraja', te: 'వనరాజా' },
  { key: 'sonali', en: 'Sonali', te: 'సోనాలి' },
  { key: 'broiler', en: 'Broiler', te: 'బ్రాయిలర్' },
  { key: 'other', en: 'Other', te: 'ఇతరులు' },
];

export const SELLER_STATE_OPTIONS: Array<{ key: string; en: string; te: string }> = [
  { key: 'Telangana', en: 'Telangana', te: 'తెలంగాణ' },
  { key: 'Andhra Pradesh', en: 'Andhra Pradesh', te: 'ఆంధ్రప్రదేశ్' },
  { key: 'Other', en: 'Other State', te: 'ఇతర రాష్ట్రం' },
];

export function formatBreedLabel(key: string, te: boolean): string {
  const found = SELLER_BREED_OPTIONS.find((b) => b.key === key || b.en === key);
  if (found) return te ? found.te : found.en;
  return key;
}

export function formatStateLabel(key: string, te: boolean): string {
  const found = SELLER_STATE_OPTIONS.find((s) => s.key === key || s.en === key);
  if (found) return te ? found.te : found.en;
  return key;
}

function mapDocToVerification(uid: string, d: Record<string, unknown>): SellerVerificationRecord {
  const rawBreeds = Array.isArray(d.mainBreeds) ? d.mainBreeds : [];
  const rawStatus = String(d.status || 'pending');
  const status: SellerVerificationStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'removed'
      ? rawStatus
      : 'pending';

  return {
    uid: String(d.uid || uid),
    fullName: String(d.fullName || ''),
    mobile: String(d.mobile || ''),
    whatsapp: String(d.whatsapp || ''),
    village: String(d.village || ''),
    mandal: String(d.mandal || ''),
    district: String(d.district || ''),
    state: String(d.state || ''),
    farmName: d.farmName ? String(d.farmName) : undefined,
    yearsOfExperience: typeof d.yearsOfExperience === 'number' ? d.yearsOfExperience : 0,
    mainBreeds: rawBreeds.map((b) => String(b)).filter(Boolean),
    confirmedDetails: Boolean(d.confirmedDetails),
    status,
    rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
    removedReason: d.removedReason ? String(d.removedReason) : undefined,
    appliedAtDate: String(d.appliedAtDate || ''),
    appliedAtMs: typeof d.appliedAtMs === 'number' ? d.appliedAtMs : 0,
    verifiedAtDate: d.verifiedAtDate ? String(d.verifiedAtDate) : undefined,
    updatedAtDate: d.updatedAtDate ? String(d.updatedAtDate) : undefined,
  };
}

/** Public real-time map of verified sellers (zero PII — uid, verifiedAtDate, memberSinceDate). */
export function subscribeVerifiedSellers(
  onUpdate: (map: Record<string, VerifiedSellerPublic>) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, PUBLIC_BADGES_COL),
    (snap) => {
      const next: Record<string, VerifiedSellerPublic> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const uid = String(d.uid || docSnap.id);
        next[uid] = {
          uid,
          verifiedAtDate: String(d.verifiedAtDate || ''),
          memberSinceDate: String(d.memberSinceDate || d.verifiedAtDate || ''),
        };
      });
      onUpdate(next);
    },
    () => {
      onUpdate({});
    }
  );
}

/** Private owner-only listener for the current user's seller verification status. */
export function subscribeMySellerVerification(
  uid: string,
  onUpdate: (record: SellerVerificationRecord | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, VERIFICATIONS_COL, uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapDocToVerification(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      onUpdate(null);
      onError?.(err);
    }
  );
}

/** Admin-only real-time listener for all seller verification applications. */
export function subscribeAllSellerVerificationsForAdmin(
  onUpdate: (records: SellerVerificationRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, VERIFICATIONS_COL),
    (snap) => {
      const list: SellerVerificationRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(mapDocToVerification(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => (b.appliedAtMs || 0) - (a.appliedAtMs || 0));
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

/** User submits a new verification application (or re-applies if previously rejected/removed). */
export async function submitSellerVerification(
  uid: string,
  input: SellerVerificationInput
): Promise<void> {
  const ref = doc(db, VERIFICATIONS_COL, uid);
  const existingSnap = await getDoc(ref);
  const today = getTodayISO();
  const nowMs = Date.now();

  if (existingSnap.exists()) {
    const existingStatus = String(existingSnap.data().status || '');
    if (existingStatus === 'pending') {
      throw new Error('PENDING_EXISTS');
    }
    if (existingStatus === 'approved') {
      throw new Error('ALREADY_VERIFIED');
    }
  }

  const basePayload: Record<string, unknown> = {
    uid,
    fullName: input.fullName.trim().slice(0, 80),
    mobile: input.mobile.replace(/\D/g, '').slice(0, 10),
    whatsapp: input.whatsapp.replace(/\D/g, '').slice(0, 10),
    village: input.village.trim().slice(0, 80),
    mandal: input.mandal.trim().slice(0, 80),
    district: input.district.trim().slice(0, 80),
    state: input.state.trim().slice(0, 60),
    yearsOfExperience: Math.max(0, Math.min(80, Math.round(input.yearsOfExperience))),
    mainBreeds: input.mainBreeds.slice(0, 10),
    confirmedDetails: true,
    status: 'pending',
    appliedAtDate: today,
    appliedAtMs: nowMs,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  };

  if (input.farmName && input.farmName.trim().length > 0) {
    basePayload.farmName = input.farmName.trim().slice(0, 100);
  }

  if (existingSnap.exists()) {
    // Re-applying from rejected/removed: full overwrite omits old rejectionReason/removedReason/verifiedAtDate
    await setDoc(ref, {
      ...basePayload,
      createdAt: existingSnap.data().createdAt || serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      ...basePayload,
      createdAt: serverTimestamp(),
    });
  }
}

/** Admin approves a seller verification application, activates the public badge, and notifies the user. */
export async function adminApproveSellerVerification(
  adminUid: string,
  record: SellerVerificationRecord
): Promise<void> {
  const today = getTodayISO();
  const nowMs = Date.now();
  const notifId = `seller-ver-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const memberSince = record.appliedAtDate || today;

  const batch = writeBatch(db);
  batch.update(doc(db, VERIFICATIONS_COL, record.uid), {
    status: 'approved',
    verifiedAtDate: today,
    rejectionReason: deleteField(),
    removedReason: deleteField(),
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, PUBLIC_BADGES_COL, record.uid), {
    uid: record.uid,
    verifiedAtDate: today,
    memberSinceDate: memberSince,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, NOTIFS_COL, notifId), {
    recipientUid: record.uid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: 'Verified Seller Approved',
    titleTe: 'ధృవీకరించిన విక్రేత ఆమోదించబడింది',
    bodyEn: 'You are now a Verified Seller.',
    bodyTe: 'మీరు ఇప్పుడు ధృవీకరించిన విక్రేత.',
    refId: record.uid,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Admin rejects a pending seller verification application with a required reason and notifies the user. */
export async function adminRejectSellerVerification(
  adminUid: string,
  record: SellerVerificationRecord,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 3) {
    throw new Error('REASON_REQUIRED');
  }
  const today = getTodayISO();
  const nowMs = Date.now();
  const notifId = `seller-rej-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;

  const batch = writeBatch(db);
  batch.update(doc(db, VERIFICATIONS_COL, record.uid), {
    status: 'rejected',
    rejectionReason: cleanReason,
    verifiedAtDate: deleteField(),
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, NOTIFS_COL, notifId), {
    recipientUid: record.uid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: 'Seller Verification Rejected',
    titleTe: 'విక్రేత ధృవీకరణ తిరస్కరించబడింది',
    bodyEn: `Your verification was rejected. Reason: ${cleanReason}`,
    bodyTe: `మీ ధృవీకరణ తిరస్కరించబడింది. కారణం: ${cleanReason}`,
    refId: record.uid,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Admin removes an existing Verified Seller badge (e.g., fake details) and notifies the user. */
export async function adminRemoveSellerVerification(
  adminUid: string,
  record: SellerVerificationRecord,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 3) {
    throw new Error('REASON_REQUIRED');
  }
  const today = getTodayISO();
  const nowMs = Date.now();
  const notifId = `seller-rem-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;

  const batch = writeBatch(db);
  batch.update(doc(db, VERIFICATIONS_COL, record.uid), {
    status: 'removed',
    removedReason: cleanReason,
    verifiedAtDate: deleteField(),
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, PUBLIC_BADGES_COL, record.uid));
  batch.set(doc(db, NOTIFS_COL, notifId), {
    recipientUid: record.uid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: 'Verified Seller Badge Removed',
    titleTe: 'ధృవీకరించిన విక్రేత బ్యాడ్జ్ తొలగించబడింది',
    bodyEn: `Your Verified Seller badge was removed. Reason: ${cleanReason}`,
    bodyTe: `మీ ధృవీకరించిన విక్రేత బ్యాడ్జ్ తొలగించబడింది. కారణం: ${cleanReason}`,
    refId: record.uid,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}
