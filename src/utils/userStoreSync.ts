import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_LANGUAGE } from '../i18n/translations';
import type {
  Batch,
  BiosecurityState,
  ConsultationCase,
  ConsultationMessage,
  DailyTaskState,
  EggBookingRecord,
  EggBreakdown,
  EquipmentItem,
  FarmerProfile,
  FeedStockState,
  IncubatorRecord,
  Language,
  MoneyEntry,
  NCareSettings,
  NCareStore,
  PredatorLossLog,
  ScanHistoryRecord,
  ShopOrderRecord,
  UdharRecord,
  VaccineReminder,
  VaccineStockItem,
} from '../types';
import { getTodayISO } from './storage';

export function createEmptyNCareStore(language: Language = DEFAULT_LANGUAGE): NCareStore {
  return {
    batches: [],
    eggRecords: {},
    eggBreakdowns: {},
    incubatorRecords: [],
    eggBookings: [],
    udharRecords: [],
    shopOrders: [],
    vaccineReminders: [],
    vaccineStock: [],
    consultations: [],
    moneyEntries: [],
    scanHistory: [],
    marketAds: [],
    savedAdIds: [],
    reportedAdIds: [],
    isPremium: false,
    bookingWhatsAppNumber: '',
    dailyTasks: {
      date: getTodayISO(),
      feedDone: false,
      waterDone: false,
      eggsDone: false,
      cleanDone: false,
    },
    equipmentItems: [],
    predatorLogs: [],
    settings: {
      language,
      feedPricePerKg: 38,
      eggPriceEach: 8,
      farmName: '',
      farmLocation: '',
      morningRemindTime: '08:00',
      eveningRemindTime: '18:00',
    },
  };
}

