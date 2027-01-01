import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayISO } from './storage';

export type ManagedPlanId =
  | 'owner_monthly'
  | 'owner_yearly'
  | 'vet_monthly'
  | 'vet_yearly'
  | 'shop_village'
  | 'shop_town'
  | 'shop_district';

export type PlanRefundStatus = 'none' | 'Refund Pending' | 'Refunded';

export interface ManagedPlanSetting {
  enabled: boolean;
  priceRs: number;
}

export interface UpgradeFeatureConfig {
  upgradesEnabled: boolean;
  trialDays: number;
  featuredEnabled: boolean;
  featuredPriceRs: number;
  bannerNoteTe: string;
  bannerNoteEn: string;
  plans: Record<ManagedPlanId, ManagedPlanSetting>;
  updatedAtDate?: string;
}

export const DEFAULT_UPGRADE_CONFIG: UpgradeFeatureConfig = {
  upgradesEnabled: true,
  trialDays: 90,
  featuredEnabled: true,
  featuredPriceRs: 99,
  bannerNoteTe: '',
  bannerNoteEn: '',
  plans: {
    owner_monthly: { enabled: true, priceRs: 299 },
    owner_yearly: { enabled: true, priceRs: 2999 },
    vet_monthly: { enabled: true, priceRs: 499 },
    vet_yearly: { enabled: true, priceRs: 4999 },
    shop_village: { enabled: true, priceRs: 299 },
    shop_town: { enabled: true, priceRs: 499 },
    shop_district: { enabled: true, priceRs: 999 },
  },
};

export interface PlanPaymentRecord {
  paymentId: string;
  orderId: string;
  userId: string;
  userName: string;
  userMobile: string;
  userType: 'owner' | 'vet' | 'shop' | 'buyer';
  planId: string;
  planLabel: string;
  amountRs: number;
  featuredAdded: boolean;
  refundStatus: PlanRefundStatus;
  refundDate?: string;
  refundNote?: string;
  createdAtDate: string;
  createdAtMs: number;
}

function clampPrice(val: unknown, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1 || n > 100000) return fallback;
  return n;
}

function normalizeConfig(data: DocumentData | undefined): UpgradeFeatureConfig {
  if (!data) return DEFAULT_UPGRADE_CONFIG;
  const rawPlans = (data.plans && typeof data.plans === 'object' ? data.plans : {}) as Record<
    string,
    Partial<ManagedPlanSetting>
  >;

  const mergedPlans = { ...DEFAULT_UPGRADE_CONFIG.plans };
  (Object.keys(DEFAULT_UPGRADE_CONFIG.plans) as ManagedPlanId[]).forEach((key) => {
    const def = DEFAULT_UPGRADE_CONFIG.plans[key];
    const incoming = rawPlans[key];
    mergedPlans[key] = {
      enabled: typeof incoming?.enabled === 'boolean' ? incoming.enabled : def.enabled,
      priceRs: clampPrice(incoming?.priceRs, def.priceRs),
    };
  });

  const rawTrial = Math.round(Number(data.trialDays));
  const trialDays =
    Number.isFinite(rawTrial) && rawTrial >= 0 && rawTrial <= 365
      ? rawTrial
      : DEFAULT_UPGRADE_CONFIG.trialDays;

  return {
    upgradesEnabled:
      typeof data.upgradesEnabled === 'boolean'
        ? data.upgradesEnabled
        : DEFAULT_UPGRADE_CONFIG.upgradesEnabled,
    trialDays,
    featuredEnabled:
      typeof data.featuredEnabled === 'boolean'
        ? data.featuredEnabled
        : DEFAULT_UPGRADE_CONFIG.featuredEnabled,
    featuredPriceRs: clampPrice(data.featuredPriceRs, DEFAULT_UPGRADE_CONFIG.featuredPriceRs),
    bannerNoteTe: String(data.bannerNoteTe || '').trim().slice(0, 180),
    bannerNoteEn: String(data.bannerNoteEn || '').trim().slice(0, 180),
    plans: mergedPlans,
    updatedAtDate: typeof data.updatedAtDate === 'string' ? data.updatedAtDate : undefined,
  };
}

