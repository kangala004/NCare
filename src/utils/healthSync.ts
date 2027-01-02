import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Batch,
  ConsultationCase,
  EggBookingRecord,
  IncubatorRecord,
  MoneyEntry,
  NCareStore,
  ScanHistoryRecord,
  ShopOrderRecord,
  UdharRecord,
  VaccineReminder,
  VaccineStockItem,
} from '../types';
import {
  saveUserAppState,
  saveUserBatch,
  saveUserMoneyEntry,
  saveUserProfile,
  saveUserSubDoc,
} from './userStoreSync';

export const HEALTH_KEY_TO_FIELD = {
  sv_farms_health_dashboard_records_v1: 'healthDashboardRecords',
  sv_farms_saved_home_remedies_v1: 'savedRemedyIds',
  sv_farms_saved_medicines_v1: 'savedMedicineIds',
  sv_farms_saved_diseases_v1: 'savedDiseaseIds',
  sv_farms_ph_batch_v1: 'phBatch',
  sv_farms_ph_vaccinations_v1: 'phVaccinations',
  sv_farms_health_reminders_v1: 'healthRemindersLegacy',
  svfarms_health_reminders: 'healthReminders',
  svfarms_health_reminders_seeded_v1: 'healthRemindersSeeded',
  sv_farms_health_alerts_v1: 'healthAlerts',
  sv_farms_dosage_calculations_v1: 'dosageCalculations',
  sv_farms_treatment_records_v1: 'treatmentRecordsLegacy',
  svfarms_treatment_records: 'treatmentRecords',
  svfarms_vet_bookings: 'vetBookings',
  svfarms_vet_registration: 'vetRegistration',
  svfarms_safety_checklist: 'safetyChecklist',
  kodimitra_reminder_settings_v1: 'reminderSettings',
} as const;

export type HealthStorageKey = keyof typeof HEALTH_KEY_TO_FIELD;
export type HealthDocField = (typeof HEALTH_KEY_TO_FIELD)[HealthStorageKey];

const FIELD_MAX_LIST_SIZE: Partial<Record<HealthDocField, number>> = {
  healthDashboardRecords: 300,
  savedRemedyIds: 200,
  savedMedicineIds: 200,
  savedDiseaseIds: 200,
  phVaccinations: 200,
  healthRemindersLegacy: 300,
  healthReminders: 300,
  dosageCalculations: 200,
  treatmentRecordsLegacy: 300,
  treatmentRecords: 300,
  vetBookings: 200,
};

const BOOLEAN_FIELDS = new Set<HealthDocField>(['healthRemindersSeeded']);
const MAP_FIELDS = new Set<HealthDocField>([
  'phBatch',
  'healthAlerts',
  'vetRegistration',
  'safetyChecklist',
  'reminderSettings',
]);

const LEGACY_CORE_STORE_KEYS = [
  'ncare_store',
  'ncare-store',
  'ncare_store_v1',
  'sv_farms_store',
  'sv_farms_store_v1',
  'svfarms_store',
  'sv_farms_ncare_store_v1',
];

export function isVerifiedOrPhoneAuthUser(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  if (user.phoneNumber) return true;
  return Boolean(
    user.providerData?.some(
      (p) => p.providerId === 'phone' || p.providerId === 'password'
    )
  );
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

function normalizeFieldValue(field: HealthDocField, raw: unknown): unknown | undefined {
  if (raw === null || raw === undefined) return undefined;

  if (BOOLEAN_FIELDS.has(field)) {
    if (typeof raw === 'boolean') return raw;
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
    return undefined;
  }

  if (MAP_FIELDS.has(field)) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return stripUndefined(raw);
    }
    return undefined;
  }

  const maxSize = FIELD_MAX_LIST_SIZE[field];
  if (maxSize !== undefined && Array.isArray(raw)) {
    const sliced = raw.slice(0, maxSize);
    if (
      field === 'savedRemedyIds' ||
      field === 'savedMedicineIds' ||
      field === 'savedDiseaseIds'
    ) {
      return sliced.filter((x): x is string => typeof x === 'string').slice(0, maxSize);
    }
    return stripUndefined(sliced);
  }

  return undefined;
}