function cleanDocId(raw: string): string {
  const s = String(raw || '').replace(/[^a-zA-Z0-9_\-:]/g, '_').slice(0, 120);
  return s || `id_${Date.now()}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function saveUserProfile(
  uid: string,
  profile: FarmerProfile | undefined,
  settings: NCareSettings,
  extra?: {
    bookingWhatsAppNumber?: string;
    isPremium?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    const payload: Record<string, unknown> = {
      name: String(profile?.name || 'Farmer').trim().slice(0, 80) || 'Farmer',
      mobile: String(profile?.mobile || '').trim().slice(0, 15),
      village: String(profile?.village || '').trim().slice(0, 100),
      language: settings.language === 'en' ? 'en' : 'te',
      feedPricePerKg: Math.max(0, Math.min(10000, Number(settings.feedPricePerKg) || 0)),
      eggPriceEach: Math.max(0, Math.min(10000, Number(settings.eggPriceEach) || 0)),
      layingHensCount: Math.max(0, Math.min(100000, Math.round(Number(settings.layingHensCount) || 0))),
      bookingWhatsAppNumber: String(extra?.bookingWhatsAppNumber ?? '').trim().slice(0, 20),
      isPremium: Boolean(extra?.isPremium),
      verifiedAt: String(profile?.verifiedAt || '').slice(0, 40),
      farmName: String(settings.farmName || '').trim().slice(0, 100),
      farmLocation: String(settings.farmLocation || '').trim().slice(0, 120),
      morningRemindTime: String(settings.morningRemindTime || '08:00').trim().slice(0, 10),
      eveningRemindTime: String(settings.eveningRemindTime || '18:00').trim().slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    const emailClean = String(profile?.email || '').trim().slice(0, 120);
    if (emailClean) {
      payload.email = emailClean;
    }
    await setDoc(doc(db, 'users', uid, 'private', 'profile'), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface CloudUserPlanRecord {
  planKey: 'free-trial' | 'monthly' | 'yearly';
  planLabel: string;
  startDateISO: string;
  expiryDateISO: string;
  totalDays: number;
  activatedByAdmin?: boolean;
  userType?: 'owner' | 'vet' | 'shop' | 'buyer';
  shopTier?: 'village' | 'town' | 'district';
  paymentId?: string;
  orderId?: string;
  amountPaid?: number;
  featuredAdded?: boolean;
}

export async function saveUserPlan(uid: string, plan: CloudUserPlanRecord): Promise<void> {
  const path = `users/${uid}/private/plan`;
  try {
    const payload: Record<string, unknown> = {
      planKey:
        plan.planKey === 'monthly' || plan.planKey === 'yearly'
          ? plan.planKey
          : 'free-trial',
      planLabel: String(plan.planLabel || 'Free Trial').trim().slice(0, 80) || 'Free Trial',
      startDateISO: /^\d{4}-\d{2}-\d{2}$/.test(plan.startDateISO)
        ? plan.startDateISO
        : getTodayISO(),
      expiryDateISO: /^\d{4}-\d{2}-\d{2}$/.test(plan.expiryDateISO)
        ? plan.expiryDateISO
        : getTodayISO(),
      totalDays: Math.max(1, Math.min(1000, Math.round(Number(plan.totalDays) || 30))),
      activatedByAdmin: Boolean(plan.activatedByAdmin),
      featuredAdded: Boolean(plan.featuredAdded),
      updatedAt: serverTimestamp(),
    };
    if (
      plan.userType === 'owner' ||
      plan.userType === 'vet' ||
      plan.userType === 'shop' ||
      plan.userType === 'buyer'
    ) {
      payload.userType = plan.userType;
    }
    if (
      plan.shopTier === 'village' ||
      plan.shopTier === 'town' ||
      plan.shopTier === 'district'
    ) {
      payload.shopTier = plan.shopTier;
    }
    const cleanPaymentId = String(plan.paymentId || '').trim().slice(0, 80);
    if (cleanPaymentId) payload.paymentId = cleanPaymentId;
    const cleanOrderId = String(plan.orderId || '').trim().slice(0, 80);
    if (cleanOrderId) payload.orderId = cleanOrderId;
    if (typeof plan.amountPaid === 'number' && Number.isFinite(plan.amountPaid)) {
      payload.amountPaid = Math.max(0, Math.min(1000000, Math.round(plan.amountPaid)));
    }
    await setDoc(doc(db, 'users', uid, 'private', 'plan'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserPlan(
  uid: string,
  onPlan: (plan: CloudUserPlanRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/private/plan`;
  const ref = doc(db, 'users', uid, 'private', 'plan');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onPlan(null);
        return;
      }
      const data = snap.data() as Partial<CloudUserPlanRecord>;
      const planKey: 'free-trial' | 'monthly' | 'yearly' =
        data.planKey === 'monthly' || data.planKey === 'yearly'
          ? data.planKey
          : 'free-trial';
      onPlan({
        planKey,
        planLabel: String(data.planLabel || 'Free Trial'),
        startDateISO: String(data.startDateISO || getTodayISO()),
        expiryDateISO: String(data.expiryDateISO || getTodayISO()),
        totalDays: Math.max(1, Number(data.totalDays) || (planKey === 'yearly' ? 365 : 30)),
        activatedByAdmin: Boolean(data.activatedByAdmin),
        userType:
          data.userType === 'owner' ||
          data.userType === 'vet' ||
          data.userType === 'shop' ||
          data.userType === 'buyer'
            ? data.userType
            : undefined,
        shopTier:
          data.shopTier === 'village' ||
          data.shopTier === 'town' ||
          data.shopTier === 'district'
            ? data.shopTier
            : undefined,
        paymentId: typeof data.paymentId === 'string' ? data.paymentId : undefined,
        orderId: typeof data.orderId === 'string' ? data.orderId : undefined,
        amountPaid: typeof data.amountPaid === 'number' ? data.amountPaid : undefined,
        featuredAdded: Boolean(data.featuredAdded),
      });
    },
    (err) => {
      console.error('subscribeUserPlan error:', path, err);
      onError?.(err);
    }
  );
}

