import type { Batch, IncubatorRecord, NCareStore } from '../types';
import { addDaysISO, daysDiffFromToday } from './storage';

export type IncubatorStageKey =
  | 'turning-early'
  | 'candling'
  | 'turning-mid'
  | 'lockdown'
  | 'hatch-day'
  | 'done';

export interface IncubatorStageInfo {
  key: IncubatorStageKey;
  dayNumber: number; // 1-indexed from startDate
  progressPct: number;
  isUrgent: boolean;
  badgeTe: string;
  badgeEn: string;
  tempText: string;
  humidityText: string;
  actionTe: string;
  actionEn: string;
  candlingDate: string; // Day 7
  lockdownDate: string; // Day 18
  hatchDate: string; // Day 21
  daysToHatch: number;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
  textClass: string;
}

export function getIncubatorStage(startDate: string): IncubatorStageInfo {
  // startDate compared to today: if started today, daysDiffFromToday === 0 -> dayNumber = 1
  const daysElapsed = -daysDiffFromToday(startDate);
  const dayNumber = Math.max(1, daysElapsed + 1);
  const progressPct = Math.min(100, Math.round((dayNumber / 21) * 100));

  const candlingDate = addDaysISO(startDate, 6); // Day 7
  const lockdownDate = addDaysISO(startDate, 17); // Day 18
  const hatchDate = addDaysISO(startDate, 20); // Day 21
  const daysToHatch = Math.max(0, 21 - dayNumber);

  if (dayNumber >= 18 && dayNumber <= 20) {
    return {
      key: 'lockdown',
      dayNumber,
      progressPct,
      isUrgent: true,
      badgeTe: `🔒 లాక్‌డౌన్ (రోజు ${dayNumber})`,
      badgeEn: `🔒 Lockdown (Day ${dayNumber})`,
      tempText: '37.2°C',
      humidityText: '65–70%',
      actionTe: 'గుడ్లను తిప్పడం ఆపేయండి! తేమ 65–70% పెంచి డోర్ తెరవకండి.',
      actionEn: 'STOP turning eggs! Raise humidity to 65–70% and keep door closed.',
      candlingDate,
      lockdownDate,
      hatchDate,
      daysToHatch,
      bgClass: 'bg-[#FFF7ED]',
      borderClass: 'border-[#FDBA74]',
      badgeClass: 'bg-[#EA580C] text-white',
      textClass: 'text-[#9A3412]',
    };
  }

  if (dayNumber === 21 || dayNumber === 22) {
    return {
      key: 'hatch-day',
      dayNumber,
      progressPct: 100,
      isUrgent: true,
      badgeTe: `🐣 హ్యాచింగ్ రోజు (${dayNumber})`,
      badgeEn: `🐣 Hatch Day (${dayNumber})`,
      tempText: '37.0°C',
      humidityText: '70%',
      actionTe: 'పిల్లలు ఆరే వరకు లోపలే ఉంచండి, ఆపై వెచ్చని బ్రూడర్ & బెల్లం నీరు ఇవ్వండి!',
      actionEn: 'Let chicks dry inside (12 hrs), then move to brooder with jaggery water!',
      candlingDate,
      lockdownDate,
      hatchDate,
      daysToHatch: 0,
      bgClass: 'bg-[#DCFCE7]',
      borderClass: 'border-[#86EFAC]',
      badgeClass: 'bg-[#16A34A] text-white',
      textClass: 'text-[#14532D]',
    };
  }

  if (dayNumber >= 23) {
    return {
      key: 'done',
      dayNumber,
      progressPct: 100,
      isUrgent: false,
      badgeTe: `పూర్తయింది (రోజు ${dayNumber})`,
      badgeEn: `Completed (Day ${dayNumber})`,
      tempText: '—',
      humidityText: '—',
      actionTe: 'పిల్లల సంఖ్యను అప్‌డేట్ చేసి, ఇంక్యుబేటర్ శుభ్రం చేయండి.',
      actionEn: 'Update final hatched count and disinfect incubator.',
      candlingDate,
      lockdownDate,
      hatchDate,
      daysToHatch: 0,
      bgClass: 'bg-[#F3F4F6]',
      borderClass: 'border-[#D1D5DB]',
      badgeClass: 'bg-[#4B5563] text-white',
      textClass: 'text-[#374151]',
    };
  }

  if (dayNumber >= 7 && dayNumber <= 9) {
    return {
      key: 'candling',
      dayNumber,
      progressPct,
      isUrgent: dayNumber === 7,
      badgeTe: `🔦 క్యాండ్లింగ్ (రోజు ${dayNumber})`,
      badgeEn: `🔦 Candling (Day ${dayNumber})`,
      tempText: '37.5°C',
      humidityText: '50–55%',
      actionTe: 'టార్చ్ లైట్‌తో గుడ్లను చెక్ చేసి, రక్తనాళాలు లేని గుడ్లను తీసేయండి.',
      actionEn: 'Candle eggs with torch and remove clear/infertile eggs.',
      candlingDate,
      lockdownDate,
      hatchDate,
      daysToHatch,
      bgClass: 'bg-[#FEFCE8]',
      borderClass: 'border-[#FDE047]',
      badgeClass: 'bg-[#CA8A04] text-white',
      textClass: 'text-[#854D0E]',
    };
  }

  if (dayNumber < 7) {
    return {
      key: 'turning-early',
      dayNumber,
      progressPct,
      isUrgent: false,
      badgeTe: `రోజు ${dayNumber} / 21`,
      badgeEn: `Day ${dayNumber} / 21`,
      tempText: '37.5°C',
      humidityText: '50–55%',
      actionTe: 'రోజుకు 3 సార్లు గుడ్లను నెమ్మదిగా తిప్పండి. 7వ రోజు టార్చ్ చెక్.',
      actionEn: 'Turn eggs gently 3× daily. Candling check on Day 7.',
      candlingDate,
      lockdownDate,
      hatchDate,
      daysToHatch,
      bgClass: 'bg-[#F0FDF4]',
      borderClass: 'border-[#BBF7D0]',
      badgeClass: 'bg-[#14532D] text-white',
      textClass: 'text-[#14532D]',
    };
  }

  return {
    key: 'turning-mid',
    dayNumber,
    progressPct,
    isUrgent: false,
    badgeTe: `రోజు ${dayNumber} / 21`,
    badgeEn: `Day ${dayNumber} / 21`,
    tempText: '37.5°C',
    humidityText: '50–55%',
    actionTe: `రోజుకు 3 సార్లు తిప్పండి. ${Math.max(1, 18 - dayNumber)} రోజుల్లో లాక్‌డౌన్.`,
    actionEn: `Turn 3× daily. Lockdown starts in ${Math.max(1, 18 - dayNumber)} day(s).`,
    candlingDate,
    lockdownDate,
    hatchDate,
    daysToHatch,
    bgClass: 'bg-[#F0FDF4]',
    borderClass: 'border-[#BBF7D0]',
    badgeClass: 'bg-[#14532D] text-white',
    textClass: 'text-[#14532D]',
  };
}

