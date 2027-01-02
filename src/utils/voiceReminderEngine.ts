import type { Language } from '../types';
import { auth } from '../firebase';
import { isVerifiedOrPhoneAuthUser, persistHealthKey } from './healthSync';

export const SHARED_REMINDERS_KEY = 'svfarms_health_reminders';
export const SEEDED_FLAG_KEY = 'svfarms_health_reminders_seeded_v1';
export const REMINDER_SETTINGS_KEY = 'kodimitra_reminder_settings_v1';
export const HEALTH_ALERTS_KEY = 'sv_farms_health_alerts_v1';

const IDB_NAME = 'kodimitra-reminders-db';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

function openReminderDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  try {
    const db = await openReminderDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IDB errors
  }
}

async function idbRead<T>(key: string): Promise<T | undefined> {
  try {
    const db = await openReminderDB();
    return await new Promise<T | undefined>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    });
  } catch {
    return undefined;
  }
}

export async function syncRemindersToIndexedDB(
  reminders?: HealthReminder[],
  settings?: ReminderSettings,
  language?: Language
): Promise<void> {
  const tasks: Array<Promise<void>> = [];
  tasks.push(idbPut('reminders', reminders ?? loadStoredReminders()));
  tasks.push(idbPut('settings', settings ?? loadReminderSettings()));
  if (language) tasks.push(idbPut('language', language));
  await Promise.all(tasks);

  // Best-effort register periodicSync on supported Chromium/Android PWAs
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const ps = (reg as (ServiceWorkerRegistration & {
        periodicSync?: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
      }) | undefined)?.periodicSync;
      if (ps && typeof ps.register === 'function') {
        await ps.register('kodimitra-reminder-check', { minInterval: 60 * 1000 }).catch(() => undefined);
      }
    }
  } catch {
    // ignore unsupported browsers
  }
}

export async function drainPendingSwActions(): Promise<number> {
  const pending = await idbRead<Array<{ action: string; reminderId: string; atMs: number }>>(
    'pendingActions'
  );
  if (!Array.isArray(pending) || pending.length === 0) return 0;

  let current = loadStoredReminders();
  let applied = 0;
  for (const item of pending) {
    if (!item?.reminderId) continue;
    if (item.action === 'done') {
      current = applyMarkReminderDone(current, item.reminderId);
      applied++;
    } else if (item.action === 'snooze30') {
      const snoozeMs = Math.max(Date.now() + 60_000, (item.atMs || Date.now()) + 30 * 60_000);
      current = current.map((r) =>
        r.id === item.reminderId
          ? {
              ...r,
              done: false,
              missed: false,
              snoozedUntilMs: snoozeMs,
              textNotifiedForTargetMs: undefined,
              textNotifiedAtMs: undefined,
              voiceAttempts: 0,
              voiceTargetMs: snoozeMs,
              lastVoiceAtMs: undefined,
            }
          : r
      );
      applied++;
    }
  }
  await idbPut('pendingActions', []);
  if (applied > 0) {
    saveStoredReminders(current, Boolean(auth.currentUser && isVerifiedOrPhoneAuthUser(auth.currentUser)));
  }
  return applied;
}

export type ReminderType =
  | 'vaccination'
  | 'medicine'
  | 'feed'
  | 'egg-check'
  | 'vet-visit'
  | 'deworming'
  | 'shed-cleaning'
  | 'water-tank'
  | 'litter-change'
  | 'custom';

export type RepeatOption =
  | 'once'
  | 'daily'
  | 'weekly'
  | 'every-15-days'
  | 'monthly'
  | 'every-3-months';

export type NotifyBeforeOption = 'same-time' | '1-hour' | '1-day';

export interface HealthReminder {
  id: string;
  type: ReminderType;
  titleEn: string;
  titleTe?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  repeat: RepeatOption;
  batchName: string;
  notes?: string;
  notifyBefore: NotifyBeforeOption;
  done: boolean;
  doneDate?: string;
  doneAtMs?: number;
  isSample?: boolean;
  sourceRef?: string;
  // Voice & Text reminder scheduling state
  voiceEnabled?: boolean; // default true
  textEnabled?: boolean; // default true
  snoozedUntilMs?: number;
  textNotifiedForTargetMs?: number;
  textNotifiedAtMs?: number;
  voiceAttempts?: number; // 0..3 max per occurrence
  voiceTargetMs?: number; // occurrence timestamp voiceAttempts tracks
  lastVoiceAtMs?: number;
  missed?: boolean;
}