export function subscribeUpgradeConfig(
  onUpdate: (cfg: UpgradeFeatureConfig) => void
): () => void {
  const ref = doc(db, 'appConfig', 'upgrade');
  return onSnapshot(
    ref,
    (snap) => {
      onUpdate(snap.exists() ? normalizeConfig(snap.data()) : DEFAULT_UPGRADE_CONFIG);
    },
    () => {
      onUpdate(DEFAULT_UPGRADE_CONFIG);
    }
  );
}

export async function saveUpgradeConfig(
  adminUid: string,
  config: UpgradeFeatureConfig
): Promise<void> {
  const path = 'appConfig/upgrade';
  try {
    const clean = normalizeConfig(config);
    await setDoc(doc(db, 'appConfig', 'upgrade'), {
      upgradesEnabled: clean.upgradesEnabled,
      trialDays: clean.trialDays,
      featuredEnabled: clean.featuredEnabled,
      featuredPriceRs: clean.featuredPriceRs,
      bannerNoteTe: clean.bannerNoteTe,
      bannerNoteEn: clean.bannerNoteEn,
      plans: clean.plans,
      updatedByUid: adminUid,
      updatedAtDate: getTodayISO(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordPlanPayment(
  userId: string,
  params: {
    paymentId: string;
    orderId: string;
    userName: string;
    userMobile: string;
    userType: 'owner' | 'vet' | 'shop' | 'buyer';
    planId: string;
    planLabel: string;
    amountRs: number;
    featuredAdded: boolean;
  }
): Promise<void> {
  const safeId = String(params.paymentId || '').trim();
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) return;
  const path = `planPayments/${safeId}`;
  try {
    await setDoc(doc(db, 'planPayments', safeId), {
      paymentId: safeId,
      orderId: String(params.orderId || '').slice(0, 128),
      userId,
      userName: String(params.userName || 'User').trim().slice(0, 80),
      userMobile: String(params.userMobile || '').replace(/\D/g, '').slice(-10),
      userType: params.userType,
      planId: String(params.planId || '').slice(0, 60),
      planLabel: String(params.planLabel || '').slice(0, 80),
      amountRs: Math.max(1, Math.round(Number(params.amountRs) || 0)),
      featuredAdded: Boolean(params.featuredAdded),
      refundStatus: 'none',
      createdAtDate: getTodayISO(),
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function mapDocToPlanPayment(id: string, d: DocumentData): PlanPaymentRecord {
  const refundStatus: PlanRefundStatus =
    d.refundStatus === 'Refund Pending' || d.refundStatus === 'Refunded'
      ? d.refundStatus
      : 'none';
  return {
    paymentId: String(d.paymentId || id),
    orderId: String(d.orderId || ''),
    userId: String(d.userId || ''),
    userName: String(d.userName || 'User'),
    userMobile: String(d.userMobile || ''),
    userType:
      d.userType === 'vet' || d.userType === 'shop' || d.userType === 'buyer'
        ? d.userType
        : 'owner',
    planId: String(d.planId || ''),
    planLabel: String(d.planLabel || d.planId || 'Plan'),
    amountRs: Math.max(0, Math.round(Number(d.amountRs) || 0)),
    featuredAdded: Boolean(d.featuredAdded),
    refundStatus,
    refundDate: typeof d.refundDate === 'string' ? d.refundDate : undefined,
    refundNote: typeof d.refundNote === 'string' ? d.refundNote : undefined,
    createdAtDate: typeof d.createdAtDate === 'string' ? d.createdAtDate : getTodayISO(),
    createdAtMs: Number(d.createdAtMs) || 0,
  };
}

export function subscribeAllPlanPaymentsForAdmin(
  onUpdate: (items: PlanPaymentRecord[]) => void,
  onError?: () => void
): () => void {
  const q = query(collection(db, 'planPayments'), orderBy('createdAtMs', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((docSnap) => mapDocToPlanPayment(docSnap.id, docSnap.data())));
    },
    () => {
      onError?.();
    }
  );
}

export async function adminUpdatePlanRefundStatus(
  paymentId: string,
  refundStatus: PlanRefundStatus,
  refundNote = ''
): Promise<void> {
  const path = `planPayments/${paymentId}`;
  try {
    await updateDoc(doc(db, 'planPayments', paymentId), {
      refundStatus,
      refundDate: refundStatus === 'Refunded' ? getTodayISO() : '',
      refundNote: refundNote.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