function readLocalHealthRaw(): { payload: Record<string, unknown>; keys: string[] } {
  const payload: Record<string, unknown> = {};
  const keys: string[] = [];

  for (const [storageKey, field] of Object.entries(HEALTH_KEY_TO_FIELD) as Array<
    [HealthStorageKey, HealthDocField]
  >) {
    try {
      const rawStr = window.localStorage.getItem(storageKey);
      if (!rawStr) continue;
      let parsed: unknown;
      if (storageKey === 'svfarms_health_reminders_seeded_v1') {
        parsed = rawStr === '1' || rawStr === 'true';
      } else {
        parsed = JSON.parse(rawStr);
      }
      const normalized = normalizeFieldValue(field, parsed);
      if (normalized === undefined) continue;
      if (Array.isArray(normalized) && normalized.length === 0) continue;
      payload[field] = normalized;
      keys.push(storageKey);
    } catch {
      // Ignore malformed legacy local entry
    }
  }

  return { payload, keys };
}

function writeMirrorToLocal(data: DocumentData | null): void {
  if (!data) return;
  for (const [storageKey, field] of Object.entries(HEALTH_KEY_TO_FIELD) as Array<
    [HealthStorageKey, HealthDocField]
  >) {
    if (!(field in data)) continue;
    const val = data[field];
    try {
      if (storageKey === 'svfarms_health_reminders_seeded_v1') {
        window.localStorage.setItem(storageKey, val ? '1' : '0');
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(val));
      }
      lastSyncedJson[field] = JSON.stringify(val);
    } catch {
      // ignore local mirror quota error
    }
  }
  window.dispatchEvent(new Event('svfarms-reminders-updated'));
  window.dispatchEvent(new Event('svfarms-health-synced'));
}

// Track last known cloud values so screen-mount useEffects never cause pointless writes
const lastSyncedJson: Partial<Record<HealthDocField, string>> = {};
let pendingPatch: Record<string, unknown> = {};
let flushTimer: number | null = null;
let healthHydratedForUid: string | null = null;

export function resetHealthSyncSession(): void {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  pendingPatch = {};
  healthHydratedForUid = null;
  for (const k of Object.keys(lastSyncedJson) as HealthDocField[]) {
    delete lastSyncedJson[k];
  }
}

export function clearLocalHealthMirror(): void {
  resetHealthSyncSession();
  try {
    for (const storageKey of Object.keys(HEALTH_KEY_TO_FIELD)) {
      window.localStorage.removeItem(storageKey);
    }
    window.dispatchEvent(new Event('svfarms-reminders-updated'));
    window.dispatchEvent(new Event('svfarms-health-synced'));
  } catch {
    // ignore storage errors
  }
}

async function flushPendingHealthPatch(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedOrPhoneAuthUser(user)) {
    pendingPatch = {};
    return;
  }
  const entries = Object.entries(pendingPatch);
  if (entries.length === 0) return;
  const patchToSend = { ...pendingPatch };
  pendingPatch = {};

  const uid = user.uid;
  const path = `users/${uid}/state/health`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'state', 'health'),
      {
        ...patchToSend,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    for (const [k, v] of entries) {
      lastSyncedJson[k as HealthDocField] = JSON.stringify(v);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Saves a Poultry Health key strictly to Firestore under users/{uid}/state/health
 * (with debounced batching >= 1s) ONLY when signed in with verified/Phone-OTP Auth.
 * Also keeps localStorage mirror updated so all 10 Poultry Health screens stay in sync.
 */
export function persistHealthKey(storageKey: HealthStorageKey, value: unknown): boolean {
  const user = auth.currentUser;
  if (!user || !isVerifiedOrPhoneAuthUser(user)) {
    window.dispatchEvent(new Event('svfarms-auth-required'));
    return false;
  }

  const field = HEALTH_KEY_TO_FIELD[storageKey];
  const normalized = normalizeFieldValue(field, value);

  try {
    if (storageKey === 'svfarms_health_reminders_seeded_v1') {
      window.localStorage.setItem(storageKey, normalized ? '1' : '0');
    } else if (normalized !== undefined) {
      window.localStorage.setItem(storageKey, JSON.stringify(normalized));
    }
  } catch {
    // ignore local mirror error
  }

  // Do not trigger echo writes before initial Firestore hydration completes or on identical values
  if (normalized === undefined) return true;
  if (healthHydratedForUid !== user.uid) return true;

  const serialized = JSON.stringify(normalized);
  if (lastSyncedJson[field] === serialized) return true;

  pendingPatch[field] = normalized;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushPendingHealthPatch();
  }, 1000);

  return true;
}

