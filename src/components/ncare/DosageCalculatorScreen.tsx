import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardPlus,
  Clock,
  Droplets,
  MessageCircle,
  Minus,
  PhoneCall,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const SAVED_CALCS_KEY = 'sv_farms_dosage_calculations_v1';
const TREATMENT_RECORDS_KEY = 'sv_farms_treatment_records_v1';

type BirdType = 'Chick' | 'Hen' | 'Rooster';
type MethodType = 'water' | 'feed' | 'direct';

interface BirdPreset {
  type: BirdType;
  en: string;
  te: string;
  defaultWeightKg: number;
  waterMlPerBird: number;
  feedGramsPerBird: number;
}

const BIRD_PRESETS: Record<BirdType, BirdPreset> = {
  Chick: {
    type: 'Chick',
    en: 'Chick',
    te: 'పిల్ల',
    defaultWeightKg: 0.3,
    waterMlPerBird: 50,
    feedGramsPerBird: 30,
  },
  Hen: {
    type: 'Hen',
    en: 'Hen',
    te: 'పెట్ట',
    defaultWeightKg: 1.5,
    waterMlPerBird: 200,
    feedGramsPerBird: 110,
  },
  Rooster: {
    type: 'Rooster',
    en: 'Rooster',
    te: 'పుంజు',
    defaultWeightKg: 2.5,
    waterMlPerBird: 250,
    feedGramsPerBird: 130,
  },
};

interface MedicineDoseSpec {
  id: string;
  nameEn: string;
  nameTe: string;
  typeEn: string;
  unit: 'ml' | 'g' | 'drops';
  isAntibiotic?: boolean;
  requiresVetLabelRate?: boolean;
  externalOnly?: boolean;
  eyeOnly?: boolean;
  /** Default label rate per litre water (ONLY set for non-Rx safe supplements matching Medicine Guide) */
  defaultPerLitreWater: Record<BirdType, number | null>;
  /** Safe upper ceiling per litre water to trigger high-dose warning */
  maxSafePerLitreWater: number;
  daysLabelEn: string;
  daysCount: number;
  timingEn: string;
  timingTe: string;
  withdrawalEggEn: string;
  withdrawalMeatEn: string;
  hasWithdrawalWarning: boolean;
  noteEn: string;
  noteTe: string;
}

