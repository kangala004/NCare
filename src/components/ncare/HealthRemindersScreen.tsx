import { FormEvent, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Bug,
  CalendarClock,
  CheckCircle2,
  Clock,
  Droplets,
  Egg,
  Pencil,
  Pill,
  Plus,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

export const SHARED_REMINDERS_KEY = 'svfarms_health_reminders';
const SEEDED_FLAG_KEY = 'svfarms_health_reminders_seeded_v1';
const LEGACY_VAC_REMINDERS_KEY = 'sv_farms_health_reminders_v1';
const VAC_BATCH_KEY = 'sv_farms_ph_batch_v1';
const TREATMENT_RECORDS_KEY = 'sv_farms_treatment_records_v1';
const HEALTH_ALERTS_KEY = 'sv_farms_health_alerts_v1';

type ReminderType =
  | 'vaccination'
  | 'medicine'
  | 'deworming'
  | 'shed-cleaning'
  | 'water-tank'
  | 'litter-change'
  | 'vet-visit'
  | 'egg-check'
  | 'custom';

type RepeatOption =
  | 'once'
  | 'daily'
  | 'weekly'
  | 'every-15-days'
  | 'monthly'
  | 'every-3-months';

type NotifyBeforeOption = 'same-time' | '1-hour' | '1-day';

type FilterChipKey =
  | 'all'
  | 'today'
  | 'upcoming'
  | 'vaccination'
  | 'medicine'
  | 'cleaning'
  | 'deworming'
  | 'done';

interface HealthReminder {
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
  isSample?: boolean;
  sourceRef?: string;
}

const REMINDER_TYPES: Array<{
  value: ReminderType;
  en: string;
  te: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: 'green' | 'orange';
}> = [
  { value: 'vaccination', en: 'Vaccination', te: 'టీకా', icon: Syringe, tone: 'orange' },
  { value: 'medicine', en: 'Medicine Course', te: 'మందు కోర్సు', icon: Pill, tone: 'orange' },
  { value: 'deworming', en: 'Deworming', te: 'పురుగుల మందు', icon: Bug, tone: 'orange' },
  { value: 'shed-cleaning', en: 'Shed Cleaning', te: 'షెడ్ శుభ్రత', icon: Sparkles, tone: 'green' },
  { value: 'water-tank', en: 'Water Tank Cleaning', te: 'నీటి ట్యాంక్ శుభ్రత', icon: Droplets, tone: 'green' },
  { value: 'litter-change', en: 'Litter Change', te: 'పొట్టు మార్చడం', icon: Sparkles, tone: 'green' },
  { value: 'vet-visit', en: 'Vet Visit', te: 'వెట్ సందర్శన', icon: Stethoscope, tone: 'green' },
  { value: 'egg-check', en: 'Egg Collection Check', te: 'గుడ్ల తనిఖీ', icon: Egg, tone: 'orange' },
  { value: 'custom', en: 'Custom', te: 'ఇతర రిమైండర్', icon: Bell, tone: 'green' },
];

const REPEAT_OPTIONS: Array<{ value: RepeatOption; en: string; te: string }> = [
  { value: 'once', en: 'Once', te: 'ఒకసారి' },
  { value: 'daily', en: 'Daily', te: 'ప్రతి రోజు' },
  { value: 'weekly', en: 'Weekly', te: 'వారానికి' },
  { value: 'every-15-days', en: 'Every 15 Days', te: '15 రోజులకు' },
  { value: 'monthly', en: 'Monthly', te: 'నెలకు' },
  { value: 'every-3-months', en: 'Every 3 Months', te: '3 నెలలకు' },
];

const NOTIFY_OPTIONS: Array<{ value: NotifyBeforeOption; en: string; te: string }> = [
  { value: 'same-time', en: 'Same time', te: 'అదే సమయానికి' },
  { value: '1-hour', en: '1 hour before', te: '1 గంట ముందు' },
  { value: '1-day', en: '1 day before', te: '1 రోజు ముందు' },
];

const FILTER_CHIPS: Array<{ key: FilterChipKey; en: string; te: string }> = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'today', en: 'Today', te: 'ఈరోజు' },
  { key: 'upcoming', en: 'Upcoming', te: 'రాబోయేవి' },
  { key: 'vaccination', en: 'Vaccination', te: 'టీకాలు' },
  { key: 'medicine', en: 'Medicine', te: 'మందులు' },
  { key: 'cleaning', en: 'Cleaning', te: 'శుభ్రత' },
  { key: 'deworming', en: 'Deworming', te: 'పురుగు మందు' },
  { key: 'done', en: 'Done', te: 'పూర్తయినవి' },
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

