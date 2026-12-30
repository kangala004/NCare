import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Egg,
  MessageCircle,
  PhoneCall,
  Pill,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const CHECKLIST_STORAGE_KEY = 'svfarms_safety_checklist';
const TREATMENT_RECORDS_KEY = 'svfarms_treatment_records';

type SellProductType = 'Egg' | 'Meat' | 'Both';
type SafetyTabKey = 'egg' | 'meat' | 'cleaning';

interface MedicineWithdrawalSpec {
  name: string;
  eggDays: number;
  meatDays: number;
}

// Same withdrawal durations as MedicineGuideScreen & TreatmentRecordsScreen
const MEDICINE_WITHDRAWAL_LIST: MedicineWithdrawalSpec[] = [
  { name: 'No Medicine', eggDays: 0, meatDays: 0 },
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
  { name: 'Other Antibiotic', eggDays: 14, meatDays: 21 },
];

interface SafetyGuideCard {
  id: string;
  titleEn: string;
  titleTe: string;
  stepsEn: string[];
  stepsTe: string[];
  danger?: boolean;
  linkToMedicineGuide?: boolean;
}

const EGG_SAFETY_CARDS: SafetyGuideCard[] = [
  {
    id: 'egg-collect',
    titleEn: 'Daily Egg Collection 2 Times',
    titleTe: 'రోజుకు 2 సార్లు గుడ్లు సేకరించండి',
    stepsEn: [
      'Collect eggs once in the morning and once in the afternoon so hens do not crack or dirty them.',
      'Separate cracked, leaking, or broken eggs immediately from saleable eggs.',
      'Use clean dry baskets lined with soft straw or cardboard tray.',
    ],
    stepsTe: [
      'గుడ్లు పగలకుండా, మురికి కాకుండా ఉదయం ఒకసారి మరియు మధ్యాహ్నం ఒకసారి సేకరించండి.',
      'పగిలిన లేదా నెర్రెలు వచ్చిన గుడ్లను వెంటనే వేరు చేయండి.',
      'శుభ్రమైన పొడి బుట్టలు లేదా ట్రేలలో జాగ్రత్తగా ఉంచండి.',
    ],
  },
  {
    id: 'egg-clean',
    titleEn: 'Clean with Dry Cloth — Do NOT Wash',
    titleTe: 'పొడి గుడ్డతో తుడవండి — నీటితో కడగకండి',
    stepsEn: [
      'Wipe lightly stuck dust or feathers using a clean dry cloth.',
      'Do NOT wash eggs with cold water — washing removes the natural protective bloom and lets bacteria enter.',
      'Keep nesting boxes dry and clean to prevent dirty eggs.',
    ],
    stepsTe: [
      'గుడ్డుపై అంటిన దుమ్ము లేదా ఈకలను శుభ్రమైన పొడి గుడ్డతో మెల్లగా తుడవండి.',
      'నీటితో కడగకండి — కడిగితే పై సహజ రక్షణ పొర పోయి బ్యాక్టీరియా లోపలికి వెళ్తుంది.',
      'గుడ్లు మురికి కాకుండా గూళ్లను పొడిగా ఉంచండి.',
    ],
  },
  {
    id: 'egg-store',
    titleEn: 'Store Cool, Pointed Side Down',
    titleTe: 'చల్లని చోట, కోసు భాగం కిందికి ఉంచండి',
    stepsEn: [
      'Place eggs in tray with the pointed tip facing down so the air cell stays stable at top.',
      'Store in a cool shaded place or refrigerator away from strong-smelling items.',
      'Avoid keeping eggs near kitchen heat or direct sunlight.',
    ],
    stepsTe: [
      'గుడ్డు కోసుగా ఉన్న భాగం కిందికి ఉండేలా ట్రేలో పెట్టండి.',
      'ఎండ తగలకుండా చల్లని ప్రదేశంలో లేదా ఫ్రిజ్‌లో నిల్వ చేయండి.',
      'వంటగది వేడి లేదా ఘాటైన వాసనల దగ్గర ఉంచకండి.',
    ],
  },
  {
    id: 'egg-7-days',
    titleEn: 'Sell Within 7 Days & Pencil Mark Date',
    titleTe: '7 రోజుల్లోపు అమ్మండి, పెన్సిల్‌తో తేదీ రాయండి',
    stepsEn: [
      'Write the collection date lightly with a pencil on the shell or tray tag.',
      'Always sell oldest eggs first (First-In, First-Out).',
      'Aim to sell native eggs within 7 days for best freshness and hatch quality.',
    ],
    stepsTe: [
      'గుడ్డుపై లేదా ట్రేపై పెన్సిల్‌తో సేకరించిన తేదీని గుర్తించండి.',
      'ముందుగా సేకరించిన గుడ్లను ముందుగా అమ్మండి.',
      'తాజాదనం కోసం 7 రోజుల్లోపు గుడ్లను అమ్మండి.',
    ],
  },
  {
    id: 'egg-sick-hen',
    titleEn: 'Sick Hen Eggs — Do NOT Eat or Sell',
    titleTe: 'అనారోగ్య కోడి గుడ్డు తినకండి, అమ్మకండి',
    danger: true,
    stepsEn: [
      'Never sell or eat eggs laid by sick hens or hens under antibiotic treatment.',
      'Wait until the medicine withdrawal period finishes completely before selling.',
      'Separate sick hens immediately so eggs do not mix with healthy stock.',
    ],
    stepsTe: [
      'అనారోగ్యంతో ఉన్న లేదా యాంటీబయాటిక్ వాడుతున్న కోళ్ల గుడ్లను తినకండి, అమ్మకండి.',
      'మందు వేచి ఉండాల్సిన సమయం పూర్తయ్యే వరకు అమ్మకం ఆపండి.',
      'గుడ్లు కలవకుండా అనారోగ్య కోళ్లను వేరు చేయండి.',
    ],
  },
  {
    id: 'egg-thin-shell',
    titleEn: 'Thin Shell Eggs & Calcium Support',
    titleTe: 'పలుచని గుడ్డు పెంకు కారణాలు & కాల్షియం',
    linkToMedicineGuide: true,
    stepsEn: [
      'Thin shells happen due to low Calcium/Vitamin D3, heat stress, old hen age, or lack of sunlight.',
      'Provide clean crushed boiled eggshell / oyster shell grit in evening feed.',
      'Ensure morning sunlight and check Calcium + Vitamin D3 in Medicine Guide.',
    ],
    stepsTe: [
      'కాల్షియం/విటమిన్ D3 లోపం, ఎండ వేడి లేదా ఎండ తగలకపోవడం వల్ల పెంకు పలుచగా వస్తుంది.',
      'సాయంత్రం మేతతో పాటు ఉడికించిన గుల్ల పొడి అందించండి.',
      'మందుల సమాచారంలో కాల్షియం + విటమిన్ D3 వివరాలు చూడండి.',
    ],
  },
];

