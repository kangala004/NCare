import type { VaccineTemplate } from '../types';

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const d = new Date(`${baseDateISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayISO();
  d.setDate(d.getDate() + days);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export function daysDiffFromToday(targetISO: string): number {
  const today = new Date(`${getTodayISO()}T00:00:00`).getTime();
  const target = new Date(`${targetISO}T00:00:00`).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(isoDate: string, lang: 'te' | 'en'): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 960,
  quality = 0.72
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.onload = () => {
        const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ dataUrl, base64, mimeType });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function downloadVaccineICS(
  hatchDate: string,
  batchName: string,
  schedule: VaccineTemplate[],
  lang: 'te' | 'en'
): void {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Naatu Kolla Doctor//Vaccine Schedule//EN',
    'CALSCALE:GREGORIAN',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  schedule.forEach((v) => {
    const dueIso = addDaysISO(hatchDate, v.dayStart - 1).replace(/-/g, '');
    const endIso = addDaysISO(hatchDate, v.dayStart).replace(/-/g, '');
    const summary = `${lang === 'te' ? v.nameTe : v.nameEn}${batchName ? ` - ${batchName}` : ''}`;
    const desc = `${lang === 'te' ? v.routeTe : v.routeEn} | ${lang === 'te' ? v.noteTe : v.noteEn}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${v.id}-${hatchDate}@naatukolladoctor`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dueIso}`,
      `DTEND;VALUE=DATE:${endIso}`,
      `SUMMARY:${summary.replace(/[\r\n,]/g, ' ')}`,
      `DESCRIPTION:${desc.replace(/[\r\n,]/g, ' ')}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${summary.replace(/[\r\n,]/g, ' ')}`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `naatu-kolla-vaccines-${hatchDate}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