export interface ReminderSettings {
  voiceEnabled: boolean;
  textEnabled: boolean;
  repeatVoiceEnabled: boolean;
  voiceVolume: number; // 0..100
  quietHoursEnabled: boolean;
  quietStart: string; // HH:MM e.g. "22:00"
  quietEnd: string; // HH:MM e.g. "06:00"
  permissionPrompted?: boolean;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  voiceEnabled: true,
  textEnabled: true,
  repeatVoiceEnabled: true,
  voiceVolume: 85,
  quietHoursEnabled: true,
  quietStart: '22:00',
  quietEnd: '06:00',
  permissionPrompted: false,
};

// Voice repeat offsets (in minutes) after target reminder time: 1 min, 5 min, 15 min (max 3 total)
export const VOICE_REPEAT_OFFSETS_MIN = [1, 5, 15] as const;
export const MAX_VOICE_ATTEMPTS = 3;
export const MISSED_GRACE_MIN = 20;

export interface ReminderActiveAlert {
  reminder: HealthReminder;
  attempt: number;
  targetMs: number;
  quietHoursActive: boolean;
}

type ActiveAlertListener = (alert: ReminderActiveAlert | null) => void;
const alertListeners = new Set<ActiveAlertListener>();
let currentActiveAlert: ReminderActiveAlert | null = null;

export function subscribeActiveReminderAlert(listener: ActiveAlertListener): () => void {
  alertListeners.add(listener);
  listener(currentActiveAlert);
  return () => {
    alertListeners.delete(listener);
  };
}

function setActiveAlert(next: ReminderActiveAlert | null): void {
  currentActiveAlert = next;
  alertListeners.forEach((fn) => fn(next));
}