// Same 12 medicines and consistent label guidance as MedicineGuideScreen.tsx
const MEDICINE_SPECS: MedicineDoseSpec[] = [
  {
    id: 'oxytetracycline',
    nameEn: 'Oxytetracycline',
    nameTe: 'ఆక్సిటెట్రాసైక్లిన్',
    typeEn: 'Antibiotic',
    unit: 'g',
    isAntibiotic: true,
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 5,
    daysLabelEn: '3–5 days (per vet)',
    daysCount: 4,
    timingEn: 'Morning / Evening (fresh daily)',
    timingTe: 'ఉదయం / సాయంత్రం (రోజూ తాజా నీరు)',
    withdrawalEggEn: '7–14 days',
    withdrawalMeatEn: '14–21 days',
    hasWithdrawalWarning: true,
    noteEn: 'Prescription antibiotic — enter pack/vet rate (per L water) or confirm with Vet.',
    noteTe: 'వెట్ సూచించే యాంటీబయాటిక్ — ప్యాక్ బలం/వెట్ మోతాదును నిర్ధారించుకుని నమోదు చేయండి.',
  },
  {
    id: 'enrofloxacin',
    nameEn: 'Enrofloxacin',
    nameTe: 'ఎన్రోఫ్లోక్సాసిన్',
    typeEn: 'Antibiotic',
    unit: 'ml',
    isAntibiotic: true,
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 3,
    daysLabelEn: '3–5 days (per vet)',
    daysCount: 4,
    timingEn: 'Morning (4–6 hrs)',
    timingTe: 'ఉదయం (4–6 గంటల్లో తాగేలా)',
    withdrawalEggEn: '10–14 days',
    withdrawalMeatEn: '10–14 days',
    hasWithdrawalWarning: true,
    noteEn: 'Strong prescription antibiotic — follow Vet prescription and bottle label %.',
    noteTe: 'శక్తివంతమైన యాంటీబయాటిక్ — వెట్ చీటీ & బాటిల్ లేబుల్ ప్రకారమే ఇవ్వాలి.',
  },
  {
    id: 'amoxicillin',
    nameEn: 'Amoxicillin',
    nameTe: 'అమోక్సిసిలిన్',
    typeEn: 'Antibiotic',
    unit: 'g',
    isAntibiotic: true,
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 5,
    daysLabelEn: '3–5 days (per vet)',
    daysCount: 4,
    timingEn: 'Morning / Evening (fresh daily)',
    timingTe: 'ఉదయం / సాయంత్రం (రోజూ తాజాగా)',
    withdrawalEggEn: '7 days',
    withdrawalMeatEn: '7–14 days',
    hasWithdrawalWarning: true,
    noteEn: 'Prescription antibiotic — confirm bird weight and pack strength with Vet.',
    noteTe: 'వెట్ సూచించే మందు — కోడి బరువు మరియు ప్యాక్ బలాన్ని వెట్‌తో నిర్ధారించుకోండి.',
  },
  {
    id: 'vitamin-b-complex',
    nameEn: 'Vitamin B Complex',
    nameTe: 'విటమిన్ బి కాంప్లెక్స్',
    typeEn: 'Vitamin',
    unit: 'ml',
    defaultPerLitreWater: { Chick: 1.5, Hen: 2.5, Rooster: 2.5 },
    maxSafePerLitreWater: 6,
    daysLabelEn: '3–5 days',
    daysCount: 5,
    timingEn: 'Morning (shaded drinker)',
    timingTe: 'ఉదయం (నీడలో ఉన్న డ్రింకర్)',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'Supportive vitamin based on Medicine Guide label range (Chick 1–2 ml/L, Adult 2–3 ml/L).',
    noteTe: 'మందుల సమాచారం ప్రకారం సాధారణ మోతాదు (పిల్ల 1–2 మి.లీ/లీ, పెద్దవి 2–3 మి.లీ/లీ).',
  },
  {
    id: 'vitamin-ad3e',
    nameEn: 'Vitamin AD3E',
    nameTe: 'విటమిన్ AD3E',
    typeEn: 'Vitamin',
    unit: 'ml',
    defaultPerLitreWater: { Chick: 0.75, Hen: 1.5, Rooster: 1.5 },
    maxSafePerLitreWater: 4,
    daysLabelEn: '3–5 days',
    daysCount: 4,
    timingEn: 'Morning (4–5 hrs)',
    timingTe: 'ఉదయం (4–5 గంటలు)',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'Concentrated vitamin (Chick 0.5–1 ml/L, Adult 1–2 ml/L). Do not overdose.',
    noteTe: 'గాఢమైన విటమిన్ (పిల్ల 0.5–1 మి.లీ/లీ, పెద్దవి 1–2 మి.లీ/లీ). ఎక్కువ ఇవ్వకండి.',
  },
  {
    id: 'calcium-vitamin-d3',
    nameEn: 'Calcium + Vitamin D3',
    nameTe: 'కాల్షియం + విటమిన్ D3',
    typeEn: 'Vitamin',
    unit: 'ml',
    defaultPerLitreWater: { Chick: null, Hen: 3.5, Rooster: 2 },
    maxSafePerLitreWater: 10,
    daysLabelEn: '5–7 days / month',
    daysCount: 5,
    timingEn: 'Morning / Evening',
    timingTe: 'ఉదయం / సాయంత్రం',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'Hen 2–5 ml/L, Rooster 2 ml/L. Chicks: only if Vet advises.',
    noteTe: 'పెట్ట 2–5 మి.లీ/లీ, పుంజు 2 మి.లీ/లీ. చిన్న పిల్లలకు వెట్ సలహాతో మాత్రమే.',
  },
  {
    id: 'albendazole',
    nameEn: 'Albendazole',
    nameTe: 'అల్బెండజోల్',
    typeEn: 'Dewormer',
    unit: 'ml',
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 6,
    daysLabelEn: '1 single dose',
    daysCount: 1,
    timingEn: 'Early morning (after 1–2h water fast)',
    timingTe: 'ఉదయం (1–2 గంటలు నీరు ఆపి ఇవ్వండి)',
    withdrawalEggEn: '4–7 days',
    withdrawalMeatEn: '7–14 days',
    hasWithdrawalWarning: true,
    noteEn: 'Weight-based dewormer (2.5% vs 10% varies). Confirm exact dose with Vet. Avoid < 6 weeks.',
    noteTe: 'బరువు ప్రకారం ఇచ్చే మందు — ప్యాక్ బలాన్ని వెట్‌తో నిర్ధారించుకోండి.',
  },
  {
    id: 'levamisole',
    nameEn: 'Levamisole',
    nameTe: 'లెవామిసోల్',
    typeEn: 'Dewormer',
    unit: 'g',
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 5,
    daysLabelEn: '1 single morning dose',
    daysCount: 1,
    timingEn: 'Cool morning (within 3 hrs)',
    timingTe: 'ఉదయం చల్లని సమయం (3 గంటల్లో)',
    withdrawalEggEn: '3–7 days',
    withdrawalMeatEn: '7 days',
    hasWithdrawalWarning: true,
    noteEn: 'Strict body-weight dosing required — high overdose is toxic. Confirm exact dose with Vet.',
    noteTe: 'కచ్చితమైన బరువు మోతాదు అవసరం — వెట్ సలహా తీసుకోండి.',
  },
  {
    id: 'liver-tonic',
    nameEn: 'Liver Tonic',
    nameTe: 'లివర్ టానిక్',
    typeEn: 'Liver Tonic',
    unit: 'ml',
    defaultPerLitreWater: { Chick: 1.5, Hen: 2.5, Rooster: 2.5 },
    maxSafePerLitreWater: 8,
    daysLabelEn: '5–7 days',
    daysCount: 5,
    timingEn: 'Morning drinking water',
    timingTe: 'ఉదయం తాగునీటిలో',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'Safe supportive tonic (Chick 1–2 ml/L, Adult 2–3 ml/L).',
    noteTe: 'సురక్షితమైన టానిక్ (పిల్ల 1–2 మి.లీ/లీ, పెద్దవి 2–3 మి.లీ/లీ).',
  },
  {
    id: 'electrolyte-glucose',
    nameEn: 'Electrolyte + Glucose',
    nameTe: 'ఎలక్ట్రోలైట్ + గ్లూకోజ్',
    typeEn: 'Electrolyte',
    unit: 'g',
    defaultPerLitreWater: { Chick: 1.5, Hen: 2.5, Rooster: 2.5 },
    maxSafePerLitreWater: 8,
    daysLabelEn: '3–5 days (heat stress)',
    daysCount: 3,
    timingEn: 'Hot noon / arrival stress (fresh every 4–6h)',
    timingTe: 'మధ్యాహ్నం ఎండ / రవాణా ఒత్తిడి (4–6 గంటలకు మార్చండి)',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'Rehydration powder (Chick 1–2 g/L, Adult 2–3 g/L). Change water frequently.',
    noteTe: 'నీటి శాతం కాపాడే పొడి (పిల్ల 1–2 గ్రా/లీ, పెద్దవి 2–3 గ్రా/లీ).',
  },
  {
    id: 'povidone-iodine',
    nameEn: 'Povidone Iodine',
    nameTe: 'పోవిడోన్ అయోడిన్',
    typeEn: 'Wound Spray',
    unit: 'ml',
    externalOnly: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 1,
    daysLabelEn: '3–5 days (1–2x daily)',
    daysCount: 4,
    timingEn: 'External skin wound only',
    timingTe: 'బయటి గాయంపై మాత్రమే',
    withdrawalEggEn: '0 days',
    withdrawalMeatEn: '0 days',
    hasWithdrawalWarning: false,
    noteEn: 'EXTERNAL USE ONLY — NEVER mix in drinking water or feed.',
    noteTe: 'బయటి వాడకానికి మాత్రమే — తాగునీటిలో లేదా మేతలో అస్సలు కలపకండి.',
  },
  {
    id: 'gentamicin-eye-drops',
    nameEn: 'Gentamicin Eye Drops',
    nameTe: 'జెంటామైసిన్ కంటి చుక్కలు',
    typeEn: 'Eye Drops',
    unit: 'drops',
    eyeOnly: true,
    requiresVetLabelRate: true,
    defaultPerLitreWater: { Chick: null, Hen: null, Rooster: null },
    maxSafePerLitreWater: 2,
    daysLabelEn: '3–5 days (morning & eve)',
    daysCount: 4,
    timingEn: 'Direct eye drops only',
    timingTe: 'కంటిలో నేరుగా మాత్రమే',
    withdrawalEggEn: '3–5 days',
    withdrawalMeatEn: '5–7 days',
    hasWithdrawalWarning: true,
    noteEn: 'Eye drops only (Chick 1 drop/eye, Adult 1–2 drops/eye per Vet). NEVER put in drinking water.',
    noteTe: 'కంటి చుక్కలు మాత్రమే (తాగునీటిలో కలపకండి). ముందుగా వెట్ సలహా తీసుకోండి.',
  },
];

