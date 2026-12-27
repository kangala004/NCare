import { NCARE_VACCINE_PLAN } from '../data/ncareData';
import type { Batch, Language, VaccineScheduleItem } from '../types';
import { addDaysISO, daysDiffFromToday } from './storage';

export type VaccineStatus = 'done' | 'not-recorded' | 'overdue' | 'due-today' | 'upcoming';

export function getEffectiveVaccineSchedule(batch: Batch): VaccineScheduleItem[] {
  if (batch.customVaccineSchedule && batch.customVaccineSchedule.length > 0) {
    return [...batch.customVaccineSchedule].sort((a, b) => a.day - b.day);
  }
  return NCARE_VACCINE_PLAN;
}

export function getBatchAgeDaysLocal(startDate: string): number {
  return Math.max(0, -daysDiffFromToday(startDate));
}

export function getVaccineItemStatus(batch: Batch, day: number): VaccineStatus {
  if (batch.completedVaccines.includes(day)) return 'done';
  if (batch.notRecordedVaccines?.includes(day)) return 'not-recorded';

  const dueDate = addDaysISO(batch.startDate, day - 1);
  const diff = daysDiffFromToday(dueDate);
  if (diff === 0) return 'due-today';
  if (diff < 0) {
    // Past vaccines more than 14 days overdue on an older batch are marked "Not recorded"
    // so farmers aren't overwhelmed by historic missed records while recent ones stay red Overdue.
    if (diff < -14) return 'not-recorded';
    return 'overdue';
  }
  return 'upcoming';
}

export function getVaccineStatusMeta(
  status: VaccineStatus,
  language: Language
): {
  label: string;
  pillClass: string;
  textClass: string;
} {
  const te = language === 'te';
  switch (status) {
    case 'done':
      return {
        label: te ? 'పూర్తయింది' : 'Done',
        pillClass: 'bg-[#DCFCE7] text-[#14532D] border border-[#86EFAC]',
        textClass: 'text-[#16A34A]',
      };
    case 'due-today':
      return {
        label: te ? 'ఈరోజు ఇవ్వాలి' : 'Due today',
        pillClass: 'bg-[#FFF3E0] text-[#C2410C] border border-[#FDBA74]',
        textClass: 'text-[#EA580C]',
      };
    case 'overdue':
      return {
        label: te ? 'ఆలస్యం' : 'Overdue',
        pillClass: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]',
        textClass: 'text-[#DC2626]',
      };
    case 'not-recorded':
      return {
        label: te ? 'నమోదు కాలేదు' : 'Not recorded',
        pillClass: 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]',
        textClass: 'text-[#64748B]',
      };
    case 'upcoming':
    default:
      return {
        label: te ? 'రాబోయేది' : 'Upcoming',
        pillClass: 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]',
        textClass: 'text-[#2563EB]',
      };
  }
}

export interface NextVaccineSummary {
  batchId: string;
  batchName: string;
  vaccine: VaccineScheduleItem;
  dueDate: string;
  diff: number;
  status: VaccineStatus;
}

export function getNextVaccineSummaryForBatches(batches: Batch[]): NextVaccineSummary | null {
  const candidates: NextVaccineSummary[] = [];

  for (const b of batches) {
    const schedule = getEffectiveVaccineSchedule(b);
    for (const v of schedule) {
      const status = getVaccineItemStatus(b, v.day);
      if (status === 'done' || status === 'not-recorded') continue;
      const dueDate = addDaysISO(b.startDate, v.day - 1);
      const diff = daysDiffFromToday(dueDate);
      candidates.push({
        batchId: b.id,
        batchName: b.name,
        vaccine: v,
        dueDate,
        diff,
        status,
      });
    }
  }

  if (candidates.length === 0) return null;

  // Priority: overdue -> due-today -> upcoming (earliest first)
  candidates.sort((a, b) => a.diff - b.diff);
  return candidates[0];
}
