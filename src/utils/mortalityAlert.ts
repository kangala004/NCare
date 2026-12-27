import type { Batch } from '../types';
import { daysDiffFromToday } from './storage';

export interface BatchMortalityAlert {
  batchId: string;
  batchName: string;
  deathsLast7Days: number;
  mortality7DayPct: number;
  maxSingleDayDeaths: number;
  maxSingleDayDate: string;
  triggeredByPct: boolean;
  triggeredBySingleDay: boolean;
}

/**
 * Checks whether a batch crosses the red emergency threshold:
 * - More than 3% mortality within the last 7 days, OR
 * - 3 or more deaths on any single day within the last 7 days (or recorded).
 */
export function getBatchMortalityAlert(batch: Batch): BatchMortalityAlert | null {
  if (!batch.deathLogs || batch.deathLogs.length === 0) return null;

  let deathsLast7Days = 0;
  const dayTotals = new Map<string, number>();

  for (const log of batch.deathLogs) {
    const count = Math.max(0, Number(log.count) || 0);
    if (count <= 0) continue;
    const diff = daysDiffFromToday(log.date);
    // Include logs from today back through 6 days prior (7 calendar days)
    if (diff >= -6 && diff <= 0) {
      deathsLast7Days += count;
    }
    dayTotals.set(log.date, (dayTotals.get(log.date) || 0) + count);
  }

  let maxSingleDayDeaths = 0;
  let maxSingleDayDate = '';
  for (const [date, total] of dayTotals.entries()) {
    const diff = daysDiffFromToday(date);
    if (diff >= -6 && diff <= 0 && total > maxSingleDayDeaths) {
      maxSingleDayDeaths = total;
      maxSingleDayDate = date;
    }
  }

  const denom = Math.max(1, batch.initialCount || batch.aliveCount + deathsLast7Days);
  const mortality7DayPct = (deathsLast7Days / denom) * 100;
  const triggeredByPct = mortality7DayPct > 3;
  const triggeredBySingleDay = maxSingleDayDeaths >= 3;

  if (!triggeredByPct && !triggeredBySingleDay) return null;

  return {
    batchId: batch.id,
    batchName: batch.name,
    deathsLast7Days,
    mortality7DayPct,
    maxSingleDayDeaths,
    maxSingleDayDate,
    triggeredByPct,
    triggeredBySingleDay,
  };
}

export function getAllMortalityAlerts(batches: Batch[]): BatchMortalityAlert[] {
  const alerts: BatchMortalityAlert[] = [];
  for (const b of batches) {
    const a = getBatchMortalityAlert(b);
    if (a) alerts.push(a);
  }
  return alerts;
}
