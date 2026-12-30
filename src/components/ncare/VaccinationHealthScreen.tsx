import { FormEvent, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellPlus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Eye,
  MessageCircle,
  PhoneCall,
  Snowflake,
  Syringe,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey, removeHealthKey } from '../../utils/healthSync';

const BATCH_STORAGE_KEY = 'sv_farms_ph_batch_v1';
const VACCINE_RECORDS_KEY = 'sv_farms_ph_vaccinations_v1';
const HEALTH_REMINDERS_KEY = 'sv_farms_health_reminders_v1';
const HEALTH_ALERTS_KEY = 'sv_farms_health_alerts_v1';
const HEALTH_DASHBOARD_KEY = 'sv_farms_health_dashboard_records_v1';

type VaccineMethod = 'injection' | 'eye-water' | 'water' | 'wing-web';
type GivenByOption = 'Self' | 'Vet' | 'ASHA';
type VaccineStatus = 'done' | 'due' | 'upcoming' | 'missed';

interface SavedBatch {
  name: string;
  hatchDate: string; // YYYY-MM-DD
  totalChicks: number;
}

interface VaccineCompletionRecord {
  scheduleId: string;
  dateGiven: string; // YYYY-MM-DD
  birdsCount: number;
  givenBy: GivenByOption;
  notes: string;
}

interface HealthReminderItem {
  id: string;
  titleEn: string;
  titleTe: string;
  dueDate: string;
  remindDate: string;
  type: 'vaccination';
  scheduleId: string;
  createdAt: string;
}

interface VaccineScheduleItem {
  id: string;
  ageBadgeEn: string;
  ageBadgeTe: string;
  dueStartDay: number;
  dueEndDay: number;
  nameEn: string;
  diseaseEn: string;
  diseaseTe: string;
  methodType: VaccineMethod;
  methodLabelEn: string;
  methodLabelTe: string;
  noteEn?: string;
  noteTe?: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  isRecurring?: boolean;
}

const VACCINE_SCHEDULE: VaccineScheduleItem[] = [
  {
    id: 'mareks-day-1',
    ageBadgeEn: 'Day 1',
    ageBadgeTe: '1వ రోజు',
    dueStartDay: 1,
    dueEndDay: 1,
    nameEn: "Marek's Disease",
    diseaseEn: "Marek's Disease (Paralysis)",
    diseaseTe: 'మారెక్స్ వ్యాధి (పక్షవాతం)',
    methodType: 'injection',
    methodLabelEn: 'Injection - Hatchery only',
    methodLabelTe: 'ఇంజెక్షన్ - హేచరీలో మాత్రమే',
    icon: Syringe,
  },
  {
    id: 'ranikhet-f1-day-5-7',
    ageBadgeEn: 'Day 5–7',
    ageBadgeTe: '5–7 రోజులు',
    dueStartDay: 5,
    dueEndDay: 7,
    nameEn: 'Ranikhet F1 / Lasota',
    diseaseEn: 'Newcastle Disease',
    diseaseTe: 'రాణిఖేత్ / కొక్కెర వ్యాధి',
    methodType: 'eye-water',
    methodLabelEn: 'Eye drop / Drinking water',
    methodLabelTe: 'కంటి చుక్కలు / తాగునీరు',
    icon: Eye,
  },
  {
    id: 'ibd-gumboro-day-14',
    ageBadgeEn: 'Day 14',
    ageBadgeTe: '14వ రోజు',
    dueStartDay: 14,
    dueEndDay: 14,
    nameEn: 'IBD / Gumboro',
    diseaseEn: 'Infectious Bursal Disease',
    diseaseTe: 'గంబోరో వ్యాధి (IBD)',
    methodType: 'water',
    methodLabelEn: 'Drinking water',
    methodLabelTe: 'తాగునీటిలో',
    icon: Droplets,
  },
  {
    id: 'ibd-booster-day-21',
    ageBadgeEn: 'Day 21',
    ageBadgeTe: '21వ రోజు',
    dueStartDay: 21,
    dueEndDay: 21,
    nameEn: 'IBD Booster',
    diseaseEn: 'Gumboro Booster',
    diseaseTe: 'గంబోరో బూస్టర్',
    methodType: 'water',
    methodLabelEn: 'Drinking water',
    methodLabelTe: 'తాగునీటిలో',
    icon: Droplets,
  },
  {
    id: 'ranikhet-lasota-day-28',
    ageBadgeEn: 'Day 28',
    ageBadgeTe: '28వ రోజు',
    dueStartDay: 28,
    dueEndDay: 28,
    nameEn: 'Ranikhet Lasota Booster',
    diseaseEn: 'Newcastle Disease Booster',
    diseaseTe: 'రాణిఖేత్ లసోటా బూస్టర్',
    methodType: 'water',
    methodLabelEn: 'Drinking water',
    methodLabelTe: 'తాగునీటిలో',
    icon: Droplets,
  },
  {
    id: 'fowl-pox-week-6-8',
    ageBadgeEn: 'Week 6–8',
    ageBadgeTe: '6–8 వారాలు',
    dueStartDay: 42,
    dueEndDay: 56,
    nameEn: 'Fowl Pox',
    diseaseEn: 'Fowl Pox (Skin blisters)',
    diseaseTe: 'కోళ్ల మసూచి (ఫౌల్ పాక్స్)',
    methodType: 'wing-web',
    methodLabelEn: 'Wing web prick',
    methodLabelTe: 'రెక్క పొరలో గుచ్చడం',
    icon: Syringe,
  },
  {
    id: 'ranikhet-r2b-week-8-10',
    ageBadgeEn: 'Week 8–10',
    ageBadgeTe: '8–10 వారాలు',
    dueStartDay: 56,
    dueEndDay: 70,
    nameEn: 'Ranikhet R2B',
    diseaseEn: 'Newcastle Disease (R2B)',
    diseaseTe: 'రాణిఖేత్ R2B (పెద్ద కోళ్లకు)',
    methodType: 'injection',
    methodLabelEn: 'Injection',
    methodLabelTe: 'ఇంజెక్షన్',
    icon: Syringe,
  },
  {
    id: 'ranikhet-r2b-booster-week-16-18',
    ageBadgeEn: 'Week 16–18',
    ageBadgeTe: '16–18 వారాలు',
    dueStartDay: 112,
    dueEndDay: 126,
    nameEn: 'Ranikhet R2B Booster',
    diseaseEn: 'Before laying booster',
    diseaseTe: 'గుడ్లు పెట్టే ముందు రాణిఖేత్ బూస్టర్',
    methodType: 'injection',
    methodLabelEn: 'Injection, before laying',
    methodLabelTe: 'ఇంజెక్షన్ (గుడ్లు పెట్టే ముందు)',
    icon: Syringe,
  },
  {
    id: 'ranikhet-adult-6-months',
    ageBadgeEn: 'Every 6 months',
    ageBadgeTe: 'ప్రతి 6 నెలలకు',
    dueStartDay: 180,
    dueEndDay: 195,
    nameEn: 'Ranikhet Booster',
    diseaseEn: 'Adult birds booster',
    diseaseTe: 'పెద్ద కోళ్లకు రాణిఖేత్ బూస్టర్',
    methodType: 'injection',
    methodLabelEn: 'For adult birds (repeat 6m)',
    methodLabelTe: 'పెద్ద కోళ్లకు (6 నెలలకు ఒకసారి)',
    icon: Syringe,
    isRecurring: true,
  },
];

