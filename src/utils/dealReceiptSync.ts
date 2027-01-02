import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  DealReceiptPaymentMethod,
  DealReceiptRecord,
  DealReceiptRequestInput,
  DealReceiptStatus,
} from '../types';
import { getTodayISO } from './storage';

const RECEIPTS_COL = 'dealReceipts';
const LOCKS_COL = 'dealReceiptAdLocks';
const COUNTERS_COL = 'dealReceiptCounters';
const VERIFIED_COL = 'verifiedSellers';
const MARKET_ADS_COL = 'marketAds';
const NOTIFS_COL = 'appNotifications';

export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export function formatPaymentMethodLabel(
  method: DealReceiptPaymentMethod,
  te: boolean
): string {
  if (!te) return method;
  if (method === 'Cash') return 'నగదు';
  if (method === 'UPI') return 'యూపీఐ';
  return 'బ్యాంక్ బదిలీ';
}

export function getEffectiveReceiptStatus(
  record: DealReceiptRecord
): DealReceiptStatus {
  if (record.status === 'requested' && Date.now() > record.expiresAtMs) {
    return 'expired';
  }
  return record.status;
}

export function formatReceiptStatusLabel(
  status: DealReceiptStatus,
  te: boolean
): string {
  switch (status) {
    case 'confirmed':
      return te ? 'ఒప్పందం నిర్ధారించబడింది' : 'Deal Confirmed';
    case 'requested':
      return te ? 'నిర్ధారణ పెండింగ్' : 'Pending Seller Confirmation';
    case 'rejected':
      return te ? 'తిరస్కరించబడింది' : 'Rejected';
    case 'expired':
      return te ? 'గడువు ముగిసింది' : 'Expired';
    case 'cancelled':
      return te ? 'రద్దు చేయబడింది' : 'Cancelled';
  }
}

function mapDocToReceipt(id: string, d: Record<string, unknown>): DealReceiptRecord {
  const rawMethod = String(d.paymentMethod || 'Cash');
  const paymentMethod: DealReceiptPaymentMethod =
    rawMethod === 'UPI' || rawMethod === 'Bank Transfer' ? rawMethod : 'Cash';

  const rawStatus = String(d.status || 'requested');
  const status: DealReceiptStatus =
    rawStatus === 'confirmed' ||
    rawStatus === 'rejected' ||
    rawStatus === 'expired' ||
    rawStatus === 'cancelled'
      ? rawStatus
      : 'requested';

  return {
    id: String(d.id || id),
    adId: String(d.adId || ''),
    status,
    receiptNumber: d.receiptNumber ? String(d.receiptNumber) : undefined,
    buyerUid: String(d.buyerUid || ''),
    buyerName: String(d.buyerName || ''),
    buyerMobile: String(d.buyerMobile || ''),
    buyerVillage: String(d.buyerVillage || ''),
    sellerUid: String(d.sellerUid || ''),
    sellerName: String(d.sellerName || ''),
    sellerMobile: String(d.sellerMobile || ''),
    sellerVillage: String(d.sellerVillage || ''),
    sellerMandal: String(d.sellerMandal || ''),
    sellerDistrict: String(d.sellerDistrict || ''),
    sellerVerified: Boolean(d.sellerVerified),
    adTitleEn: String(d.adTitleEn || ''),
    adTitleTe: String(d.adTitleTe || ''),
    adPhoto: String(d.adPhoto || ''),
    adBreed: String(d.adBreed || ''),
    adAge: String(d.adAge || ''),
    agreedPrice: typeof d.agreedPrice === 'number' ? d.agreedPrice : 0,
    quantity: typeof d.quantity === 'number' ? d.quantity : 1,
    handoverDate: String(d.handoverDate || ''),
    paymentMethod,
    note: d.note ? String(d.note) : undefined,
    rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
    cancelReason: d.cancelReason ? String(d.cancelReason) : undefined,
    requestedAtDate: String(d.requestedAtDate || ''),
    requestedAtMs: typeof d.requestedAtMs === 'number' ? d.requestedAtMs : 0,
    expiresAtMs: typeof d.expiresAtMs === 'number' ? d.expiresAtMs : 0,
    confirmedAtDate: d.confirmedAtDate ? String(d.confirmedAtDate) : undefined,
    confirmedAtMs: typeof d.confirmedAtMs === 'number' ? d.confirmedAtMs : undefined,
    cancelledAtDate: d.cancelledAtDate ? String(d.cancelledAtDate) : undefined,
    updatedAtDate: String(d.updatedAtDate || ''),
  };
}