export interface BroodingWeekInfo {
  week: number;
  dayAge: number;
  tempTe: string;
  tempEn: string;
  tipTe: string;
  tipEn: string;
}

export const BROODING_GUIDE_WEEKS = [
  {
    week: 1,
    days: '1–7',
    temp: '32–34°C',
    tipTe: 'బల్బ్ వెచ్చదనం, బెల్లం/ORS నీరు, Day 7 రాణికెట్ (F1) డ్రాప్స్',
    tipEn: 'Bulb warmth, jaggery/ORS water, Day 7 Ranikhet eye drop',
  },
  {
    week: 2,
    days: '8–14',
    temp: '29–31°C',
    tipTe: 'పొడి వరిపొట్టు, తగిన గాలి, Day 14 గంబోరో టీకా',
    tipEn: 'Dry paddy husk litter, fresh airflow, Day 14 Gumboro vaccine',
  },
  {
    week: 3,
    days: '15–21',
    temp: '26–28°C',
    tipTe: 'బల్బ్ ఎత్తు పెంచండి, స్థలం విస్తరించండి, ఆకుకూర అలవాటు',
    tipEn: 'Raise bulb height, widen guard ring, introduce tender greens',
  },
  {
    week: 4,
    days: '22–28',
    temp: '24°C',
    tipTe: 'సాధారణ వాతావరణానికి అలవాటు, Day 28 లసోటా బూస్టర్',
    tipEn: 'Adapt to room temp, evening shade grazing, Day 28 booster',
  },
] as const;