interface SavedCalculation {
  id: string;
  date: string;
  medicineName: string;
  birdType: BirdType;
  birdsCount: number;
  method: MethodType;
  doseSummary: string;
  waterOrFeedSummary: string;
}

interface CalculatedResult {
  medicine: MedicineDoseSpec;
  birdType: BirdType;
  birdsCount: number;
  weightKg: number;
  method: MethodType;
  mixVolumeLabel: string;
  totalPerDayLabel: string;
  perBirdLabel: string;
  fullCourseLabel: string;
  hasNumericDose: boolean;
  isHighDose: boolean;
  rateUsed: number | null;
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatNum(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

function loadSavedCalculations(): SavedCalculation[] {
  try {
    const raw = window.localStorage.getItem(SAVED_CALCS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCalculation[]) : [];
  } catch {
    return [];
  }
}

const MED_TYPE_TE: Record<string, string> = {
  Antibiotic: 'యాంటీబయాటిక్',
  Vitamin: 'విటమిన్',
  Dewormer: 'పురుగుల మందు',
  'Liver Tonic': 'లివర్ టానిక్',
  Electrolyte: 'ఎలక్ట్రోలైట్',
  'Wound Spray': 'గాయం స్ప్రే',
  'Eye Drops': 'కంటి చుక్కలు',
};

const DAYS_LABEL_TE: Record<string, string> = {
  '3–5 days (per vet)': '3–5 రోజులు (వెట్ సూచన ప్రకారం)',
  '3–5 days': '3–5 రోజులు',
  '5–7 days / month': 'నెలకు 5–7 రోజులు',
  '1 single dose': '1 సారి మోతాదు',
  '1 single morning dose': 'ఉదయం 1 సారి మోతాదు',
  '5–7 days': '5–7 రోజులు',
  '3–5 days (heat stress)': '3–5 రోజులు (ఎండ వేడి)',
  '3–5 days (1–2x daily)': '3–5 రోజులు (రోజుకు 1–2 సార్లు)',
  '3–5 days (morning & eve)': '3–5 రోజులు (ఉదయం, సాయంత్రం)',
};

const WITHDRAWAL_TE: Record<string, string> = {
  '0 days': '0 రోజులు',
  '3–5 days': '3–5 రోజులు',
  '3–7 days': '3–7 రోజులు',
  '4–7 days': '4–7 రోజులు',
  '5–7 days': '5–7 రోజులు',
  '7 days': '7 రోజులు',
  '7–14 days': '7–14 రోజులు',
  '10–14 days': '10–14 రోజులు',
  '14–21 days': '14–21 రోజులు',
};

interface DosageCalculatorScreenProps {
  language: Language;
  onBack: () => void;
}

export function DosageCalculatorScreen({ language, onBack }: DosageCalculatorScreenProps) {
  const te = language === 'te';
  const [medicineId, setMedicineId] = useState<string>(MEDICINE_SPECS[3].id); // Default Vitamin B Complex (safe instant calc)
  const [birdType, setBirdType] = useState<BirdType>('Hen');
  const [birdsInput, setBirdsInput] = useState<string>('20');
  const [weightInput, setWeightInput] = useState<string>(
    String(BIRD_PRESETS.Hen.defaultWeightKg)
  );
  const [method, setMethod] = useState<MethodType>('water');
  const [waterLitresInput, setWaterLitresInput] = useState<string>('4');
  const [feedKgInput, setFeedKgInput] = useState<string>('2.2');
  const [customRateInput, setCustomRateInput] = useState<string>('2.5');

  const [formError, setFormError] = useState('');
  const [result, setResult] = useState<CalculatedResult | null>(null);
  const [savedCalcs, setSavedCalcs] = useState<SavedCalculation[]>(() =>
    loadSavedCalculations()
  );
  const [deleteCalcTarget, setDeleteCalcTarget] = useState<SavedCalculation | null>(null);
  const [toast, setToast] = useState('');

  const selectedMedicine = useMemo(
    () => MEDICINE_SPECS.find((m) => m.id === medicineId) || MEDICINE_SPECS[0],
    [medicineId]
  );

  // Sync defaults when birdType or medicine changes
  useEffect(() => {
    const preset = BIRD_PRESETS[birdType];
    setWeightInput(String(preset.defaultWeightKg));
    const birds = Math.max(0, Number(birdsInput) || 0);
    if (birds > 0) {
      setWaterLitresInput(formatNum((birds * preset.waterMlPerBird) / 1000));
      setFeedKgInput(formatNum((birds * preset.feedGramsPerBird) / 1000));
    }
    const defRate = selectedMedicine.defaultPerLitreWater[birdType];
    setCustomRateInput(defRate !== null ? String(defRate) : '');
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birdType, medicineId]);

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setSavedCalcs(loadSavedCalculations());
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
    persistHealthKey('sv_farms_dosage_calculations_v1', savedCalcs);
  }, [savedCalcs]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const adjustBirds = (delta: number) => {
    const current = Math.max(0, Number(birdsInput) || 0);
    const next = Math.max(0, current + delta);
    setBirdsInput(String(next));
    const preset = BIRD_PRESETS[birdType];
    if (next > 0) {
      setWaterLitresInput(formatNum((next * preset.waterMlPerBird) / 1000));
      setFeedKgInput(formatNum((next * preset.feedGramsPerBird) / 1000));
    }
    setFormError('');
  };

  const handleCalculate = () => {
    const birds = Number(birdsInput);
    if (!birdsInput.trim() || Number.isNaN(birds) || birds <= 0) {
      setFormError(
        te
          ? 'కోళ్ల సంఖ్య కనీసం 1 నమోదు చేయండి.'
          : 'Please enter number of birds (minimum 1).'
      );
      setResult(null);
      return;
    }

    setFormError('');
    const preset = BIRD_PRESETS[birdType];
    const weightKg = Number(weightInput) || preset.defaultWeightKg;
    const waterL = Math.max(0.1, Number(waterLitresInput) || (birds * preset.waterMlPerBird) / 1000);
    const feedKg = Math.max(0.1, Number(feedKgInput) || (birds * preset.feedGramsPerBird) / 1000);
    const enteredRate = customRateInput.trim() ? Number(customRateInput) : null;
    const daysText = te
      ? DAYS_LABEL_TE[selectedMedicine.daysLabelEn] || selectedMedicine.daysLabelEn
      : selectedMedicine.daysLabelEn;

    if (selectedMedicine.externalOnly) {
      setResult({
        medicine: selectedMedicine,
        birdType,
        birdsCount: birds,
        weightKg,
        method: 'direct',
        mixVolumeLabel: te
          ? 'చర్మ గాయంపై మాత్రమే రాయండి (నీరు/మేతలో కలపకండి)'
          : 'Apply directly on skin wound only (no water/feed)',
        totalPerDayLabel: te ? 'గాయంపై పలుచటి పొర' : 'Thin layer on wound',
        perBirdLabel: te ? 'బయటి పూత / స్ప్రే మాత్రమే' : 'External swab / spray only',
        fullCourseLabel: te
          ? `${daysText} వరకు 1 బాటిల్ (50–100 మి.లీ)`
          : `Use 1 bottle (50–100 ml) for ${daysText}`,
        hasNumericDose: false,
        isHighDose: false,
        rateUsed: null,
      });
      return;
    }

    if (selectedMedicine.eyeOnly) {
      const dropsPerBird = birdType === 'Chick' ? 1 : 2;
      const totalDropsDay = birds * dropsPerBird * 2; // morning & evening
      setResult({
        medicine: selectedMedicine,
        birdType,
        birdsCount: birds,
        weightKg,
        method: 'direct',
        mixVolumeLabel: te
          ? 'కంటిలో నేరుగా మాత్రమే (నీటిలో కలపకండి)'
          : 'Direct eye drops only (do not mix in water)',
        totalPerDayLabel: te
          ? `రోజుకు ${totalDropsDay} చుక్కలు`
          : `${totalDropsDay} drops / day`,
        perBirdLabel: te
          ? `కంటికి ${dropsPerBird} చుక్క(లు) (ఉదయం, సాయంత్రం)`
          : `${dropsPerBird} drop(s) / eye (M & E)`,
        fullCourseLabel: te
          ? `${totalDropsDay * selectedMedicine.daysCount} చుక్కలు (~10 మి.లీ బాటిల్)`
          : `${totalDropsDay * selectedMedicine.daysCount} drops (~10 ml bottle)`,
        hasNumericDose: true,
        isHighDose: false,
        rateUsed: dropsPerBird,
      });
      return;
    }

    const validRate =
      enteredRate !== null && !Number.isNaN(enteredRate) && enteredRate > 0
        ? enteredRate
        : null;
    const isHighDose =
      (validRate !== null && validRate > selectedMedicine.maxSafePerLitreWater) ||
      birds > 5000 ||
      (method === 'water' && waterL > 1500);

    const mixVolumeLabel =
      method === 'water'
        ? te
          ? `${formatNum(waterL)} లీటర్ల నీరు`
          : `${formatNum(waterL)} Litre water`
        : method === 'feed'
          ? te
            ? `${formatNum(feedKg)} కిలోల మేత`
            : `${formatNum(feedKg)} kg feed`
          : te
            ? 'నోటి ద్వారా నేరుగా (వెట్ సలహాతో)'
            : 'Direct oral (per Vet advice)';

    if (validRate === null) {
      setResult({
        medicine: selectedMedicine,
        birdType,
        birdsCount: birds,
        weightKg,
        method,
        mixVolumeLabel,
        totalPerDayLabel: te ? 'వెట్ / లేబుల్‌తో నిర్ధారించండి' : 'Confirm with Vet / Label',
        perBirdLabel: te ? 'వెట్ చీటీ అవసరం' : 'Vet prescription required',
        fullCourseLabel: te
          ? `వెట్ నిర్ధారించాక తీసుకోండి (${daysText})`
          : `Buy after Vet confirms (${daysText})`,
        hasNumericDose: false,
        isHighDose,
        rateUsed: null,
      });
      return;
    }

    const baseQty = method === 'feed' ? feedKg : waterL;
    const totalPerDay = validRate * baseQty;
    const perBird = totalPerDay / birds;
    const totalCourse = totalPerDay * selectedMedicine.daysCount;
    const unitLabel =
      selectedMedicine.unit === 'g'
        ? te
          ? 'గ్రా'
          : 'g'
        : te
          ? 'మి.లీ'
          : 'ml';

    setResult({
      medicine: selectedMedicine,
      birdType,
      birdsCount: birds,
      weightKg,
      method,
      mixVolumeLabel,
      totalPerDayLabel: `${formatNum(totalPerDay)} ${unitLabel}`,
      perBirdLabel: te
        ? `కోడికి ${formatNum(perBird)} ${unitLabel}`
        : `${formatNum(perBird)} ${unitLabel} / bird`,
      fullCourseLabel: te
        ? `${formatNum(totalCourse)} ${unitLabel} (${selectedMedicine.daysCount} రోజులు)`
        : `${formatNum(totalCourse)} ${unitLabel} (${selectedMedicine.daysCount} days)`,
      hasNumericDose: true,
      isHighDose,
      rateUsed: validRate,
    });
  };

  const handleSaveCalculation = () => {
    if (!result) return;
    const entry: SavedCalculation = {
      id: `calc-${Date.now()}`,
      date: getTodayISO(),
      medicineName: result.medicine.nameEn,
      birdType: result.birdType,
      birdsCount: result.birdsCount,
      method: result.method,
      doseSummary: result.totalPerDayLabel,
      waterOrFeedSummary: result.mixVolumeLabel,
    };
    setSavedCalcs((prev) => [entry, ...prev]);
    showToast(te ? 'లెక్క సేవ్ అయింది!' : 'Calculation saved!');
  };

  const handleAddToTreatmentRecords = () => {
    if (!result) return;
    try {
      const id = `tr-${Date.now()}`;
      const raw = window.localStorage.getItem(TREATMENT_RECORDS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const safeList = Array.isArray(list) ? list : [];
      const record = {
        id,
        date: getTodayISO(),
        medicine: result.medicine.nameEn,
        birdType: result.birdType,
        birdsCount: result.birdsCount,
        dose: result.totalPerDayLabel,
        method: result.method,
        withdrawalEgg: result.medicine.withdrawalEggEn,
        withdrawalMeat: result.medicine.withdrawalMeatEn,
        notes: `Full course: ${result.fullCourseLabel}`,
      };
      if (!persistHealthKey('sv_farms_treatment_records_v1', [record, ...safeList])) {
        return;
      }

      // Also write directly into common svfarms_treatment_records so Egg & Meat Safety sees it immediately
      const commonKey = 'svfarms_treatment_records';
      const rawCommon = window.localStorage.getItem(commonKey);
      const commonList = rawCommon ? JSON.parse(rawCommon) : [];
      const safeCommon = Array.isArray(commonList) ? commonList : [];
      const parseMaxDays = (txt: string) => {
        const nums = String(txt || '').match(/\d+/g);
        return nums && nums.length > 0 ? Math.max(...nums.map(Number)) : 0;
      };
      const ref = `calc:${id}`;
      if (!safeCommon.some((item: { sourceRef?: string }) => item?.sourceRef === ref)) {
        let batchName = 'All Birds';
        try {
          const bRaw = window.localStorage.getItem('sv_farms_ph_batch_v1');
          const bObj = bRaw ? JSON.parse(bRaw) : null;
          if (bObj?.name) batchName = String(bObj.name);
        } catch {
          // ignore
        }
        safeCommon.unshift({
          id: `tr-calc-${id}`,
          date: record.date,
          batchName,
          birdType: result.birdType,
          affectedCount: result.birdsCount,
          totalBirds: result.birdsCount,
          diseaseEn: 'Other',
          diseaseTe: 'ఇతర సమస్య',
          symptoms: [],
          treatmentType: 'Medicine',
          medicineName: result.medicine.nameEn,
          dose: result.totalPerDayLabel,
          days: result.medicine.daysCount || 3,
          withdrawalEggDays: parseMaxDays(result.medicine.withdrawalEggEn),
          withdrawalMeatDays: parseMaxDays(result.medicine.withdrawalMeatEn),
          costRs: 0,
          status: 'Under Treatment',
          notes: record.notes,
          followUps: [],
          sourceRef: ref,
        });
        persistHealthKey('svfarms_treatment_records', safeCommon);
      }

      showToast(te ? 'చికిత్స చరిత్రలో చేరింది' : 'Added to Treatment Records');
    } catch {
      showToast(te ? 'రికార్డు సేవ్ కాలేదు' : 'Could not save record');
    }
  };

  const handleConfirmDeleteCalc = () => {
    if (!deleteCalcTarget) return;
    setSavedCalcs((prev) => prev.filter((item) => item.id !== deleteCalcTarget.id));
    setDeleteCalcTarget(null);
    showToast(te ? 'తొలగించబడింది' : 'Deleted');
  };

  const buildWhatsAppUrl = () => {
    if (!result) return 'https://wa.me/';
    const medName = te ? result.medicine.nameTe : result.medicine.nameEn;
    const birdLabel = te ? BIRD_PRESETS[result.birdType].te : BIRD_PRESETS[result.birdType].en;
    const eggWd = te
      ? WITHDRAWAL_TE[result.medicine.withdrawalEggEn] || result.medicine.withdrawalEggEn
      : result.medicine.withdrawalEggEn;
    const meatWd = te
      ? WITHDRAWAL_TE[result.medicine.withdrawalMeatEn] || result.medicine.withdrawalMeatEn
      : result.medicine.withdrawalMeatEn;
    const lines = te
      ? [
          'KodiMitra - సురక్షిత మోతాదు (మార్గదర్శకం మాత్రమే)',
          `మందు: ${medName}`,
          `కోళ్లు: ${result.birdsCount} ${birdLabel}`,
          `రోజుకు మొత్తం: ${result.totalPerDayLabel}`,
          `కలపాల్సింది: ${result.mixVolumeLabel}`,
          `కోడికి: ${result.perBirdLabel}`,
          `కోర్సు: ${result.fullCourseLabel}`,
          `వేచి ఉండాల్సిన సమయం: గుడ్డు ${eggWd}, మాంసం ${meatWd}`,
          'గమనిక: మందు ఇచ్చే ముందు పశువైద్యుడితో నిర్ధారించుకోండి.',
        ]
      : [
          'KodiMitra - Dosage Calculator (Guidance Only)',
          `Medicine: ${medName}`,
          `Birds: ${result.birdsCount} ${birdLabel}`,
          `Total/Day: ${result.totalPerDayLabel}`,
          `Mix in: ${result.mixVolumeLabel}`,
          `Per Bird: ${result.perBirdLabel}`,
          `Course: ${result.fullCourseLabel}`,
          `Withdrawal: Egg ${eggWd}, Meat ${meatWd}`,
          'Note: Confirm dose with Vet before giving medicine.',
        ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const showChickAntibioticCaution =
    birdType === 'Chick' && Boolean(selectedMedicine.isAntibiotic);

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
            {te ? 'సురక్షిత మోతాదు' : 'Dosage Calculator'}
          </h1>
        </div>
      </div>

      {/* Top Warning Card - Light Orange, Red Left Border */}
      <section className="rounded-[18px] border border-[#F97316]/35 border-l-[5px] border-l-[#DC2626] bg-[#FFF7ED] p-3.5 shadow-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          <p className="text-[11.5px] font-bold leading-snug text-[#991B1B]">
            {te
              ? 'ఇది మార్గదర్శకం మాత్రమే. మందు ఇచ్చే ముందు పశువైద్యుడిని అడగండి.'
              : 'Calculator is for guidance only. Confirm dose with Vet before giving medicine.'}
          </p>
        </div>
      </section>

      {/* Calculator Form Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_4px_14px_rgba(11,77,46,0.07)] space-y-3.5">
        {/* 1. Select Medicine */}
        <div>
          <label
            htmlFor="dc-medicine"
            className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]"
          >
            {te ? '1. మందు ఎంచుకోండి' : '1. Select Medicine'}
          </label>
          <select
            id="dc-medicine"
            value={medicineId}
            onChange={(e) => setMedicineId(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
          >
            {MEDICINE_SPECS.map((med) => (
              <option key={med.id} value={med.id}>
                {te
                  ? `${med.nameTe} (${MED_TYPE_TE[med.typeEn] || med.typeEn})`
                  : `${med.nameEn} (${med.typeEn})`}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[10.5px] font-semibold text-[#4B5C50]">
            {te ? selectedMedicine.noteTe : selectedMedicine.noteEn}
          </p>
        </div>

        {/* 2. Bird Type Selector - 3 big cards */}
        <div>
          <p className="mb-1.5 text-[11.5px] font-extrabold text-[#0B4D2E]">
            {te ? '2. కోడి రకం' : '2. Bird Type'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(['Chick', 'Hen', 'Rooster'] as BirdType[]).map((type) => {
              const preset = BIRD_PRESETS[type];
              const active = birdType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setBirdType(type)}
                  className={`flex min-h-[68px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2 text-center transition-all ${
                    active
                      ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-sm'
                      : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                  }`}
                >
                  <span className="text-[13px] font-extrabold leading-tight">
                    {te ? preset.te : preset.en}
                  </span>
                  <span
                    className={`mt-1 text-[9.5px] font-semibold ${
                      active ? 'text-white/80' : 'text-[#4B5C50]'
                    }`}
                  >
                    {te ? `${preset.waterMlPerBird} మి.లీ/రోజు` : `${preset.waterMlPerBird} ml/day`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chick + Antibiotic Extra Caution */}
        {showChickAntibioticCaution && (
          <div className="rounded-xl border-2 border-[#DC2626]/70 bg-[#FEF2F2] p-2.5 text-[11px] font-bold text-[#991B1B]">
            <AlertTriangle className="mr-1 inline h-4 w-4 text-[#DC2626]" />
            {te
              ? 'చిన్న పిల్లలకు పశువైద్యుడి చీటీ మరియు ప్యాక్ బలం తనిఖీ లేకుండా యాంటీబయాటిక్స్ ఇవ్వకండి.'
              : 'Extra Caution for Chicks: Do not give antibiotics to young chicks without direct Vet prescription and exact pack strength check!'}
          </div>
        )}

        {/* 3. Number of Birds with +/- buttons */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="dc-birds"
              className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]"
            >
              {te ? '3. కోళ్ల సంఖ్య' : '3. Number of Birds'}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustBirds(-5)}
                aria-label={te ? 'కోళ్ల సంఖ్య తగ్గించండి' : 'Decrease birds'}
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] text-[#0B4D2E] active:scale-95"
              >
                <Minus className="h-4 w-4" strokeWidth={2.8} />
              </button>
              <input
                id="dc-birds"
                type="number"
                inputMode="numeric"
                min="1"
                value={birdsInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setBirdsInput(val);
                  const n = Number(val);
                  if (n > 0) {
                    const p = BIRD_PRESETS[birdType];
                    setWaterLitresInput(formatNum((n * p.waterMlPerBird) / 1000));
                    setFeedKgInput(formatNum((n * p.feedGramsPerBird) / 1000));
                  }
                  setFormError('');
                }}
                placeholder={te ? 'ఉదా: 20' : 'e.g. 20'}
                className="min-h-[46px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-center text-base font-extrabold text-[#0B4D2E]"
              />
              <button
                type="button"
                onClick={() => adjustBirds(5)}
                aria-label={te ? 'కోళ్ల సంఖ్య పెంచండి' : 'Increase birds'}
                className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E] text-white active:scale-95"
              >
                <Plus className="h-4 w-4" strokeWidth={2.8} />
              </button>
            </div>
          </div>

          {/* 4. Average Weight (kg) */}
          <div>
            <label
              htmlFor="dc-weight"
              className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]"
            >
              {te ? '4. సగటు బరువు (కిలోలు)' : '4. Avg Weight (kg)'}
            </label>
            <input
              id="dc-weight"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0.05"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
            />
          </div>
        </div>

        {/* 5. Method Selector */}
        <div>
          <p className="mb-1.5 text-[11.5px] font-extrabold text-[#0B4D2E]">
            {te ? '5. ఇచ్చే విధానం' : '5. Method'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'water', en: 'Drinking Water', te: 'తాగునీరు' },
                { id: 'feed', en: 'Feed', te: 'మేత' },
                { id: 'direct', en: 'Direct', te: 'నేరుగా' },
              ] as const
            ).map((opt) => {
              const active = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`rounded-xl border px-2 py-2.5 text-center transition-colors ${
                    active
                      ? 'border-[#F97316] bg-[#FFF7ED] text-[#C2410C]'
                      : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                  }`}
                >
                  <span className="block text-[11px] font-extrabold leading-tight">
                    {te ? opt.te : opt.en}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Water Quantity / Feed Quantity + Optional Label Rate */}
        {!selectedMedicine.externalOnly && !selectedMedicine.eyeOnly && (
          <div className="grid grid-cols-2 gap-2.5">
            {method === 'feed' ? (
              <div>
                <label
                  htmlFor="dc-feed"
                  className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  {te ? '6. మేత పరిమాణం (కిలో)' : '6. Feed Quantity (kg)'}
                </label>
                <input
                  id="dc-feed"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0.1"
                  value={feedKgInput}
                  onChange={(e) => setFeedKgInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="dc-water"
                  className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  {te ? '6. నీటి పరిమాణం (లీ)' : '6. Water Quantity (L)'}
                </label>
                <input
                  id="dc-water"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0.1"
                  value={waterLitresInput}
                  onChange={(e) => setWaterLitresInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="dc-rate"
                className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
              >
                {te
                  ? `లేబుల్ మోతాదు (${selectedMedicine.unit}/${method === 'feed' ? 'కిలో' : 'లీ'})`
                  : `Label Rate (${selectedMedicine.unit}/${method === 'feed' ? 'kg' : 'L'})`}
              </label>
              <input
                id="dc-rate"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.1"
                value={customRateInput}
                onChange={(e) => setCustomRateInput(e.target.value)}
                placeholder={
                  selectedMedicine.requiresVetLabelRate
                    ? te
                      ? 'వెట్/లేబుల్ ప్రకారం'
                      : 'From Vet/Label'
                    : te
                      ? 'ఆటో'
                      : 'Auto'
                }
                className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] placeholder:text-[11px] placeholder:font-semibold"
              />
            </div>
          </div>
        )}

        {/* Validation Error */}
        {formError && (
          <div className="rounded-xl border border-[#DC2626]/50 bg-[#FEF2F2] px-3 py-2 text-[11.5px] font-extrabold text-[#B91C1C]">
            {formError}
          </div>
        )}

        {/* Big Orange Calculate Button */}
        <button
          type="button"
          onClick={handleCalculate}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md active:scale-[0.98]"
        >
          <Calculator className="h-5 w-5" />
          <span>{te ? 'మోతాదు లెక్కించు' : 'Calculate Dose'}</span>
        </button>
      </section>

      {/* Result Card - Dark Green Header (Show only after Calculate) */}
      {result && (
        <section className="overflow-hidden rounded-[22px] border border-[#0B4D2E]/15 bg-white shadow-[0_6px_20px_rgba(11,77,46,0.12)]">
          <div className="bg-[#0B4D2E] px-4 py-3 text-white">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#FFFDF0]/85">
              {te ? 'మోతాదు వివరాలు' : 'Calculation Result'}
            </p>
            <h2 className="mt-0.5 text-[18px] font-extrabold leading-tight">
              {te ? result.medicine.nameTe : result.medicine.nameEn}
            </h2>
            <p className="text-[12px] font-bold text-[#F97316]">
              {result.birdsCount}{' '}
              {te ? BIRD_PRESETS[result.birdType].te : BIRD_PRESETS[result.birdType].en} ·{' '}
              {te ? `సగటు ${result.weightKg} కిలో` : `Avg ${result.weightKg} kg`}
            </p>
          </div>

          <div className="space-y-3 p-4">
            {/* High Dose Red Warning */}
            {result.isHighDose && (
              <div className="rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] p-3 text-[11.5px] font-extrabold text-[#991B1B]">
                <AlertTriangle className="mr-1 inline h-4 w-4 text-[#DC2626]" />
                {te
                  ? 'మోతాదు చాలా ఎక్కువగా ఉంది, మళ్లీ తనిఖీ చేయండి!'
                  : 'Dose too high, check again!'}
              </div>
            )}

            {/* Total Medicine Per Day */}
            <div className="rounded-2xl border border-[#F97316]/30 bg-[#FFF7ED] p-3.5 text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A3412]">
                {te ? 'రోజుకు మొత్తం మందు' : 'Total Medicine Per Day'}
              </p>
              <p className="mt-1 text-[28px] font-extrabold leading-none text-[#F97316]">
                {result.totalPerDayLabel}
              </p>
              <p className="mt-1 text-[11px] font-bold text-[#0B4D2E]">
                {te ? 'కలపాల్సింది' : 'Mix in'}: {result.mixVolumeLabel}
              </p>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-[#FFFDF0] p-2.5 border border-[#0B4D2E]/10">
                <p className="font-bold text-[#4B5C50]">{te ? 'కోడికి' : 'Per Bird'}</p>
                <p className="mt-0.5 text-[13px] font-extrabold text-[#0B4D2E]">
                  {result.perBirdLabel}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFDF0] p-2.5 border border-[#0B4D2E]/10">
                <p className="font-bold text-[#4B5C50]">{te ? 'ఎన్ని రోజులు' : 'Give For'}</p>
                <p className="mt-0.5 text-[13px] font-extrabold text-[#0B4D2E]">
                  {te
                    ? DAYS_LABEL_TE[result.medicine.daysLabelEn] || result.medicine.daysLabelEn
                    : result.medicine.daysLabelEn}
                </p>
                <p className="text-[9.5px] font-semibold text-[#4B5C50]">
                  {te ? result.medicine.timingTe : result.medicine.timingEn}
                </p>
              </div>
            </div>

            {/* Full Course Total */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECFDF3] px-3 py-2.5 border border-[#16A34A]/25">
              <span className="text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'మొత్తం కోర్సుకు:' : 'Total for Full Course:'}
              </span>
              <span className="text-[12.5px] font-extrabold text-[#0B4D2E]">
                {result.fullCourseLabel}
              </span>
            </div>

            {/* Withdrawal Warning */}
            <div
              className={`rounded-2xl p-3 ${
                result.medicine.hasWithdrawalWarning
                  ? 'border-2 border-[#F97316] bg-[#FFF7ED]'
                  : 'border border-[#16A34A]/30 bg-[#ECFDF3]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                <Droplets
                  className={`h-4 w-4 ${
                    result.medicine.hasWithdrawalWarning
                      ? 'text-[#F97316]'
                      : 'text-[#16A34A]'
                  }`}
                />
                <span>{te ? 'వేచి ఉండాల్సిన సమయం' : 'Withdrawal Period'}</span>
              </div>
              <p className="mt-1 text-[11.5px] font-extrabold text-[#9A3412]">
                {te
                  ? `గుడ్డు: ${WITHDRAWAL_TE[result.medicine.withdrawalEggEn] || result.medicine.withdrawalEggEn} · మాంసం: ${WITHDRAWAL_TE[result.medicine.withdrawalMeatEn] || result.medicine.withdrawalMeatEn}${result.medicine.hasWithdrawalWarning ? ' — అమ్మకండి!' : ' (సురక్షితం)'}`
                  : `Egg wait: ${result.medicine.withdrawalEggEn} · Meat wait: ${result.medicine.withdrawalMeatEn}${result.medicine.hasWithdrawalWarning ? ' — Do not sell!' : ' (Safe supplement)'}`}
              </p>
            </div>

            {/* Steps */}
            <div className="rounded-xl bg-[#FFFDF0] p-3 text-[11px] font-semibold text-[#0B4D2E] border border-[#0B4D2E]/10">
              <p className="mb-1 flex items-center gap-1 font-extrabold">
                <Clock className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>{te ? 'ముఖ్య సూచనలు' : 'Important Steps'}</span>
              </p>
              <ul className="list-disc space-y-0.5 pl-4">
                <li>
                  {te ? 'రోజూ తాజా శుభ్రమైన నీరు వాడండి' : 'Use fresh clean water daily'}
                </li>
                <li>
                  {te ? 'బాగా కలిపి ఇవ్వండి' : 'Mix thoroughly before offering'}
                </li>
                <li>
                  {te ? 'ఉదయం చల్లని సమయంలో ఇవ్వండి' : 'Give during morning cool hours'}
                </li>
                <li>
                  {te
                    ? '4–6 గంటల తర్వాత పాత నీరు తీసివేయండి'
                    : 'Remove leftover old water after 4–6 hrs'}
                </li>
              </ul>
            </div>

            {/* Action Buttons Below Result */}
            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveCalculation}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
              >
                <Save className="h-4 w-4" />
                <span>{te ? 'లెక్క సేవ్ చేయి' : 'Save Calculation'}</span>
              </button>

              <button
                type="button"
                onClick={handleAddToTreatmentRecords}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#0B4D2E]/20 bg-[#FFFDF0] text-xs font-extrabold text-[#0B4D2E] active:scale-[0.98]"
              >
                <ClipboardPlus className="h-4 w-4 text-[#16A34A]" />
                <span>
                  {te ? 'చికిత్స చరిత్రలో చేర్చు' : 'Add to Treatment Records'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{te ? 'వాట్సాప్ షేర్' : 'Share WhatsApp'}</span>
                </a>
                <a
                  href="tel:1962"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{te ? 'వెట్‌కు కాల్' : 'Call Vet'}</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Calculations List (Last 5 Saved) */}
      <section className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
            {te ? 'ఇటీవలి లెక్కలు' : 'Recent Calculations'}
          </h2>
          <span className="rounded-full bg-[#0B4D2E]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E]">
            {Math.min(5, savedCalcs.length)}/5
          </span>
        </div>

        {savedCalcs.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFDF0] p-4 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-[#0B4D2E]/30" />
            <p className="mt-1 text-xs font-extrabold text-[#0B4D2E]">
              {te ? 'ఇంకా సేవ్ చేసిన లెక్కలు లేవు.' : 'No saved calculation yet'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {savedCalcs.slice(0, 5).map((item) => {
              const medSpec = MEDICINE_SPECS.find((m) => m.nameEn === item.medicineName);
              const medLabel = te && medSpec ? medSpec.nameTe : item.medicineName;
              const birdLabel = te ? BIRD_PRESETS[item.birdType].te : BIRD_PRESETS[item.birdType].en;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#0B4D2E]/10 bg-[#FFFDF0] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-[#0B4D2E]">
                      {medLabel}
                    </p>
                    <p className="truncate text-[11px] font-bold text-[#F97316]">
                      {item.doseSummary} · {item.birdsCount} {birdLabel}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-[#4B5C50]">
                      {formatShortDate(item.date)} · {item.waterOrFeedSummary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteCalcTarget(item)}
                    aria-label={te ? 'లెక్క తొలగించండి' : 'Delete calculation'}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#DC2626] shadow-xs active:scale-95"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      {deleteCalcTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleteCalcTarget(null)}
        >
          <div
            className="w-full max-w-[330px] rounded-[24px] bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h3 className="mt-2 text-[16px] font-extrabold text-[#0B4D2E]">
              {te ? 'లెక్కను తొలగించాలా?' : 'Delete Calculation?'}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#4B5C50]">
              {te
                ? `“${MEDICINE_SPECS.find((m) => m.nameEn === deleteCalcTarget.medicineName)?.nameTe || deleteCalcTarget.medicineName}” లెక్కను తొలగించాలా?`
                : `Delete calculation for “${deleteCalcTarget.medicineName}”?`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteCalcTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#0B4D2E]/20 text-xs font-extrabold text-[#0B4D2E]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCalc}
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
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