const MEAT_SAFETY_CARDS: SafetyGuideCard[] = [
  {
    id: 'meat-no-sick',
    titleEn: 'No Sick or Medicated Birds for Meat',
    titleTe: 'అనారోగ్య, మందు ఇచ్చిన కోళ్లను అమ్మకండి',
    danger: true,
    stepsEn: [
      'Do NOT slaughter or sell birds showing dullness, fever, diarrhoea, or wounds.',
      'Always check the medicine withdrawal period before selling birds for meat.',
    ],
    stepsTe: [
      'నీరసం, జ్వరం, విరేచనాలు ఉన్న కోళ్లను మాంసానికి అమ్మకండి.',
      'మందు ఇచ్చిన కోళ్లలో వేచి ఉండాల్సిన రోజులు పూర్తయ్యాకే అమ్మండి.',
    ],
  },
  {
    id: 'meat-fast',
    titleEn: 'Stop Feed 8–12 Hours Before Slaughter',
    titleTe: 'కోతకు 8–12 గంటల ముందు మేత ఆపండి',
    stepsEn: [
      'Withdraw feed for 8–12 hours before slaughter to keep the digestive tract clean and prevent contamination.',
      'Continue providing clean drinking water right up until slaughter.',
    ],
    stepsTe: [
      'పేగులు శుభ్రంగా ఉండటానికి కోతకు 8–12 గంటల ముందు మేత ఆపండి.',
      'శుభ్రమైన తాగునీరు మాత్రం అందుబాటులో ఉంచండి.',
    ],
  },
  {
    id: 'meat-clean-place',
    titleEn: 'Clean Knife, Water & Separate Place',
    titleTe: 'శుభ్రమైన కత్తి, నీరు & వేరే స్థలం',
    stepsEn: [
      'Wash knives, cutting board, and vessels with clean water before and after use.',
      'Use a clean separate area away from living sheds and sick birds.',
      'Keep flies and dogs away from meat preparation area.',
    ],
    stepsTe: [
      'వాడే ముందు మరియు తర్వాత కత్తి, పాత్రలను శుభ్రమైన నీటితో కడగండి.',
      'కోళ్ల షెడ్‌కు దూరంగా శుభ్రమైన వేరే స్థలాన్ని వాడండి.',
      'ఈగలు, కుక్కలు రాకుండా జాగ్రత్త తీసుకోండి.',
    ],
  },
  {
    id: 'meat-cold',
    titleEn: 'Store in Fridge & Same-Day Sell/Cook',
    titleTe: 'ఫ్రిజ్‌లో ఉంచండి — అదే రోజు అమ్మండి/వండండి',
    stepsEn: [
      'Chill freshly dressed meat quickly in a refrigerator or ice box.',
      'Cook or sell the same day for maximum freshness and food safety.',
    ],
    stepsTe: [
      'కోసిన మాంసాన్ని వెంటనే ఫ్రిజ్ లేదా ఐస్ బాక్స్‌లో చల్లగా ఉంచండి.',
      'భద్రత కోసం అదే రోజు అమ్మండి లేదా వండండి.',
    ],
  },
  {
    id: 'meat-dead-bird',
    titleEn: 'DEAD BIRD MEAT — NEVER EAT OR SELL',
    titleTe: 'చనిపోయిన కోడి మాంసం అస్సలు తినకండి, అమ్మకండి',
    danger: true,
    stepsEn: [
      'Eating or selling meat from a bird that died from disease can cause severe human illness and spread outbreaks.',
      'Remove immediately wearing gloves/polythene bag and bury deep or burn safely far from shed.',
    ],
    stepsTe: [
      'వ్యాధితో చనిపోయిన కోడి మాంసం తినడం లేదా అమ్మడం మనుషులకు తీవ్రమైన అనారోగ్యాన్ని కలిగిస్తుంది.',
      'గ్లౌజులు ధరించి దూరంగా లోతుగా పూడ్చిపెట్టండి లేదా కాల్చివేయండి.',
    ],
  },
  {
    id: 'meat-handwash',
    titleEn: 'Wash Hands with Soap Before & After',
    titleTe: 'ముందు & తర్వాత సబ్బుతో చేతులు కడగండి',
    stepsEn: [
      'Wash hands thoroughly with soap and clean water for 20 seconds before and after handling live birds or meat.',
      'Change clothes/apron if soiled before entering home kitchen.',
    ],
    stepsTe: [
      'కోళ్లు లేదా మాంసాన్ని తాకే ముందు మరియు తర్వాత సబ్బుతో 20 సెకన్లు చేతులు కడగండి.',
      'బట్టలు మురికి అయితే మార్చుకోండి.',
    ],
  },
];

