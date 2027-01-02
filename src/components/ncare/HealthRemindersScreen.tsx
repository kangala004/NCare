import { FormEvent, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  BatteryCharging,
  Bug,
  CalendarClock,
  CheckCircle2,
  Clock,
  Droplets,
  Egg,
  Pencil,
  Pill,
  Plus,
  Settings,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  Volume2,
  Wheat,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  SHARED_REMINDERS_KEY,
  SEEDED_FLAG_KEY,
  addDaysISO,
  applyMarkReminderDone,
  buildSampleVoiceText,
  formatReminderTimeLabel,
  getTodayISO,
  loadReminderSettings,
  loadStoredReminders,
  parseReminderTargetMs,
  saveReminderSettings,
  saveStoredReminders,
  showReminderTextNotification,
  snoozeReminder30MinGlobal,
  speakReminderVoice,
  stopReminderVoice,
  type HealthReminder,
  type NotifyBeforeOption,
  type ReminderType,
  type RepeatOption,
} from '../../utils/voiceReminderEngine';

export { SHARED_REMINDERS_KEY };

const LEGACY_VAC_REMINDERS_KEY = 'sv_farms_health_reminders_v1';
const VAC_BATCH_KEY = 'sv_farms_ph_batch_v1';
const TREATMENT_RECORDS_KEY = 'sv_farms_treatment_records_v1';

type MainTabKey = 'upcoming' | 'completed' | 'missed';

const REMINDER_TYPES: Array<{
  value: ReminderType;
  en: string;
  te: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: 'green' | 'orange';
}> = [
  { value: 'vaccination', en: 'Vaccination', te: 'టీకా', icon: Syringe, tone: 'orange' },
  { value: 'medicine', en: 'Medicine', te: 'మందు', icon: Pill, tone: 'orange' },
  { value: 'feed', en: 'Feed', te: 'దాణా', icon: Wheat, tone: 'green' },
  { value: 'egg-check', en: 'Egg Collection', te: 'గుడ్ల సేకరణ', icon: Egg, tone: 'orange' },
  { value: 'vet-visit', en: 'Doctor Appointment', te: 'వైద్యుని అపాయింట్‌మెంట్', icon: Stethoscope, tone: 'green' },
  { value: 'custom', en: 'Custom Reminder', te: 'కస్టమ్ రిమైండర్', icon: Bell, tone: 'green' },
  { value: 'deworming', en: 'Deworming', te: 'నులిపురుగుల మందు', icon: Bug, tone: 'orange' },
  { value: 'shed-cleaning', en: 'Shed Cleaning', te: 'షెడ్ శుభ్రత', icon: Sparkles, tone: 'green' },
  { value: 'water-tank', en: 'Water Tank Cleaning', te: 'నీటి ట్యాంక్ శుభ్రత', icon: Droplets, tone: 'green' },
  { value: 'litter-change', en: 'Litter Change', te: 'పొట్టు మార్చడం', icon: Sparkles, tone: 'green' },
];

const REPEAT_OPTIONS: Array<{ value: RepeatOption; en: string; te: string }> = [
  { value: 'once', en: 'Once', te: 'ఒకసారి' },
  { value: 'daily', en: 'Daily', te: 'ప్రతిరోజూ' },
  { value: 'weekly', en: 'Weekly', te: 'వారానికొకసారి' },
  { value: 'every-15-days', en: 'Every 15 Days', te: '15 రోజులకు' },
  { value: 'monthly', en: 'Monthly', te: 'నెలకు' },
  { value: 'every-3-months', en: 'Every 3 Months', te: '3 నెలలకు' },
];

const NOTIFY_OPTIONS: Array<{ value: NotifyBeforeOption; en: string; te: string }> = [
  { value: 'same-time', en: 'At reminder time', te: 'అదే సమయానికి' },
  { value: '1-hour', en: '1 hour before', te: '1 గంట ముందు' },
  { value: '1-day', en: '1 day before', te: '1 రోజు ముందు' },
];

function getNextSundayISO(): string {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const delta = dayOfWeek === 0 ? 7 : 7 - dayOfWeek;
  return addDaysISO(getTodayISO(), delta);
}

