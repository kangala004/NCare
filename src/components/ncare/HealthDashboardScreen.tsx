import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  PhoneCall,
  Plus,
  ShieldCheck,
  Skull,
  Syringe,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const HEALTH_DASHBOARD_STORAGE_KEY = 'sv_farms_health_dashboard_records_v1';

type BirdTypeKey = 'Hen' | 'Rooster' | 'Chick';
type RecordStatus = 'Recovered' | 'Under Treatment';

interface HealthDashboardRecord {
  id: string;
  date: string;
  birdType: BirdTypeKey;
  age: string;
  problem: string;
  medicine: string;
  notes?: string;
  status: RecordStatus;
}

const BIRD_TYPE_OPTIONS: Array<{ value: BirdTypeKey; en: string; te: string }> = [
  { value: 'Hen', en: 'Hen', te: 'కోడిపెట్ట' },
  { value: 'Rooster', en: 'Rooster', te: 'కోడిపుంజు' },
  { value: 'Chick', en: 'Chick', te: 'కోడిపిల్ల' },
];

const SYMPTOM_OPTIONS: Array<{ value: string; te: string }> = [
  { value: 'Dullness', te: 'నీరసం' },
  { value: 'Not Eating', te: 'మేత తినకపోవడం' },
  { value: 'Swollen Eye', te: 'కన్ను వాపు' },
  { value: 'Cold & Cough', te: 'జలుబు & దగ్గు' },
  { value: 'Loose Droppings', te: 'విరేచనాలు' },
  { value: 'Bloody Droppings', te: 'రక్త విరేచనాలు' },
  { value: 'Limping', te: 'కాలు నొప్పి' },
  { value: 'Fever / Warm Body', te: 'జ్వరం' },
];

const MEDICINE_TEXT_MAP: Record<string, string> = {
  'ORS & Electrolyte Water': 'ORS & ఎలక్ట్రోలైట్ నీరు',
  'Warm Brooding & Vet Tonic': 'వెచ్చని బ్రూడింగ్ & వెట్ టానిక్',
  'Eye Wash & Isolation': 'కంటి శుభ్రత & వేరుచేయడం',
  'Probiotic Water (3 days)': 'ప్రోబయోటిక్ నీరు (3 రోజులు)',
  'Glucose Water & B-Complex': 'గ్లూకోజ్ నీరు & B-కాంప్లెక్స్',
  'Rest & Calcium Supplement': 'విశ్రాంతి & కాల్షియం సప్లిమెంట్',
  'Observation & Vet Advice': 'పర్యవేక్షణ & వెట్ సలహా',
};

const AGE_TEXT_MAP: Record<string, string> = {
  '7 months': '7 నెలలు',
  '4 weeks': '4 వారాలు',
  '10 months': '10 నెలలు',
  '6 months': '6 నెలలు',
  '5 weeks': '5 వారాలు',
  '8 months': '8 నెలలు',
  'Not specified': 'పేర్కొనలేదు',
};

const DAY_LABEL_MAP: Record<string, string> = {
  Mon: 'సోమ',
  Tue: 'మంగళ',
  Wed: 'బుధ',
  Thu: 'గురు',
  Fri: 'శుక్ర',
  Sat: 'శని',
  Sun: 'ఆది',
};

const BASE_TOTAL_BIRDS = 120;
const BASE_DEATHS_THIS_WEEK = 3;

const INITIAL_RECORDS: HealthDashboardRecord[] = [
  {
    id: 'hr-1',
    date: '2026-12-27',
    birdType: 'Hen',
    age: '7 months',
    problem: 'Dullness / నీరసం',
    medicine: 'ORS & Electrolyte Water',
    status: 'Under Treatment',
  },
  {
    id: 'hr-2',
    date: '2026-12-26',
    birdType: 'Chick',
    age: '4 weeks',
    problem: 'Cold & Cough / జలుబు & దగ్గు',
    medicine: 'Warm Brooding & Vet Tonic',
    status: 'Under Treatment',
  },
  {
    id: 'hr-3',
    date: '2026-12-25',
    birdType: 'Rooster',
    age: '10 months',
    problem: 'Swollen Eye / కన్ను వాపు',
    medicine: 'Eye Wash & Isolation',
    status: 'Under Treatment',
  },
  {
    id: 'hr-4',
    date: '2026-12-24',
    birdType: 'Hen',
    age: '6 months',
    problem: 'Loose Droppings / విరేచనాలు',
    medicine: 'Probiotic Water (3 days)',
    status: 'Recovered',
  },
  {
    id: 'hr-5',
    date: '2026-12-23',
    birdType: 'Chick',
    age: '5 weeks',
    problem: 'Not Eating / మేత తినకపోవడం',
    medicine: 'Glucose Water & B-Complex',
    status: 'Under Treatment',
  },
  {
    id: 'hr-6',
    date: '2026-12-22',
    birdType: 'Hen',
    age: '8 months',
    problem: 'Limping / కాలు నొప్పి',
    medicine: 'Rest & Calcium Supplement',
    status: 'Under Treatment',
  },
];