export async function saveUserAppState(
  uid: string,
  state: {
    dailyTasks: DailyTaskState;
    eggRecords: Record<string, number>;
    eggBreakdowns?: Record<string, EggBreakdown>;
    feedStock?: FeedStockState;
    savedAdIds?: string[];
    reportedAdIds?: string[];
    equipmentItems?: EquipmentItem[];
    biosecurityChecklist?: BiosecurityState;
    predatorLogs?: PredatorLossLog[];
  }
): Promise<void> {
  const path = `users/${uid}/state/app`;
  try {
    const payload: Record<string, unknown> = {
      dailyTasks: stripUndefined(state.dailyTasks),
      eggRecords: state.eggRecords || {},
      eggBreakdowns: state.eggBreakdowns || {},
      savedAdIds: (state.savedAdIds || []).slice(0, 200),
      reportedAdIds: (state.reportedAdIds || []).slice(0, 200),
      equipmentItems: stripUndefined((state.equipmentItems || []).slice(0, 100)),
      predatorLogs: stripUndefined((state.predatorLogs || []).slice(0, 200)),
      updatedAt: serverTimestamp(),
    };
    if (state.feedStock) {
      payload.feedStock = stripUndefined(state.feedStock);
    }
    if (state.biosecurityChecklist) {
      payload.biosecurityChecklist = stripUndefined(state.biosecurityChecklist);
    }
    await setDoc(doc(db, 'users', uid, 'state', 'app'), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveUserBatch(uid: string, batch: Batch): Promise<void> {
  const id = cleanDocId(batch.id);
  const path = `users/${uid}/batches/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'batches', id), {
      ...stripUndefined(batch),
      id,
      name: String(batch.name || 'Batch').trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserBatch(uid: string, batchId: string): Promise<void> {
  const id = cleanDocId(batchId);
  const path = `users/${uid}/batches/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'batches', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveUserMoneyEntry(uid: string, entry: MoneyEntry): Promise<void> {
  const id = cleanDocId(entry.id);
  const path = `users/${uid}/moneyEntries/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      date: entry.date,
      type: entry.type,
      category: String(entry.category || 'other').slice(0, 40),
      amount: Math.max(0, Number(entry.amount) || 0),
      note: String(entry.note || '').slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (entry.batchId) {
      payload.batchId = String(entry.batchId).slice(0, 128);
    }
    if (entry.batchName) {
      payload.batchName = String(entry.batchName).slice(0, 80);
    }
    await setDoc(doc(db, 'users', uid, 'moneyEntries', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserMoneyEntry(uid: string, entryId: string): Promise<void> {
  const id = cleanDocId(entryId);
  const path = `users/${uid}/moneyEntries/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'moneyEntries', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveUserSubDoc<T extends { id: string }>(
  uid: string,
  subcollection:
    | 'incubatorRecords'
    | 'eggBookings'
    | 'udharRecords'
    | 'shopOrders'
    | 'vaccineReminders'
    | 'vaccineStock'
    | 'scanHistory'
    | 'consultations',
  item: T
): Promise<void> {
  const id = cleanDocId(item.id);
  const path = `users/${uid}/${subcollection}/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, subcollection, id), {
      ...stripUndefined(item),
      id,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserSubDoc(
  uid: string,
  subcollection:
    | 'incubatorRecords'
    | 'eggBookings'
    | 'udharRecords'
    | 'shopOrders'
    | 'vaccineReminders'
    | 'vaccineStock'
    | 'scanHistory'
    | 'consultations',
  itemId: string
): Promise<void> {
  const id = cleanDocId(itemId);
  const path = `users/${uid}/${subcollection}/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, subcollection, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveConsultationMessage(
  uid: string,
  consultId: string,
  msg: ConsultationMessage
): Promise<void> {
  const cId = cleanDocId(consultId);
  const mId = cleanDocId(msg.id);
  const path = `users/${uid}/consultations/${cId}/messages/${mId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'consultations', cId, 'messages', mId), {
      id: mId,
      senderRole: msg.senderRole === 'vet' ? 'vet' : 'farmer',
      senderName: String(msg.senderName || 'Farmer').trim().slice(0, 60),
      text: String(msg.text || '').trim().slice(0, 800),
      createdAtDate: msg.createdAtDate,
      createdAtMs: Number(msg.createdAtMs) || Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeConsultationMessages(
  uid: string,
  consultId: string,
  onMessages: (items: ConsultationMessage[]) => void
): () => void {
  const cId = cleanDocId(consultId);
  const path = `users/${uid}/consultations/${cId}/messages`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'consultations', cId, 'messages'), limit(150)),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ConsultationMessage);
      list.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
      onMessages(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // logged
      }
    }
  );
}

export interface UserStoreCallbacks {
  onProfile: (data: DocumentData | null) => void;
  onAppState: (data: DocumentData | null) => void;
  onBatches: (items: Batch[]) => void;
  onMoneyEntries: (items: MoneyEntry[]) => void;
  onIncubator: (items: IncubatorRecord[]) => void;
  onBookings: (items: EggBookingRecord[]) => void;
  onUdhar: (items: UdharRecord[]) => void;
  onOrders: (items: ShopOrderRecord[]) => void;
  onReminders: (items: VaccineReminder[]) => void;
  onVaccineStock: (items: VaccineStockItem[]) => void;
  onScans: (items: ScanHistoryRecord[]) => void;
  onConsultations?: (items: ConsultationCase[]) => void;
  onError?: (err: unknown) => void;
}

export function subscribeUserStore(uid: string, cb: UserStoreCallbacks): () => void {
  const unsubs: Array<() => void> = [];
  const logErr = (path: string, err: unknown) => {
    cb.onError?.(err);
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch {
      // logged by handleFirestoreError
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'private', 'profile'),
      (snap) => cb.onProfile(snap.exists() ? snap.data() : null),
      (err) => logErr(`users/${uid}/private/profile`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'state', 'app'),
      (snap) => cb.onAppState(snap.exists() ? snap.data() : null),
      (err) => logErr(`users/${uid}/state/app`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'batches'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Batch);
        list.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
        cb.onBatches(list);
      },
      (err) => logErr(`users/${uid}/batches`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'moneyEntries'), limit(300)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MoneyEntry);
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        cb.onMoneyEntries(list);
      },
      (err) => logErr(`users/${uid}/moneyEntries`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'incubatorRecords'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as IncubatorRecord);
        list.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
        cb.onIncubator(list);
      },
      (err) => logErr(`users/${uid}/incubatorRecords`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'eggBookings'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as EggBookingRecord);
        list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        cb.onBookings(list);
      },
      (err) => logErr(`users/${uid}/eggBookings`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'udharRecords'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UdharRecord);
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        cb.onUdhar(list);
      },
      (err) => logErr(`users/${uid}/udharRecords`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'shopOrders'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ShopOrderRecord);
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        cb.onOrders(list);
      },
      (err) => logErr(`users/${uid}/shopOrders`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'vaccineReminders'), limit(150)),
      (snap) => {
        cb.onReminders(snap.docs.map((d) => d.data() as VaccineReminder));
      },
      (err) => logErr(`users/${uid}/vaccineReminders`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'vaccineStock'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as VaccineStockItem);
        list.sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
        cb.onVaccineStock(list);
      },
      (err) => logErr(`users/${uid}/vaccineStock`, err)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'scanHistory'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ScanHistoryRecord);
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        cb.onScans(list);
      },
      (err) => logErr(`users/${uid}/scanHistory`, err)
    )
  );

  if (cb.onConsultations) {
    const onConsultations = cb.onConsultations;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'consultations'), limit(60)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ConsultationCase);
          list.sort((a, b) => (b.updatedAtDate || b.createdAt || '').localeCompare(a.updatedAtDate || a.createdAt || ''));
          onConsultations(list);
        },
        (err) => logErr(`users/${uid}/consultations`, err)
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}