const CLEANING_STORAGE_CARDS: SafetyGuideCard[] = [
  {
    id: 'clean-shed',
    titleEn: 'Daily Shed Cleaning & Dry Litter',
    titleTe: 'రోజువారీ షెడ్ శుభ్రత & పొడి పొట్టు',
    stepsEn: [
      'Remove wet litter patches, feathers, and spoilt feed every day.',
      'Keep litter fluffy and dry to stop Coccidiosis and ammonia smell.',
      'Allow fresh airflow and sunlight into the shed daily.',
    ],
    stepsTe: [
      'రోజూ తడి పొట్టు, ఊడిన ఈకలు మరియు పాడైన మేతను తీసివేయండి.',
      'అమ్మోనియా వాసన మరియు వ్యాధులు రాకుండా పొట్టు పొడిగా ఉంచండి.',
      'రోజూ గాలి, వెలుతురు తగిలేలా చూడండి.',
    ],
  },
  {
    id: 'clean-tank',
    titleEn: 'Weekly Water Tank Cleaning Steps',
    titleTe: 'వారానికి ఒకసారి నీటి ట్యాంక్ శుభ్రత',
    stepsEn: [
      'Empty the tank completely and scrub algae/slime from walls with a clean brush.',
      'Flush pipes/drinkers thoroughly with fresh water.',
      'Refill with cool clean drinking water and keep tank lid tightly closed.',
    ],
    stepsTe: [
      'ట్యాంక్ నీటిని పూర్తిగా తీసి గోడలపై నాచును బ్రష్‌తో శుభ్రంగా రుద్దండి.',
      'పైపులు మరియు డ్రింకర్లను శుభ్రమైన నీటితో కడగండి.',
      'తాజా నీరు పోసి మూత గట్టిగా పెట్టండి.',
    ],
  },
  {
    id: 'clean-feed',
    titleEn: 'Feed Storage — Dry Closed Drum',
    titleTe: 'మేత నిల్వ — పొడి, ఎలుకలు రాని డ్రమ్',
    stepsEn: [
      'Store poultry feed in airtight closed plastic or metal drums raised off the floor.',
      'Keep away from rain moisture and rats (rat droppings spread Salmonella & Cholera).',
      'Throw away any clumped, smelly, or moldy feed immediately.',
    ],
    stepsTe: [
      'మేతను నేలకు తగలకుండా మూత ఉన్న ప్లాస్టిక్/ఇనుప డ్రమ్ములో నిల్వ చేయండి.',
      'తేమ మరియు ఎలుకలు రాకుండా జాగ్రత్త తీసుకోండి.',
      'బూజు పట్టిన లేదా వాసన వచ్చే మేతను వెంటనే పారేయండి.',
    ],
  },
  {
    id: 'clean-disposal',
    titleEn: 'Dead Bird Disposal — Deep Pit / Burn',
    titleTe: 'చనిపోయిన కోడి తొలగింపు — లోతైన గుంత / దహనం',
    danger: true,
    stepsEn: [
      'Never throw dead birds into open fields, ponds, drains, or near dogs/crows.',
      'Bury at least 3–4 feet deep away from shed and water borewell, sprinkling lime powder on top — or burn safely.',
      'Wash hands, slippers, and spade thoroughly with soap and disinfectant afterward.',
    ],
    stepsTe: [
      'చనిపోయిన కోళ్లను బయట, కాలువల్లో లేదా కుక్కలకు అందేలా అస్సలు వేయకండి.',
      'షెడ్ మరియు బోరుకు దూరంగా 3–4 అడుగుల లోతైన గుంతలో సున్నం చల్లి పూడ్చండి లేదా కాల్చండి.',
      'తర్వాత చేతులు, చెప్పులు, పారను సబ్బుతో శుభ్రంగా కడగండి.',
    ],
  },
  {
    id: 'clean-visitors',
    titleEn: 'Visitor Control — Shoes & Hand Wash',
    titleTe: 'సందర్శకులు — చెప్పుల మార్పు & చేతులు కడగడం',
    stepsEn: [
      'Do not let visitors or traders coming from other farms walk directly into your shed.',
      'Keep dedicated farm slippers at the entrance and a simple lime/disinfectant footbath.',
      'Always wash hands with soap before handling chicks or feed.',
    ],
    stepsTe: [
      'వేరే ఫారమ్ నుండి వచ్చిన వ్యాపారులు/మనుషులను నేరుగా షెడ్‌లోకి అనుమతించకండి.',
      'ప్రవేశం వద్ద వేరే చెప్పులు మరియు ఫుట్‌బాత్ (సున్నం/క్రిమిసంహారక) ఉంచండి.',
      'పిల్లలను లేదా మేతను తాకే ముందు సబ్బుతో చేతులు కడగండి.',
    ],
  },
];