export function removeHealthKey(storageKey: HealthStorageKey): boolean {
  const user = auth.currentUser;
  if (!user || !isVerifiedOrPhoneAuthUser(user)) {
    return false;
  }
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // ignore
  }
  const field = HEALTH_KEY_TO_FIELD[storageKey];
  if (MAP_FIELDS.has(field)) {
    pendingPatch[field] = {};
    lastSyncedJson[field] = '{}';
    if (flushTimer !== null) window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      void flushPendingHealthPatch();
    }, 1000);
  }
  return true;
}

export function subscribeHealthState(
  uid: string,
  onSynced?: (hasData: boolean) => void
): () => void {
  const path = `users/${uid}/state/health`;
  return onSnapshot(
    doc(db, 'users', uid, 'state', 'health'),
    (snap) => {
      healthHydratedForUid = uid;
      if (snap.exists()) {
        writeMirrorToLocal(snap.data());
        onSynced?.(true);
      } else {
        onSynced?.(false);
      }
    },
    (err) => {
      healthHydratedForUid = uid;
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // logged
      }
    }
  );
}

function readLegacyCoreStore(): Partial<NCareStore> | null {
  for (const key of LEGACY_CORE_STORE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<NCareStore>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    } catch {
      // ignore invalid legacy JSON
    }
  }
  return null;
}

/**
 * Runs once per Firebase Auth UID on first login.
 * Migrates any existing localStorage data (legacy core store + all Poultry Health records)
 * into Firestore under users/{uid}/... and writes a create-only sentinel document.
 */
