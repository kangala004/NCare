import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  MessageCircle,
  Pencil,
  Pill,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Camera,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

export const TREATMENT_RECORDS_COMMON_KEY = 'svfarms_treatment_records';
const LEGACY_CALC_RECORDS_KEY = 'sv_farms_treatment_records_v1';
const HEALTH_DASHBOARD_KEY = 'sv_farms_health_dashboard_records_v1';
const VAC_BATCH_KEY = 'sv_farms_ph_batch_v1';

type BirdType = 'Chick' | 'Hen' | 'Rooster' | 'Mixed';
type TreatmentType = 'Medicine' | 'Home Remedy' | 'Both' | 'Vet Treatment';
type RecordStatus = 'Under Treatment' | 'Recovered' | 'Partially Recovered' | 'Died';
type FilterChipKey = 'all' | 'under-treatment' | 'recovered' | 'died' | 'this-month';
type DateRangeKey = 'all' | '7d' | '30d';

interface FollowUpNote {
  id: string;
  date: string;
  improvementPct: number;
  eating: 'Yes' | 'No';
  deathsToday: number;
  notes: string;
}

interface TreatmentRecord {
  id: string;
  date: string; // YYYY-MM-DD
  batchName: string;
  birdType: BirdType;
  affectedCount: number;
  totalBirds: number;
  age?: string;
  diseaseEn: string;
  diseaseTe: string;
  symptoms: string[];
  treatmentType: TreatmentType;
  medicineName: string;
  dose: string;
  days: number;
  withdrawalEggDays: number;
  withdrawalMeatDays: number;
  homeRemedyName?: string;
  vetName?: string;
  vetMobile?: string;
  costRs: number;
  status: RecordStatus;
  notes?: string;
  photoPreview?: string;
  followUps: FollowUpNote[];
  sourceRef?: string;
}

const DISEASES_LIST = [
  { en: 'Ranikhet / Newcastle Disease', te: 'రాణిఖేత్ / కొక్కెర వ్యాధి' },
  { en: 'Gumboro / IBD', te: 'గంబోరో వ్యాధి (IBD)' },
  { en: 'Fowl Pox', te: 'కోళ్ల మసూచి' },
  { en: "Marek's Disease", te: 'మారెక్స్ వ్యాధి' },
  { en: 'CRD / Respiratory Disease', te: 'సి.ఆర్.డి. / శ్వాసకోశ వ్యాధి' },
  { en: 'Fowl Cholera', te: 'ఫౌల్ కలరా' },
  { en: 'Coccidiosis', te: 'కాక్సిడియోసిస్' },
  { en: 'Worms', te: 'నులిపురుగులు' },
  { en: 'Lice & Mites', te: 'పేలు & చిమట' },
  { en: 'Calcium Deficiency', te: 'కాల్షియం లోపం' },
  { en: 'Vitamin B Deficiency', te: 'విటమిన్ బి లోపం' },
  { en: 'Heat Stress', te: 'వడదెబ్బ / ఎండ వేడి' },
  { en: 'Other', te: 'ఇతర సమస్య' },
];

const MEDICINES_WITHDRAWAL: Array<{
  name: string;
  eggDays: number;
  meatDays: number;
}> = [
  { name: 'Oxytetracycline', eggDays: 14, meatDays: 21 },
  { name: 'Enrofloxacin', eggDays: 14, meatDays: 14 },
  { name: 'Amoxicillin', eggDays: 7, meatDays: 14 },
  { name: 'Vitamin B Complex', eggDays: 0, meatDays: 0 },
  { name: 'Vitamin AD3E', eggDays: 0, meatDays: 0 },
  { name: 'Calcium + Vitamin D3', eggDays: 0, meatDays: 0 },
  { name: 'Albendazole', eggDays: 7, meatDays: 14 },
  { name: 'Levamisole', eggDays: 7, meatDays: 7 },
  { name: 'Liver Tonic', eggDays: 0, meatDays: 0 },
  { name: 'Electrolyte + Glucose', eggDays: 0, meatDays: 0 },
  { name: 'Povidone Iodine', eggDays: 0, meatDays: 0 },
  { name: 'Gentamicin Eye Drops', eggDays: 5, meatDays: 7 },
  { name: 'Other', eggDays: 0, meatDays: 0 },
];

const HOME_REMEDIES_LIST = [
  'Turmeric Water / పసుపు నీరు',
  'Garlic + Ginger Water / వెల్లుల్లి + అల్లం నీరు',
  'Tulsi Leaves Water / తులసి ఆకుల నీరు',
  'Buttermilk / మజ్జిగ',
  'Neem Leaves / వేప ఆకులు',
  'Coconut Oil + Turmeric Paste / కొబ్బరి నూనె + పసుపు',
  'Jaggery Water / బెల్లం నీరు',
  'Banana + Curd / అరటిపండు + పెరుగు',
  'Calcium - Crushed Shell / గుల్ల పొడి',
  'Aloe Vera Gel in Water / కలబంద గుజ్జు నీరు',
];

const SYMPTOM_OPTIONS = [
  'Not eating',
  'Dull',
  'Sneezing',
  'Breathing sound',
  'Green diarrhoea',
  'White diarrhoea',
  'Blood diarrhoea',
  'Eye swelling',
  'Leg weakness',
  'Neck twisting',
  'Egg drop',
  'Sudden death',
];

const SYMPTOM_TE: Record<string, string> = {
  'Not eating': 'మేత తినకపోవడం',
  Dull: 'నీరసం',
  Sneezing: 'తుమ్ములు',
  'Breathing sound': 'శ్వాస శబ్దం',
  'Green diarrhoea': 'ఆకుపచ్చ విరేచనాలు',
  'White diarrhoea': 'తెలుపు విరేచనాలు',
  'Blood diarrhoea': 'రక్త విరేచనాలు',
  'Eye swelling': 'కంటి వాపు',
  'Leg weakness': 'కాళ్ల బలహీనత',
  'Neck twisting': 'మెడ తిరుగుడు',
  'Egg drop': 'గుడ్ల తగ్గుదల',
  'Sudden death': 'ఆకస్మిక మరణం',
};