function diffDaysFromToday(iso: string): number {
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(iso: string, te: boolean): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(te ? 'te-IN' : 'en-GB', { day: '2-digit', month: 'short' });
}

function getTypeMeta(type: ReminderType) {
  return REMINDER_TYPES.find((t) => t.value === type) || REMINDER_TYPES[5];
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

function isReminderMissed(r: HealthReminder, nowMs: number): boolean {
  if (r.done) return false;
  if (r.missed) return true;
  const targetMs = parseReminderTargetMs(r);
  return nowMs > targetMs + 20 * 60_000;
}

function loadAndMergeReminders(): HealthReminder[] {
  const today = getTodayISO();
  let list = loadStoredReminders();
  const hasStored = Boolean(window.localStorage.getItem(SHARED_REMINDERS_KEY));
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
        notes: '',
        notifyBefore: 'same-time',
        voiceEnabled: true,
        textEnabled: true,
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
        notes: '',
        notifyBefore: 'same-time',
        voiceEnabled: true,
        textEnabled: true,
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
        notes: '',
        notifyBefore: 'same-time',
        voiceEnabled: true,
        textEnabled: true,
        done: false,
        isSample: true,
      },
    ];
  }

  // Preserve auto-imported vaccination reminders written by VaccinationHealthScreen
  try {
    const rawVac = window.localStorage.getItem(LEGACY_VAC_REMINDERS_KEY);
    if (rawVac) {
      const vacItems = JSON.parse(rawVac);
      if (Array.isArray(vacItems)) {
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
              notes: v.dueDate ? `${v.dueDate}` : '',
              notifyBefore: 'same-time',
              voiceEnabled: true,
              textEnabled: true,
              done: false,
              sourceRef: ref,
            });
          }
        }
      }
    }
  } catch {
    // ignore merge errors
  }

  return list;
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0B4D2E]/15 bg-[#FFFDF0] px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-[#0B4D2E]">{label}</p>
        {hint && <p className="text-[10.5px] font-semibold text-[#4B5C50]">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6.5 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#0B4D2E]' : 'bg-[#D1D5DB]'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

interface HealthRemindersScreenProps {
  language: Language;
  onBack: () => void;
  onOpenSettings?: () => void;
}

export function HealthRemindersScreen({
  language,
  onBack,
  onOpenSettings,
}: HealthRemindersScreenProps) {
  const te = language === 'te';
  const [reminders, setReminders] = useState<HealthReminder[]>(() => loadAndMergeReminders());
  const [activeTab, setActiveTab] = useState<MainTabKey>('upcoming');
  const [toast, setToast] = useState('');
  const [showReliabilityNotice, setShowReliabilityNotice] = useState(false);

  // Modal state for Add / Edit
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<ReminderType>('vaccination');
  const [formTitleEn, setFormTitleEn] = useState('');
  const [formTitleTe, setFormTitleTe] = useState('');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formTime, setFormTime] = useState('08:00');
  const [formRepeat, setFormRepeat] = useState<RepeatOption>('once');
  const [formBatch, setFormBatch] = useState('All Birds');
  const [formNotes, setFormNotes] = useState('');
  const [formNotify, setFormNotify] = useState<NotifyBeforeOption>('same-time');
  const [formVoiceEnabled, setFormVoiceEnabled] = useState(true);
  const [formTextEnabled, setFormTextEnabled] = useState(true);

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
    window.addEventListener('svfarms-reminders-updated', onSynced);
    return () => {
      window.removeEventListener('svfarms-health-synced', onSynced);
      window.removeEventListener('svfarms-reminders-updated', onSynced);
    };
  }, []);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    saveStoredReminders(reminders, true);
  }, [reminders]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const nowMs = Date.now();

  const tabBuckets = useMemo(() => {
    const upcoming: HealthReminder[] = [];
    const completed: HealthReminder[] = [];
    const missed: HealthReminder[] = [];

    for (const r of reminders) {
      if (r.done) {
        completed.push(r);
      } else if (isReminderMissed(r, nowMs)) {
        missed.push(r);
      } else {
        upcoming.push(r);
      }
    }

    upcoming.sort((a, b) => parseReminderTargetMs(a) - parseReminderTargetMs(b));
    missed.sort((a, b) => parseReminderTargetMs(b) - parseReminderTargetMs(a));
    completed.sort((a, b) => (b.doneAtMs || 0) - (a.doneAtMs || 0));

    return { upcoming, completed, missed };
  }, [reminders, nowMs]);

  const todayPendingCount = useMemo(
    () =>
      reminders.filter((r) => !r.done && !isReminderMissed(r, nowMs) && diffDaysFromToday(r.date) <= 0)
        .length,
    [reminders, nowMs]
  );

  const handleMarkDone = (id: string) => {
    stopReminderVoice();
    setReminders((prev) => applyMarkReminderDone(prev, id));
    showToast(te ? 'రిమైండర్ పూర్తయింది' : 'Reminder completed');
  };

  const handleSnooze30 = (id: string) => {
    snoozeReminder30MinGlobal(id);
    setReminders(loadStoredReminders());
    showToast(te ? '30 నిమిషాలు వాయిదా పడింది' : 'Snoozed for 30 minutes');
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormType('vaccination');
    setFormTitleEn('');
    setFormTitleTe('');
    setFormDate(getTodayISO());
    setFormTime('08:00');
    setFormRepeat('once');
    setFormBatch(batchOptions[0]);
    setFormNotes('');
    setFormNotify('same-time');
    setFormVoiceEnabled(true);
    setFormTextEnabled(true);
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
    setFormNotify(r.notifyBefore || 'same-time');
    setFormVoiceEnabled(r.voiceEnabled !== false);
    setFormTextEnabled(r.textEnabled !== false);
    setShowFormModal(true);
  };

  const handleTestVoice = () => {
    const settings = loadReminderSettings();
    const text = buildSampleVoiceText(language);
    speakReminderVoice(text, language, Math.max(settings.voiceVolume, 20), { playChime: true });
    showToast(te ? 'నమూనా వాయిస్ ప్లే అవుతోంది' : 'Playing sample voice');
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotifStatus(result);
      if (result === 'granted') {
        const sampleReminder: HealthReminder = {
          id: 'perm-test',
          type: 'vaccination',
          titleEn: 'Alerts Enabled',
          titleTe: 'అలర్ట్‌లు ఆన్ అయ్యాయి',
          date: getTodayISO(),
          time: '08:00',
          repeat: 'once',
          batchName: 'All Birds',
          notifyBefore: 'same-time',
          done: false,
          voiceEnabled: true,
          textEnabled: true,
        };
        void showReminderTextNotification(sampleReminder, language, { silent: true });
        showToast(te ? 'నోటిఫికేషన్లు ఆన్ అయ్యాయి' : 'Notifications enabled');
      } else {
        showToast(
          te
            ? 'అనుమతి లేకుండా వాయిస్ రిమైండర్ పనిచేయదు.'
            : 'Voice reminder will not work without permission.'
        );
      }
    } catch {
      showToast(te ? 'అనుమతి కోరడం సాధ్యం కాలేదు' : 'Could not request permission');
    }
  };

  const handleSaveForm = async (e: FormEvent) => {
    e.preventDefault();
    const meta = getTypeMeta(formType);
    const titleEn = formTitleEn.trim() || meta.en;
    const titleTe = formTitleTe.trim() || meta.te;

    const isNew = !editingId;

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
                voiceEnabled: formVoiceEnabled,
                textEnabled: formTextEnabled,
                done: false,
                missed: false,
                snoozedUntilMs: undefined,
                textNotifiedForTargetMs: undefined,
                textNotifiedAtMs: undefined,
                voiceAttempts: 0,
                voiceTargetMs: undefined,
                lastVoiceAtMs: undefined,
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
        voiceEnabled: formVoiceEnabled,
        textEnabled: formTextEnabled,
        done: false,
        missed: false,
        voiceAttempts: 0,
      };
      setReminders((prev) => [next, ...prev]);
      showToast(te ? 'రిమైండర్ సేవ్ అయింది' : 'Reminder saved');
    }
    setShowFormModal(false);

    // First-time reminder creation automatically requests notification permission + shows battery/exact alarm tip
    if (isNew) {
      const settings = loadReminderSettings();
      if (!settings.permissionPrompted) {
        saveReminderSettings({ ...settings, permissionPrompted: true }, true);
        setShowReliabilityNotice(true);
      }
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'default') {
        try {
          const result = await window.Notification.requestPermission();
          setNotifStatus(result);
        } catch {
          // ignore
        }
      }
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    stopReminderVoice();
    setReminders((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    setDeleteTarget(null);
    showToast(te ? 'రిమైండర్ తొలగించబడింది' : 'Reminder deleted');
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
      batchName: savedBatchName || 'All Birds',
      notes: medSuggestion.dose ? `${medSuggestion.dose}` : '',
      notifyBefore: 'same-time',
      voiceEnabled: true,
      textEnabled: true,
      done: false,
      missed: false,
      voiceAttempts: 0,
      sourceRef: ref,
    };
    setReminders((prev) => [newRem, ...prev]);
    showToast(te ? 'రోజువారీ మందు రిమైండర్ చేర్చబడింది' : 'Daily medicine reminder added');
  };

  const renderReminderCard = (r: HealthReminder, tab: MainTabKey) => {
    const meta = getTypeMeta(r.type);
    const Icon = meta.icon;
    const voiceOn = r.voiceEnabled !== false;
    const isMissed = tab === 'missed';
    const isDone = tab === 'completed';
    const isToday = !isMissed && !isDone && diffDaysFromToday(r.date) === 0;
    const displayTitle = te ? r.titleTe || meta.te : r.titleEn || meta.en;
    const displayBatch =
      r.batchName === 'All Birds' ? (te ? 'అన్ని కోళ్లు' : 'All Birds') : r.batchName;
    const snoozeActive = Boolean(r.snoozedUntilMs && r.snoozedUntilMs > Date.now());
    const snoozeClock = snoozeActive
      ? (() => {
          const d = new Date(r.snoozedUntilMs as number);
          const hh = String(d.getHours()).padStart(2, '0');
          const mm = String(d.getMinutes()).padStart(2, '0');
          return formatReminderTimeLabel(`${hh}:${mm}`, language);
        })()
      : null;

    // Missed cards MUST be ORANGE, NOT red!
    const cardSurface = isMissed
      ? 'border-[#F97316]/45 border-l-[5px] border-l-[#F97316] bg-[#FFF7ED]'
      : isToday
        ? 'border-[#F97316]/35 border-l-[5px] border-l-[#F97316] bg-white'
        : isDone
          ? 'border-[#0B4D2E]/12 bg-white opacity-90'
          : 'border-[#0B4D2E]/14 bg-white';

    const statusBadge = isMissed
      ? {
          label: te ? 'తప్పిపోయింది' : 'Missed',
          cls: 'bg-[#F97316] text-white',
        }
      : isDone
        ? {
            label: te ? 'పూర్తయింది' : 'Completed',
            cls: 'bg-[#0B4D2E] text-white',
          }
        : isToday
          ? {
              label: te ? 'ఈరోజు' : 'Today',
              cls: 'bg-[#F97316] text-white',
            }
          : {
              label: te ? 'రాబోయేది' : 'Upcoming',
              cls: 'bg-[#ECFDF3] text-[#0B4D2E]',
            };

    return (
      <div
        key={r.id}
        className={`rounded-[20px] border p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.06)] ${cardSurface}`}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              isMissed || meta.tone === 'orange'
                ? 'bg-[#F97316]/20 text-[#C2410C]'
                : 'bg-[#ECFDF3] text-[#0B4D2E]'
            }`}
          >
            <Icon className="h-5 w-5" strokeWidth={2.2} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
              {voiceOn && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B4D2E]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E]">
                  <Volume2 className="h-3 w-3" />
                  {te ? 'వాయిస్ ఆన్' : 'Voice ON'}
                </span>
              )}
              {typeof r.voiceAttempts === 'number' && r.voiceAttempts > 0 && !isDone && (
                <span className="rounded-lg bg-[#FFF7ED] border border-[#F97316]/35 px-2 py-0.5 text-[10px] font-extrabold text-[#C2410C] tabular-nums">
                  {te ? `${r.voiceAttempts}/3 సార్లు` : `${r.voiceAttempts}/3`}
                </span>
              )}
              {r.isSample && (
                <span className="rounded-lg border border-[#0B4D2E]/15 bg-[#FFFDF0] px-2 py-0.5 text-[9.5px] font-bold text-[#4B5C50]">
                  {te ? 'నమూనా' : 'Sample'}
                </span>
              )}
            </div>

            <p className={`mt-1.5 text-[14.5px] font-extrabold leading-tight ${isMissed ? 'text-[#C2410C]' : 'text-[#0B4D2E]'}`}>
              {displayTitle}
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-[#4B5C50]">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className={`h-3.5 w-3.5 ${isMissed ? 'text-[#F97316]' : 'text-[#0B4D2E]'}`} />
                {formatShortDate(r.date, te)} · {formatReminderTimeLabel(r.time, language)}
              </span>
              <span>• {getRepeatLabel(r.repeat, te)}</span>
              <span>• {displayBatch}</span>
            </div>

            {snoozeClock && (
              <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#C2410C]">
                <Clock className="h-3 w-3" />
                {te ? `వాయిదా సమయం: ${snoozeClock}` : `Snoozed until ${snoozeClock}`}
              </p>
            )}

            {r.notes && (
              <p className="mt-1 text-[11px] font-semibold text-[#4B5C50]">{r.notes}</p>
            )}
          </div>
        </div>

        {/* Actions: Done, Snooze 30 min, Edit, Delete */}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-[#0B4D2E]/10 pt-2.5">
          {!isDone && (
            <>
              <button
                type="button"
                onClick={() => handleSnooze30(r.id)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#F97316]/35 bg-white px-2.5 text-[10.5px] font-extrabold text-[#C2410C] active:scale-95"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{te ? '30 నిమి. వాయిదా' : 'Snooze 30 min'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleMarkDone(r.id)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#0B4D2E] px-2.5 text-[10.5px] font-extrabold text-white active:scale-95"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{te ? 'పూర్తి' : 'Done'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => openEditModal(r)}
            aria-label={te ? 'రిమైండర్ సవరించండి' : 'Edit reminder'}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#0B4D2E]/15 bg-[#FFFDF0] px-2.5 text-[10.5px] font-extrabold text-[#0B4D2E] active:scale-95"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{te ? 'మార్చు' : 'Edit'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            aria-label={te ? 'రిమైండర్ తొలగించండి' : 'Delete reminder'}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#0B4D2E]/15 bg-white px-2.5 text-[10.5px] font-extrabold text-[#4B5C50] active:scale-95"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{te ? 'తొలగించు' : 'Delete'}</span>
          </button>
        </div>
      </div>
    );
  };

  const activeList = tabBuckets[activeTab];

  return (
    <div className="relative min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-24 pt-1">
      {/* Header Row */}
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
          <h1 className="truncate text-[18.5px] font-extrabold leading-tight text-[#0B4D2E]">
            {te ? 'వాయిస్ రిమైండర్లు' : 'Reminders'}
          </h1>
        </div>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={te ? 'రిమైండర్ సెట్టింగ్‌లు' : 'Reminder Settings'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0B4D2E]/15 bg-white text-[#0B4D2E] shadow-xs active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        )}

        <div
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0B4D2E]/15 bg-white text-[#0B4D2E] shadow-xs"
          aria-label={
            te
              ? `ఈరోజు ${todayPendingCount} రిమైండర్లు`
              : `${todayPendingCount} reminders due today`
          }
        >
          <BellRing className="h-5 w-5" />
          {todayPendingCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-extrabold text-white">
              {todayPendingCount}
            </span>
          )}
        </div>
      </div>

      {/* Permission Warning Card */}
      <section
        className={`rounded-[18px] border px-3.5 py-3 shadow-xs ${
          notifStatus === 'granted'
            ? 'border-[#0B4D2E]/12 bg-white'
            : 'border-[#F97316]/40 bg-[#FFF7ED]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2">
            {notifStatus === 'granted' ? (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#F97316]" />
            )}
            <div className="min-w-0">
              <p
                className={`text-[12px] font-extrabold leading-snug ${
                  notifStatus === 'granted' ? 'text-[#0B4D2E]' : 'text-[#C2410C]'
                }`}
              >
                {notifStatus === 'granted'
                  ? te
                    ? 'వాయిస్ మరియు టెక్స్ట్ నోటిఫికేషన్లు ఆన్‌లో ఉన్నాయి'
                    : 'Voice & text notifications are active'
                  : te
                    ? 'అనుమతి లేకుండా వాయిస్ రిమైండర్ పనిచేయదు.'
                    : 'Voice reminder will not work without permission.'}
              </p>
            </div>
          </div>

          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="shrink-0 rounded-xl bg-[#F97316] px-3 py-1.5 text-[11px] font-extrabold text-white active:scale-95"
            >
              {te ? 'అనుమతి ఇవ్వండి' : 'Allow'}
            </button>
          )}
        </div>

        {(showReliabilityNotice || notifStatus === 'denied') && (
          <div className="mt-2 space-y-1.5 border-t border-[#F97316]/25 pt-2 text-[11px] font-semibold text-[#0B4D2E]">
            <p className="flex items-start gap-1.5">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F97316]" />
              <span>
                {te
                  ? 'ఖచ్చితమైన అలారం అనుమతిని ఫోన్ సెట్టింగ్‌లలో ఆన్ ఉంచండి.'
                  : 'Keep Exact Alarm permission enabled in phone Settings for timely reminders.'}
              </span>
            </p>
            <p className="flex items-start gap-1.5">
              <BatteryCharging className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F97316]" />
              <span>
                {te
                  ? 'యాప్ మూసివేసినప్పుడు అలర్ట్‌లు ఆగిపోకుండా బ్యాటరీ ఆప్టిమైజేషన్ ఆఫ్ చేయండి.'
                  : 'Turn off Battery Optimization so reminders are not delayed in the background.'}
              </span>
            </p>
          </div>
        )}
      </section>

      {/* Auto-suggestion from Dosage Calculator */}
      {medSuggestion && (
        <section className="rounded-[18px] border border-[#F97316]/35 bg-[#FFF7ED] p-3 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-[#C2410C]">
                {te ? 'రోజువారీ మందు రిమైండర్ సూచన' : 'Daily Medicine Reminder Suggestion'}
              </p>
              <p className="truncate text-[12.5px] font-extrabold text-[#0B4D2E]">
                {medSuggestion.medicine}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddMedicineSuggestion}
              className="shrink-0 rounded-xl bg-[#F97316] px-2.5 py-1.5 text-[10.5px] font-extrabold text-white active:scale-95"
            >
              {te ? 'చేర్చు' : 'Add Daily'}
            </button>
          </div>
        </section>
      )}

      {/* 3 Required Main Tabs: Upcoming, Completed, Missed */}
      <div className="grid grid-cols-3 gap-2 rounded-[18px] border border-[#0B4D2E]/12 bg-white p-1.5 shadow-xs">
        {(
          [
            { key: 'upcoming', en: 'Upcoming', te: 'రాబోయేవి', count: tabBuckets.upcoming.length },
            { key: 'completed', en: 'Completed', te: 'పూర్తయినవి', count: tabBuckets.completed.length },
            { key: 'missed', en: 'Missed', te: 'తప్పిపోయినవి', count: tabBuckets.missed.length },
          ] as Array<{ key: MainTabKey; en: string; te: string; count: number }>
        ).map((tab) => {
          const active = activeTab === tab.key;
          const isMissedTab = tab.key === 'missed';
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-h-[42px] flex-col items-center justify-center rounded-xl px-1.5 py-1 text-center transition-colors ${
                active
                  ? isMissedTab
                    ? 'bg-[#F97316] text-white shadow-xs'
                    : 'bg-[#0B4D2E] text-white shadow-xs'
                  : isMissedTab && tab.count > 0
                    ? 'bg-[#FFF7ED] text-[#C2410C]'
                    : 'text-[#0B4D2E]'
              }`}
            >
              <span className="text-[11.5px] font-extrabold leading-tight">
                {te ? tab.te : tab.en}
              </span>
              <span
                className={`text-[10px] font-bold tabular-nums ${
                  active ? 'text-white/90' : isMissedTab && tab.count > 0 ? 'text-[#C2410C]' : 'text-[#4B5C50]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Reminders List */}
      <div className="space-y-3">
        {activeList.length > 0 ? (
          activeList.map((r) => renderReminderCard(r, activeTab))
        ) : (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
            {activeTab === 'missed' ? (
              <AlertTriangle className="mx-auto h-8 w-8 text-[#F97316]/60" />
            ) : activeTab === 'completed' ? (
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
            ) : (
              <Bell className="mx-auto h-8 w-8 text-[#0B4D2E]/30" />
            )}
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {activeTab === 'upcoming'
                ? te
                  ? 'రాబోయే రిమైండర్లు లేవు'
                  : 'No upcoming reminders'
                : activeTab === 'completed'
                  ? te
                    ? 'పూర్తయిన రిమైండర్లు ఇంకా లేవు'
                    : 'No completed reminders yet'
                  : te
                    ? 'తప్పిపోయిన రిమైండర్లు లేవు'
                    : 'No missed reminders'}
            </p>
            {activeTab === 'upcoming' && (
              <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                {te
                  ? 'కొత్త వాయిస్ రిమైండర్ చేర్చడానికి కింద బటన్ నొక్కండి.'
                  : 'Tap the button below to create a voice reminder.'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Primary Orange Add Button */}
      <div className="sticky bottom-3 z-20 pt-1">
        <button
          type="button"
          onClick={openAddModal}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-[0_6px_20px_rgba(249,115,22,0.38)] active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.8} />
          <span>{te ? 'కొత్త రిమైండర్ చేర్చు' : 'Add Reminder'}</span>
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
                    ? 'రిమైండర్ మార్చండి'
                    : 'Edit Reminder'
                  : te
                    ? 'కొత్త రిమైండర్'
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
                  {te ? 'రిమైండర్ రకం' : 'Type'}
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as ReminderType)}
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                >
                  {REMINDER_TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {te ? item.te : item.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'రిమైండర్ పేరు' : 'Title'}
                </label>
                <input
                  type="text"
                  value={te ? formTitleTe : formTitleEn}
                  onChange={(e) =>
                    te ? setFormTitleTe(e.target.value) : setFormTitleEn(e.target.value)
                  }
                  placeholder={te ? getTypeMeta(formType).te : getTypeMeta(formType).en}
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

              {/* Voice Reminder & Text Reminder toggles (both default ON) */}
              <div className="space-y-2">
                <ToggleRow
                  label={te ? 'వాయిస్ రిమైండర్' : 'Voice Reminder'}
                  hint={
                    te
                      ? '1, 5, 15 నిమిషాలకు వాయిస్ వినిపిస్తుంది (గరిష్టం 3 సార్లు)'
                      : 'Speaks at 1, 5, 15 min if not Done (max 3 times)'
                  }
                  checked={formVoiceEnabled}
                  onChange={setFormVoiceEnabled}
                />
                <ToggleRow
                  label={te ? 'టెక్స్ట్ రిమైండర్' : 'Text Reminder'}
                  hint={
                    te
                      ? 'సమయానికి పూర్తి మరియు వాయిదా బటన్లతో నోటిఫికేషన్ వస్తుంది'
                      : 'Shows notification with Done & Snooze 30 min buttons'
                  }
                  checked={formTextEnabled}
                  onChange={setFormTextEnabled}
                />
              </div>

              {/* Test Voice Button */}
              <button
                type="button"
                onClick={handleTestVoice}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#F97316] bg-[#FFF7ED] text-xs font-extrabold text-[#C2410C] active:scale-[0.98]"
              >
                <Volume2 className="h-4 w-4" />
                <span>{te ? 'వాయిస్ పరీక్షించు' : 'Test Voice'}</span>
              </button>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'నోటిఫికేషన్ సమయం' : 'Notify'}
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
                  {te ? 'గమనిక' : 'Note'}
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
            <Trash2 className="mx-auto h-8 w-8 text-[#F97316]" />
            <h3 className="mt-2 text-[17px] font-extrabold text-[#0B4D2E]">
              {te ? 'రిమైండర్ తొలగించాలా?' : 'Delete Reminder?'}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#4B5C50]">
              {te
                ? `${deleteTarget.titleTe || getTypeMeta(deleteTarget.type).te}`
                : `${deleteTarget.titleEn || getTypeMeta(deleteTarget.type).en}`}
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
                className="min-h-[44px] rounded-2xl bg-[#F97316] text-xs font-extrabold text-white"
              >
                {te ? 'తొలగించు' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