export async function migrateLocalDataToFirestoreOnce(
  uid: string,
  user: User
): Promise<{ migrated: boolean; migratedCount: number }> {
  if (!isVerifiedOrPhoneAuthUser(user) || user.uid !== uid) {
    return { migrated: false, migratedCount: 0 };
  }

  const sentinelRef = doc(db, 'users', uid, 'state', 'migration');
  const sentinelPath = `users/${uid}/state/migration`;

  try {
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists()) {
      return { migrated: false, migratedCount: 0 };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, sentinelPath);
  }

  let migratedCount = 0;
  const migratedKeys: string[] = [];

  // 1. Migrate legacy core NCareStore if present in localStorage
  const legacyStore = readLegacyCoreStore();
  if (legacyStore) {
    const batches = Array.isArray(legacyStore.batches) ? (legacyStore.batches as Batch[]) : [];
    for (const batch of batches.slice(0, 100)) {
      if (batch?.id) {
        await saveUserBatch(uid, batch);
        migratedCount++;
      }
    }
    if (batches.length > 0) migratedKeys.push('batches');

    const moneyEntries = Array.isArray(legacyStore.moneyEntries)
      ? (legacyStore.moneyEntries as MoneyEntry[])
      : [];
    for (const entry of moneyEntries.slice(0, 300)) {
      if (entry?.id) {
        await saveUserMoneyEntry(uid, entry);
        migratedCount++;
      }
    }
    if (moneyEntries.length > 0) migratedKeys.push('moneyEntries');

    const subCollections: Array<{
      key: keyof NCareStore;
      sub:
        | 'incubatorRecords'
        | 'eggBookings'
        | 'udharRecords'
        | 'shopOrders'
        | 'vaccineReminders'
        | 'vaccineStock'
        | 'scanHistory'
        | 'consultations';
      max: number;
    }> = [
      { key: 'incubatorRecords', sub: 'incubatorRecords', max: 100 },
      { key: 'eggBookings', sub: 'eggBookings', max: 100 },
      { key: 'udharRecords', sub: 'udharRecords', max: 150 },
      { key: 'shopOrders', sub: 'shopOrders', max: 100 },
      { key: 'vaccineReminders', sub: 'vaccineReminders', max: 150 },
      { key: 'vaccineStock', sub: 'vaccineStock', max: 100 },
      { key: 'scanHistory', sub: 'scanHistory', max: 30 },
      { key: 'consultations', sub: 'consultations', max: 60 },
    ];

    for (const { key, sub, max } of subCollections) {
      const items = legacyStore[key];
      if (!Array.isArray(items) || items.length === 0) continue;
      for (const item of items.slice(0, max)) {
        const rec = item as
          | IncubatorRecord
          | EggBookingRecord
          | UdharRecord
          | ShopOrderRecord
          | VaccineReminder
          | VaccineStockItem
          | ScanHistoryRecord
          | ConsultationCase;
        if (rec?.id) {
          await saveUserSubDoc(uid, sub, rec);
          migratedCount++;
        }
      }
      migratedKeys.push(sub);
    }

    const hasAppState =
      legacyStore.dailyTasks ||
      (legacyStore.eggRecords && Object.keys(legacyStore.eggRecords).length > 0) ||
      (legacyStore.eggBreakdowns && Object.keys(legacyStore.eggBreakdowns).length > 0) ||
      legacyStore.feedStock ||
      (Array.isArray(legacyStore.equipmentItems) && legacyStore.equipmentItems.length > 0) ||
      legacyStore.biosecurityChecklist ||
      (Array.isArray(legacyStore.predatorLogs) && legacyStore.predatorLogs.length > 0);

    if (hasAppState && legacyStore.dailyTasks) {
      await saveUserAppState(uid, {
        dailyTasks: legacyStore.dailyTasks,
        eggRecords: legacyStore.eggRecords || {},
        eggBreakdowns: legacyStore.eggBreakdowns || {},
        feedStock: legacyStore.feedStock,
        savedAdIds: legacyStore.savedAdIds,
        reportedAdIds: legacyStore.reportedAdIds,
        equipmentItems: legacyStore.equipmentItems,
        biosecurityChecklist: legacyStore.biosecurityChecklist,
        predatorLogs: legacyStore.predatorLogs,
      });
      migratedCount++;
      migratedKeys.push('state/app');
    }

    if (legacyStore.settings) {
      await saveUserProfile(uid, legacyStore.farmerProfile, legacyStore.settings, {
        bookingWhatsAppNumber: legacyStore.bookingWhatsAppNumber,
        isPremium: legacyStore.isPremium,
      });
      migratedKeys.push('private/profile');
    }
  }

  // 2. Migrate all Poultry Health localStorage records to users/{uid}/state/health
  const { payload: healthPayload, keys: healthKeys } = readLocalHealthRaw();
  if (Object.keys(healthPayload).length > 0) {
    const healthPath = `users/${uid}/state/health`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'state', 'health'),
        {
          ...healthPayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      for (const [k, v] of Object.entries(healthPayload)) {
        lastSyncedJson[k as HealthDocField] = JSON.stringify(v);
      }
      migratedCount += healthKeys.length;
      migratedKeys.push('state/health');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, healthPath);
    }
  }

  // 3. Write create-once migration sentinel
  try {
    await setDoc(sentinelRef, {
      version: 1,
      migratedCount: Math.min(10000, migratedCount),
      migratedKeys: migratedKeys.slice(0, 50),
      migratedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, sentinelPath);
  }

  return { migrated: migratedCount > 0, migratedCount };
}