export function getBatchBroodingInfo(batch: Batch): BroodingWeekInfo | null {
  const ageDays = Math.max(1, -daysDiffFromToday(batch.startDate) + 1);
  if (ageDays > 28) return null;

  const week = ageDays <= 7 ? 1 : ageDays <= 14 ? 2 : ageDays <= 21 ? 3 : 4;
  const g = BROODING_GUIDE_WEEKS[week - 1];
  return {
    week,
    dayAge: ageDays,
    tempTe: g.temp,
    tempEn: g.temp,
    tipTe: g.tipTe,
    tipEn: g.tipEn,
  };
}

export interface HomeHatchAlertItem {
  id: string;
  targetScreen: 'eggs' | 'batches';
  emoji: string;
  badgeTe: string;
  badgeEn: string;
  titleTe: string;
  titleEn: string;
  subTe: string;
  subEn: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
  textClass: string;
}

export function getUrgentHomeHatchAlerts(store: NCareStore): HomeHatchAlertItem[] {
  const items: HomeHatchAlertItem[] = [];

  // Check active incubator batches for urgent milestones (or any active <= 22 days)
  const incRecords: IncubatorRecord[] = store.incubatorRecords || [];
  const activeInc = incRecords
    .map((rec) => ({ rec, stage: getIncubatorStage(rec.startDate) }))
    .filter(({ stage }) => stage.dayNumber <= 22)
    .sort((a, b) => Number(b.stage.isUrgent) - Number(a.stage.isUrgent) || a.stage.daysToHatch - b.stage.daysToHatch);

  if (activeInc.length > 0) {
    const top = activeInc[0];
    if (top.stage.isUrgent) {
      items.push({
        id: `inc-alert-${top.rec.id}`,
        targetScreen: 'eggs',
        emoji: top.stage.key === 'hatch-day' ? '🐣' : top.stage.key === 'lockdown' ? '🔒' : '🔦',
        badgeTe: top.stage.badgeTe,
        badgeEn: top.stage.badgeEn,
        titleTe:
          top.stage.key === 'hatch-day'
            ? `ఇంక్యుబేటర్: ఈరోజు హ్యాచింగ్! (${top.rec.eggsPlaced} గుడ్లు)`
            : top.stage.key === 'lockdown'
              ? `ఇంక్యుబేటర్ లాక్‌డౌన్ — గుడ్లు తిప్పకండి!`
              : `ఇంక్యుబేటర్ Day 7 — టార్చ్ చెక్ చేయండి`,
        titleEn:
          top.stage.key === 'hatch-day'
            ? `Incubator Hatch Day! (${top.rec.eggsPlaced} eggs)`
            : top.stage.key === 'lockdown'
              ? `Incubator Lockdown — Stop Turning!`
              : `Incubator Day 7 — Candling Check`,
        subTe: top.stage.actionTe,
        subEn: top.stage.actionEn,
        bgClass: top.stage.bgClass,
        borderClass: top.stage.borderClass,
        badgeClass: top.stage.badgeClass,
        textClass: top.stage.textClass,
      });
    }
  }

  // Check young brooding chicks (<= 21 days old)
  const broodingBatches = store.batches
    .filter((b) => b.aliveCount > 0)
    .map((b) => ({ batch: b, info: getBatchBroodingInfo(b) }))
    .filter((x): x is { batch: Batch; info: BroodingWeekInfo } => x.info !== null && x.info.dayAge <= 21);

  if (broodingBatches.length > 0 && items.length < 2) {
    const first = broodingBatches[0];
    items.push({
      id: `brood-alert-${first.batch.id}`,
      targetScreen: 'batches',
      emoji: '🐥',
      badgeTe: `బ్రూడింగ్ రోజు ${first.info.dayAge}`,
      badgeEn: `Brooding Day ${first.info.dayAge}`,
      titleTe: `${first.batch.name} · వెచ్చదనం ${first.info.tempTe}`,
      titleEn: `${first.batch.name} · Temp ${first.info.tempEn}`,
      subTe: first.info.tipTe,
      subEn: first.info.tipEn,
      bgClass: 'bg-[#FFFBEB]',
      borderClass: 'border-[#FCD34D]',
      badgeClass: 'bg-[#D97706] text-white',
      textClass: 'text-[#92400E]',
    });
  }

  return items;
}