const GUIDE_STEPS = [
  {
    titleEn: 'Morning cool time & cold chain',
    titleTe: 'ఉదయం చల్లని సమయం & కోల్డ్ చైన్',
    bodyEn:
      'Always vaccinate early morning in cool hours. Keep vaccine cool inside ice box / thermos at 2–8°C until use.',
    bodyTe:
      'ఉదయం చల్లగా ఉన్న సమయంలోనే టీకా వేయాలి. వాడే వరకు 2–8°C వద్ద ఐస్ బాక్స్ / ఫ్రిజ్‌లో కోల్డ్ చైన్ నిర్వహించండి.',
  },
  {
    titleEn: 'Drinking water method',
    titleTe: 'తాగునీటిలో ఇచ్చే విధానం',
    bodyEn:
      'Stop water for 2 hours before vaccination. Use chlorine-free clean water and mix skim milk powder (2–3 g per L) to protect the live vaccine.',
    bodyTe:
      'టీకా ముందు 2 గంటలు నీరు ఆపాలి. క్లోరిన్ లేని శుభ్రమైన నీరు వాడి, స్కిమ్ మిల్క్ పౌడర్ కలపాలి (నీరు 1–2 గంటల్లో తాగేలా చూసుకోండి).',
  },
  {
    titleEn: 'Eye drop method',
    titleTe: 'కంటి చుక్కల విధానం',
    bodyEn:
      'Hold the bird gently and put exactly 1 drop per bird directly into one open eye. Wait 2 seconds until it blinks and absorbs.',
    bodyTe:
      'కోడిని మెల్లగా పట్టుకుని ఒక్కో కోడి కంటిలో 1 చుక్క మాత్రమే వేయండి. కన్ను ఆర్పి లోపలికి వెళ్లే వరకు 2 సెకన్లు ఆగండి.',
  },
  {
    titleEn: 'After vaccination care',
    titleTe: 'టీకా తర్వాత జాగ్రత్తలు',
    bodyEn:
      'Give clean electrolyte / glucose water and stress vitamins after vaccination. Do not give sanitizers or antibiotics on the same day.',
    bodyTe:
      'టీకా తర్వాత ఎలక్ట్రోలైట్ / గ్లూకోజ్ నీరు ఇవ్వండి. అదే రోజు శానిటైజర్లు లేదా యాంటీబయాటిక్స్ నీటిలో కలపకండి.',
  },
];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDaysFromToday(iso: string): number {
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function loadSavedBatch(): SavedBatch | null {
  try {
    const raw = window.localStorage.getItem(BATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBatch>;
    if (parsed && parsed.hatchDate && parsed.name) {
      return {
        name: String(parsed.name),
        hatchDate: String(parsed.hatchDate),
        totalChicks: Number(parsed.totalChicks) || 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function loadVaccineRecords(): Record<string, VaccineCompletionRecord> {
  try {
    const raw = window.localStorage.getItem(VACCINE_RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadReminders(): HealthReminderItem[] {
  try {
    const raw = window.localStorage.getItem(HEALTH_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function syncHealthDashboardAfterVaccine(
  item: VaccineScheduleItem,
  record: VaccineCompletionRecord,
  batchName: string
) {
  try {
    // 1. Update health dashboard recent records (status: 'Recovered' so sick count stays accurate)
    const rawDash = window.localStorage.getItem(HEALTH_DASHBOARD_KEY);
    const list = rawDash ? JSON.parse(rawDash) : [];
    const safeList = Array.isArray(list) ? list : [];
    const newEntry = {
      id: `vac-${item.id}-${Date.now()}`,
      date: record.dateGiven,
      birdType: 'Chick',
      age: item.ageBadgeEn,
      problem: `Vaccine Done: ${item.nameEn} / టీకా వేయబడింది`,
      medicine: `${item.nameEn} (${record.birdsCount} birds by ${record.givenBy})${
        record.notes ? ` - ${record.notes}` : ''
      }`,
      notes: `Batch: ${batchName}`,
      status: 'Recovered',
    };
    persistHealthKey('sv_farms_health_dashboard_records_v1', [newEntry, ...safeList]);
  } catch {
    // ignore storage errors
  }
}

interface VaccinationHealthScreenProps {
  language: Language;
  onBack: () => void;
}

export function VaccinationHealthScreen({ language, onBack }: VaccinationHealthScreenProps) {
  const te = language === 'te';
  const [savedBatch, setSavedBatch] = useState<SavedBatch | null>(() => loadSavedBatch());
  const [batchName, setBatchName] = useState(() => loadSavedBatch()?.name || '');
  const [hatchDate, setHatchDate] = useState(() => loadSavedBatch()?.hatchDate || '');
  const [totalChicks, setTotalChicks] = useState(() =>
    loadSavedBatch()?.totalChicks ? String(loadSavedBatch()?.totalChicks) : ''
  );

  const [records, setRecords] = useState<Record<string, VaccineCompletionRecord>>(() =>
    loadVaccineRecords()
  );
  const [reminders, setReminders] = useState<HealthReminderItem[]>(() => loadReminders());
  const [guideOpen, setGuideOpen] = useState(false);

  // Modal state for marking a vaccine Done
  const [activeVaccine, setActiveVaccine] = useState<VaccineScheduleItem | null>(null);
  const [doneDate, setDoneDate] = useState(getTodayISO());
  const [doneBirds, setDoneBirds] = useState('');
  const [givenBy, setGivenBy] = useState<GivenByOption>('Self');
  const [doneNotes, setDoneNotes] = useState('');

  const [toast, setToast] = useState('');
  const alertMountRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      const b = loadSavedBatch();
      setSavedBatch(b);
      setBatchName(b?.name || '');
      setHatchDate(b?.hatchDate || '');
      setTotalChicks(b?.totalChicks ? String(b.totalChicks) : '');
      setRecords(loadVaccineRecords());
      setReminders(loadReminders());
    };
    window.addEventListener('svfarms-health-synced', onSynced);
    return () => window.removeEventListener('svfarms-health-synced', onSynced);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  // Auto-calculate age from hatchDate
  const ageInfo = useMemo(() => {
    if (!savedBatch?.hatchDate) return null;
    const daysSinceHatch = Math.max(0, -diffDaysFromToday(savedBatch.hatchDate));
    const dayNumber = daysSinceHatch + 1;
    const weekNumber = Math.max(1, Math.ceil(dayNumber / 7));
    return {
      daysSinceHatch,
      dayNumber,
      weekNumber,
    };
  }, [savedBatch]);

  // Compute statuses for all 9 vaccines
  const scheduleWithStatus = useMemo(() => {
    return VACCINE_SCHEDULE.map((item) => {
      const doneRecord = records[item.id];
      const dueDate = savedBatch?.hatchDate
        ? addDaysISO(savedBatch.hatchDate, Math.max(0, item.dueStartDay - 1))
        : null;
      const daysUntilDue = dueDate ? diffDaysFromToday(dueDate) : null;

      let status: VaccineStatus = 'upcoming';
      if (doneRecord) {
        status = 'done';
      } else if (ageInfo && dueDate) {
        if (ageInfo.dayNumber > item.dueEndDay) {
          status = 'missed';
        } else if (ageInfo.dayNumber >= item.dueStartDay - 2 && ageInfo.dayNumber <= item.dueEndDay) {
          status = 'due';
        } else {
          status = 'upcoming';
        }
      }

      return {
        item,
        doneRecord,
        dueDate,
        daysUntilDue,
        status,
      };
    });
  }, [records, savedBatch, ageInfo]);

  // Next upcoming or due vaccination (prefer due/upcoming, fallback to earliest missed)
  const nextVaccination = useMemo(() => {
    if (!savedBatch?.hatchDate) return null;
    const notDone = scheduleWithStatus.filter((s) => s.status !== 'done');
    if (notDone.length === 0) return null;
    const dueOrUpcoming = notDone.find((s) => s.status === 'due' || s.status === 'upcoming');
    return dueOrUpcoming || notDone[0];
  }, [scheduleWithStatus, savedBatch]);

  // Persist next vaccination alert via healthSync (skip initial mount so logged-out browsing stays clean)
  useEffect(() => {
    if (!alertMountRef.current) {
      alertMountRef.current = true;
      return;
    }
    if (nextVaccination && nextVaccination.dueDate) {
      persistHealthKey('sv_farms_health_alerts_v1', {
        updatedAt: new Date().toISOString(),
        nextVaccineName: nextVaccination.item.nameEn,
        nextVaccineTe: nextVaccination.item.diseaseTe,
        dueDate: nextVaccination.dueDate,
        daysUntilDue: nextVaccination.daysUntilDue,
        status: nextVaccination.status,
      });
    } else {
      removeHealthKey('sv_farms_health_alerts_v1');
    }
  }, [nextVaccination]);

  const handleSaveBatch = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = batchName.trim() || (te ? 'నా నాటుకోడి బ్యాచ్' : 'My Nattu Kodi Batch');
    const rawChicks = Number(totalChicks);
    if (!totalChicks.trim() || Number.isNaN(rawChicks) || rawChicks <= 0) {
      showToast(te ? 'కనీసం 1 కోడిపిల్ల సంఖ్య ఇవ్వండి' : 'Enter at least 1 chick');
      return;
    }
    const cleanChicks = Math.floor(rawChicks);
    if (!hatchDate) {
      showToast(te ? 'పొదిగిన తేదీని ఎంచుకోండి' : 'Please select hatch date');
      return;
    }
    const nextBatch: SavedBatch = {
      name: cleanName,
      hatchDate,
      totalChicks: cleanChicks,
    };
    if (!persistHealthKey('sv_farms_ph_batch_v1', nextBatch)) return;
    setSavedBatch(nextBatch);
    showToast(te ? 'బ్యాచ్ సేవ్ అయింది!' : 'Batch saved!');
  };

  const openMarkDoneModal = (item: VaccineScheduleItem) => {
    const existing = records[item.id];
    setActiveVaccine(item);
    setDoneDate(existing?.dateGiven || getTodayISO());
    setDoneBirds(
      existing?.birdsCount
        ? String(existing.birdsCount)
        : savedBatch?.totalChicks
          ? String(savedBatch.totalChicks)
          : ''
    );
    setGivenBy(existing?.givenBy || 'Self');
    setDoneNotes(existing?.notes || '');
  };

  const handleSaveDone = (e: FormEvent) => {
    e.preventDefault();
    if (!activeVaccine) return;
    const rawBirds = Number(doneBirds);
    if (!doneBirds.trim() || Number.isNaN(rawBirds) || rawBirds <= 0) {
      showToast(te ? 'కోళ్ల సంఖ్య కనీసం 1 ఇవ్వండి' : 'Enter at least 1 bird');
      return;
    }
    const newRecord: VaccineCompletionRecord = {
      scheduleId: activeVaccine.id,
      dateGiven: doneDate || getTodayISO(),
      birdsCount: Math.floor(rawBirds),
      givenBy,
      notes: doneNotes.trim(),
    };
    const nextRecords = { ...records, [activeVaccine.id]: newRecord };
    if (!persistHealthKey('sv_farms_ph_vaccinations_v1', nextRecords)) return;
    setRecords(nextRecords);
    syncHealthDashboardAfterVaccine(
      activeVaccine,
      newRecord,
      savedBatch?.name || 'My Batch'
    );
    setActiveVaccine(null);
    showToast(te ? 'టీకా సేవ్ అయింది!' : 'Vaccination saved & updated!');
  };

  const handleSetReminder = () => {
    if (!nextVaccination || !nextVaccination.dueDate) {
      showToast(te ? 'ముందుగా బ్యాచ్ సేవ్ చేయండి' : 'Save a batch first');
      return;
    }
    const remindDate = addDaysISO(nextVaccination.dueDate, -1);
    const exists = reminders.some(
      (r) =>
        r.scheduleId === nextVaccination.item.id && r.dueDate === nextVaccination.dueDate
    );
    if (exists) {
      showToast(te ? 'రిమైండర్ ఇప్పటికే ఉంది' : 'Reminder already set');
      return;
    }
    const newReminder: HealthReminderItem = {
      id: `rem-${nextVaccination.item.id}-${Date.now()}`,
      titleEn: `${nextVaccination.item.nameEn} (${savedBatch?.name || 'Batch'})`,
      titleTe: `${nextVaccination.item.diseaseTe} టీకా రిమైండర్`,
      dueDate: nextVaccination.dueDate,
      remindDate,
      type: 'vaccination',
      scheduleId: nextVaccination.item.id,
      createdAt: new Date().toISOString(),
    };
    const newList = [newReminder, ...reminders];
    if (!persistHealthKey('sv_farms_health_reminders_v1', newList)) return;
    setReminders(newList);
    try {
      // Mirror immediately into shared Health Reminders key so header bell & reminders stay in sync
      const sharedKey = 'svfarms_health_reminders';
      const rawShared = window.localStorage.getItem(sharedKey);
      const sharedList = rawShared ? JSON.parse(rawShared) : [];
      const safeShared = Array.isArray(sharedList) ? sharedList : [];
      const ref = `vac:${newReminder.id}`;
      if (!safeShared.some((item: { sourceRef?: string }) => item?.sourceRef === ref)) {
        safeShared.unshift({
          id: `auto-${ref}`,
          type: 'vaccination',
          titleEn: newReminder.titleEn,
          titleTe: newReminder.titleTe,
          date: newReminder.remindDate,
          time: '08:00',
          repeat: 'once',
          batchName: savedBatch?.name || 'All Birds',
          notes: `Due date: ${newReminder.dueDate}`,
          notifyBefore: '1-day',
          done: false,
          sourceRef: ref,
        });
        persistHealthKey('svfarms_health_reminders', safeShared);
      }
      window.dispatchEvent(new Event('svfarms-reminders-updated'));
    } catch {
      // ignore storage errors
    }
    showToast(
      te
        ? `${formatShortDate(remindDate)} కోసం రిమైండర్ సేవ్ అయింది`
        : `Reminder set for ${formatShortDate(remindDate)}`
    );
  };

  const buildWhatsAppVetUrl = () => {
    const lines = te
      ? [
          'నమస్కారం డాక్టర్, KodiMitra టీకాల సహాయం:',
          savedBatch
            ? `బ్యాచ్: ${savedBatch.name} (${savedBatch.totalChicks} కోళ్లు, ${ageInfo?.dayNumber ?? '-'}వ రోజు / ${ageInfo?.weekNumber ?? '-'}వ వారం)`
            : 'బ్యాచ్: ఇంకా సేవ్ చేయలేదు',
          nextVaccination?.dueDate
            ? `తదుపరి టీకా: ${nextVaccination.item.diseaseTe} (${formatShortDate(nextVaccination.dueDate)})`
            : 'నాటు కోళ్ల టీకాల సలహా కావాలి.',
        ]
      : [
          'Hello Doctor, KodiMitra Vaccination Help:',
          savedBatch
            ? `Batch: ${savedBatch.name} (${savedBatch.totalChicks} birds, Day ${ageInfo?.dayNumber ?? '-'} / Week ${ageInfo?.weekNumber ?? '-'})`
            : 'Batch: Not saved yet',
          nextVaccination?.dueDate
            ? `Next Vaccine: ${nextVaccination.item.nameEn} due on ${formatShortDate(nextVaccination.dueDate)}`
            : 'Need Nattu Kodi vaccination advice.',
        ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const doneCount = Object.keys(records).length;
  const givenByLabel = (opt: GivenByOption) =>
    te
      ? opt === 'Self' ? 'స్వయంగా' : opt === 'Vet' ? 'వెట్' : 'ఆశా'
      : opt;

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-6 pt-1">
      {/* Top Row: Back Button & Title */}
      <div className="flex items-center gap-2.5 px-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
            {te ? 'టీకాల షెడ్యూల్' : 'Vaccination'}
          </h1>
        </div>
      </div>

      {/* Top Small Cold-Chain Warning Card */}
      <section className="rounded-[16px] border border-[#F97316]/35 border-l-[5px] border-l-[#F97316] bg-[#FFF7ED] px-3.5 py-2.5 shadow-xs">
        <div className="flex items-start gap-2">
          <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
          <p className="text-[11px] font-extrabold leading-snug text-[#9A3412]">
            {te
              ? 'వ్యాక్సిన్‌ను ఫ్రిజ్‌లో 2–8°C వద్ద ఉంచండి. గడువు ముగిసిన వ్యాక్సిన్ ఇవ్వకండి.'
              : 'Keep vaccine at 2–8°C. Do not use expired vaccine.'}
          </p>
        </div>
      </section>

      {/* Section 1: My Batch Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_4px_14px_rgba(11,77,46,0.07)]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'నా బ్యాచ్' : 'My Batch'}
            </h2>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'టీకాల తేదీలు లెక్కించడానికి పొదిగిన తేదీ ఇవ్వండి'
                : 'Enter hatch date to auto-calculate vaccine schedule'}
            </p>
          </div>
          {ageInfo && (
            <div className="shrink-0 rounded-xl bg-[#0B4D2E] px-2.5 py-1.5 text-center text-white">
              <p className="text-[11px] font-extrabold leading-none">
                {te ? `${ageInfo.dayNumber}వ రోజు` : `Day ${ageInfo.dayNumber}`}
              </p>
              <p className="mt-0.5 text-[9.5px] font-bold text-[#FFFDF0]/90">
                {te ? `${ageInfo.weekNumber}వ వారం` : `Week ${ageInfo.weekNumber}`}
              </p>
            </div>
          )}
        </div>

        <form onSubmit={handleSaveBatch} className="mt-3 space-y-2.5">
          <div>
            <label
              htmlFor="vac-batch-name"
              className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
            >
              {te ? 'బ్యాచ్ పేరు' : 'Batch Name'}
            </label>
            <input
              id="vac-batch-name"
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder={te ? 'ఉదా. నాటుకోడి బ్యాచ్ 1' : 'e.g. Nattu Kodi Batch 1'}
              className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] placeholder:font-medium placeholder:text-[#4B5C50]/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="vac-hatch-date"
                className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
              >
                {te ? 'పొదిగిన తేదీ' : 'Hatch Date'}
              </label>
              <input
                id="vac-hatch-date"
                type="date"
                value={hatchDate}
                onChange={(e) => setHatchDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vac-total-chicks"
                className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
              >
                {te ? 'మొత్తం పిల్లలు' : 'Total Chicks'}
              </label>
              <input
                id="vac-total-chicks"
                type="number"
                min="1"
                value={totalChicks}
                onChange={(e) => setTotalChicks(e.target.value)}
                placeholder={te ? 'ఉదా. 50' : 'e.g. 50'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] placeholder:font-medium placeholder:text-[#4B5C50]/60"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B4D2E] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{te ? 'బ్యాచ్ సేవ్ చేయి' : 'Save Batch'}</span>
          </button>
        </form>

        {/* Big Orange Next Vaccination Due Countdown Card */}
        {savedBatch && nextVaccination && nextVaccination.dueDate && (
          <div className="mt-3.5 rounded-[18px] bg-[#F97316] p-3.5 text-white shadow-md">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/90">
                  {te ? 'తదుపరి టీకా' : 'Next Vaccination Due'}
                </p>
                <p className="mt-0.5 truncate text-[16px] font-extrabold leading-tight">
                  {te ? nextVaccination.item.diseaseTe : nextVaccination.item.nameEn}
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-white/20 px-2.5 py-1.5 text-right">
                <p className="text-[11px] font-extrabold">
                  {formatShortDate(nextVaccination.dueDate)}
                </p>
                <p className="text-[9.5px] font-bold text-white/90">
                  {te ? nextVaccination.item.ageBadgeTe : nextVaccination.item.ageBadgeEn}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[#0B4D2E]">
              <Clock className="h-4 w-4 shrink-0 text-[#F97316]" />
              <p className="text-[12px] font-extrabold">
                {nextVaccination.daysUntilDue !== null && nextVaccination.daysUntilDue > 0
                  ? te
                    ? `${nextVaccination.daysUntilDue} రోజుల్లో టీకా ఉంది`
                    : `Due in ${nextVaccination.daysUntilDue} days`
                  : nextVaccination.daysUntilDue === 0
                    ? te ? 'ఈరోజు టీకా ఉంది!' : 'Due Today!'
                    : te
                      ? `${Math.abs(nextVaccination.daysUntilDue || 0)} రోజులు ఆలస్యమైంది`
                      : `Overdue by ${Math.abs(nextVaccination.daysUntilDue || 0)} days`}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Vaccination Schedule Timeline */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'టీకాల వరుస' : 'Vaccination Schedule'}
            </h2>
            <p className="text-[10.5px] font-semibold text-[#4B5C50]">
              {te ? 'నాటు కోళ్ల సాధారణ షెడ్యూల్' : 'Nattu Kodi standard schedule'}
            </p>
          </div>
          <span className="rounded-full bg-[#16A34A]/15 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B4D2E]">
            {te
              ? `${doneCount}/${VACCINE_SCHEDULE.length} పూర్తయింది`
              : `${doneCount}/${VACCINE_SCHEDULE.length} Done`}
          </span>
        </div>

        <div className="relative space-y-2.5 pl-4">
          {/* Vertical Timeline Connector Line */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-[11px] top-4 w-[2.5px] rounded-full bg-[#0B4D2E]/15"
          />

          {scheduleWithStatus.map(({ item, doneRecord, dueDate, status }) => {
            const Icon = item.icon;
            const dotClass =
              status === 'done'
                ? 'bg-[#16A34A] ring-[#16A34A]/25'
                : status === 'due'
                  ? 'bg-[#F97316] ring-[#F97316]/25'
                  : status === 'missed'
                    ? 'bg-[#DC2626] ring-[#DC2626]/25'
                    : 'bg-[#94A3B8] ring-[#94A3B8]/25';

            const badgeClass =
              status === 'done'
                ? 'bg-[#16A34A] text-white'
                : status === 'due'
                  ? 'bg-[#F97316] text-white'
                  : status === 'missed'
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#E2E8F0] text-[#334155]';

            const statusText = te
              ? status === 'done'
                ? 'పూర్తయింది'
                : status === 'due'
                  ? 'ఇవ్వాలి'
                  : status === 'missed'
                    ? 'తప్పిపోయింది'
                    : 'రాబోతోంది'
              : status === 'done'
                ? 'Done'
                : status === 'due'
                  ? 'Due'
                  : status === 'missed'
                    ? 'Missed'
                    : 'Upcoming';

            return (
              <div key={item.id} className="relative">
                {/* Timeline Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[12px] top-5 h-3.5 w-3.5 rounded-full ring-4 ${dotClass}`}
                />

                <div
                  className={`rounded-[18px] border bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)] ${
                    status === 'due'
                      ? 'border-[#F97316]/50'
                      : status === 'missed'
                        ? 'border-[#DC2626]/40'
                        : status === 'done'
                          ? 'border-[#16A34A]/35'
                          : 'border-[#0B4D2E]/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="shrink-0 rounded-xl bg-[#FFFDF0] px-2 py-1 text-[10px] font-extrabold text-[#0B4D2E] border border-[#0B4D2E]/12">
                        {te ? item.ageBadgeTe : item.ageBadgeEn}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeClass}`}
                      >
                        {status === 'done' && <CheckCircle2 className="h-3 w-3" />}
                        {statusText}
                      </span>
                    </div>

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E] border border-[#0B4D2E]/10">
                      <Icon className="h-4 w-4" strokeWidth={2.2} />
                    </div>
                  </div>

                  <p className="mt-2 text-[14.5px] font-extrabold leading-tight text-[#0B4D2E]">
                    {te ? item.diseaseTe : item.nameEn}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                    {te ? item.methodLabelTe : item.methodLabelEn}
                  </p>

                  {dueDate && status !== 'done' && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0B4D2E]">
                      <Calendar className="h-3.5 w-3.5 text-[#F97316]" />
                      <span>
                        {te ? 'తేదీ:' : 'Due:'} {formatShortDate(dueDate)}
                      </span>
                    </p>
                  )}

                  {doneRecord && (
                    <div className="mt-2 rounded-xl bg-[#ECFDF3] px-2.5 py-1.5 text-[10.5px] font-bold text-[#0B4D2E]">
                      <p>
                        {te
                          ? `${formatShortDate(doneRecord.dateGiven)}న వేశారు · ${doneRecord.birdsCount} కోళ్లు · ${givenByLabel(doneRecord.givenBy)}`
                          : `Given on ${formatShortDate(doneRecord.dateGiven)} · ${doneRecord.birdsCount} birds · By: ${doneRecord.givenBy}`}
                      </p>
                      {doneRecord.notes && (
                        <p className="text-[10px] font-semibold text-[#4B5C50]">
                          {doneRecord.notes}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openMarkDoneModal(item)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-extrabold active:scale-[0.98] ${
                        status === 'done'
                          ? 'border border-[#16A34A]/40 bg-[#ECFDF3] text-[#0B4D2E]'
                          : 'bg-[#F97316] text-white shadow-xs'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {status === 'done'
                          ? te ? 'సవరించు' : 'Edit'
                          : te ? 'వేశాను' : 'Done'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Expandable How to Give Vaccine Guide Card */}
      <section className="overflow-hidden rounded-[20px] border border-[#0B4D2E]/12 bg-white shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <button
          type="button"
          onClick={() => setGuideOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 p-4 text-left"
        >
          <div>
            <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'టీకా ఇచ్చే విధానం' : 'How to Give Vaccine'}
            </h2>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'కోల్డ్ చైన్, తాగునీరు, కంటి చుక్కలు & తర్వాత జాగ్రత్తలు'
                : 'Cold chain, water, eye drop & post-care guide'}
            </p>
          </div>
          {guideOpen ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-[#0B4D2E]" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-[#0B4D2E]" />
          )}
        </button>

        {guideOpen && (
          <div className="space-y-2.5 border-t border-[#0B4D2E]/10 bg-[#FFFDF0]/60 p-4">
            {GUIDE_STEPS.map((step, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-2xl bg-white p-3 border border-[#0B4D2E]/10"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[11px] font-extrabold text-white">
                  {idx + 1}
                </span>
                <div className="text-[11.5px] leading-snug">
                  <p className="font-extrabold text-[#0B4D2E]">
                    {te ? step.titleTe : step.titleEn}
                  </p>
                  <p className="mt-1 font-semibold text-[#4B5C50]">
                    {te ? step.bodyTe : step.bodyEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Reminder & Vet Action Buttons */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)] space-y-2.5">
        <button
          type="button"
          onClick={handleSetReminder}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-4 text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
        >
          <BellPlus className="h-4.5 w-4.5" />
          <span>{te ? 'రిమైండర్ పెట్టు' : 'Set Reminder'}</span>
        </button>

        {reminders.length > 0 && (
          <div className="rounded-xl bg-[#FFFDF0] px-3 py-2 text-[11px] font-bold text-[#0B4D2E] border border-[#0B4D2E]/10">
            {te
              ? `సేవ్ చేసిన రిమైండర్లు: ${reminders.length} (చివరిది: ${formatShortDate(reminders[0].remindDate)})`
              : `Saved Reminders: ${reminders.length} (Latest: ${formatShortDate(reminders[0].remindDate)})`}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href="tel:1962"
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
          >
            <PhoneCall className="h-4 w-4" />
            <span>{te ? 'వెట్‌కి కాల్' : 'Call Vet'}</span>
          </a>

          <a
            href={buildWhatsAppVetUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{te ? 'WhatsApp వెట్' : 'WhatsApp Vet'}</span>
          </a>
        </div>
      </section>

      {/* Mark Done Modal */}
      {activeVaccine && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          onClick={() => setActiveVaccine(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#0B4D2E]">
                  {te ? activeVaccine.diseaseTe : activeVaccine.nameEn}
                </h2>
                <p className="text-[12px] font-bold text-[#F97316]">
                  {te ? activeVaccine.ageBadgeTe : activeVaccine.ageBadgeEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVaccine(null)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDone} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="vac-done-date"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'టీకా ఇచ్చిన తేదీ' : 'Date Given'}
                </label>
                <input
                  id="vac-done-date"
                  type="date"
                  value={doneDate}
                  onChange={(e) => setDoneDate(e.target.value)}
                  required
                  className="min-h-[44px] w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>

              <div>
                <label
                  htmlFor="vac-done-birds"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'కోళ్ల సంఖ్య' : 'Number of Birds'}
                </label>
                <input
                  id="vac-done-birds"
                  type="number"
                  min="1"
                  value={doneBirds}
                  onChange={(e) => setDoneBirds(e.target.value)}
                  placeholder={te ? 'ఉదా. 50' : 'e.g. 50'}
                  required
                  className="min-h-[44px] w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'ఎవరు వేశారు' : 'Who Gave'}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Self', 'Vet', 'ASHA'] as GivenByOption[]).map((opt) => {
                    const selected = givenBy === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setGivenBy(opt)}
                        className={`rounded-xl border py-2.5 text-center text-xs font-extrabold transition-colors ${
                          selected
                            ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                            : 'border-[#0B4D2E]/20 bg-[#FFFDF0] text-[#0B4D2E]'
                        }`}
                      >
                        {givenByLabel(opt)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="vac-done-notes"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'గమనికలు' : 'Notes'}
                </label>
                <textarea
                  id="vac-done-notes"
                  rows={2}
                  value={doneNotes}
                  onChange={(e) => setDoneNotes(e.target.value)}
                  placeholder={te ? 'బ్యాచ్ నెం., గమనికలు' : 'Batch no., reaction notes'}
                  className="w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 py-2 text-sm font-semibold text-[#0B4D2E]"
                />
              </div>

              <div className="rounded-xl bg-[#FFF7ED] px-3 py-2 text-[10.5px] font-bold text-[#9A3412]">
                <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-[#F97316]" />
                {te
                  ? 'సేవ్ చేస్తే ఈ టీకా పూర్తయినట్లుగా ఆరోగ్య వివరాల చరిత్రలో నమోదవుతుంది.'
                  : 'Saving marks this vaccine Done and logs it in Health Dashboard history.'}
              </div>

              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md active:scale-[0.98]"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>{te ? 'సేవ్ చేయి' : 'Save'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