const CHECKLIST_ITEMS = [
  { key: 'eggCollected', en: 'Egg collected', te: 'గుడ్లు సేకరించాను' },
  { key: 'waterChanged', en: 'Water changed', te: 'నీరు మార్చాను' },
  { key: 'sickSeparated', en: 'Sick birds separated', te: 'అనారోగ్య కోళ్లను వేరు చేశాను' },
  { key: 'shedCleaned', en: 'Shed cleaned', te: 'షెడ్ శుభ్రం చేశాను' },
  { key: 'feedChecked', en: 'Feed checked', te: 'మేత తనిఖీ చేశాను' },
  { key: 'deadRemoved', en: 'Dead bird removed if any', te: 'చనిపోయిన కోడి తొలగించాను' },
] as const;

type ChecklistKey = (typeof CHECKLIST_ITEMS)[number]['key'];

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

function loadTodayChecklist(): Record<ChecklistKey, boolean> {
  const empty: Record<ChecklistKey, boolean> = {
    eggCollected: false,
    waterChanged: false,
    sickSeparated: false,
    shedCleaned: false,
    feedChecked: false,
    deadRemoved: false,
  };
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (parsed?.date !== getTodayISO()) {
      return empty;
    }
    return { ...empty, ...(parsed.items || {}) };
  } catch {
    return empty;
  }
}