export function getTypeVoiceLabel(type: ReminderType, te: boolean): string {
  switch (type) {
    case 'vaccination':
      return te ? 'టీకా' : 'Vaccination';
    case 'medicine':
      return te ? 'మందు' : 'Medicine';
    case 'feed':
      return te ? 'దాణా' : 'Feed';
    case 'egg-check':
      return te ? 'గుడ్ల సేకరణ' : 'Egg Collection';
    case 'vet-visit':
      return te ? 'వైద్యుని అపాయింట్‌మెంట్' : 'Doctor Appointment';
    case 'deworming':
      return te ? 'నులిపురుగుల మందు' : 'Deworming';
    case 'shed-cleaning':
      return te ? 'షెడ్ శుభ్రత' : 'Shed Cleaning';
    case 'water-tank':
      return te ? 'నీటి ట్యాంక్ శుభ్రత' : 'Water Tank Cleaning';
    case 'litter-change':
      return te ? 'పొట్టు మార్చడం' : 'Litter Change';
    case 'custom':
    default:
      return te ? 'కస్టమ్ రిమైండర్' : 'Custom Reminder';
  }
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonthsISO(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseReminderTargetMs(reminder: Pick<HealthReminder, 'date' | 'time' | 'snoozedUntilMs'>): number {
  if (typeof reminder.snoozedUntilMs === 'number' && Number.isFinite(reminder.snoozedUntilMs) && reminder.snoozedUntilMs > 0) {
    return reminder.snoozedUntilMs;
  }
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(reminder.date) ? reminder.date : getTodayISO();
  const timePart = /^\d{2}:\d{2}$/.test(reminder.time) ? reminder.time : '08:00';
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.getTime();
}

function parseMinutesOfDay(hhmm: string, fallback: number): number {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return fallback;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

export function isQuietHoursNow(settings: ReminderSettings, now: Date = new Date()): boolean {
  if (!settings.quietHoursEnabled) return false;
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const startMin = parseMinutesOfDay(settings.quietStart, 22 * 60);
  const endMin = parseMinutesOfDay(settings.quietEnd, 6 * 60);
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight window (e.g., 22:00 -> 06:00)
  return currentMin >= startMin || currentMin < endMin;
}

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = window.localStorage.getItem(REMINDER_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      voiceEnabled: typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true,
      textEnabled: typeof parsed.textEnabled === 'boolean' ? parsed.textEnabled : true,
      repeatVoiceEnabled: typeof parsed.repeatVoiceEnabled === 'boolean' ? parsed.repeatVoiceEnabled : true,
      voiceVolume:
        typeof parsed.voiceVolume === 'number' && Number.isFinite(parsed.voiceVolume)
          ? Math.max(0, Math.min(100, Math.round(parsed.voiceVolume)))
          : 85,
      quietHoursEnabled:
        typeof parsed.quietHoursEnabled === 'boolean' ? parsed.quietHoursEnabled : true,
      quietStart:
        typeof parsed.quietStart === 'string' && /^\d{2}:\d{2}$/.test(parsed.quietStart)
          ? parsed.quietStart
          : '22:00',
      quietEnd:
        typeof parsed.quietEnd === 'string' && /^\d{2}:\d{2}$/.test(parsed.quietEnd)
          ? parsed.quietEnd
          : '06:00',
      permissionPrompted: Boolean(parsed.permissionPrompted),
    };
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function saveReminderSettings(next: ReminderSettings, syncCloud = true): void {
  const sanitized: ReminderSettings = {
    voiceEnabled: Boolean(next.voiceEnabled),
    textEnabled: Boolean(next.textEnabled),
    repeatVoiceEnabled: Boolean(next.repeatVoiceEnabled),
    voiceVolume: Math.max(0, Math.min(100, Math.round(Number(next.voiceVolume) || 0))),
    quietHoursEnabled: Boolean(next.quietHoursEnabled),
    quietStart: /^\d{2}:\d{2}$/.test(next.quietStart) ? next.quietStart : '22:00',
    quietEnd: /^\d{2}:\d{2}$/.test(next.quietEnd) ? next.quietEnd : '06:00',
    permissionPrompted: Boolean(next.permissionPrompted),
  };
  try {
    window.localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage quota errors
  }
  if (syncCloud && auth.currentUser && isVerifiedOrPhoneAuthUser(auth.currentUser)) {
    persistHealthKey('kodimitra_reminder_settings_v1', sanitized);
  }
  void syncRemindersToIndexedDB(undefined, sanitized);
  window.dispatchEvent(new Event('kodimitra-reminder-settings-updated'));
}

export function loadStoredReminders(): HealthReminder[] {
  try {
    const raw = window.localStorage.getItem(SHARED_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HealthReminder[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredReminders(reminders: HealthReminder[], syncCloud = true): void {
  try {
    window.localStorage.setItem(SHARED_REMINDERS_KEY, JSON.stringify(reminders));
  } catch {
    // ignore storage quota errors
  }

  // Update health alerts summary counter
  try {
    const today = getTodayISO();
    const pendingTodayCount = reminders.filter((r) => !r.done && r.date <= today).length;
    const rawAlert = window.localStorage.getItem(HEALTH_ALERTS_KEY);
    const alertObj = rawAlert ? JSON.parse(rawAlert) : {};
    const nextAlert = {
      ...(alertObj && typeof alertObj === 'object' ? alertObj : {}),
      dueRemindersCount: pendingTodayCount,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(HEALTH_ALERTS_KEY, JSON.stringify(nextAlert));

    if (syncCloud && auth.currentUser && isVerifiedOrPhoneAuthUser(auth.currentUser)) {
      persistHealthKey('svfarms_health_reminders', reminders);
      persistHealthKey('svfarms_health_reminders_seeded_v1', true);
      persistHealthKey('sv_farms_health_alerts_v1', nextAlert);
    }
  } catch {
    // ignore errors
  }

  void syncRemindersToIndexedDB(reminders);
  window.dispatchEvent(new Event('svfarms-reminders-updated'));
}

// Gentle Web Audio chime scaled to volume slider (works even if OS lacks a TTS voice)
export function playReminderChime(volumePercent: number): void {
  const clamped = Math.max(0, Math.min(100, volumePercent)) / 100;
  if (clamped <= 0) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66]; // D5 -> A5 -> D6 gentle poultry-app chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18 * clamped, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1200);
  } catch {
    // ignore audio policy failures before user gesture
  }
}

export function stopReminderVoice(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function buildReminderVoiceText(
  reminder: Pick<HealthReminder, 'type' | 'titleEn' | 'titleTe'>,
  language: Language
): string {
  const te = language === 'te';
  const typeLabel = getTypeVoiceLabel(reminder.type, te);
  const title = te ? reminder.titleTe || typeLabel : reminder.titleEn || typeLabel;
  if (te) {
    return title && title !== typeLabel
      ? `కోడిమిత్ర రిమైండర్. ${typeLabel} సమయం అయింది. ${title}. దయచేసి యాప్ తెరవండి.`
      : `కోడిమిత్ర రిమైండర్. ${typeLabel} సమయం అయింది. దయచేసి యాప్ తెరవండి.`;
  }
  return title && title !== typeLabel
    ? `KodiMitra reminder. ${typeLabel} time. ${title}. Please open the app.`
    : `KodiMitra reminder. ${typeLabel} time. Please open the app.`;
}

export function buildSampleVoiceText(language: Language): string {
  return language === 'te'
    ? 'కోడిమిత్ర రిమైండర్. టీకా సమయం అయింది. దయచేసి యాప్ తెరవండి.'
    : 'KodiMitra reminder. Vaccination time. Please open the app.';
}

export function speakReminderVoice(
  text: string,
  language: Language,
  volumePercent: number,
  options?: { playChime?: boolean }
): boolean {
  const clamped = Math.max(0, Math.min(100, volumePercent));
  if (options?.playChime !== false && clamped > 0) {
    playReminderChime(clamped);
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || clamped <= 0) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = language === 'te' ? 'te-IN' : 'en-IN';
    utterance.lang = targetLang;
    utterance.volume = clamped / 100;
    utterance.rate = language === 'te' ? 0.92 : 0.95;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const prefix = language === 'te' ? 'te' : 'en';
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (exactVoice) {
      utterance.voice = exactVoice;
      utterance.lang = exactVoice.lang;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg || null;
  } catch {
    return null;
  }
}

export async function showReminderTextNotification(
  reminder: HealthReminder,
  language: Language,
  options?: { silent?: boolean }
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (window.Notification.permission !== 'granted') return false;

  const te = language === 'te';
  const typeLabel = getTypeVoiceLabel(reminder.type, te);
  const titleText = te
    ? `కోడిమిత్ర - ${reminder.titleTe || typeLabel}`
    : `KodiMitra - ${reminder.titleEn || typeLabel}`;
  const bodyText = te
    ? `${typeLabel} సమయం అయింది. పూర్తయిన తర్వాత పూర్తి నొక్కండి.`
    : `${typeLabel} is due now. Tap Done when completed.`;
  const doneLabel = te ? 'పూర్తి' : 'Done';
  const snoozeLabel = te ? '30 నిమి. వాయిదా' : 'Snooze 30 min';
  const tag = `kodimitra-rem-${reminder.id}`;

  const reg = await getActiveServiceWorkerRegistration();
  if (reg && typeof reg.showNotification === 'function') {
    try {
      const notifOpts: NotificationOptions & {
        actions?: Array<{ action: string; title: string }>;
        renotify?: boolean;
        vibrate?: number[];
      } = {
        body: bodyText,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        renotify: true,
        requireInteraction: true,
        silent: Boolean(options?.silent),
        data: {
          reminderId: reminder.id,
          url: '/',
        },
        actions: [
          { action: 'done', title: doneLabel },
          { action: 'snooze30', title: snoozeLabel },
        ],
      };
      await reg.showNotification(titleText, notifOpts);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const n = new window.Notification(titleText, {
      body: bodyText,
      icon: '/pwa-192x192.png',
      tag,
      silent: Boolean(options?.silent),
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function getNextOccurrenceDate(dateISO: string, repeat: RepeatOption): string | null {
  switch (repeat) {
    case 'daily':
      return addDaysISO(dateISO, 1);
    case 'weekly':
      return addDaysISO(dateISO, 7);
    case 'every-15-days':
      return addDaysISO(dateISO, 15);
    case 'monthly':
      return addMonthsISO(dateISO, 1);
    case 'every-3-months':
      return addMonthsISO(dateISO, 3);
    case 'once':
    default:
      return null;
  }
}

export function applyMarkReminderDone(reminders: HealthReminder[], id: string): HealthReminder[] {
  const target = reminders.find((r) => r.id === id);
  if (!target) return reminders;
  const nowMs = Date.now();
  const today = getTodayISO();

  const updated = reminders.map((r) =>
    r.id === id
      ? {
          ...r,
          done: true,
          doneDate: today,
          doneAtMs: nowMs,
          missed: false,
          snoozedUntilMs: undefined,
        }
      : r
  );

  // If repeating, schedule next occurrence with clean reset voice/text counters
  const nextDate = getNextOccurrenceDate(target.date, target.repeat);
  if (nextDate) {
    const nextItem: HealthReminder = {
      ...target,
      id: `rem-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      date: nextDate,
      done: false,
      doneDate: undefined,
      doneAtMs: undefined,
      missed: false,
      snoozedUntilMs: undefined,
      textNotifiedForTargetMs: undefined,
      textNotifiedAtMs: undefined,
      voiceAttempts: 0,
      voiceTargetMs: undefined,
      lastVoiceAtMs: undefined,
      isSample: false,
    };
    return [nextItem, ...updated];
  }

  return updated;
}

export function markReminderDoneGlobal(id: string): void {
  stopReminderVoice();
  if (currentActiveAlert?.reminder.id === id) {
    setActiveAlert(null);
  }
  const current = loadStoredReminders();
  const next = applyMarkReminderDone(current, id);
  saveStoredReminders(next, true);
}

export function snoozeReminder30MinGlobal(id: string): void {
  stopReminderVoice();
  if (currentActiveAlert?.reminder.id === id) {
    setActiveAlert(null);
  }
  const snoozeMs = Date.now() + 30 * 60_000;
  const current = loadStoredReminders();
  const next = current.map((r) =>
    r.id === id
      ? {
          ...r,
          done: false,
          missed: false,
          snoozedUntilMs: snoozeMs,
          textNotifiedForTargetMs: undefined,
          textNotifiedAtMs: undefined,
          voiceAttempts: 0,
          voiceTargetMs: snoozeMs,
          lastVoiceAtMs: undefined,
        }
      : r
  );
  saveStoredReminders(next, true);
}

export function dismissActiveAlertBanner(): void {
  stopReminderVoice();
  setActiveAlert(null);
}

/**
 * Evaluates all active reminders against current wall-clock time.
 * Enforces:
 *  - Text notification at reminder time
 *  - Voice reminder at +1 min, +5 min, +15 min (max 3 attempts total)
 *  - Quiet Hours suppression of voice (text notification still allowed)
 *  - Marks reminder as Missed after max attempts / grace period without Done
 */
export function evaluateDueReminders(language: Language): void {
  const settings = loadReminderSettings();
  const reminders = loadStoredReminders();
  if (reminders.length === 0) return;

  const nowMs = Date.now();
  const quietNow = isQuietHoursNow(settings, new Date(nowMs));
  let changed = false;
  let alertToShow: ReminderActiveAlert | null = null;
  let voiceToSpeak: { text: string; volume: number } | null = null;
  const notificationsToFire: Array<{ reminder: HealthReminder; silent: boolean }> = [];

  const updated = reminders.map((r) => {
    if (r.done) return r;

    const targetMs = parseReminderTargetMs(r);
    if (nowMs < targetMs) return r;

    // Reset per-occurrence attempt counters if targetMs changed (e.g. edited or snoozed)
    let next: HealthReminder =
      r.voiceTargetMs !== targetMs
        ? {
            ...r,
            voiceTargetMs: targetMs,
            voiceAttempts: 0,
            textNotifiedForTargetMs: r.textNotifiedForTargetMs === targetMs ? targetMs : undefined,
          }
        : { ...r };

    if (r.voiceTargetMs !== targetMs) {
      changed = true;
    }

    const rTextEnabled = r.textEnabled !== false && settings.textEnabled;
    const rVoiceEnabled = r.voiceEnabled !== false && settings.voiceEnabled;
    const elapsedMin = (nowMs - targetMs) / 60_000;
    const attempts = next.voiceAttempts ?? 0;

    // Already marked missed -> never speak again
    if (next.missed) {
      return next;
    }

    // 1. Fire Text Notification once at target time
    if (rTextEnabled && next.textNotifiedForTargetMs !== targetMs) {
      next.textNotifiedForTargetMs = targetMs;
      next.textNotifiedAtMs = nowMs;
      changed = true;
      notificationsToFire.push({ reminder: next, silent: quietNow });
      if (!alertToShow) {
        alertToShow = {
          reminder: next,
          attempt: attempts,
          targetMs,
          quietHoursActive: quietNow,
        };
      }
    }

    // 2. Check if reminder is way past grace window (e.g. app was closed for hours/days)
    const maxAllowedWindowMin = 24 * 60; // if older than 24h without Done, mark missed silently
    if (elapsedMin > maxAllowedWindowMin) {
      next.missed = true;
      changed = true;
      return next;
    }

    // 3. Voice repeat schedule: 1 min, 5 min, 15 min (max 3 times total)
    const maxAttemptsForSetting = settings.repeatVoiceEnabled ? MAX_VOICE_ATTEMPTS : 1;
    if (attempts < maxAttemptsForSetting) {
      const nextOffsetMin = VOICE_REPEAT_OFFSETS_MIN[attempts];
      if (nextOffsetMin !== undefined && elapsedMin >= nextOffsetMin) {
        next.voiceAttempts = attempts + 1;
        next.lastVoiceAtMs = nowMs;
        changed = true;

        if (rVoiceEnabled && !quietNow) {
          if (!voiceToSpeak) {
            voiceToSpeak = {
              text: buildReminderVoiceText(next, language),
              volume: settings.voiceVolume,
            };
          }
          alertToShow = {
            reminder: next,
            attempt: next.voiceAttempts,
            targetMs,
            quietHoursActive: false,
          };
        } else if (!alertToShow) {
          alertToShow = {
            reminder: next,
            attempt: next.voiceAttempts,
            targetMs,
            quietHoursActive: quietNow,
          };
        }
      }
    }

    // 4. Transition to Missed after final voice play grace window (or +20 min)
    const finalAttempts = next.voiceAttempts ?? 0;
    if (
      (finalAttempts >= maxAttemptsForSetting && elapsedMin >= (VOICE_REPEAT_OFFSETS_MIN[maxAttemptsForSetting - 1] ?? 15) + 5) ||
      elapsedMin >= MISSED_GRACE_MIN
    ) {
      next.missed = true;
      changed = true;
    }

    return next;
  });

  if (changed) {
    // Sync to cloud only if authenticated; never trigger auth modal from background loop
    saveStoredReminders(updated, Boolean(auth.currentUser && isVerifiedOrPhoneAuthUser(auth.currentUser)));
  }
  void syncRemindersToIndexedDB(updated, settings, language);

  notificationsToFire.forEach(({ reminder, silent }) => {
    void showReminderTextNotification(reminder, language, { silent });
  });

  if (voiceToSpeak) {
    const { text, volume } = voiceToSpeak;
    speakReminderVoice(text, language, volume, { playChime: true });
  }

  if (alertToShow) {
    setActiveAlert(alertToShow);
  }
}

export function formatReminderTimeLabel(hhmm: string, language: Language): string {
  const [hStr, mStr] = (hhmm || '08:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  if (language === 'te') {
    const period = h < 12 ? 'ఉదయం' : h < 16 ? 'మధ్యాహ్నం' : h < 20 ? 'సాయంత్రం' : 'రాత్రి';
    return `${period} ${h12}:${mm}`;
  }
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h12}:${mm} ${ampm}`;
}