const BIRD_TYPE_TE: Record<BirdType, string> = {
  Chick: 'కోడిపిల్ల',
  Hen: 'కోడిపెట్ట',
  Rooster: 'కోడిపుంజు',
  Mixed: 'అన్నీ',
};

const TREATMENT_TYPE_TE: Record<TreatmentType, string> = {
  Medicine: 'మందు',
  'Home Remedy': 'ఇంటి చిట్కా',
  Both: 'రెండూ',
  'Vet Treatment': 'పశువైద్యుల చికిత్స',
};

const STATUS_TE: Record<RecordStatus, string> = {
  'Under Treatment': 'చికిత్సలో',
  Recovered: 'కోలుకుంది',
  'Partially Recovered': 'పాక్షికంగా కోలుకుంది',
  Died: 'మరణం',
};

function formatRemedyDisplay(raw: string, te: boolean): string {
  const [enPart, tePart] = raw.split(' / ');
  return te ? tePart || enPart : enPart;
}

const FILTER_CHIPS: Array<{ key: FilterChipKey; en: string; te: string }> = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'under-treatment', en: 'Under Treatment', te: 'చికిత్సలో' },
  { key: 'recovered', en: 'Recovered', te: 'కోలుకున్నవి' },
  { key: 'died', en: 'Died', te: 'మరణం' },
  { key: 'this-month', en: 'This Month', te: 'ఈ నెల' },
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

function getSavedBatchName(): string | null {
  try {
    const raw = window.localStorage.getItem(VAC_BATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.name ? String(parsed.name) : null;
  } catch {
    return null;
  }
}

function getMedicineWithdrawal(name: string): { eggDays: number; meatDays: number } {
  const found = MEDICINES_WITHDRAWAL.find((m) => m.name === name);
  return found ? { eggDays: found.eggDays, meatDays: found.meatDays } : { eggDays: 0, meatDays: 0 };
}

function getDiseaseTe(nameEn: string): string {
  return DISEASES_LIST.find((d) => d.en === nameEn)?.te || '';
}

function syncRecordToHealthDashboard(records: TreatmentRecord[]) {
  try {
    const rawDash = window.localStorage.getItem(HEALTH_DASHBOARD_KEY);
    const parsed = rawDash ? JSON.parse(rawDash) : [];
    const safeList = Array.isArray(parsed) ? parsed : [];
    // Keep non-treatment-synced existing entries intact, update/insert tr- records
    const preserved = safeList.filter(
      (item: { id?: string }) => !String(item?.id || '').startsWith('svtr-')
    );
    const mapped = records.map((r) => ({
      id: `svtr-${r.id}`,
      date: r.date,
      birdType: r.birdType === 'Mixed' ? 'Hen' : r.birdType,
      age: r.age || `${r.affectedCount} birds`,
      problem: `${r.diseaseEn}${r.diseaseTe ? ` / ${r.diseaseTe}` : ''}`,
      medicine:
        r.treatmentType === 'Home Remedy'
          ? r.homeRemedyName || 'Home Remedy'
          : `${r.medicineName}${r.dose ? ` (${r.dose})` : ''}`,
      notes: r.notes,
      status: r.status === 'Under Treatment' ? 'Under Treatment' : 'Recovered',
    }));
    persistHealthKey('sv_farms_health_dashboard_records_v1', [...mapped, ...preserved]);
  } catch {
    // ignore storage errors
  }
}

function loadAndMergeTreatmentRecords(): {
  records: TreatmentRecord[];
  latestCalcPrefill: { medicine: string; dose: string } | null;
} {
  let list: TreatmentRecord[] = [];
  let latestCalcPrefill: { medicine: string; dose: string } | null = null;

  try {
    const raw = window.localStorage.getItem(TREATMENT_RECORDS_COMMON_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed as TreatmentRecord[];
      }
    }
  } catch {
    list = [];
  }

  // Merge Dosage Calculator treatment record queue if present
  try {
    const rawCalc = window.localStorage.getItem(LEGACY_CALC_RECORDS_KEY);
    if (rawCalc) {
      const calcItems = JSON.parse(rawCalc);
      if (Array.isArray(calcItems) && calcItems.length > 0) {
        let changed = false;
        for (const item of calcItems) {
          const ref = `calc:${item.id}`;
          if (!list.some((r) => r.sourceRef === ref)) {
            const med = String(item.medicine || 'Other');
            const wd = getMedicineWithdrawal(med);
            const newRec: TreatmentRecord = {
              id: `tr-calc-${item.id || Date.now()}`,
              date: String(item.date || getTodayISO()),
              batchName: getSavedBatchName() || 'All Birds',
              birdType: (item.birdType as BirdType) || 'Hen',
              affectedCount: Math.max(1, Number(item.birdsCount) || 1),
              totalBirds: Math.max(1, Number(item.birdsCount) || 1),
              diseaseEn: 'Other',
              diseaseTe: 'ఇతర సమస్య',
              symptoms: [],
              treatmentType: 'Medicine',
              medicineName: med,
              dose: String(item.dose || ''),
              days: 3,
              withdrawalEggDays: wd.eggDays,
              withdrawalMeatDays: wd.meatDays,
              costRs: 0,
              status: 'Under Treatment',
              notes: String(item.notes || 'Added from Dosage Calculator'),
              followUps: [],
              sourceRef: ref,
            };
            list.unshift(newRec);
            changed = true;
            if (!latestCalcPrefill) {
              latestCalcPrefill = { medicine: med, dose: String(item.dose || '') };
            }
          }
        }
        if (changed) {
          // Persisted via healthSync when user makes an authenticated change
        }
      }
    }
  } catch {
    // ignore merge issues
  }

  return { records: list, latestCalcPrefill };
}

interface TreatmentRecordsScreenProps {
  onBack: () => void;
  language: Language;
}