interface ActiveWithdrawalAlert {
  medicineName: string;
  safeDate: string;
  daysLeft: number;
}

function checkActiveWithdrawalFromRecords(): ActiveWithdrawalAlert | null {
  try {
    const raw = window.localStorage.getItem(TREATMENT_RECORDS_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return null;

    let latest: ActiveWithdrawalAlert | null = null;
    for (const r of list) {
      if (r?.status !== 'Under Treatment' || !r?.medicineName) continue;
      const maxWd = Math.max(
        Number(r.withdrawalEggDays) || 0,
        Number(r.withdrawalMeatDays) || 0
      );
      if (maxWd <= 0) continue;
      const safeDate = addDaysISO(String(r.date || getTodayISO()), (Number(r.days) || 1) + maxWd);
      const daysLeft = diffDaysFromToday(safeDate);
      if (daysLeft > 0) {
        if (!latest || daysLeft > latest.daysLeft) {
          latest = {
            medicineName: String(r.medicineName),
            safeDate,
            daysLeft,
          };
        }
      }
    }
    return latest;
  } catch {
    return null;
  }
}

interface EggMeatSafetyScreenProps {
  onBack: () => void;
  onOpenMedicineGuide?: () => void;
  language: Language;
}

export function EggMeatSafetyScreen({
  onBack,
  onOpenMedicineGuide,
  language,
}: EggMeatSafetyScreenProps) {
  const te = language === 'te';
  const [activeTab, setActiveTab] = useState<SafetyTabKey>('egg');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);

  // Safe to Sell Checker state
  const [selectedMed, setSelectedMed] = useState('No Medicine');
  const [lastDoseDate, setLastDoseDate] = useState(getTodayISO());
  const [productType, setProductType] = useState<SellProductType>('Both');
  const [checkerResult, setCheckerResult] = useState<{
    safe: boolean;
    safeDate: string;
    waitDays: number;
    medName: string;
    noMed: boolean;
  } | null>(null);

  // Daily Checklist state
  const [checklist, setChecklist] = useState<Record<ChecklistKey, boolean>>(() =>
    loadTodayChecklist()
  );

  const activeAlert = useMemo(() => checkActiveWithdrawalFromRecords(), []);

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setChecklist(loadTodayChecklist());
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
    persistHealthKey('svfarms_safety_checklist', { date: getTodayISO(), items: checklist });
  }, [checklist]);

  const handleCheckSafety = () => {
    const spec =
      MEDICINE_WITHDRAWAL_LIST.find((m) => m.name === selectedMed) ||
      MEDICINE_WITHDRAWAL_LIST[0];

    const requiredWait =
      productType === 'Egg'
        ? spec.eggDays
        : productType === 'Meat'
          ? spec.meatDays
          : Math.max(spec.eggDays, spec.meatDays);

    if (spec.name === 'No Medicine' || requiredWait === 0) {
      setCheckerResult({
        safe: true,
        safeDate: getTodayISO(),
        waitDays: 0,
        medName: spec.name,
        noMed: spec.name === 'No Medicine',
      });
      return;
    }

    const safeDate = addDaysISO(lastDoseDate || getTodayISO(), requiredWait);
    const remaining = diffDaysFromToday(safeDate);
    setCheckerResult({
      safe: remaining <= 0,
      safeDate,
      waitDays: Math.max(0, remaining),
      medName: spec.name,
      noMed: false,
    });
  };

  const toggleChecklist = (key: ChecklistKey) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const doneChecklistCount = Object.values(checklist).filter(Boolean).length;
  const allChecklistDone = doneChecklistCount === CHECKLIST_ITEMS.length;

  const activeCards =
    activeTab === 'egg'
      ? EGG_SAFETY_CARDS
      : activeTab === 'meat'
        ? MEAT_SAFETY_CARDS
        : CLEANING_STORAGE_CARDS;

  const formatMedDisplay = (name: string) => {
    if (!te) return name;
    if (name === 'No Medicine') return 'మందు ఇవ్వలేదు';
    if (name === 'Other Antibiotic') return 'ఇతర యాంటీబయాటిక్';
    return name;
  };

  const trustShareUrl = `https://wa.me/?text=${encodeURIComponent(
    te
      ? [
          'KodiMitra — సురక్షిత గుడ్డు & మాంసం హామీ',
          '1. మందు అవశేషాలు లేని గుడ్లు / మాంసం',
          '2. అసలైన నాటు కోళ్లు',
          '3. సహజ శుభ్రమైన మేత & తాజా నీరు',
          '4. టీకాలు వేసిన ఆరోగ్యకరమైన కోళ్లు',
          'మా ఫారమ్ నుండి నేరుగా తాజాగా & నమ్మకంగా!',
        ].join('\n')
      : [
          'KodiMitra — Safe Egg & Meat Promise',
          '1. No medicine-residue eggs/meat',
          '2. Pure native Naatu Kodi breed',
          '3. Natural clean feed & fresh water',
          '4. Healthy vaccinated birds',
          'Fresh & trusted directly from our farm!',
        ].join('\n')
  )}`;

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-6 pt-1">
      {/* Top Row: Back & Title */}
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
          <h1 className="truncate text-[18px] font-extrabold leading-tight text-[#0B4D2E]">
            {te ? 'గుడ్డు & మాంసం భద్రత' : 'Egg & Meat Safety'}
          </h1>
          <p className="truncate text-[11.5px] font-semibold text-[#4B5C50]">
            {te ? 'అమ్మడానికి ముందు భద్రతా తనిఖీ' : 'Safety checks before selling'}
          </p>
        </div>
      </div>

      {/* Auto Withdrawal Alert from Treatment Records */}
      {activeAlert && (
        <section className="rounded-[18px] border-2 border-[#DC2626] bg-[#FEF2F2] p-3.5 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
            <div className="text-[11.5px] leading-snug">
              <p className="font-extrabold text-[#991B1B]">
                {te
                  ? `మందు వేచి ఉండే సమయం నడుస్తోంది (${formatMedDisplay(activeAlert.medicineName)}). ${formatShortDate(activeAlert.safeDate)} వరకు గుడ్డు/మాంసం అమ్మకండి.`
                  : `Medicine withdrawal active (${formatMedDisplay(activeAlert.medicineName)}). Do not sell eggs/meat until ${formatShortDate(activeAlert.safeDate)}.`}
              </p>
              <p className="mt-0.5 font-bold text-[#7F1D1D]">
                {te
                  ? `ఇంకా ${activeAlert.daysLeft} రోజులు వేచి ఉండండి.`
                  : `${activeAlert.daysLeft} day(s) remaining.`}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Section 1: Safe to Sell Checker (Dark Green Header) */}
      <section className="overflow-hidden rounded-[22px] border border-[#0B4D2E]/15 bg-white shadow-[0_6px_18px_rgba(11,77,46,0.1)]">
        <div className="bg-[#0B4D2E] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#F97316]" />
            <div>
              <h2 className="text-[15.5px] font-extrabold leading-tight">
                {te ? 'ఈరోజు గుడ్డు / మాంసం అమ్మవచ్చా?' : 'Can I Sell Egg / Meat Today?'}
              </h2>
              <p className="text-[11px] font-semibold text-[#FFFDF0]/90">
                {te ? 'సురక్షిత విక్రయ తనిఖీ' : 'Safe to Sell Checker'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <label
              htmlFor="ems-med"
              className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
            >
              {te ? 'చివరిగా ఇచ్చిన మందు' : 'Last Medicine Given'}
            </label>
            <select
              id="ems-med"
              value={selectedMed}
              onChange={(e) => {
                setSelectedMed(e.target.value);
                setCheckerResult(null);
              }}
              className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
            >
              {MEDICINE_WITHDRAWAL_LIST.map((m) => (
                <option key={m.name} value={m.name}>
                  {formatMedDisplay(m.name)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ems-date"
                className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]"
              >
                {te ? 'చివరి మోతాదు తేదీ' : 'Last Dose Date'}
              </label>
              <input
                id="ems-date"
                type="date"
                value={lastDoseDate}
                onChange={(e) => {
                  setLastDoseDate(e.target.value);
                  setCheckerResult(null);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
            </div>

            <div>
              <p className="mb-1 text-[11px] font-extrabold text-[#0B4D2E]">
                {te ? 'ఏమి అమ్మాలి?' : 'Product'}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'Egg', te: 'గుడ్డు' },
                    { key: 'Meat', te: 'మాంసం' },
                    { key: 'Both', te: 'రెండూ' },
                  ] as const
                ).map((opt) => {
                  const active = productType === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setProductType(opt.key);
                        setCheckerResult(null);
                      }}
                      className={`rounded-xl border py-2.5 text-center transition-colors ${
                        active
                          ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                          : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                      }`}
                    >
                      <span className="block text-[11px] font-extrabold">
                        {te ? opt.te : opt.key}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheckSafety}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            <ShieldCheck className="h-5 w-5" />
            <span>{te ? 'భద్రత తనిఖీ చేయి' : 'Check Safety'}</span>
          </button>

          {checkerResult && (
            <div
              className={`rounded-2xl border-2 p-3.5 text-center ${
                checkerResult.safe
                  ? 'border-[#16A34A] bg-[#ECFDF3]'
                  : 'border-[#DC2626] bg-[#FEF2F2]'
              }`}
            >
              {checkerResult.safe ? (
                <>
                  <CheckCircle2 className="mx-auto h-9 w-9 text-[#16A34A]" />
                  <p className="mt-1 text-[16px] font-extrabold text-[#14532D]">
                    {te
                      ? `సురక్షితం — ${formatShortDate(checkerResult.safeDate)} నుండి అమ్మవచ్చు`
                      : `SAFE — Safe to sell from ${formatShortDate(checkerResult.safeDate)}`}
                  </p>
                  <p className="text-[12px] font-bold text-[#16A34A]">
                    {formatMedDisplay(checkerResult.medName)}
                  </p>
                  {checkerResult.noMed && (
                    <p className="mt-1 text-[10.5px] font-bold text-[#9A3412]">
                      {te
                        ? 'హెచ్చరిక: అనారోగ్య కోళ్ల గుడ్డు లేదా మాంసం అమ్మకండి.'
                        : 'Warning: Do NOT sell eggs/meat from sick birds!'}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <XCircle className="mx-auto h-9 w-9 text-[#DC2626]" />
                  <p className="mt-1 text-[16px] font-extrabold text-[#991B1B]">
                    {te
                      ? `సురక్షితం కాదు — ఇంకా ${checkerResult.waitDays} రోజులు ఆగండి`
                      : `NOT SAFE — Wait ${checkerResult.waitDays} more days`}
                  </p>
                  <p className="mt-1 text-[11px] font-extrabold text-[#0B4D2E]">
                    {te
                      ? `సురక్షిత తేదీ: ${formatShortDate(checkerResult.safeDate)}`
                      : `Safe date: ${formatShortDate(checkerResult.safeDate)}`}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Tabs (Egg Safety | Meat Safety | Cleaning & Storage) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#0B4D2E]/12 bg-white p-1.5 shadow-xs">
          {(
            [
              { key: 'egg', en: 'Egg Safety', te: 'గుడ్డు భద్రత', icon: Egg },
              { key: 'meat', en: 'Meat Safety', te: 'మాంసం భద్రత', icon: Sparkles },
              { key: 'cleaning', en: 'Cleaning', te: 'శుభ్రత & నిల్వ', icon: Droplets },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setExpandedCardId(null);
                }}
                className={`flex flex-col items-center justify-center rounded-xl py-2.5 px-1 text-center transition-colors ${
                  active ? 'bg-[#0B4D2E] text-white' : 'text-[#0B4D2E]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-1 text-[11px] font-extrabold leading-tight">
                  {te ? t.te : t.en}
                </span>
              </button>
            );
          })}
        </div>

        {/* Expandable Cards */}
        <div className="space-y-2">
          {activeCards.map((card) => {
            const open = expandedCardId === card.id;
            const steps = te ? card.stepsTe : card.stepsEn;
            return (
              <div
                key={card.id}
                className={`overflow-hidden rounded-[18px] border bg-white shadow-xs ${
                  card.danger
                    ? 'border-[#DC2626]/45 border-l-[5px] border-l-[#DC2626]'
                    : 'border-[#0B4D2E]/12'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedCardId(open ? null : card.id)}
                  className="flex w-full items-center justify-between gap-2 p-3.5 text-left"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {card.danger ? (
                      <Trash2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#DC2626]" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#16A34A]" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-[13.5px] font-extrabold leading-tight ${
                          card.danger ? 'text-[#991B1B]' : 'text-[#0B4D2E]'
                        }`}
                      >
                        {te ? card.titleTe : card.titleEn}
                      </p>
                    </div>
                  </div>
                  {open ? (
                    <ChevronUp className="h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
                  ) : (
                    <ChevronDown className="h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
                  )}
                </button>

                {open && (
                  <div className="space-y-2 border-t border-[#0B4D2E]/10 bg-[#FFFDF0]/70 p-3.5">
                    <ol className="space-y-1.5 text-[12px]">
                      {steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[10px] font-extrabold text-white">
                            {i + 1}
                          </span>
                          <p className="font-bold text-[#0B4D2E]">{step}</p>
                        </li>
                      ))}
                    </ol>

                    {card.linkToMedicineGuide && (
                      <button
                        type="button"
                        onClick={() => onOpenMedicineGuide?.()}
                        className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0B4D2E] px-3 text-[11px] font-extrabold text-white"
                      >
                        <Pill className="h-3.5 w-3.5 text-[#F97316]" />
                        <span>
                          {te
                            ? 'మందుల సమాచారంలో కాల్షియం చూడండి'
                            : 'View Calcium in Medicine Guide'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Daily Checklist */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'రోజువారీ భద్రత చెక్‌లిస్ట్' : 'Daily Safety Checklist'}
            </h2>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? `${doneChecklistCount}/${CHECKLIST_ITEMS.length} పూర్తయ్యాయి`
                : `${doneChecklistCount}/${CHECKLIST_ITEMS.length} done`}
            </p>
          </div>
          {allChecklistDone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-2.5 py-1 text-[10px] font-extrabold text-white">
              <Award className="h-3.5 w-3.5" />
              {te ? 'మంచి ఫారమ్ పద్ధతి' : 'Good Farm Practice'}
            </span>
          )}
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B4D2E]/10">
          <div
            className="h-full rounded-full bg-[#16A34A] transition-all"
            style={{ width: `${Math.round((doneChecklistCount / CHECKLIST_ITEMS.length) * 100)}%` }}
          />
        </div>

        <div className="space-y-2">
          {CHECKLIST_ITEMS.map((item) => {
            const checked = checklist[item.key];
            return (
              <label
                key={item.key}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                  checked
                    ? 'border-[#16A34A]/40 bg-[#ECFDF3]'
                    : 'border-[#0B4D2E]/12 bg-[#FFFDF0]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleChecklist(item.key)}
                  className="h-4.5 w-4.5 accent-[#16A34A]"
                />
                <span
                  className={`text-[12.5px] font-extrabold leading-tight ${
                    checked ? 'text-[#14532D] line-through' : 'text-[#0B4D2E]'
                  }`}
                >
                  {te ? item.te : item.en}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Section 4: Buyer Trust Card */}
      <section className="rounded-[20px] border border-[#16A34A]/35 bg-white p-4 shadow-[0_4px_14px_rgba(11,77,46,0.08)] space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-6 w-6 shrink-0 text-[#16A34A]" />
          <div>
            <h2 className="text-[15.5px] font-extrabold text-[#0B4D2E]">
              {te
                ? 'KodiMitra సురక్షిత గుడ్డు / మాంసం హామీ'
                : 'KodiMitra Safe Egg/Meat Promise'}
            </h2>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te ? 'కొనుగోలుదారులకు నమ్మకం కోసం షేర్ చేయండి' : 'Share with buyers to build trust'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11.5px] font-extrabold text-[#0B4D2E]">
          {[
            { en: 'No medicine egg', te: 'మందు లేని గుడ్లు' },
            { en: 'Native breed', te: 'అసలైన నాటు కోళ్లు' },
            { en: 'Natural feed', te: 'సహజ మేత' },
            { en: 'Vaccinated birds', te: 'టీకాలు వేసిన కోళ్లు' },
          ].map((pt) => (
            <div
              key={pt.en}
              className="rounded-xl bg-[#ECFDF3] px-2.5 py-2.5 border border-[#16A34A]/20"
            >
              <p>✓ {te ? pt.te : pt.en}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={trustShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-2.5 text-xs font-extrabold text-white active:scale-95"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{te ? 'WhatsApp షేర్' : 'Share WhatsApp'}</span>
          </a>
          <a
            href="tel:1962"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-2.5 text-xs font-extrabold text-white active:scale-95"
          >
            <PhoneCall className="h-4 w-4" />
            <span>{te ? 'వైద్యుడికి కాల్' : 'Call Vet'}</span>
          </a>
        </div>
      </section>
    </div>
  );
}