const LAST_7_DAYS_BASE: Array<{ day: string; healthy: number; sick: number; deaths: number }> = [
  { day: 'Mon', healthy: 115, sick: 4, deaths: 1 },
  { day: 'Tue', healthy: 116, sick: 4, deaths: 0 },
  { day: 'Wed', healthy: 114, sick: 5, deaths: 1 },
  { day: 'Thu', healthy: 115, sick: 5, deaths: 0 },
  { day: 'Fri', healthy: 113, sick: 6, deaths: 1 },
  { day: 'Sat', healthy: 113, sick: 5, deaths: 0 },
  { day: 'Sun', healthy: 112, sick: 5, deaths: 0 },
];

function getBirdTypeLabel(type: BirdTypeKey, te: boolean): string {
  const found = BIRD_TYPE_OPTIONS.find((b) => b.value === type);
  return found ? (te ? found.te : found.en) : type;
}

function getLocalizedProblem(problem: string, te: boolean): string {
  if (problem.includes(' / ')) {
    const parts = problem.split(' / ');
    return te ? parts[1] || parts[0] : parts[0];
  }
  const match = SYMPTOM_OPTIONS.find((s) => s.value === problem || s.te === problem);
  if (match) return te ? match.te : match.value;
  return problem;
}

function getLocalizedMedicine(medicine: string, te: boolean): string {
  if (te && MEDICINE_TEXT_MAP[medicine]) return MEDICINE_TEXT_MAP[medicine];
  return medicine;
}

function getLocalizedAge(age: string, te: boolean): string {
  if (te && AGE_TEXT_MAP[age]) return AGE_TEXT_MAP[age];
  return age;
}

function formatDisplayDate(iso: string, te: boolean): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(te ? 'te-IN' : 'en-GB', { day: '2-digit', month: 'short' });
}

function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadSavedRecords(): HealthDashboardRecord[] {
  try {
    const raw = window.localStorage.getItem(HEALTH_DASHBOARD_STORAGE_KEY);
    if (!raw) return INITIAL_RECORDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as HealthDashboardRecord[];
    }
    return INITIAL_RECORDS;
  } catch {
    return INITIAL_RECORDS;
  }
}

interface HealthDashboardScreenProps {
  language: Language;
  onBack: () => void;
  onAddDeathRecord?: () => void;
  onVaccinationDone?: () => void;
}