function getNextSundayISO(): string {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun
  const delta = dayOfWeek === 0 ? 7 : 7 - dayOfWeek;
  return addDaysISO(getTodayISO(), delta);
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
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '08:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function getTypeMeta(type: ReminderType) {
  return REMINDER_TYPES.find((t) => t.value === type) || REMINDER_TYPES[REMINDER_TYPES.length - 1];
}

function getRepeatLabel(repeat: RepeatOption, te: boolean): string {
  const found = REPEAT_OPTIONS.find((r) => r.value === repeat);
  return found ? (te ? found.te : found.en) : repeat;
}

function getSavedVaccinationBatchName(): string | null {
  try {
    const raw = window.localStorage.getItem(VAC_BATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.name ? String(parsed.name) : null;
  } catch {
    return null;
  }
}

interface PendingMedicineSuggestion {
  id: string;
  medicine: string;
  birdType: string;
  birdsCount: number;
  dose: string;
}

function loadLatestTreatmentSuggestion(existing: HealthReminder[]): PendingMedicineSuggestion | null {
  try {
    const raw = window.localStorage.getItem(TREATMENT_RECORDS_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return null;
    const latest = list[0];
    if (!latest?.id || !latest?.medicine) return null;
    const ref = `treatment:${latest.id}`;
    if (existing.some((r) => r.sourceRef === ref)) return null;
    return {
      id: String(latest.id),
      medicine: String(latest.medicine),
      birdType: String(latest.birdType || 'Birds'),
      birdsCount: Number(latest.birdsCount) || 0,
      dose: String(latest.dose || ''),
    };
  } catch {
    return null;
  }
}

function loadAndMergeReminders(): HealthReminder[] {
  const today = getTodayISO();
  let list: HealthReminder[] = [];
  let hasStored = false;

  try {
    const raw = window.localStorage.getItem(SHARED_REMINDERS_KEY);
    if (raw) {
      hasStored = true;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed as HealthReminder[];
      }
    }
  } catch {
    list = [];
  }

  // First-time sample seeding only if never seeded before and storage empty
  const alreadySeeded = window.localStorage.getItem(SEEDED_FLAG_KEY) === '1';
  if (!hasStored && !alreadySeeded && list.length === 0) {
    list = [
      {
        id: 'sample-water-tank',
        type: 'water-tank',
        titleEn: 'Water Tank Cleaning',
        titleTe: 'నీటి ట్యాంక్ శుభ్రత',
        date: addDaysISO(today, 1),
        time: '07:00',
        repeat: 'weekly',
        batchName: 'All Birds',
        notes: 'Scrub tank and drinkers with clean water.',
        notifyBefore: '1-hour',
        done: false,
        isSample: true,
      },
      {
        id: 'sample-shed-clean',
        type: 'shed-cleaning',
        titleEn: 'Shed Cleaning',
        titleTe: 'షెడ్ శుభ్రత',
        date: getNextSundayISO(),
        time: '08:00',
        repeat: 'weekly',
        batchName: 'All Birds',
        notes: 'Sweep feathers, dry litter, disinfect corners.',
        notifyBefore: '1-day',
        done: false,
        isSample: true,
      },
      {
        id: 'sample-deworming',
        type: 'deworming',
        titleEn: 'Deworming Check',
        titleTe: 'నులిపురుగుల మందు తనిఖీ',
        date: addDaysISO(today, 15),
        time: '08:00',
        repeat: 'every-3-months',
        batchName: 'All Birds',
        notes: 'Consult Vet for weight-based dose.',
        notifyBefore: '1-day',
        done: false,
        isSample: true,
      },
    ];
  }

  // Auto-import vaccination reminders written by VaccinationHealthScreen
  try {
    const rawVac = window.localStorage.getItem(LEGACY_VAC_REMINDERS_KEY);
    if (rawVac) {
      const vacItems = JSON.parse(rawVac);
      if (Array.isArray(vacItems)) {
        let changed = false;
        for (const v of vacItems) {
          const ref = `vac:${v.id || `${v.scheduleId}-${v.dueDate}`}`;
          if (!list.some((item) => item.sourceRef === ref)) {
            list.unshift({
              id: `auto-${ref}-${Date.now()}`,
              type: 'vaccination',
              titleEn: String(v.titleEn || 'Vaccination Reminder'),
              titleTe: String(v.titleTe || 'టీకా రిమైండర్'),
              date: String(v.remindDate || v.dueDate || today),
              time: '08:00',
              repeat: 'once',
              batchName: getSavedVaccinationBatchName() || 'All Birds',
              notes: `Due date: ${v.dueDate || today}`,
              notifyBefore: '1-day',
              done: false,
              sourceRef: ref,
            });
            changed = true;
          }
        }
        if (changed) {
          // Persisted via healthSync when user makes an authenticated change
        }
      }
    }
  } catch {
    // ignore merge errors
  }

  return list;
}

interface HealthRemindersScreenProps {
  language: Language;
  onBack: () => void;
}

export function HealthRemindersScreen({ language, onBack }: HealthRemindersScreenProps) {
  const te = language === 'te';
  const [reminders, setReminders] = useState<HealthReminder[]>(() => loadAndMergeReminders());
  const [activeFilter, setActiveFilter] = useState<FilterChipKey>('all');
  const [toast, setToast] = useState('');

  // Modal state for Add / Edit
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<ReminderType>('shed-cleaning');
  const [formTitleEn, setFormTitleEn] = useState('');
  const [formTitleTe, setFormTitleTe] = useState('');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formTime, setFormTime] = useState('08:00');
  const [formRepeat, setFormRepeat] = useState<RepeatOption>('once');
  const [formBatch, setFormBatch] = useState('All Birds');
  const [formNotes, setFormNotes] = useState('');
  const [formNotify, setFormNotify] = useState<NotifyBeforeOption>('1-day');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<HealthReminder | null>(null);

  // Notification permission state
  const [notifStatus, setNotifStatus] = useState<'unsupported' | 'default' | 'granted' | 'denied'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return window.Notification.permission;
    }
  );

  const savedBatchName = useMemo(() => getSavedVaccinationBatchName(), []);
  const batchOptions = useMemo(
    () => (savedBatchName ? [savedBatchName, 'All Birds'] : ['All Birds']),
    [savedBatchName]
  );

  const medSuggestion = useMemo(
    () => loadLatestTreatmentSuggestion(reminders),
    [reminders]
  );

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setReminders(loadAndMergeReminders());
    };
    window.addEventListener('svfarms-health-synced', onSynced);
    return () => window.removeEventListener('svfarms-health-synced', onSynced);
  }, []);

  // Persist to Firestore (via healthSync) + keep Health Alert summary updated
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    if (!persistHealthKey('svfarms_health_reminders', reminders)) return;
    persistHealthKey('svfarms_health_reminders_seeded_v1', true);
    try {
      const pendingTodayCount = reminders.filter(
        (r) => !r.done && diffDaysFromToday(r.date) <= 0
      ).length;
      const rawAlert = window.localStorage.getItem(HEALTH_ALERTS_KEY);
      const alertObj = rawAlert ? JSON.parse(rawAlert) : {};
      persistHealthKey('sv_farms_health_alerts_v1', {
        ...(alertObj && typeof alertObj === 'object' ? alertObj : {}),
        dueRemindersCount: pendingTodayCount,
        updatedAt: new Date().toISOString(),
      });
      window.dispatchEvent(new Event('svfarms-reminders-updated'));
    } catch {
      // ignore storage errors
    }
  }, [reminders]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const todayPending = useMemo(
    () =>
      reminders
        .filter((r) => !r.done && diffDaysFromToday(r.date) === 0)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [reminders]
  );

  const filteredReminders = useMemo(() => {
    return reminders.filter((r) => {
      const diff = diffDaysFromToday(r.date);
      if (activeFilter === 'today') return !r.done && diff === 0;
      if (activeFilter === 'upcoming') return !r.done && diff > 0;
      if (activeFilter === 'vaccination') return r.type === 'vaccination';
      if (activeFilter === 'medicine') return r.type === 'medicine';
      if (activeFilter === 'cleaning') {
        return r.type === 'shed-cleaning' || r.type === 'water-tank' || r.type === 'litter-change';
      }
      if (activeFilter === 'deworming') return r.type === 'deworming';
      if (activeFilter === 'done') return r.done;
      return true;
    });
  }, [reminders, activeFilter]);

  const grouped = useMemo(() => {
    const overdue: HealthReminder[] = [];
    const today: HealthReminder[] = [];
    const upcoming: HealthReminder[] = [];
    const done: HealthReminder[] = [];

    for (const r of filteredReminders) {
      if (r.done) {
        done.push(r);
      } else {
        const diff = diffDaysFromToday(r.date);
        if (diff < 0) overdue.push(r);
        else if (diff === 0) today.push(r);
        else upcoming.push(r);
      }
    }

    overdue.sort((a, b) => a.date.localeCompare(b.date));
    today.sort((a, b) => a.time.localeCompare(b.time));
    upcoming.sort((a, b) => a.date.localeCompare(b.date));
    done.sort((a, b) => (b.doneDate || b.date).localeCompare(a.doneDate || a.date));

    return { overdue, today, upcoming, done };
  }, [filteredReminders]);

  const markDone = (id: string) => {
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, done: true, doneDate: getTodayISO() } : r
      )
    );
    showToast(te ? 'పూర్తయింది!' : 'Marked Done!');
  };

  const snoozeTomorrow = (id: string) => {
    const tomorrow = addDaysISO(getTodayISO(), 1);
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, date: tomorrow } : r))
    );
    showToast(te ? 'రేపటికి వాయిదా పడింది' : 'Snoozed to tomorrow');
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormType('shed-cleaning');
    setFormTitleEn('');
    setFormTitleTe('');
    setFormDate(getTodayISO());
    setFormTime('08:00');
    setFormRepeat('once');
    setFormBatch(batchOptions[0]);
    setFormNotes('');
    setFormNotify('1-day');
    setShowFormModal(true);
  };

  const openEditModal = (r: HealthReminder) => {
    setEditingId(r.id);
    setFormType(r.type);
    setFormTitleEn(r.titleEn);
    setFormTitleTe(r.titleTe || '');
    setFormDate(r.date);
    setFormTime(r.time);
    setFormRepeat(r.repeat);
    setFormBatch(r.batchName || 'All Birds');
    setFormNotes(r.notes || '');
    setFormNotify(r.notifyBefore || '1-day');
    setShowFormModal(true);
  };

  const handleSaveForm = (e: FormEvent) => {
    e.preventDefault();
    const meta = getTypeMeta(formType);
    const titleEn = formTitleEn.trim() || meta.en;
    const titleTe = formTitleTe.trim() || meta.te;

    if (editingId) {
      setReminders((prev) =>
        prev.map((r) =>
          r.id === editingId
            ? {
                ...r,
                type: formType,
                titleEn,
                titleTe,
                date: formDate,
                time: formTime,
                repeat: formRepeat,
                batchName: formBatch,
                notes: formNotes.trim(),
                notifyBefore: formNotify,
              }
            : r
        )
      );
      showToast(te ? 'రిమైండర్ అప్‌డేట్ అయింది' : 'Reminder updated');
    } else {
      const next: HealthReminder = {
        id: `rem-${Date.now()}`,
        type: formType,
        titleEn,
        titleTe,
        date: formDate,
        time: formTime,
        repeat: formRepeat,
        batchName: formBatch,
        notes: formNotes.trim(),
        notifyBefore: formNotify,
        done: false,
      };
      setReminders((prev) => [next, ...prev]);
      showToast(te ? 'రిమైండర్ చేర్చబడింది' : 'Reminder added');
    }
    setShowFormModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setReminders((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    setDeleteTarget(null);
    showToast(te ? 'తొలగించబడింది' : 'Reminder deleted');
  };

  const handleAddMedicineSuggestion = () => {
    if (!medSuggestion) return;
    const ref = `treatment:${medSuggestion.id}`;
    const newRem: HealthReminder = {
      id: `auto-med-${Date.now()}`,
      type: 'medicine',
      titleEn: `Daily Medicine: ${medSuggestion.medicine}`,
      titleTe: `రోజువారీ మందు: ${medSuggestion.medicine}`,
      date: getTodayISO(),
      time: '08:00',
      repeat: 'daily',
      batchName: savedBatchName || `${medSuggestion.birdsCount} ${medSuggestion.birdType}`,
      notes: `Dose: ${medSuggestion.dose}`,
      notifyBefore: 'same-time',
      done: false,
      sourceRef: ref,
    };
    setReminders((prev) => [newRem, ...prev]);
    showToast(te ? 'రోజువారీ మందు రిమైండర్ చేర్చబడింది' : 'Daily medicine reminder added!');
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      showToast(
        te ? 'బ్రౌజర్ నోటిఫికేషన్లకు మద్దతు లేదు' : 'Browser does not support notifications'
      );
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotifStatus(result);
      if (result === 'granted') {
        new window.Notification(te ? 'KodiMitra - రిమైండర్లు' : 'KodiMitra - Health Reminders', {
          body: te
            ? 'రిమైండర్ నోటిఫికేషన్లు ఆన్ అయ్యాయి.'
            : 'Notifications are now enabled!',
        });
        showToast(te ? 'నోటిఫికేషన్లు ఆన్ అయ్యాయి' : 'Notifications enabled!');
      }
    } catch {
      showToast(te ? 'అనుమతి కోరలేకపోయాము' : 'Could not request permission');
    }
  };

  const renderReminderCard = (r: HealthReminder, group: 'overdue' | 'today' | 'upcoming' | 'done') => {
    const meta = getTypeMeta(r.type);
    const Icon = meta.icon;
    const diff = diffDaysFromToday(r.date);
    const lateDays = Math.abs(diff);

    const borderClass =
      group === 'overdue'
        ? 'border-[#DC2626]/30 border-l-[5px] border-l-[#DC2626]'
        : group === 'today'
          ? 'border-[#F97316]/35 border-l-[5px] border-l-[#F97316]'
          : group === 'done'
            ? 'border-[#0B4D2E]/10 opacity-85'
            : 'border-[#16A34A]/25';

    const statusBadge =
      group === 'overdue'
        ? {
            label: te ? `${lateDays} రోజులు ఆలస్యం` : `${lateDays} days late`,
            cls: 'bg-[#DC2626] text-white',
          }
        : group === 'today'
          ? { label: te ? 'ఈరోజు' : 'Today', cls: 'bg-[#F97316] text-white' }
          : group === 'done'
            ? {
                label: te
                  ? `పూర్తయింది ${r.doneDate ? formatShortDate(r.doneDate) : ''}`
                  : `Done ${r.doneDate ? formatShortDate(r.doneDate) : ''}`,
                cls: 'bg-[#64748B] text-white',
              }
            : {
                label: te ? `${diff} రోజుల్లో` : `In ${diff}d`,
                cls: 'bg-[#16A34A] text-white',
              };
    const displayTitle = te ? r.titleTe || r.titleEn : r.titleEn;
    const displayBatch =
      r.batchName === 'All Birds' ? (te ? 'అన్ని కోళ్లు' : 'All Birds') : r.batchName;

    return (
      <div
        key={r.id}
        className={`rounded-[18px] border bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)] ${borderClass}`}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              meta.tone === 'orange'
                ? 'bg-[#F97316]/18 text-[#F97316]'
                : 'bg-[#16A34A]/15 text-[#0B4D2E]'
            }`}
          >
            <Icon className="h-5 w-5" strokeWidth={2.2} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
              {r.isSample && (
                <span className="rounded-full bg-[#FFFDF0] px-2 py-0.5 text-[9px] font-bold text-[#4B5C50] border border-[#0B4D2E]/15">
                  {te ? 'నమూనా' : 'Sample'}
                </span>
              )}
            </div>

            <p className="mt-1 text-[14px] font-extrabold leading-tight text-[#0B4D2E]">
              {displayTitle}
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] font-bold text-[#4B5C50]">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3 w-3 text-[#0B4D2E]" />
                {formatShortDate(r.date)} · {formatTime12h(r.time)}
              </span>
              <span>• {getRepeatLabel(r.repeat, te)}</span>
              <span>• {displayBatch}</span>
            </div>

            {r.notes && (
              <p className="mt-1 text-[10.5px] font-semibold text-[#4B5C50]/90">
                {r.notes}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-[#0B4D2E]/8 pt-2">
          {!r.done && (
            <button
              type="button"
              onClick={() => markDone(r.id)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#16A34A] px-2.5 text-[10.5px] font-extrabold text-white active:scale-95"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{te ? 'పూర్తి' : 'Done'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openEditModal(r)}
            aria-label={te ? 'రిమైండర్ సవరించండి' : 'Edit reminder'}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E] active:scale-95"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            aria-label={te ? 'రిమైండర్ తొలగించండి' : 'Delete reminder'}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] text-[#DC2626] active:scale-95"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="relative min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
      {/* Top Row: Back, Title, Bell Badge */}
      <div className="flex items-center gap-2 px-1">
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
            {te ? 'రిమైండర్లు' : 'Health Reminders'}
          </h1>
        </div>

        <div
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0B4D2E] shadow-xs border border-[#0B4D2E]/12"
          aria-label={
            te
              ? `ఈరోజు ${todayPending.length} రిమైండర్లు`
              : `${todayPending.length} reminders today`
          }
        >
          <BellRing className="h-5 w-5" />
          {todayPending.length > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-extrabold text-white">
              {todayPending.length}
            </span>
          )}
        </div>
      </div>

      {/* Browser Notification Permission Card */}
      <section className="rounded-[16px] border border-[#0B4D2E]/12 bg-white px-3.5 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Bell className="h-4 w-4 shrink-0 text-[#F97316]" />
            <span className="text-[11.5px] font-extrabold text-[#0B4D2E]">
              {notifStatus === 'granted'
                ? te
                  ? 'నోటిఫికేషన్లు ఆన్‌లో ఉన్నాయి'
                  : 'Notifications Active'
                : notifStatus === 'denied'
                  ? te
                    ? 'నోటిఫికేషన్లు ఆగిపోయాయి'
                    : 'Notifications Blocked'
                  : notifStatus === 'unsupported'
                    ? te
                      ? 'నోటిఫికేషన్లకు మద్దతు లేదు'
                      : 'Notifications Not Supported'
                    : te
                      ? 'రిమైండర్ అలర్ట్‌లు పొందండి'
                      : 'Get Alerts'}
            </span>
          </div>
          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="rounded-xl bg-[#0B4D2E] px-3 py-1.5 text-[10.5px] font-extrabold text-white active:scale-95"
            >
              {te ? 'నోటిఫికేషన్లు ఆన్ చేయి' : 'Enable Notifications'}
            </button>
          )}
        </div>
        {notifStatus === 'denied' && (
          <p className="mt-1.5 text-[10.5px] font-semibold text-[#991B1B]">
            {te
              ? 'ఫోన్ లేదా బ్రౌజర్ సెట్టింగ్‌లు → సైట్ సెట్టింగ్‌లు → నోటిఫికేషన్లలో అనుమతించండి.'
              : 'Allow notifications in your phone/browser Settings → Site Settings → Notifications.'}
          </p>
        )}
      </section>

      {/* Auto-suggestion from Dosage Calculator Treatment Records */}
      {medSuggestion && (
        <section className="rounded-[16px] border border-[#F97316]/35 bg-[#FFF7ED] p-3 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-[#9A3412]">
                {te ? 'రోజువారీ మందు రిమైండర్ సూచన' : 'Daily Medicine Reminder Suggestion'}
              </p>
              <p className="truncate text-[12px] font-extrabold text-[#0B4D2E]">
                {medSuggestion.medicine} ({medSuggestion.dose})
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddMedicineSuggestion}
              className="shrink-0 rounded-xl bg-[#F97316] px-2.5 py-1.5 text-[10.5px] font-extrabold text-white active:scale-95"
            >
              {te ? '+ రోజువారీగా చేర్చు' : '+ Add Daily'}
            </button>
          </div>
        </section>
      )}

      {/* Section 1: Today Card - Dark Green Header */}
      <section className="overflow-hidden rounded-[20px] border border-[#0B4D2E]/15 bg-white shadow-[0_4px_14px_rgba(11,77,46,0.08)]">
        <div className="flex items-center justify-between bg-[#0B4D2E] px-4 py-2.5 text-white">
          <h2 className="text-[14.5px] font-extrabold">{te ? 'ఈరోజు' : 'Today'}</h2>
          <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 text-[10.5px] font-extrabold">
            {te ? `${todayPending.length} ఉన్నాయి` : `${todayPending.length} Due`}
          </span>
        </div>

        <div className="p-3.5">
          {todayPending.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#ECFDF3] px-3.5 py-3 text-[#0B4D2E]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A34A]" />
              <p className="text-[12.5px] font-extrabold">
                {te ? 'ఈరోజు రిమైండర్ లేదు' : 'No reminder today'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {todayPending.map((r) => {
                const meta = getTypeMeta(r.type);
                const Icon = meta.icon;
                const displayBatch =
                  r.batchName === 'All Birds' ? (te ? 'అన్ని కోళ్లు' : 'All Birds') : r.batchName;
                return (
                  <div
                    key={r.id}
                    className="flex flex-col gap-2 rounded-2xl border border-[#F97316]/25 bg-[#FFFDF0] p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F97316]/20 text-[#F97316]">
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-extrabold text-[#0B4D2E]">
                          {te ? r.titleTe || r.titleEn : r.titleEn}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#4B5C50]">
                          <Clock className="h-3 w-3 text-[#F97316]" />
                          {formatTime12h(r.time)} · {displayBatch}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => markDone(r.id)}
                        className="min-h-[36px] rounded-xl bg-[#16A34A] text-[11px] font-extrabold text-white active:scale-95"
                      >
                        {te ? 'పూర్తయింది' : 'Done'}
                      </button>
                      <button
                        type="button"
                        onClick={() => snoozeTomorrow(r.id)}
                        className="min-h-[36px] rounded-xl border border-[#0B4D2E]/20 bg-white text-[11px] font-extrabold text-[#0B4D2E] active:scale-95"
                      >
                        {te ? 'రేపటికి వాయిదా' : 'Snooze tomorrow'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Filter Chips */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTER_CHIPS.map((chip) => {
          const active = activeFilter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setActiveFilter(chip.key)}
              className={`shrink-0 rounded-2xl border px-3.5 py-2 text-center transition-colors ${
                active
                  ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                  : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
              }`}
            >
              <span className="text-[11px] font-extrabold leading-tight">
                {te ? chip.te : chip.en}
              </span>
            </button>
          );
        })}
      </div>

      {/* Section 3: Grouped Reminders List */}
      <div className="space-y-4">
        {grouped.overdue.length > 0 && (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 px-1 text-[13px] font-extrabold text-[#DC2626]">
              <AlertTriangle className="h-4 w-4" />
              <span>
                {te ? `ఆలస్యమైనవి (${grouped.overdue.length})` : `Overdue (${grouped.overdue.length})`}
              </span>
            </h3>
            {grouped.overdue.map((r) => renderReminderCard(r, 'overdue'))}
          </div>
        )}

        {grouped.today.length > 0 && (
          <div className="space-y-2">
            <h3 className="px-1 text-[13px] font-extrabold text-[#F97316]">
              {te ? `ఈరోజు (${grouped.today.length})` : `Today (${grouped.today.length})`}
            </h3>
            {grouped.today.map((r) => renderReminderCard(r, 'today'))}
          </div>
        )}

        {grouped.upcoming.length > 0 && (
          <div className="space-y-2">
            <h3 className="px-1 text-[13px] font-extrabold text-[#16A34A]">
              {te ? `రాబోయేవి (${grouped.upcoming.length})` : `Upcoming (${grouped.upcoming.length})`}
            </h3>
            {grouped.upcoming.map((r) => renderReminderCard(r, 'upcoming'))}
          </div>
        )}

        {grouped.done.length > 0 && (
          <div className="space-y-2">
            <h3 className="px-1 text-[13px] font-extrabold text-[#64748B]">
              {te ? `పూర్తయినవి (${grouped.done.length})` : `Done (${grouped.done.length})`}
            </h3>
            {grouped.done.map((r) => renderReminderCard(r, 'done'))}
          </div>
        )}

        {filteredReminders.length === 0 && (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
            <Bell className="mx-auto h-8 w-8 text-[#0B4D2E]/30" />
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'ఈ విభాగంలో రిమైండర్లు లేవు' : 'No reminders in this filter'}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'కొత్త రిమైండర్ చేర్చడానికి కింద బటన్ నొక్కండి.'
                : 'Tap the button below to add a new reminder.'}
            </p>
          </div>
        )}
      </div>

      {/* Big Orange Bottom Add Button */}
      <div className="sticky bottom-3 z-20 pt-1">
        <button
          type="button"
          onClick={openAddModal}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-[0_6px_20px_rgba(249,115,22,0.4)] active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.8} />
          <span>{te ? 'రిమైండర్ చేర్చు' : 'Add Reminder'}</span>
        </button>
      </div>

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-extrabold text-[#0B4D2E]">
                {editingId
                  ? te
                    ? 'రిమైండర్ సవరించండి'
                    : 'Edit Reminder'
                  : te
                    ? 'కొత్త రిమైండర్ చేర్చండి'
                    : 'Add Reminder'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-3.5 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'రిమైండర్ రకం' : 'Reminder Type'}
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as ReminderType)}
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                >
                  {REMINDER_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {te ? t.te : t.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'రిమైండర్ పేరు' : 'Reminder Title'}
                </label>
                <input
                  type="text"
                  value={te ? formTitleTe : formTitleEn}
                  onChange={(e) =>
                    te ? setFormTitleTe(e.target.value) : setFormTitleEn(e.target.value)
                  }
                  placeholder={
                    te ? `ఉదా: ${getTypeMeta(formType).te}` : `e.g. ${getTypeMeta(formType).en}`
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                    {te ? 'తేదీ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    required
                    className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                    {te ? 'సమయం' : 'Time'}
                  </label>
                  <input
                    type="time"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    required
                    className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                    {te ? 'పునరావృతం' : 'Repeat'}
                  </label>
                  <select
                    value={formRepeat}
                    onChange={(e) => setFormRepeat(e.target.value as RepeatOption)}
                    className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  >
                    {REPEAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {te ? opt.te : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                    {te ? 'బ్యాచ్' : 'Batch'}
                  </label>
                  <select
                    value={formBatch}
                    onChange={(e) => setFormBatch(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  >
                    {batchOptions.map((b) => (
                      <option key={b} value={b}>
                        {b === 'All Birds' ? (te ? 'అన్ని కోళ్లు' : 'All Birds') : b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'ఎప్పుడు గుర్తుచేయాలి' : 'Notify Before'}
                </label>
                <select
                  value={formNotify}
                  onChange={(e) => setFormNotify(e.target.value as NotifyBeforeOption)}
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                >
                  {NOTIFY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {te ? opt.te : opt.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'గమనికలు' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder={te ? 'ఐచ్ఛిక గమనిక' : 'Optional note'}
                  className="w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 py-2 text-xs font-semibold text-[#0B4D2E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="min-h-[46px] rounded-2xl border border-[#0B4D2E]/20 bg-white text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'రద్దు' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] rounded-2xl bg-[#F97316] text-xs font-extrabold text-white shadow-sm"
                >
                  {te ? 'సేవ్ చేయి' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[340px] rounded-[24px] bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h3 className="mt-2 text-[17px] font-extrabold text-[#0B4D2E]">
              {te ? 'రిమైండర్ తొలగించాలా?' : 'Delete Reminder?'}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#4B5C50]">
              {te
                ? `“${deleteTarget.titleTe || deleteTarget.titleEn}” ని తొలగించాలా?`
                : `Delete “${deleteTarget.titleEn}”?`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-2xl border border-[#0B4D2E]/20 bg-white text-xs font-extrabold text-[#0B4D2E]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-2xl bg-[#DC2626] text-xs font-extrabold text-white"
              >
                {te ? 'తొలగించు' : 'Delete'}
              </button>
            </div>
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