/** Downscale large data-URI ad photos so receipt Firestore docs stay compact (<200KB). */
async function sanitizeAdPhotoForReceipt(rawPhoto: string): Promise<string> {
  const clean = (rawPhoto || '').trim();
  if (!clean) return '/assets/kodimitra/kodimitra_emblem_notext.png';
  if (!clean.startsWith('data:image/')) return clean.slice(0, 2000);
  if (clean.length <= 160000) return clean;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('/assets/kodimitra/kodimitra_emblem_notext.png');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.62);
        resolve(compressed.length <= 240000 ? compressed : '/assets/kodimitra/kodimitra_emblem_notext.png');
      } catch {
        resolve('/assets/kodimitra/kodimitra_emblem_notext.png');
      }
    };
    img.onerror = () => resolve('/assets/kodimitra/kodimitra_emblem_notext.png');
    img.src = clean;
  });
}

/** Check if an ad already has a confirmed Deal Receipt lock. */
export async function isAdReceiptLocked(adId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, LOCKS_COL, adId));
    return snap.exists();
  } catch {
    return false;
  }
}

/** Buyer submits a Deal Receipt request (never creates a confirmed receipt directly). */
export async function submitDealReceiptRequest(
  input: DealReceiptRequestInput
): Promise<string> {
  const { ad, buyerUid } = input;
  if (!ad.ownerUid) {
    throw new Error('NO_SELLER_ACCOUNT');
  }
  if (ad.ownerUid === buyerUid) {
    throw new Error('OWN_AD');
  }
  if (ad.status === 'sold') {
    throw new Error('AD_SOLD');
  }

  const locked = await isAdReceiptLocked(ad.id);
  if (locked) {
    throw new Error('ALREADY_CONFIRMED');
  }

  const nowMs = Date.now();
  const today = getTodayISO();
  const receiptId = `dr-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
  const photo = await sanitizeAdPhotoForReceipt(ad.photos?.[0] || '');

  const payload: Record<string, unknown> = {
    id: receiptId,
    adId: ad.id,
    status: 'requested',
    buyerUid,
    buyerName: (input.buyerName || 'Buyer').trim().slice(0, 80),
    buyerMobile: input.buyerMobile.replace(/\D/g, '').slice(0, 10),
    buyerVillage: input.buyerVillage.trim().slice(0, 80),
    sellerUid: ad.ownerUid,
    sellerName: (ad.ownerName || 'Seller').trim().slice(0, 80),
    sellerMobile: (ad.ownerPhone || '').replace(/\D/g, '').slice(-10),
    sellerVillage: (ad.ownerVillage || ad.village || '').trim().slice(0, 80),
    sellerMandal: (ad.mandal || '').trim().slice(0, 80),
    sellerDistrict: '',
    sellerVerified: false,
    adTitleEn: (ad.titleEn || ad.titleTe || 'Poultry').trim().slice(0, 160),
    adTitleTe: (ad.titleTe || ad.titleEn || 'కోడి').trim().slice(0, 160),
    adPhoto: photo,
    adBreed: (ad.breed || ad.pandemType || ad.category || '').trim().slice(0, 80),
    adAge: (ad.age || '').trim().slice(0, 60),
    agreedPrice: Math.max(1, Math.min(10000000, Math.round(input.agreedPrice))),
    quantity: Math.max(1, Math.min(100000, Math.round(input.quantity))),
    handoverDate: input.handoverDate,
    paymentMethod: input.paymentMethod,
    requestedAtDate: today,
    requestedAtMs: nowMs,
    expiresAtMs: nowMs + THREE_DAYS_MS,
    updatedAtDate: today,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.note && input.note.trim().length > 0) {
    payload.note = input.note.trim().slice(0, 300);
  }

  const notifId = `dr-req-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, RECEIPTS_COL, receiptId), payload);
  batch.set(doc(db, NOTIFS_COL, notifId), {
    recipientUid: ad.ownerUid,
    senderUid: buyerUid,
    type: 'approval',
    titleEn: 'New Deal Receipt Request',
    titleTe: 'కొత్త ఒప్పంద రసీదు అభ్యర్థన',
    bodyEn: `${payload.buyerName} requested a deal receipt for ₹${Number(payload.agreedPrice).toLocaleString('en-IN')}.`,
    bodyTe: `${payload.buyerName} ₹${Number(payload.agreedPrice).toLocaleString('en-IN')} కోసం ఒప్పంద రసీదు అభ్యర్థించారు.`,
    refId: receiptId,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return receiptId;
}

/**
 * Seller confirms a Deal Receipt request atomically:
 * - Verifies request not expired (<= 3 days)
 * - Verifies no confirmed receipt lock exists for this ad
 * - Increments yearly counter to mint unique KM-YYYY-0001 number
 * - Snapshots Verified Seller status from public verifiedSellers/{sellerUid}
 * - Optionally fills sellerDistrict from seller's own sellerVerifications/{sellerUid}
 * - Marks the cloud market ad as 'sold'
 * - Sends notification to buyer
 */
export async function confirmDealReceipt(
  sellerUid: string,
  record: DealReceiptRecord
): Promise<string> {
  if (Date.now() > record.expiresAtMs) {
    throw new Error('EXPIRED');
  }

  let sellerDistrict = record.sellerDistrict || '';
  if (!sellerDistrict) {
    try {
      const verSnap = await getDoc(doc(db, 'sellerVerifications', sellerUid));
      if (verSnap.exists()) {
        sellerDistrict = String(verSnap.data().district || '').slice(0, 80);
      }
    } catch {
      // Optional enrichment only
    }
  }

  const today = getTodayISO();
  const year = today.slice(0, 4);
  const nowMs = Date.now();
  const receiptRef = doc(db, RECEIPTS_COL, record.id);
  const lockRef = doc(db, LOCKS_COL, record.adId);
  const counterRef = doc(db, COUNTERS_COL, year);
  const verifiedRef = doc(db, VERIFIED_COL, sellerUid);
  const adRef = doc(db, MARKET_ADS_COL, record.adId);
  const notifRef = doc(
    db,
    NOTIFS_COL,
    `dr-ok-${nowMs}-${Math.random().toString(36).slice(2, 6)}`
  );

  const generatedNumber = await runTransaction(db, async (tx) => {
    const [receiptSnap, lockSnap, counterSnap, verifiedSnap, adSnap] = await Promise.all([
      tx.get(receiptRef),
      tx.get(lockRef),
      tx.get(counterRef),
      tx.get(verifiedRef),
      tx.get(adRef),
    ]);

    if (!receiptSnap.exists()) {
      throw new Error('NOT_FOUND');
    }
    const curData = receiptSnap.data();
    if (String(curData.status) !== 'requested') {
      throw new Error('ALREADY_PROCESSED');
    }
    if (Date.now() > Number(curData.expiresAtMs || 0)) {
      throw new Error('EXPIRED');
    }
    if (lockSnap.exists()) {
      throw new Error('AD_ALREADY_HAS_RECEIPT');
    }

    const prevNum = counterSnap.exists() ? Number(counterSnap.data().lastNumber || 0) : 0;
    const nextNum = prevNum + 1;
    const receiptNumber = `KM-${year}-${String(nextNum).padStart(4, '0')}`;
    const isVerified = verifiedSnap.exists();

    if (counterSnap.exists()) {
      tx.update(counterRef, {
        lastNumber: nextNum,
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.set(counterRef, {
        lastNumber: 1,
        updatedAt: serverTimestamp(),
      });
    }

    tx.update(receiptRef, {
      status: 'confirmed',
      receiptNumber,
      sellerVerified: isVerified,
      sellerDistrict,
      confirmedAtDate: today,
      confirmedAtMs: nowMs,
      updatedAtDate: today,
      updatedAt: serverTimestamp(),
    });

    tx.set(lockRef, {
      adId: record.adId,
      receiptId: record.id,
      receiptNumber,
      sellerUid,
      confirmedAtDate: today,
      createdAt: serverTimestamp(),
    });

    if (adSnap.exists() && String(adSnap.data().ownerUid || '') === sellerUid) {
      tx.update(adRef, {
        status: 'sold',
        updatedAt: serverTimestamp(),
      });
    }

    tx.set(notifRef, {
      recipientUid: record.buyerUid,
      senderUid: sellerUid,
      type: 'approval',
      titleEn: `Deal Confirmed (${receiptNumber})`,
      titleTe: `ఒప్పందం నిర్ధారించబడింది (${receiptNumber})`,
      bodyEn: `Your deal receipt ${receiptNumber} is now ready in My Deal Receipts.`,
      bodyTe: `మీ ఒప్పంద రసీదు ${receiptNumber} నా ఒప్పంద రసీదులు విభాగంలో సిద్ధంగా ఉంది.`,
      refId: record.id,
      isRead: false,
      createdAtDate: today,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    return receiptNumber;
  });

  return generatedNumber;
}

/** Seller rejects a pending Deal Receipt request and notifies the buyer. */
export async function rejectDealReceipt(
  sellerUid: string,
  record: DealReceiptRecord,
  reason = ''
): Promise<void> {
  const today = getTodayISO();
  const nowMs = Date.now();
  const cleanReason = reason.trim().slice(0, 300);
  const notifRef = doc(
    db,
    NOTIFS_COL,
    `dr-rej-${nowMs}-${Math.random().toString(36).slice(2, 6)}`
  );

  const batch = writeBatch(db);
  batch.update(doc(db, RECEIPTS_COL, record.id), {
    status: 'rejected',
    rejectionReason: cleanReason,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.set(notifRef, {
    recipientUid: record.buyerUid,
    senderUid: sellerUid,
    type: 'approval',
    titleEn: 'Deal Receipt Rejected',
    titleTe: 'ఒప్పంద రసీదు తిరస్కరించబడింది',
    bodyEn: 'Seller rejected the receipt request.',
    bodyTe: 'విక్రేత రసీదు అభ్యర్థనను తిరస్కరించారు.',
    refId: record.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Admin cancels a confirmed receipt with a required reason and unlocks the ad if needed. */
export async function adminCancelDealReceipt(
  adminUid: string,
  record: DealReceiptRecord,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 3) {
    throw new Error('REASON_REQUIRED');
  }
  const today = getTodayISO();
  const nowMs = Date.now();

  const batch = writeBatch(db);
  batch.update(doc(db, RECEIPTS_COL, record.id), {
    status: 'cancelled',
    cancelReason: cleanReason,
    cancelledAtDate: today,
    updatedAtDate: today,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, LOCKS_COL, record.adId));

  const notifBodyEn = `Receipt ${record.receiptNumber || ''} was cancelled by Admin. Reason: ${cleanReason}`;
  const notifBodyTe = `రసీదు ${record.receiptNumber || ''} నిర్వాహకుని ద్వారా రద్దు చేయబడింది. కారణం: ${cleanReason}`;

  batch.set(doc(db, NOTIFS_COL, `dr-can-b-${nowMs}`), {
    recipientUid: record.buyerUid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: 'Deal Receipt Cancelled',
    titleTe: 'ఒప్పంద రసీదు రద్దు చేయబడింది',
    bodyEn: notifBodyEn,
    bodyTe: notifBodyTe,
    refId: record.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, NOTIFS_COL, `dr-can-s-${nowMs}`), {
    recipientUid: record.sellerUid,
    senderUid: adminUid,
    type: 'approval',
    titleEn: 'Deal Receipt Cancelled',
    titleTe: 'ఒప్పంద రసీదు రద్దు చేయబడింది',
    bodyEn: notifBodyEn,
    bodyTe: notifBodyTe,
    refId: record.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Real-time buyer + seller receipts for the current signed-in user. */
export function subscribeMyDealReceipts(
  uid: string,
  onUpdate: (data: { buying: DealReceiptRecord[]; selling: DealReceiptRecord[] }) => void
): Unsubscribe {
  let buying: DealReceiptRecord[] = [];
  let selling: DealReceiptRecord[] = [];

  const emit = () => {
    onUpdate({
      buying: [...buying].sort((a, b) => (b.requestedAtMs || 0) - (a.requestedAtMs || 0)),
      selling: [...selling].sort((a, b) => (b.requestedAtMs || 0) - (a.requestedAtMs || 0)),
    });
  };

  const qBuy = query(
    collection(db, RECEIPTS_COL),
    where('buyerUid', '==', uid),
    limit(100)
  );
  const qSell = query(
    collection(db, RECEIPTS_COL),
    where('sellerUid', '==', uid),
    limit(100)
  );

  const unsubBuy = onSnapshot(
    qBuy,
    (snap) => {
      buying = [];
      snap.forEach((docSnap) => {
        buying.push(mapDocToReceipt(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emit();
    },
    () => {
      buying = [];
      emit();
    }
  );

  const unsubSell = onSnapshot(
    qSell,
    (snap) => {
      selling = [];
      snap.forEach((docSnap) => {
        selling.push(mapDocToReceipt(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emit();
    },
    () => {
      selling = [];
      emit();
    }
  );

  return () => {
    unsubBuy();
    unsubSell();
  };
}

/** Admin-only real-time listener for all Deal Receipts across the platform. */
export function subscribeAllDealReceiptsForAdmin(
  onUpdate: (list: DealReceiptRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const qAll = query(collection(db, RECEIPTS_COL), limit(150));
  return onSnapshot(
    qAll,
    (snap) => {
      const list: DealReceiptRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(mapDocToReceipt(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => (b.requestedAtMs || 0) - (a.requestedAtMs || 0));
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}