export function HealthDashboardScreen({
  language,
  onBack,
  onAddDeathRecord,
  onVaccinationDone,
}: HealthDashboardScreenProps) {
  const te = language === 'te';
  const [records, setRecords] = useState<HealthDashboardRecord[]>(() => loadSavedRecords());
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Sick Bird form fields
  const [birdType, setBirdType] = useState<BirdTypeKey>('Hen');
  const [age, setAge] = useState('');
  const [symptom, setSymptom] = useState(SYMPTOM_OPTIONS[0].value);
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState('');

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setRecords(loadSavedRecords());
    };
    window.addEventListener('svfarms-health-synced', onSynced);
    return () => window.removeEventListener('svfarms-health-synced', onSynced);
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
    persistHealthKey('sv_farms_health_dashboard_records_v1', records);
  }, [records]);

  // Dynamic counts driven by localStorage records (starts at 120 / 112 / 5 / 3)
  const sickCount = useMemo(
    () => records.filter((r) => r.status === 'Under Treatment').length,
    [records]
  );
  const totalBirds = BASE_TOTAL_BIRDS;
  const deathsThisWeek = BASE_DEATHS_THIS_WEEK;
  const healthyCount = Math.max(0, totalBirds - sickCount - deathsThisWeek);

  const chartDays = useMemo(() => {
    return LAST_7_DAYS_BASE.map((entry, idx) =>
      idx === LAST_7_DAYS_BASE.length - 1
        ? { ...entry, healthy: healthyCount, sick: sickCount }
        : entry
    );
  }, [healthyCount, sickCount]);

  const maxHealthy = Math.max(120, ...chartDays.map((d) => d.healthy));
  const maxSmall = Math.max(8, ...chartDays.map((d) => Math.max(d.sick, d.deaths)));

  const handleSaveSickBird = (e: FormEvent) => {
    e.preventDefault();
    const symMeta = SYMPTOM_OPTIONS.find((s) => s.value === symptom);
    const problemText = symMeta ? `${symMeta.value} / ${symMeta.te}` : symptom;
    const newRecord: HealthDashboardRecord = {
      id: `hr-${Date.now()}`,
      date: getTodayDateISO(),
      birdType,
      age: age.trim() || 'Not specified',
      problem: problemText,
      medicine: notes.trim() ? notes.trim() : 'Observation & Vet Advice',
      notes: notes.trim() || undefined,
      status: 'Under Treatment',
    };
    setRecords((prev) => [newRecord, ...prev]);
    setBirdType('Hen');
    setAge('');
    setSymptom(SYMPTOM_OPTIONS[0].value);
    setNotes('');
    setShowAddModal(false);
    setToast(te ? 'సేవ్ అయింది! అనారోగ్య కోడి చేర్చబడింది.' : 'Saved! Sick bird added.');
    window.setTimeout(() => setToast(''), 2800);
  };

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
            {te ? 'ఆరోగ్య వివరాలు' : 'Health Dashboard'}
          </h1>
        </div>
      </div>

      {/* 1. Farm Health Score Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_4px_14px_rgba(11,77,46,0.07)]">
        <div className="flex items-center gap-4">
          <div className="flex h-[84px] w-[84px] shrink-0 flex-col items-center justify-center rounded-full bg-[#0B4D2E] text-white shadow-md ring-4 ring-[#16A34A]/20">
            <span className="text-[24px] font-extrabold leading-none tabular-nums">85</span>
            <span className="mt-0.5 text-[11px] font-bold text-white/80">/100</span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B4D2E]/65">
              {te ? 'ఫారమ్ ఆరోగ్య స్కోరు' : 'Farm Health Score'}
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#16A34A]" />
              <p className="text-[20px] font-extrabold leading-tight text-[#0B4D2E]">
                {te ? 'బాగుంది' : 'Good'}
              </p>
            </div>
            <p className="mt-1 text-[11px] font-semibold leading-snug text-[#4B5C50]">
              {te
                ? 'టీకాలు, మరణాలు, మేత మరియు లక్షణాల ఆధారంగా'
                : 'Based on vaccination, mortality, feed and symptoms'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Today Summary - 2x2 Grid Cards */}
      <section className="space-y-2">
        <h2 className="px-1 text-[14px] font-extrabold text-[#0B4D2E]">
          {te ? 'నేటి వివరాలు' : 'Today Summary'}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[18px] border border-[#0B4D2E]/10 bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B4D2E]/10 text-[#0B4D2E]">
              <HeartPulse className="h-5 w-5" />
            </div>
            <p className="mt-2 text-[26px] font-extrabold leading-none text-[#0B4D2E] tabular-nums">
              {totalBirds}
            </p>
            <p className="mt-1 text-[12px] font-bold text-[#0B4D2E]">
              {te ? 'మొత్తం కోళ్లు' : 'Total Birds'}
            </p>
          </div>

          <div className="rounded-[18px] border border-[#16A34A]/20 bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#16A34A]/15 text-[#16A34A]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="mt-2 text-[26px] font-extrabold leading-none text-[#16A34A] tabular-nums">
              {healthyCount}
            </p>
            <p className="mt-1 text-[12px] font-bold text-[#0B4D2E]">
              {te ? 'ఆరోగ్యంగా' : 'Healthy'}
            </p>
          </div>

          <div className="rounded-[18px] border border-[#F97316]/30 bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F97316]/15 text-[#F97316]">
              <Activity className="h-5 w-5" />
            </div>
            <p className="mt-2 text-[26px] font-extrabold leading-none text-[#F97316] tabular-nums">
              {sickCount}
            </p>
            <p className="mt-1 text-[12px] font-bold text-[#0B4D2E]">
              {te ? 'అనారోగ్యం' : 'Sick'}
            </p>
          </div>

          <div className="rounded-[18px] border border-[#DC2626]/20 bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DC2626]/12 text-[#DC2626]">
              <Skull className="h-5 w-5" />
            </div>
            <p className="mt-2 text-[26px] font-extrabold leading-none text-[#DC2626] tabular-nums">
              {deathsThisWeek}
            </p>
            <p className="mt-1 text-[12px] font-bold text-[#0B4D2E]">
              {te ? 'ఈ వారం మరణాలు' : 'Deaths This Week'}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Alerts Card - Orange Left Border */}
      <section className="rounded-[20px] border border-[#F97316]/25 border-l-[5px] border-l-[#F97316] bg-white p-4 shadow-[0_3px_12px_rgba(249,115,22,0.08)]">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 shrink-0 text-[#F97316]" />
          <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
            {te ? 'హెచ్చరికలు' : 'Alerts'}
          </h2>
        </div>
        <ul className="mt-2.5 space-y-2 text-[12px] font-bold text-[#0B4D2E]">
          <li className="flex items-start gap-2 rounded-xl bg-[#FFFDF0] px-3 py-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
            <span>{te ? 'రేపు టీకా ఉంది' : 'Vaccination due tomorrow'}</span>
          </li>
          <li className="flex items-start gap-2 rounded-xl bg-[#FFFDF0] px-3 py-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
            <span>
              {te
                ? `${sickCount} కోళ్లు నీరసంగా ఉన్నాయి`
                : `${sickCount} birds showing dullness`}
            </span>
          </li>
          <li className="flex items-start gap-2 rounded-xl bg-[#FFFDF0] px-3 py-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
            <span>{te ? 'ఈరోజు నీటి ట్యాంక్ శుభ్రం చేయండి' : 'Clean water tank today'}</span>
          </li>
        </ul>
      </section>

      {/* 4. Quick Actions - 4 Buttons */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <h2 className="mb-3 text-[14.5px] font-extrabold text-[#0B4D2E]">
          {te ? 'త్వరిత చర్యలు' : 'Quick Actions'}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#F97316] px-2.5 py-2.5 text-center text-white shadow-sm active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5" strokeWidth={2.8} />
            <span className="text-[11.5px] font-extrabold leading-tight">
              {te ? 'అనారోగ్య కోడి చేర్చు' : 'Add Sick Bird'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onAddDeathRecord?.()}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 py-2.5 text-center text-[#0B4D2E] active:scale-[0.98]"
          >
            <Skull className="h-4.5 w-4.5 text-[#DC2626]" />
            <span className="text-[11.5px] font-extrabold leading-tight">
              {te ? 'మరణం నమోదు' : 'Add Death Record'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onVaccinationDone?.()}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 py-2.5 text-center text-[#0B4D2E] active:scale-[0.98]"
          >
            <Syringe className="h-4.5 w-4.5 text-[#16A34A]" />
            <span className="text-[11.5px] font-extrabold leading-tight">
              {te ? 'టీకా వేశాను' : 'Vaccination Done'}
            </span>
          </button>

          <a
            href="tel:1962"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#0B4D2E] px-2.5 py-2.5 text-center text-white shadow-sm active:scale-[0.98]"
          >
            <PhoneCall className="h-4.5 w-4.5" />
            <span className="text-[11.5px] font-extrabold leading-tight">
              {te ? 'పశువైద్యుడికి కాల్' : 'Call Vet'}
            </span>
          </a>
        </div>
      </section>

      {/* 5. Last 7 Days Chart (Pure CSS div bars, no external library) */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
            {te ? 'గత 7 రోజులు' : 'Last 7 Days'}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-bold text-[#0B4D2E]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0B4D2E]" />
              {te ? 'ఆరోగ్యం' : 'Healthy'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#F97316]" />
              {te ? 'అనారోగ్యం' : 'Sick'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#DC2626]" />
              {te ? 'మరణాలు' : 'Deaths'}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 items-end gap-1.5 rounded-2xl bg-[#FFFDF0] px-2 pb-2 pt-4">
          {chartDays.map((item) => {
            const healthyH = Math.max(8, Math.round((item.healthy / maxHealthy) * 92));
            const sickH = item.sick > 0 ? Math.max(10, Math.round((item.sick / maxSmall) * 56)) : 3;
            const deathH =
              item.deaths > 0 ? Math.max(10, Math.round((item.deaths / maxSmall) * 56)) : 3;
            return (
              <div key={item.day} className="flex flex-col items-center">
                <div className="flex h-[96px] items-end gap-[2px]">
                  <div
                    title={`${te ? 'ఆరోగ్యం' : 'Healthy'}: ${item.healthy}`}
                    className="w-[7px] rounded-t-sm bg-[#0B4D2E] transition-all"
                    style={{ height: `${healthyH}px` }}
                  />
                  <div
                    title={`${te ? 'అనారోగ్యం' : 'Sick'}: ${item.sick}`}
                    className="w-[7px] rounded-t-sm bg-[#F97316] transition-all"
                    style={{ height: `${sickH}px` }}
                  />
                  <div
                    title={`${te ? 'మరణాలు' : 'Deaths'}: ${item.deaths}`}
                    className="w-[7px] rounded-t-sm bg-[#DC2626] transition-all"
                    style={{ height: `${deathH}px` }}
                  />
                </div>
                <span className="mt-1.5 text-[10px] font-bold text-[#0B4D2E]">
                  {te ? DAY_LABEL_MAP[item.day] || item.day : item.day}
                </span>
                <span className="text-[8.5px] font-semibold text-[#4B5C50] tabular-nums">
                  {item.sick}/{item.deaths}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-1.5 text-center text-[10px] font-semibold text-[#4B5C50]">
          {te
            ? 'ఆరోగ్యం (ఆకుపచ్చ) · అనారోగ్యం (నారింజ) · మరణాలు (ఎరుపు)'
            : 'Healthy (Green) · Sick (Orange) · Deaths (Red)'}
        </p>
      </section>

      {/* 6. Recent Health Records List */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[#0B4D2E]" />
            <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'ఇటీవలి ఆరోగ్య రికార్డులు' : 'Recent Health Records'}
            </h2>
          </div>
          <span className="rounded-full bg-[#0B4D2E]/10 px-2 py-0.5 text-[10.5px] font-extrabold text-[#0B4D2E] tabular-nums">
            {records.length}
          </span>
        </div>

        <div className="space-y-2.5">
          {records.map((rec) => {
            const recovered = rec.status === 'Recovered';
            return (
              <div
                key={rec.id}
                className="rounded-2xl border border-[#0B4D2E]/10 bg-[#FFFDF0] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold text-[#4B5C50]">
                      {formatDisplayDate(rec.date, te)} · {getBirdTypeLabel(rec.birdType, te)}
                      {rec.age ? ` (${getLocalizedAge(rec.age, te)})` : ''}
                    </p>
                    <p className="mt-0.5 text-[13px] font-extrabold text-[#0B4D2E]">
                      {getLocalizedProblem(rec.problem, te)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold leading-none text-white ${
                      recovered ? 'bg-[#16A34A]' : 'bg-[#F97316]'
                    }`}
                  >
                    {recovered
                      ? te ? 'కోలుకుంది' : 'Recovered'
                      : te ? 'చికిత్సలో ఉంది' : 'Under Treatment'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] font-semibold text-[#4B5C50]">
                  <span className="font-bold text-[#0B4D2E]">{te ? 'మందు:' : 'Medicine:'}</span>{' '}
                  {getLocalizedMedicine(rec.medicine, te)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Sick Bird Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#0B4D2E]">
                  {te ? 'అనారోగ్య కోడి చేర్చు' : 'Add Sick Bird'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSickBird} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="hd-bird-type"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'కోడి రకం' : 'Bird Type'}
                </label>
                <select
                  id="hd-bird-type"
                  value={birdType}
                  onChange={(e) => setBirdType(e.target.value as BirdTypeKey)}
                  className="min-h-[46px] w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                >
                  {BIRD_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {te ? opt.te : opt.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hd-bird-age"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'వయస్సు' : 'Age'}
                </label>
                <input
                  id="hd-bird-age"
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={te ? 'ఉదా. 6 నెలలు' : 'e.g. 6 months'}
                  className="min-h-[46px] w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] placeholder:font-medium placeholder:text-[#4B5C50]/60"
                />
              </div>

              <div>
                <label
                  htmlFor="hd-symptoms"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'లక్షణాలు' : 'Symptoms'}
                </label>
                <select
                  id="hd-symptoms"
                  value={symptom}
                  onChange={(e) => setSymptom(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                >
                  {SYMPTOM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {te ? opt.te : opt.value}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hd-notes"
                  className="mb-1 block text-xs font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'గమనికలు' : 'Notes'}
                </label>
                <textarea
                  id="hd-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={te ? 'ఇచ్చిన మందు లేదా గమనికలు' : 'Medicine given or observations'}
                  className="w-full rounded-xl border-2 border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 py-2.5 text-sm font-semibold text-[#0B4D2E] placeholder:font-medium placeholder:text-[#4B5C50]/60"
                />
              </div>

              <button
                type="submit"
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md active:scale-[0.98]"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>{te ? 'సేవ్ చేయండి' : 'Save'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Saved Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
