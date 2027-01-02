import type { Batch, VaccineReminder } from '../types';
import { daysDiffFromToday, getTodayISO, readStorage, writeStorage } from './storage';

const LAST_NOTIFY_DATE_KEY = 'sv_farms_vaccine_last_notify_v1';

export function makeReminderId(batchId: string, vaccineDay: number): string {
  return `${batchId}:${vaccineDay}`;
}

export function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = (hhmm || '08:00').split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '8:00 AM';
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsLocalDateTime(dateISO: string, hhmm: string): string {
  const cleanDate = dateISO.replace(/-/g, '').slice(0, 8);
  const [hRaw, mRaw] = (hhmm || '08:00').split(':');
  const h = String(Math.min(23, Math.max(0, Number(hRaw) || 8))).padStart(2, '0');
  const m = String(Math.min(59, Math.max(0, Number(mRaw) || 0))).padStart(2, '0');
  return `${cleanDate}T${h}${m}00`;
}

function addMinutesLocal(dateISO: string, hhmm: string, mins: number): string {
  const [y, mo, d] = dateISO.split('-').map(Number);
  const [h, m] = (hhmm || '08:00').split(':').map(Number);
  const dt = new Date(y, (mo || 1) - 1, d || 1, h || 8, m || 0, 0);
  dt.setMinutes(dt.getMinutes() + mins);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mi = String(dt.getMinutes()).padStart(2, '0');
  return `${yy}${mm}${dd}T${hh}${mi}00`;
}

/**
 * Downloads a real RFC 5545 .ics calendar alarm event that rings on Android
 * (Google Calendar / Phone Calendar) & iPhone even when the web app is closed.
 */
export function downloadVaccineCalendarAlarm(params: {
  batchName: string;
  vaccineDay: number;
  vaccineNameTe: string;
  vaccineNameEn: string;
  dueDate: string;
  remindTime: string;
  te?: boolean;
}): void {
  const te = params.te ?? true;
  const dtStart = toIcsLocalDateTime(params.dueDate, params.remindTime);
  const dtEnd = addMinutesLocal(params.dueDate, params.remindTime, 30);
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const uid = `svfarms-vax-${params.vaccineDay}-${params.dueDate}-${Date.now()}@svfarms.app`;
  const vaccineName = te ? params.vaccineNameTe : params.vaccineNameEn;
  const summary = escapeIcsText(
    te
      ? `KodiMitra టీకా: ${vaccineName} - ${params.batchName}`
      : `KodiMitra Vaccine: ${vaccineName} - ${params.batchName}`
  );
  const description = escapeIcsText(
    te
      ? `KodiMitra - కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు టీకా రిమైండర్\nబ్యాచ్: ${params.batchName}\nరోజు: ${params.vaccineDay}\nటీకా: ${vaccineName}\nతేదీ: ${params.dueDate} (${formatTime12h(params.remindTime)})`
      : `KodiMitra - Poultry, Goat & Sheep Farm Companion Vaccine Reminder\nBatch: ${params.batchName}\nDay: ${params.vaccineDay}\nVaccine: ${vaccineName}\nDue Date: ${params.dueDate} at ${formatTime12h(params.remindTime)}`
  );

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KodiMitra//Poultry Goat and Sheep Farm Companion//TE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kodimitra-vaccine-day${params.vaccineDay}-${params.dueDate}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildVaccineWhatsAppReminderUrl(params: {
  batchName: string;
  vaccineDay: number;
  vaccineNameTe: string;
  vaccineNameEn: string;
  dueDate: string;
  remindTime: string;
  phone?: string;
  te?: boolean;
}): string {
  const te = params.te ?? true;
  const digits = (params.phone || '').replace(/\D/g, '').slice(-10);
  const text = te
    ? [
        '🐓 *KodiMitra — టీకా రిమైండర్*',
        `• బ్యాచ్: ${params.batchName}`,
        `• రోజు ${params.vaccineDay}: ${params.vaccineNameTe}`,
        `• తేదీ: ${params.dueDate}`,
        `• సమయం: ${formatTime12h(params.remindTime)}`,
        'సమయానికి టీకా వేసి ఆరోగ్యకరమైన కోళ్లను పెంచండి.',
      ].join('\n')
    : [
        '🐓 *KodiMitra — Vaccine Reminder*',
        `• Batch: ${params.batchName}`,
        `• Day ${params.vaccineDay}: ${params.vaccineNameEn}`,
        `• Date: ${params.dueDate}`,
        `• Time: ${formatTime12h(params.remindTime)}`,
        'Vaccinate on time to keep your flock healthy.',
      ].join('\n');

  if (/^[6-9]\d{9}$/.test(digits)) {
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function requestAndShowTestNotification(
  title: string,
  body: string
): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
      return 'granted';
    }
    return 'denied';
  } catch {
    return 'unsupported';
  }
}

export function notifyDueSavedRemindersOnceToday(
  reminders: VaccineReminder[],
  batches: Batch[],
  te: boolean
): VaccineReminder[] {
  const today = getTodayISO();
  // Notify 1 day before (diff === 1), due today (diff === 0), and overdue (diff < 0 within 14 days)
  const activeDue = reminders.filter((rem) => {
    if (!rem.enabled) return false;
    const batch = batches.find((b) => b.id === rem.batchId);
    if (!batch || batch.completedVaccines.includes(rem.vaccineDay)) return false;
    if (batch.notRecordedVaccines?.includes(rem.vaccineDay)) return false;
    const diff = daysDiffFromToday(rem.dueDate);
    return diff <= 1 && diff >= -14;
  });

  if (activeDue.length === 0) return [];

  const lastDate = readStorage<string>(LAST_NOTIFY_DATE_KEY, '');
  if (lastDate !== today) {
    writeStorage(LAST_NOTIFY_DATE_KEY, today);
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        const first = activeDue.sort(
          (a, b) => daysDiffFromToday(a.dueDate) - daysDiffFromToday(b.dueDate)
        )[0];
        const firstDiff = daysDiffFromToday(first.dueDate);
        const timingLabel =
          firstDiff === 1
            ? te
              ? 'రేపు 8:00 AM'
              : 'Tomorrow 8:00 AM'
            : firstDiff === 0
              ? te
                ? 'ఈరోజు 8:00 AM'
                : 'Today 8:00 AM'
              : te
                ? 'ఆలస్యం'
                : 'Overdue';
        const title = te
          ? `KodiMitra: ${activeDue.length} టీకా రిమైండర్`
          : `KodiMitra: ${activeDue.length} Vaccine Reminder(s)`;
        const body = `${first.batchName} · ${te ? first.vaccineNameTe : first.vaccineNameEn} (${timingLabel})`;
        new Notification(title, { body, icon: '/pwa-192x192.png' });
      } catch {
        // Ignore restricted WebView notification errors
      }
    }
  }

  return activeDue;
}