export function TreatmentRecordsScreen({ onBack, language }: TreatmentRecordsScreenProps) {
  const te = language === 'te';
  const initialData = useMemo(() => loadAndMergeTreatmentRecords(), []);
  const [records, setRecords] = useState<TreatmentRecord[]>(initialData.records);

  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChipKey>('all');
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');
  const [toast, setToast] = useState('');

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TreatmentRecord | null>(null);

  // Add/Edit form state
  const savedBatchName = useMemo(() => getSavedBatchName(), []);
  const batchOptions = useMemo(
    () => (savedBatchName ? [savedBatchName, 'All Birds'] : ['All Birds']),
    [savedBatchName]
  );

  const [formDate, setFormDate] = useState(getTodayISO());
  const [formBatch, setFormBatch] = useState(batchOptions[0]);
  const [formBirdType, setFormBirdType] = useState<BirdType>('Hen');
  const [formAffected, setFormAffected] = useState('1');
  const [formTotalBirds, setFormTotalBirds] = useState('20');
  const [formAge, setFormAge] = useState('');
  const [formDisease, setFormDisease] = useState(DISEASES_LIST[0].en);
  const [formSymptoms, setFormSymptoms] = useState<string[]>([]);
  const [formTreatmentType, setFormTreatmentType] = useState<TreatmentType>('Medicine');
  const [formMedicine, setFormMedicine] = useState(MEDICINES_WITHDRAWAL[0].name);
  const [formDose, setFormDose] = useState('');
  const [formDays, setFormDays] = useState('3');
  const [formHomeRemedy, setFormHomeRemedy] = useState(HOME_REMEDIES_LIST[0]);
  const [formVetName, setFormVetName] = useState('');
  const [formVetMobile, setFormVetMobile] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formStatus, setFormStatus] = useState<RecordStatus>('Under Treatment');
  const [formNotes, setFormNotes] = useState('');
  const [formPhoto, setFormPhoto] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  // Follow-up form state inside detail modal
  const [fuDate, setFuDate] = useState(getTodayISO());
  const [fuImprovement, setFuImprovement] = useState('50');
  const [fuEating, setFuEating] = useState<'Yes' | 'No'>('Yes');
  const [fuDeaths, setFuDeaths] = useState('0');
  const [fuNotes, setFuNotes] = useState('');
  const [fuStatus, setFuStatus] = useState<RecordStatus>('Under Treatment');

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setRecords(loadAndMergeTreatmentRecords().records);
    };
    window.addEventListener('svfarms-health-synced', onSynced);
    return () => window.removeEventListener('svfarms-health-synced', onSynced);
  }, []);

  // Persist to Firestore (via healthSync) & mirror to Health Dashboard
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    if (!persistHealthKey('svfarms_treatment_records', records)) return;
    syncRecordToHealthDashboard(records);
  }, [records]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const detailRecord = useMemo(
    () => records.find((r) => r.id === detailRecordId) || null,
    [records, detailRecordId]
  );

  // Summary counts
  const summary = useMemo(() => {
    return {
      total: records.length,
      recovered: records.filter((r) => r.status === 'Recovered').length,
      underTreatment: records.filter((r) => r.status === 'Under Treatment').length,
      died: records.filter((r) => r.status === 'Died').length,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const thisMonthPrefix = getTodayISO().slice(0, 7);

    return [...records]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((r) => {
        if (activeFilter === 'under-treatment' && r.status !== 'Under Treatment') return false;
        if (activeFilter === 'recovered' && r.status !== 'Recovered') return false;
        if (activeFilter === 'died' && r.status !== 'Died') return false;
        if (activeFilter === 'this-month' && !r.date.startsWith(thisMonthPrefix)) return false;

        if (dateRange === '7d' && diffDaysFromToday(r.date) < -7) return false;
        if (dateRange === '30d' && diffDaysFromToday(r.date) < -30) return false;

        if (!q) return true;
        return (
          r.diseaseEn.toLowerCase().includes(q) ||
          r.diseaseTe.toLowerCase().includes(q) ||
          r.medicineName.toLowerCase().includes(q) ||
          (r.homeRemedyName || '').toLowerCase().includes(q) ||
          (r.vetName || '').toLowerCase().includes(q)
        );
      });
  }, [records, searchText, activeFilter, dateRange]);

  const openAddModal = (prefill?: { medicine?: string; dose?: string }) => {
    setEditingId(null);
    setFormDate(getTodayISO());
    setFormBatch(batchOptions[0]);
    setFormBirdType('Hen');
    setFormAffected('1');
    setFormTotalBirds('20');
    setFormAge('');
    setFormDisease(DISEASES_LIST[0].en);
    setFormSymptoms([]);
    setFormTreatmentType('Medicine');
    setFormMedicine(prefill?.medicine || MEDICINES_WITHDRAWAL[0].name);
    setFormDose(prefill?.dose || '');
    setFormDays('3');
    setFormHomeRemedy(HOME_REMEDIES_LIST[0]);
    setFormVetName('');
    setFormVetMobile('');
    setFormCost('');
    setFormStatus('Under Treatment');
    setFormNotes('');
    setFormPhoto(undefined);
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (r: TreatmentRecord) => {
    setEditingId(r.id);
    setFormDate(r.date);
    setFormBatch(r.batchName);
    setFormBirdType(r.birdType);
    setFormAffected(String(r.affectedCount));
    setFormTotalBirds(String(r.totalBirds));
    setFormAge(r.age || '');
    setFormDisease(r.diseaseEn);
    setFormSymptoms(r.symptoms || []);
    setFormTreatmentType(r.treatmentType);
    setFormMedicine(r.medicineName || 'Other');
    setFormDose(r.dose || '');
    setFormDays(String(r.days || 3));
    setFormHomeRemedy(r.homeRemedyName || HOME_REMEDIES_LIST[0]);
    setFormVetName(r.vetName || '');
    setFormVetMobile(r.vetMobile || '');
    setFormCost(r.costRs ? String(r.costRs) : '');
    setFormStatus(r.status);
    setFormNotes(r.notes || '');
    setFormPhoto(r.photoPreview);
    setFormError('');
    setShowFormModal(true);
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleSymptom = (sym: string) => {
    setFormSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const currentWithdrawal = useMemo(() => {
    if (formTreatmentType === 'Home Remedy') return { eggDays: 0, meatDays: 0 };
    return getMedicineWithdrawal(formMedicine);
  }, [formMedicine, formTreatmentType]);

  const handleSaveRecord = (e: FormEvent) => {
    e.preventDefault();
    const affected = Number(formAffected);
    if (Number.isNaN(affected) || affected <= 0) {
      setFormError(
        te ? 'ప్రభావిత కోళ్ల సంఖ్య నమోదు చేయండి.' : 'Enter number of affected birds.'
      );
      return;
    }
    const cleanVetMobile = formVetMobile.replace(/\D/g, '');
    if (cleanVetMobile && !/^[6-9]\d{9}$/.test(cleanVetMobile)) {
      setFormError(
        te
          ? 'సరైన 10 అంకెల వెట్ మొబైల్ నంబర్ ఇవ్వండి.'
          : 'Enter valid 10-digit Vet mobile number.'
      );
      return;
    }

    const daysNum = Math.max(1, Number(formDays) || 1);
    const wd = currentWithdrawal;
    const baseData: TreatmentRecord = {
      id: editingId || `tr-${Date.now()}`,
      date: formDate || getTodayISO(),
      batchName: formBatch,
      birdType: formBirdType,
      affectedCount: affected,
      totalBirds: Math.max(affected, Number(formTotalBirds) || affected),
      age: formAge.trim() || undefined,
      diseaseEn: formDisease,
      diseaseTe: getDiseaseTe(formDisease),
      symptoms: formSymptoms,
      treatmentType: formTreatmentType,
      medicineName:
        formTreatmentType === 'Home Remedy' ? '' : formMedicine,
      dose: formDose.trim(),
      days: daysNum,
      withdrawalEggDays: wd.eggDays,
      withdrawalMeatDays: wd.meatDays,
      homeRemedyName:
        formTreatmentType === 'Home Remedy' || formTreatmentType === 'Both'
          ? formHomeRemedy
          : undefined,
      vetName: formVetName.trim() || undefined,
      vetMobile: formVetMobile.trim() || undefined,
      costRs: Math.max(0, Number(formCost) || 0),
      status: formStatus,
      notes: formNotes.trim() || undefined,
      photoPreview: formPhoto,
      followUps: editingId
        ? records.find((r) => r.id === editingId)?.followUps || []
        : [],
    };

    if (editingId) {
      setRecords((prev) => prev.map((r) => (r.id === editingId ? baseData : r)));
      showToast(te ? 'రికార్డు అప్‌డేట్ అయింది' : 'Record updated!');
    } else {
      setRecords((prev) => [baseData, ...prev]);
      showToast(te ? 'చికిత్స నమోదు అయింది' : 'Treatment saved!');
    }
    setShowFormModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    if (detailRecordId === deleteTarget.id) setDetailRecordId(null);
    setDeleteTarget(null);
    showToast(te ? 'రికార్డు తొలగించబడింది' : 'Record deleted');
  };

  const handleAddFollowUp = (e: FormEvent) => {
    e.preventDefault();
    if (!detailRecord) return;
    const newFu: FollowUpNote = {
      id: `fu-${Date.now()}`,
      date: fuDate || getTodayISO(),
      improvementPct: Math.min(100, Math.max(0, Number(fuImprovement) || 0)),
      eating: fuEating,
      deathsToday: Math.max(0, Number(fuDeaths) || 0),
      notes: fuNotes.trim(),
    };
    setRecords((prev) =>
      prev.map((r) =>
        r.id === detailRecord.id
          ? {
              ...r,
              status: fuStatus,
              followUps: [newFu, ...(r.followUps || [])],
            }
          : r
      )
    );
    setFuNotes('');
    setFuDeaths('0');
    showToast(te ? 'ఫాలో-అప్ సేవ్ అయింది' : 'Follow-up saved!');
  };

  const buildShareUrl = (r: TreatmentRecord) => {
    const batchLabel = r.batchName === 'All Birds' && te ? 'అన్ని కోళ్లు' : r.batchName;
    const diseaseLabel = te ? r.diseaseTe || r.diseaseEn : r.diseaseEn;
    const birdLabel = te ? BIRD_TYPE_TE[r.birdType] : r.birdType;
    const statusLabel = te ? STATUS_TE[r.status] : r.status;
    const lines = te
      ? [
          'KodiMitra - చికిత్స రికార్డు',
          `తేదీ: ${formatShortDate(r.date)}`,
          `వ్యాధి: ${diseaseLabel}`,
          `కోళ్లు: ${r.affectedCount} ${birdLabel} (బ్యాచ్: ${batchLabel})`,
          r.medicineName ? `మందు: ${r.medicineName} ${r.dose} x ${r.days} రోజులు` : '',
          r.homeRemedyName ? `ఇంటి చిట్కా: ${formatRemedyDisplay(r.homeRemedyName, true)}` : '',
          `స్థితి: ${statusLabel} | ఖర్చు: ₹${r.costRs}`,
        ].filter(Boolean)
      : [
          'KodiMitra - Treatment Record',
          `Date: ${formatShortDate(r.date)}`,
          `Disease: ${diseaseLabel}`,
          `Birds: ${r.affectedCount} ${birdLabel} (Batch: ${batchLabel})`,
          r.medicineName ? `Medicine: ${r.medicineName} ${r.dose} x ${r.days}d` : '',
          r.homeRemedyName ? `Home Remedy: ${formatRemedyDisplay(r.homeRemedyName, false)}` : '',
          `Status: ${statusLabel} | Cost: ₹${r.costRs}`,
        ].filter(Boolean);
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const statusBadgeClass = (status: RecordStatus) => {
    if (status === 'Recovered') return 'bg-[#16A34A] text-white';
    if (status === 'Died') return 'bg-[#DC2626] text-white';
    if (status === 'Partially Recovered') return 'bg-[#2563EB] text-white';
    return 'bg-[#F97316] text-white';
  };

  const renderWithdrawalBadge = (r: TreatmentRecord) => {
    const maxDays = Math.max(r.withdrawalEggDays || 0, r.withdrawalMeatDays || 0);
    if (!r.medicineName || maxDays === 0) return null;
    const endDate = addDaysISO(r.date, (r.days || 1) + maxDays);
    const remaining = diffDaysFromToday(endDate);
    if (remaining <= 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-extrabold text-[#14532D]">
          <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
          {te ? 'అమ్మడానికి సురక్షితం' : 'Safe to Sell'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-extrabold text-[#C2410C] border border-[#F97316]/35">
        <AlertTriangle className="h-3 w-3 text-[#F97316]" />
        {te
          ? `${formatShortDate(endDate)} వరకు ఆగండి (${remaining} రోజులు)`
          : `Wait till ${formatShortDate(endDate)} (${remaining}d left)`}
      </span>
    );
  };

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
      {/* Top Row: Back & Title (hidden on print) */}
      <div className="flex items-center gap-2.5 px-1 print:hidden">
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
            {te ? 'చికిత్స చరిత్ర' : 'Treatment Records'}
          </h1>
          <p className="truncate text-[11.5px] font-semibold text-[#4B5C50]">
            {te ? 'మందులు & కోళ్ల ఆరోగ్య రికార్డులు' : 'Medicines & flock health log'}
          </p>
        </div>
      </div>

      {/* Print-only title */}
      <div className="hidden print:block text-center pb-2 border-b border-gray-300">
        <h1 className="text-xl font-bold text-[#0B4D2E]">
          {te ? 'KodiMitra — చికిత్స చరిత్ర' : 'KodiMitra — Treatment Records'}
        </h1>
      </div>

      {/* Section 1: Summary Strip */}
      <section className="grid grid-cols-4 gap-1.5 print:hidden">
        <div className="rounded-2xl border border-[#0B4D2E]/12 bg-white p-2.5 text-center shadow-xs">
          <p className="text-[20px] font-extrabold leading-none text-[#0B4D2E]">
            {summary.total}
          </p>
          <p className="mt-1 text-[9.5px] font-bold text-[#4B5C50]">
            {te ? 'మొత్తం' : 'Total'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#16A34A]/25 bg-white p-2.5 text-center shadow-xs">
          <p className="text-[20px] font-extrabold leading-none text-[#16A34A]">
            {summary.recovered}
          </p>
          <p className="mt-1 text-[9.5px] font-bold text-[#4B5C50]">
            {te ? 'కోలుకున్నవి' : 'Recovered'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#F97316]/30 bg-white p-2.5 text-center shadow-xs">
          <p className="text-[20px] font-extrabold leading-none text-[#F97316]">
            {summary.underTreatment}
          </p>
          <p className="mt-1 text-[9.5px] font-bold text-[#4B5C50]">
            {te ? 'చికిత్సలో' : 'Active'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DC2626]/25 bg-white p-2.5 text-center shadow-xs">
          <p className="text-[20px] font-extrabold leading-none text-[#DC2626]">
            {summary.died}
          </p>
          <p className="mt-1 text-[9.5px] font-bold text-[#4B5C50]">
            {te ? 'మరణం' : 'Died'}
          </p>
        </div>
      </section>

      {/* Section 2: Search + Filters + Date Filter */}
      <div className="space-y-2 print:hidden">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/55" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={te ? 'వ్యాధి, మందు వెతకండి' : 'Search disease, medicine'}
              className="min-h-[44px] w-full rounded-2xl border border-[#0B4D2E]/15 bg-white pl-9 pr-3 text-xs font-bold text-[#0B4D2E] shadow-xs"
            />
          </div>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
            aria-label={te ? 'తేదీ ఫిల్టర్' : 'Date range filter'}
            className="min-h-[44px] shrink-0 rounded-2xl border border-[#0B4D2E]/15 bg-white px-2.5 text-[11px] font-extrabold text-[#0B4D2E] shadow-xs"
          >
            <option value="all">{te ? 'అన్ని తేదీలు' : 'All Time'}</option>
            <option value="7d">{te ? 'గత 7 రోజులు' : 'Last 7 Days'}</option>
            <option value="30d">{te ? 'గత 30 రోజులు' : 'Last 30 Days'}</option>
          </select>
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTER_CHIPS.map((chip) => {
            const active = activeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setActiveFilter(chip.key)}
                className={`flex shrink-0 items-center justify-center rounded-2xl border px-3.5 py-2 text-center ${
                  active
                    ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                    : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
                }`}
              >
                <span className="text-[11.5px] font-extrabold leading-tight">
                  {te ? chip.te : chip.en}
                </span>
              </button>
            );
          })}
        </div>

        {/* Export Buttons Row */}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={
              filteredRecords[0]
                ? buildShareUrl(filteredRecords[0])
                : `https://wa.me/?text=${encodeURIComponent(
                    te ? 'KodiMitra చికిత్స రికార్డులు' : 'KodiMitra Treatment Records'
                  )}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-[11px] font-extrabold text-white active:scale-95"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{te ? 'WhatsApp షేర్' : 'Share WhatsApp'}</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-[11px] font-extrabold text-[#0B4D2E] active:scale-95"
          >
            <Printer className="h-4 w-4 text-[#F97316]" />
            <span>{te ? 'డౌన్‌లోడ్ / ప్రింట్' : 'Download / Print'}</span>
          </button>
        </div>
      </div>

      {/* Section 3: Timeline List */}
      <div className="space-y-3">
        {filteredRecords.length === 0 ? (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-7 text-center shadow-xs print:hidden">
            <ClipboardList className="mx-auto h-10 w-10 text-[#0B4D2E]/30" />
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'ఇంకా చికిత్స రికార్డులు లేవు' : 'No treatment records yet'}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'కోళ్లకు ఇచ్చిన మందులు, చిట్కాలు ఇక్కడ నమోదు చేయండి.'
                : 'Log medicines and remedies given to your flock here.'}
            </p>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#F97316] px-4 text-xs font-extrabold text-white shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>{te ? 'మొదటి చికిత్స రికార్డు చేర్చండి' : 'Add First Treatment Record'}</span>
            </button>
          </div>
        ) : (
          filteredRecords.map((r) => (
            <article
              key={r.id}
              className="rounded-[18px] border border-[#0B4D2E]/12 bg-white p-3.5 shadow-[0_3px_10px_rgba(11,77,46,0.06)] space-y-2 break-inside-avoid"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFFDF0] px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E] border border-[#0B4D2E]/12">
                    <Calendar className="h-3 w-3 text-[#F97316]" />
                    {formatShortDate(r.date)}
                  </span>
                  <h3 className="mt-1 text-[14.5px] font-extrabold leading-tight text-[#0B4D2E]">
                    {te ? r.diseaseTe || r.diseaseEn : r.diseaseEn}
                  </h3>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusBadgeClass(
                    r.status
                  )}`}
                >
                  {te ? STATUS_TE[r.status] : r.status}
                </span>
              </div>

              <div className="space-y-1 text-[11px] font-semibold text-[#4B5C50]">
                <p className="font-bold text-[#0B4D2E]">
                  {r.affectedCount} {te ? BIRD_TYPE_TE[r.birdType] : r.birdType} (
                  {te ? `మొత్తం ${r.totalBirds}` : `Total ${r.totalBirds}`})
                  {r.age ? ` · ${te ? 'వయస్సు' : 'Age'}: ${r.age}` : ''} ·{' '}
                  {r.batchName === 'All Birds' && te ? 'అన్ని కోళ్లు' : r.batchName}
                </p>
                {r.symptoms.length > 0 && (
                  <p>
                    {te ? 'లక్షణాలు' : 'Symptoms'}:{' '}
                    {r.symptoms.map((s) => (te ? SYMPTOM_TE[s] || s : s)).join(', ')}
                  </p>
                )}
                <p className="flex items-center gap-1 text-[#0B4D2E]">
                  <Pill className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                  <span>
                    {r.medicineName
                      ? `${r.medicineName}${r.dose ? ` (${r.dose})` : ''} · ${r.days}${te ? ' రో.' : 'd'}`
                      : ''}
                    {r.medicineName && r.homeRemedyName ? ' + ' : ''}
                    {r.homeRemedyName ? formatRemedyDisplay(r.homeRemedyName, te) : ''}
                  </span>
                </p>
                {(r.vetName || r.costRs > 0) && (
                  <p className="flex flex-wrap items-center gap-2">
                    {r.vetName && (
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="h-3.5 w-3.5 text-[#16A34A]" />
                        {r.vetName}
                      </span>
                    )}
                    {r.costRs > 0 && (
                      <span className="font-extrabold text-[#0B4D2E]">
                        {te ? 'ఖర్చు' : 'Cost'}: ₹{r.costRs}
                      </span>
                    )}
                  </p>
                )}
              </div>

              {renderWithdrawalBadge(r)}

              {r.followUps?.length > 0 && (
                <p className="text-[10px] font-bold text-[#16A34A]">
                  {te
                    ? `${r.followUps.length} ఫాలో-అప్ గమనికలు నమోదయ్యాయి`
                    : `${r.followUps.length} follow-up note(s) logged`}
                </p>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-1.5 border-t border-[#0B4D2E]/8 pt-2 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setDetailRecordId(r.id);
                    setFuStatus(r.status);
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0B4D2E] px-2.5 text-[10.5px] font-extrabold text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{te ? 'చూడు' : 'View'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(r)}
                  aria-label={te ? 'సవరించు' : 'Edit'}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <a
                  href={buildShareUrl(r)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={te ? 'WhatsApp షేర్' : 'Share WhatsApp'}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16A34A] text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(r)}
                  aria-label={te ? 'తొలగించు' : 'Delete'}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Big Orange Bottom Add Button */}
      <div className="sticky bottom-3 z-20 pt-1 print:hidden">
        <button
          type="button"
          onClick={() => openAddModal()}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-[0_6px_20px_rgba(249,115,22,0.4)] active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.8} />
          <span>{te ? 'చికిత్స నమోదు చేర్చు' : 'Add Treatment Record'}</span>
        </button>
      </div>

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4 print:hidden"
          onClick={() => setShowFormModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#0B4D2E]/10 pb-2.5">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#0B4D2E]">
                  {editingId
                    ? te
                      ? 'చికిత్స రికార్డు సవరించు'
                      : 'Edit Treatment Record'
                    : te
                      ? 'చికిత్స రికార్డు చేర్చు'
                      : 'Add Treatment Record'}
                </h2>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {te ? 'వ్యాధి, మందు & కోళ్ల వివరాలు' : 'Disease, medicine & flock details'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-extrabold text-[#0B4D2E]">
                    {te ? 'తేదీ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-extrabold text-[#0B4D2E]">
                    {te ? 'బ్యాచ్' : 'Batch'}
                  </label>
                  <select
                    value={formBatch}
                    onChange={(e) => setFormBatch(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  >
                    {batchOptions.map((b) => (
                      <option key={b} value={b}>
                        {b === 'All Birds' && te ? 'అన్ని కోళ్లు' : b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-extrabold text-[#0B4D2E]">
                    {te ? 'కోడి రకం' : 'Bird Type'}
                  </label>
                  <select
                    value={formBirdType}
                    onChange={(e) => setFormBirdType(e.target.value as BirdType)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                  >
                    <option value="Chick">{te ? BIRD_TYPE_TE.Chick : 'Chick'}</option>
                    <option value="Hen">{te ? BIRD_TYPE_TE.Hen : 'Hen'}</option>
                    <option value="Rooster">{te ? BIRD_TYPE_TE.Rooster : 'Rooster'}</option>
                    <option value="Mixed">{te ? BIRD_TYPE_TE.Mixed : 'Mixed'}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-extrabold text-[#0B4D2E]">
                    {te ? 'బాధిత కోళ్లు' : 'Affected'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formAffected}
                    onChange={(e) => setFormAffected(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-extrabold text-[#0B4D2E]">
                    {te ? 'మొత్తం కోళ్లు' : 'Total Birds'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formTotalBirds}
                    onChange={(e) => setFormTotalBirds(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వ్యాధి' : 'Disease'}
                </label>
                <select
                  value={formDisease}
                  onChange={(e) => setFormDisease(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                >
                  {DISEASES_LIST.map((d) => (
                    <option key={d.en} value={d.en}>
                      {te ? d.te : d.en}
                    </option>
                  ))}
                </select>
              </div>

              {/* Symptoms Multi-select */}
              <div>
                <p className="mb-1 text-[10.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'లక్షణాలు' : 'Symptoms'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_OPTIONS.map((sym) => {
                    const checked = formSymptoms.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => toggleSymptom(sym)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          checked
                            ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                            : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                        }`}
                      >
                        {te ? SYMPTOM_TE[sym] || sym : sym}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Treatment Type */}
              <div>
                <label className="mb-1 block text-[10.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'చికిత్స రకం' : 'Treatment Type'}
                </label>
                <select
                  value={formTreatmentType}
                  onChange={(e) => setFormTreatmentType(e.target.value as TreatmentType)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                >
                  <option value="Medicine">{te ? TREATMENT_TYPE_TE.Medicine : 'Medicine'}</option>
                  <option value="Home Remedy">
                    {te ? TREATMENT_TYPE_TE['Home Remedy'] : 'Home Remedy'}
                  </option>
                  <option value="Both">{te ? TREATMENT_TYPE_TE.Both : 'Both'}</option>
                  <option value="Vet Treatment">
                    {te ? TREATMENT_TYPE_TE['Vet Treatment'] : 'Vet Treatment'}
                  </option>
                </select>
              </div>

              {/* Medicine fields */}
              {formTreatmentType !== 'Home Remedy' && (
                <div className="space-y-2 rounded-xl bg-[#FFFDF0] p-2.5 border border-[#0B4D2E]/10">
                  <select
                    value={formMedicine}
                    onChange={(e) => setFormMedicine(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
                  >
                    {MEDICINES_WITHDRAWAL.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name === 'Other' && te ? 'ఇతర మందు' : m.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={formDose}
                      onChange={(e) => setFormDose(e.target.value)}
                      placeholder={te ? 'మోతాదు (ఉదా. 2 ml/L)' : 'Dose (e.g. 2 ml/L)'}
                      className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
                    />
                    <input
                      type="number"
                      min="1"
                      value={formDays}
                      onChange={(e) => setFormDays(e.target.value)}
                      placeholder={te ? 'రోజులు' : 'Days'}
                      className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
                    />
                  </div>
                  {(currentWithdrawal.eggDays > 0 || currentWithdrawal.meatDays > 0) && (
                    <p className="text-[10.5px] font-bold text-[#C2410C]">
                      {te
                        ? `వేచి ఉండే సమయం: గుడ్డు ${currentWithdrawal.eggDays} రో. · మాంసం ${currentWithdrawal.meatDays} రో. (${formatShortDate(
                            addDaysISO(
                              formDate,
                              (Number(formDays) || 1) +
                                Math.max(currentWithdrawal.eggDays, currentWithdrawal.meatDays)
                            )
                          )} తర్వాత సురక్షితం)`
                        : `Auto Withdrawal: Egg ${currentWithdrawal.eggDays}d · Meat ${currentWithdrawal.meatDays}d (Safe after ${formatShortDate(
                            addDaysISO(
                              formDate,
                              (Number(formDays) || 1) +
                                Math.max(currentWithdrawal.eggDays, currentWithdrawal.meatDays)
                            )
                          )})`}
                    </p>
                  )}
                </div>
              )}

              {/* Home Remedy Dropdown */}
              {(formTreatmentType === 'Home Remedy' || formTreatmentType === 'Both') && (
                <div>
                  <label className="mb-1 block text-[10.5px] font-extrabold text-[#0B4D2E]">
                    {te ? 'ఇంటి చిట్కా' : 'Home Remedy'}
                  </label>
                  <select
                    value={formHomeRemedy}
                    onChange={(e) => setFormHomeRemedy(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                  >
                    {HOME_REMEDIES_LIST.map((hr) => (
                      <option key={hr} value={hr}>
                        {formatRemedyDisplay(hr, te)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={formVetName}
                  onChange={(e) => setFormVetName(e.target.value)}
                  placeholder={te ? 'వైద్యుడి పేరు (ఐచ్ఛికం)' : 'Vet Name (optional)'}
                  className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={formVetMobile}
                  onChange={(e) => setFormVetMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder={te ? 'వెట్ మొబైల్ (ఐచ్ఛికం)' : 'Vet Mobile (opt)'}
                  className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={formCost}
                  onChange={(e) => setFormCost(e.target.value)}
                  placeholder={te ? 'ఖర్చు ₹' : 'Cost ₹'}
                  className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                />
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as RecordStatus)}
                  className="min-h-[40px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                >
                  <option value="Under Treatment">
                    {te ? STATUS_TE['Under Treatment'] : 'Under Treatment'}
                  </option>
                  <option value="Recovered">{te ? STATUS_TE.Recovered : 'Recovered'}</option>
                  <option value="Partially Recovered">
                    {te ? STATUS_TE['Partially Recovered'] : 'Partially Recovered'}
                  </option>
                  <option value="Died">{te ? STATUS_TE.Died : 'Died'}</option>
                </select>
              </div>

              <textarea
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder={te ? 'గమనికలు' : 'Notes'}
                className="w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 py-2 text-xs font-semibold text-[#0B4D2E]"
              />

              {/* Photo preview only */}
              <div className="flex items-center gap-2">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[#0B4D2E]/35 bg-[#FFFDF0] px-3 text-[11px] font-extrabold text-[#0B4D2E]">
                  <Camera className="h-4 w-4 text-[#F97316]" />
                  <span>{te ? 'ఫోటో (ప్రివ్యూ మాత్రమే)' : 'Photo (Preview Only)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                {formPhoto && (
                  <img
                    src={formPhoto}
                    alt={te ? 'ప్రివ్యూ' : 'Preview'}
                    className="h-10 w-10 rounded-lg object-cover border border-[#0B4D2E]/20"
                  />
                )}
              </div>

              {formError && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11px] font-extrabold text-[#B91C1C]">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="min-h-[48px] w-full rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md"
              >
                {te ? 'సేవ్ చేయి' : 'Save'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Detail + Follow-up Bottom Sheet */}
      {detailRecord && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4 print:hidden"
          onClick={() => setDetailRecordId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-[#FFFDF0] p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#0B4D2E]/10 pb-2.5">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#0B4D2E]">
                  {te ? detailRecord.diseaseTe || detailRecord.diseaseEn : detailRecord.diseaseEn}
                </h2>
                <p className="text-[12px] font-bold text-[#F97316]">
                  {formatShortDate(detailRecord.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecordId(null)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0B4D2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailRecord.photoPreview && (
              <img
                src={detailRecord.photoPreview}
                alt={te ? 'చికిత్స ఫోటో' : 'Treatment'}
                className="h-36 w-full rounded-2xl object-cover border border-[#0B4D2E]/10"
              />
            )}

            <div className="rounded-2xl bg-white p-3 text-[11.5px] font-bold text-[#0B4D2E] space-y-1 border border-[#0B4D2E]/10">
              <p>
                {te ? 'కోళ్లు' : 'Birds'}: {detailRecord.affectedCount}{' '}
                {te ? BIRD_TYPE_TE[detailRecord.birdType] : detailRecord.birdType} (
                {te ? 'బ్యాచ్' : 'Batch'}:{' '}
                {detailRecord.batchName === 'All Birds' && te
                  ? 'అన్ని కోళ్లు'
                  : detailRecord.batchName}
                )
              </p>
              {detailRecord.medicineName && (
                <p>
                  {te ? 'మందు' : 'Medicine'}: {detailRecord.medicineName} {detailRecord.dose} ×{' '}
                  {detailRecord.days} {te ? 'రోజులు' : 'days'}
                </p>
              )}
              {detailRecord.homeRemedyName && (
                <p>
                  {te ? 'ఇంటి చిట్కా' : 'Home Remedy'}:{' '}
                  {formatRemedyDisplay(detailRecord.homeRemedyName, te)}
                </p>
              )}
              {detailRecord.notes && (
                <p className="font-semibold text-[#4B5C50]">{detailRecord.notes}</p>
              )}
              <div className="pt-1">{renderWithdrawalBadge(detailRecord)}</div>
            </div>

            {/* Follow-up History */}
            <div className="rounded-2xl bg-white p-3 border border-[#0B4D2E]/10 space-y-2">
              <h3 className="text-[13px] font-extrabold text-[#0B4D2E]">
                {te
                  ? `ఫాలో-అప్ గమనికలు (${detailRecord.followUps?.length || 0})`
                  : `Follow-up Notes (${detailRecord.followUps?.length || 0})`}
              </h3>
              {(detailRecord.followUps || []).map((fu) => (
                <div
                  key={fu.id}
                  className="rounded-xl bg-[#FFFDF0] p-2.5 text-[11px] font-semibold text-[#0B4D2E]"
                >
                  <p className="font-extrabold">
                    {formatShortDate(fu.date)} ·{' '}
                    {te ? 'మెరుగుదల' : 'Improvement'}: {fu.improvementPct}% ·{' '}
                    {te ? 'మేత తింటోందా' : 'Eating'}:{' '}
                    {te ? (fu.eating === 'Yes' ? 'అవును' : 'కాదు') : fu.eating} ·{' '}
                    {te ? 'మరణాలు' : 'Deaths'}: {fu.deathsToday}
                  </p>
                  {fu.notes && <p className="text-[#4B5C50]">{fu.notes}</p>}
                </div>
              ))}

              <form onSubmit={handleAddFollowUp} className="space-y-2 border-t border-[#0B4D2E]/10 pt-2.5">
                <p className="text-[11.5px] font-extrabold text-[#F97316]">
                  {te ? '+ ఫాలో-అప్ గమనిక చేర్చు' : '+ Add Follow-up Note'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={fuDate}
                    onChange={(e) => setFuDate(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={fuImprovement}
                    onChange={(e) => setFuImprovement(e.target.value)}
                    placeholder={te ? 'మెరుగుదల %' : 'Improvement %'}
                    className="min-h-[38px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={fuEating}
                    onChange={(e) => setFuEating(e.target.value as 'Yes' | 'No')}
                    className="min-h-[38px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                  >
                    <option value="Yes">{te ? 'తింటోంది: అవును' : 'Eating: Yes'}</option>
                    <option value="No">{te ? 'తింటోంది: లేదు' : 'Eating: No'}</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={fuDeaths}
                    onChange={(e) => setFuDeaths(e.target.value)}
                    placeholder={te ? 'నేటి మరణాలు' : 'Deaths today'}
                    className="min-h-[38px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                  />
                </div>
                <select
                  value={fuStatus}
                  onChange={(e) => setFuStatus(e.target.value as RecordStatus)}
                  className="min-h-[38px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                >
                  <option value="Under Treatment">
                    {te ? `స్థితి: ${STATUS_TE['Under Treatment']}` : 'Status: Under Treatment'}
                  </option>
                  <option value="Partially Recovered">
                    {te
                      ? `స్థితి: ${STATUS_TE['Partially Recovered']}`
                      : 'Status: Partially Recovered'}
                  </option>
                  <option value="Recovered">
                    {te ? `స్థితి: ${STATUS_TE.Recovered}` : 'Status: Recovered'}
                  </option>
                  <option value="Died">
                    {te ? `స్థితి: ${STATUS_TE.Died}` : 'Status: Died'}
                  </option>
                </select>
                <textarea
                  rows={2}
                  value={fuNotes}
                  onChange={(e) => setFuNotes(e.target.value)}
                  placeholder={te ? 'నేటి పరిస్థితి' : "Today's observation"}
                  className="w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 py-1.5 text-xs font-semibold text-[#0B4D2E]"
                />
                <button
                  type="submit"
                  className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{te ? 'ఫాలో-అప్ సేవ్ చేయి' : 'Save Follow-up'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[330px] rounded-[24px] bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h3 className="mt-2 text-[16px] font-extrabold text-[#0B4D2E]">
              {te ? 'రికార్డు తొలగించాలా?' : 'Delete Record?'}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#4B5C50]">
              {te
                ? `“${deleteTarget.diseaseTe || deleteTarget.diseaseEn}” రికార్డును తొలగించాలా?`
                : `Delete the record for “${deleteTarget.diseaseEn}”?`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#0B4D2E]/20 text-xs font-extrabold text-[#0B4D2E]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[42px] rounded-xl bg-[#DC2626] text-xs font-extrabold text-white"
              >
                {te ? 'తొలగించు' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  );
}
