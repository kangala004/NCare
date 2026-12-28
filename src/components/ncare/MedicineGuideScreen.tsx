import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bandage,
  Bookmark,
  Bug,
  Calculator,
  ChevronRight,
  Clock,
  Droplets,
  Egg,
  Eye,
  FlaskConical,
  HeartPulse,
  PhoneCall,
  Pill,
  Search,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';

const SAVED_MEDICINES_KEY = 'sv_farms_saved_medicines_v1';

type MedicineCategoryKey =
  | 'all'
  | 'saved'
  | 'antibiotic'
  | 'vitamin'
  | 'dewormer'
  | 'liver-tonic'
  | 'electrolyte'
  | 'wound-spray'
  | 'eye-drops';

interface FilterChip {
  key: MedicineCategoryKey;
  en: string;
  te: string;
}

const FILTER_CHIPS: FilterChip[] = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'saved', en: 'Saved', te: 'సేవ్ చేసినవి' },
  { key: 'antibiotic', en: 'Antibiotic', te: 'యాంటీబయాటిక్' },
  { key: 'vitamin', en: 'Vitamin', te: 'విటమిన్' },
  { key: 'dewormer', en: 'Dewormer', te: 'పురుగుల మందు' },
  { key: 'liver-tonic', en: 'Liver Tonic', te: 'లివర్ టానిక్' },
  { key: 'electrolyte', en: 'Electrolyte', te: 'ఎలక్ట్రోలైట్' },
  { key: 'wound-spray', en: 'Wound Spray', te: 'గాయం స్ప్రే' },
  { key: 'eye-drops', en: 'Eye/Ear Drops', te: 'కంటి/చెవి చుక్కలు' },
];

interface DosageRow {
  groupEn: string;
  groupTe: string;
  perLitreWater: string;
  perKgFeed: string;
  days: string;
}

interface MedicineItem {
  id: string;
  genericNameEn: string;
  genericNameTe: string;
  brandExamples: string;
  category: Exclude<MedicineCategoryKey, 'all' | 'saved'>;
  typeLabelEn: string;
  typeLabelTe: string;
  tone: 'green' | 'orange';
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  usedForShortEn: string;
  usedForShortTe: string;
  usedForDetailEn: string;
  usedForDetailTe: string;
  formEn: string;
  formTe: string;
  packSizes: string;
  dosageNoteEn: string;
  dosageNoteTe: string;
  dosageRows: DosageRow[];
  howToGiveEn: string[];
  howToGiveTe: string[];
  withdrawalEggEn: string;
  withdrawalEggTe: string;
  withdrawalMeatEn: string;
  withdrawalMeatTe: string;
  hasWithdrawalWarning: boolean;
  sideEffectsEn: string;
  sideEffectsTe: string;
  cautionEn: string;
  cautionTe: string;
  rxOnly?: boolean;
}

const MEDICINES: MedicineItem[] = [
  {
    id: 'oxytetracycline',
    genericNameEn: 'Oxytetracycline',
    genericNameTe: 'ఆక్సిటెట్రాసైక్లిన్',
    brandExamples: 'e.g., Terramycin, Oxyvet, Hostacycline (check label strength)',
    category: 'antibiotic',
    typeLabelEn: 'Antibiotic',
    typeLabelTe: 'యాంటీబయాటిక్',
    tone: 'orange',
    icon: Pill,
    usedForShortEn: 'Cold, Respiratory infection',
    usedForShortTe: 'జలుబు, శ్వాసకోశ ఇన్ఫెక్షన్',
    usedForDetailEn:
      'Bacterial respiratory infections, cold symptoms, mild bacterial enteritis, and stress-linked bacterial flare-ups when prescribed by a veterinarian.',
    usedForDetailTe:
      'పశువైద్యుడు సూచించినప్పుడు బ్యాక్టీరియా వల్ల వచ్చే జలుబు, శ్వాసకోశ ఇన్ఫెక్షన్లు మరియు పేగు సంబంధిత ఇన్ఫెక్షన్లకు వాడతారు.',
    formEn: 'Water-soluble Powder / Oral Liquid / Injectable (Vet only)',
    formTe: 'నీటిలో కరిగే పొడి / ద్రవం / ఇంజెక్షన్ (వెట్ మాత్రమే)',
    packSizes: '50 g, 100 g, 500 g sachet · 100 ml bottle',
    dosageNoteEn:
      'Prescription antibiotic — confirm exact strength (%) and dose on the pack label with your Vet before giving.',
    dosageNoteTe:
      'ఇది వెట్ సూచించాల్సిన యాంటీబయాటిక్ — వాడే ముందు ప్యాక్ బలం (%) మరియు సరైన మోతాదును వెట్‌తో నిర్ధారించుకోండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Vet label dose only',
        perKgFeed: 'Not routinely mixed',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Per label / vet chart',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Per label / vet chart',
        days: '3–5 days (per vet)',
      },
    ],
    howToGiveEn: [
      'Consult a vet first and confirm exact strength printed on the packet.',
      'Mix the vet-advised dose in fresh, clean morning drinking water only.',
      'Discard leftover medicated water after 6 hours and refill plain water.',
      'Repeat morning and evening only if instructed by the vet; make fresh water daily.',
    ],
    howToGiveTe: [
      'మొదట పశువైద్యుడిని సంప్రదించి ప్యాక్ మీద ఉన్న బలాన్ని నిర్ధారించుకోండి.',
      'వెట్ సూచించిన మోతాదును ఉదయం శుభ్రమైన తాగునీటిలో మాత్రమే కలపండి.',
      '6 గంటల తర్వాత మిగిలిన మందు నీరు పారేసి సాధారణ మంచి నీరు పోయండి.',
      'రోజూ కొత్తగా మందు నీరు తయారు చేయండి; వెట్ చెప్పినన్ని రోజులే ఇవ్వండి.',
    ],
    withdrawalEggEn: '7–14 days (check pack label)',
    withdrawalEggTe: '7–14 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    withdrawalMeatEn: '14–21 days (check pack label)',
    withdrawalMeatTe: '14–21 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Reduced feed/water intake, loose droppings, gut flora disturbance, and yellowish eggshell or bone discoloration if overused.',
    sideEffectsTe:
      'మేత/నీరు తగ్గిపోవడం, విరేచనాలు, జీర్ణ సమస్యలు మరియు ఎక్కువగా వాడితే పెంకు రంగు మారడం జరుగుతుంది.',
    cautionEn:
      'Do NOT mix with Calcium supplements, milk/curd, or iron/mineral tonics (reduces medicine effect). Avoid giving to very young chicks without vet supervision. Stop before slaughter/egg sale.',
    cautionTe:
      'కాల్షియం, పెరుగు/మజ్జిగ లేదా మినరల్ టానిక్‌లతో కలిపి ఇవ్వకండి (మందు పనిచేయదు). వెట్ సలహా లేకుండా చిన్న కోడిపిల్లలకు ఇవ్వకండి.',
    rxOnly: true,
  },
  {
    id: 'enrofloxacin',
    genericNameEn: 'Enrofloxacin',
    genericNameTe: 'ఎన్రోఫ్లోక్సాసిన్',
    brandExamples: 'e.g., Enrocin, Baytril, Floxidin (10% oral solution — verify %)',
    category: 'antibiotic',
    typeLabelEn: 'Antibiotic',
    typeLabelTe: 'యాంటీబయాటిక్',
    tone: 'orange',
    icon: Pill,
    usedForShortEn: 'Bacterial infection, Diarrhoea',
    usedForShortTe: 'బ్యాక్టీరియా ఇన్ఫెక్షన్, విరేచనాలు',
    usedForDetailEn:
      'Serious bacterial infections (E. coli, Salmonella, CRD/Mycoplasma) causing severe diarrhoea or respiratory distress when diagnosed by a veterinarian.',
    usedForDetailTe:
      'వెట్ నిర్ధారించిన తర్వాత ఈ.కోలై, సాల్మొనెల్లా, సి.ఆర్.డి. వంటి తీవ్రమైన బ్యాక్టీరియా ఇన్ఫెక్షన్లు మరియు విరేచనాలకు వాడతారు.',
    formEn: 'Oral Liquid Solution (usually 10%)',
    formTe: 'తాగే ద్రవ మందు (సాధారణంగా 10%)',
    packSizes: '50 ml, 100 ml, 250 ml, 500 ml bottle',
    dosageNoteEn:
      'Strong broad-spectrum antibiotic — use ONLY on vet prescription and follow bottle label concentration.',
    dosageNoteTe:
      'ఇది శక్తివంతమైన యాంటీబయాటిక్ — కేవలం పశువైద్యుడి చీటీతో మరియు బాటిల్ లేబుల్ ప్రకారమే ఇవ్వాలి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Vet prescription only',
        perKgFeed: 'Do not mix in feed',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Water preferred',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Water preferred',
        days: '3–5 days (per vet)',
      },
    ],
    howToGiveEn: [
      'Measure using a clean marked syringe/cap as directed by the vet.',
      'Mix into calculated fresh morning drinking water consumed within 4–6 hours.',
      'Keep drinkers clean and shaded; prepare fresh solution every day.',
      'Finish the vet-prescribed course without skipping days.',
    ],
    howToGiveTe: [
      'వెట్ చెప్పిన మోతాదును శుభ్రమైన సిరంజ్ లేదా కొలత మూతతో కొలవండి.',
      '4–6 గంటలలో కోళ్లు తాగివేసేంత శుభ్రమైన ఉదయం నీటిలో కలపండి.',
      'డ్రింకర్లను నీడలో ఉంచి రోజూ కొత్తగా మందు నీరు తయారు చేయండి.',
      'మధ్యలో ఆపకుండా వెట్ చెప్పిన పూర్తి రోజులు వాడండి.',
    ],
    withdrawalEggEn: '10–14 days (often restricted in laying hens)',
    withdrawalEggTe: '10–14 రోజులు (గుడ్లు పెట్టే కోళ్లలో జాగ్రత్త)',
    withdrawalMeatEn: '10–14 days (check pack label)',
    withdrawalMeatTe: '10–14 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Overdose can cause joint/cartilage damage in growing chicks, loss of appetite, and antibiotic resistance.',
    sideEffectsTe:
      'ఎక్కువ మోతాదు వల్ల ఎదుగుతున్న పిల్లలలో కీళ్ల సమస్యలు, ఆకలి తగ్గడం మరియు మందు పనిచేయని స్థితి వస్తుంది.',
    cautionEn:
      'Do NOT mix with Calcium, Magnesium, Aluminium antacids, or Iron/Mineral tonics. Avoid in young growing chicks unless vet directs. Do NOT use on viral diseases like Ranikhet.',
    cautionTe:
      'కాల్షియం, మెగ్నీషియం, మినరల్ టానిక్‌లతో కలిపి ఇవ్వకండి. రాణిఖేత్ వంటి వైరస్ వ్యాధులకు ఇది పనిచేయదు.',
    rxOnly: true,
  },
  {
    id: 'amoxicillin',
    genericNameEn: 'Amoxicillin',
    genericNameTe: 'అమోక్సిసిలిన్',
    brandExamples: 'e.g., Amoxivet, Novamox Vet, Moxivet (check strength)',
    category: 'antibiotic',
    typeLabelEn: 'Antibiotic',
    typeLabelTe: 'యాంటీబయాటిక్',
    tone: 'orange',
    icon: Pill,
    usedForShortEn: 'Wound infection, Fever',
    usedForShortTe: 'గాయం ఇన్ఫెక్షన్, జ్వరం',
    usedForDetailEn:
      'Secondary bacterial infections after deep wounds, swollen joints, necrotic enteritis, and fever with bacterial signs (vet advised).',
    usedForDetailTe:
      'లోతైన గాయాల ఇన్ఫెక్షన్, కీళ్ల వాపు మరియు బ్యాక్టీరియా వల్ల వచ్చే జ్వరం ఉన్నప్పుడు వెట్ సలహాతో వాడతారు.',
    formEn: 'Water-soluble Powder / Tablet (vet guided)',
    formTe: 'నీటిలో కరిగే పొడి / మాత్ర (వెట్ సలహాతో)',
    packSizes: '50 g, 100 g, 250 g pouch · strip of 10 tablets',
    dosageNoteEn:
      'Prescription antibiotic — confirm bird weight and packet % with your Vet before giving.',
    dosageNoteTe:
      'ఇది వెట్ సూచించాల్సిన మందు — కోడి బరువు మరియు ప్యాక్ బలాన్ని వెట్‌తో నిర్ధారించుకోండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Vet prescription only',
        perKgFeed: 'Not mixed in feed',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Water preferred',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Per label / vet chart',
        perKgFeed: 'Water preferred',
        days: '3–5 days (per vet)',
      },
    ],
    howToGiveEn: [
      'Wash the drinker with plain water (no disinfectant/bleach residue).',
      'Dissolve the vet-prescribed amount into cool clean water.',
      'Offer in morning/evening fresh batches; discard stale water after 4–6 hours.',
      'Isolate wounded birds so other hens do not peck them.',
    ],
    howToGiveTe: [
      'డ్రింకర్‌ను బ్లీచ్ లేదా రసాయనాలు లేకుండా శుభ్రమైన నీటితో కడగండి.',
      'వెట్ సూచించిన మోతాదును చల్లని శుభ్రమైన నీటిలో కరిగించండి.',
      'ఉదయం/సాయంత్రం తాజాగా కలపండి; 4–6 గంటల తర్వాత పాత నీరు పారేయండి.',
      'గాయపడిన కోడిని ఇతర కోళ్లు పొడవకుండా వేరుగా ఉంచండి.',
    ],
    withdrawalEggEn: '7 days (confirm on pack label)',
    withdrawalEggTe: '7 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    withdrawalMeatEn: '7–14 days (confirm on pack label)',
    withdrawalMeatTe: '7–14 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Mild loose droppings, allergic reaction (rare), or loss of appetite if overdosed.',
    sideEffectsTe:
      'తేలికపాటి విరేచనాలు, అరుదుగా అలర్జీ లేదా మోతాదు ఎక్కువైతే ఆకలి తగ్గడం.',
    cautionEn:
      'Do NOT mix with Oxytetracycline or chlorinated water. Never give leftover human capsules arbitrarily without vet dose calculation.',
    cautionTe:
      'ఆక్సిటెట్రాసైక్లిన్ లేదా క్లోరిన్ నీటితో కలిపి ఇవ్వకండి. వెట్ లెక్క లేకుండా మనుషుల క్యాప్సూల్స్ కోళ్లకు వేయకండి.',
    rxOnly: true,
  },
  {
    id: 'vitamin-b-complex',
    genericNameEn: 'Vitamin B Complex',
    genericNameTe: 'విటమిన్ బి కాంప్లెక్స్',
    brandExamples: 'e.g., B-Plex Vet, Merivite, Polbion-Vet',
    category: 'vitamin',
    typeLabelEn: 'Vitamin',
    typeLabelTe: 'విటమిన్',
    tone: 'green',
    icon: Sparkles,
    usedForShortEn: 'Weakness, Leg weakness',
    usedForShortTe: 'నీరసం, కాళ్ల బలహీనత',
    usedForDetailEn:
      'Supports nerve health, appetite, recovery after illness/deworming, and weakness or curled-toe leg weakness in chicks and adults.',
    usedForDetailTe:
      'నీరసం, కాళ్ల బలహీనత, వ్యాధి లేదా పురుగుల మందు తర్వాత కోలుకోవడానికి మరియు ఆకలి పెంచడానికి వాడతారు.',
    formEn: 'Oral Liquid / Water-soluble Powder',
    formTe: 'తాగే ద్రవం / నీటిలో కరిగే పొడి',
    packSizes: '100 ml, 250 ml, 500 ml, 1 L bottle',
    dosageNoteEn:
      'Supportive vitamin — follow bottle label dilution based on brand concentration.',
    dosageNoteTe:
      'ఇది సహాయక విటమిన్ — బాటిల్ లేబుల్ బలం ప్రకారం నీటిలో కలపండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: '1–2 ml / L (check label)',
        perKgFeed: 'Use in water',
        days: '3–5 days',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '2–3 ml / L (check label)',
        perKgFeed: 'Per label if powder',
        days: '5 days',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '2–3 ml / L (check label)',
        perKgFeed: 'Per label if powder',
        days: '5 days',
      },
    ],
    howToGiveEn: [
      'Shake the liquid bottle well before measuring.',
      'Mix into cool, clean morning drinking water.',
      'Keep drinkers out of direct sunlight (vitamins spoil in heat).',
      'Refill fresh plain water in the afternoon after medicated water finishes.',
    ],
    howToGiveTe: [
      'మందు కొలిచే ముందు బాటిల్‌ను బాగా కదిలించండి.',
      'చల్లని శుభ్రమైన ఉదయం తాగునీటిలో కలపండి.',
      'ఎండ తగలకుండా డ్రింకర్‌ను నీడలో ఉంచండి.',
      'మందు నీరు అయిపోయిన తర్వాత మధ్యాహ్నం మంచి నీరు పోయండి.',
    ],
    withdrawalEggEn: '0 days (safe supplement)',
    withdrawalEggTe: '0 రోజులు (సురక్షితం)',
    withdrawalMeatEn: '0 days (safe supplement)',
    withdrawalMeatTe: '0 రోజులు (సురక్షితం)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Generally safe; very high doses may make water smell strong or slightly darken droppings.',
    sideEffectsTe:
      'సాధారణంగా సురక్షితం; ఎక్కువగా వేస్తే నీటి వాసన మారి కోళ్లు తక్కువ తాగవచ్చు.',
    cautionEn:
      'Store bottle tightly closed in a cool dark place. Do not mix into hot water or chlorinated water. Avoid relying only on vitamins if birds have paralysis/twisted neck (call vet).',
    cautionTe:
      'బాటిల్‌ను చల్లని చీకటి ప్రదేశంలో నిల్వ చేయండి. మెడ తిరగడం లేదా పక్షవాతం ఉంటే విటమిన్లతో ఆగకుండా వెట్‌ను పిలవండి.',
  },
  {
    id: 'vitamin-ad3e',
    genericNameEn: 'Vitamin AD3E',
    genericNameTe: 'విటమిన్ AD3E',
    brandExamples: 'e.g., Vimeral, A-D3-E Vet, Vitum-H',
    category: 'vitamin',
    typeLabelEn: 'Vitamin',
    typeLabelTe: 'విటమిన్',
    tone: 'green',
    icon: Sparkles,
    usedForShortEn: 'Egg production, Immunity',
    usedForShortTe: 'గుడ్ల ఉత్పత్తి, రోగనిరోధక శక్తి',
    usedForDetailEn:
      'Improves hatchability, egg laying rate, stress recovery after vaccination, chick growth, and general immunity.',
    usedForDetailTe:
      'గుడ్ల ఉత్పత్తి, పొదిగే సామర్థ్యం, టీకాల తర్వాత ఒత్తిడి తగ్గించడానికి మరియు రోగనిరోధక శక్తి పెంపుదల కోసం వాడతారు.',
    formEn: 'Concentrated Oral Liquid',
    formTe: 'తాగే ద్రవ మందు',
    packSizes: '60 ml, 100 ml, 250 ml, 500 ml bottle',
    dosageNoteEn:
      'Concentrated fat-soluble vitamins — do NOT exceed label dose.',
    dosageNoteTe:
      'ఇది గాఢమైన విటమిన్ ద్రవం — బాటిల్ లేబుల్ మోతాదును మించకండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: '0.5–1 ml / L (label)',
        perKgFeed: 'Water preferred',
        days: '3–5 days',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '1–2 ml / L (label)',
        perKgFeed: 'Water preferred',
        days: '3–5 days',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '1–2 ml / L (label)',
        perKgFeed: 'Water preferred',
        days: '3–5 days',
      },
    ],
    howToGiveEn: [
      'Measure carefully using a dropper or syringe.',
      'Mix thoroughly in morning drinking water (consumed within 4–5 hours).',
      'Prepare fresh drinking water every morning.',
      'Useful for 3 days before/after vaccination or heat waves.',
    ],
    howToGiveTe: [
      'డ్రాపర్ లేదా సిరంజ్‌తో జాగ్రత్తగా మోతాదు కొలవండి.',
      'ఉదయం 4–5 గంటల్లో తాగే శుభ్రమైన నీటిలో బాగా కలపండి.',
      'ప్రతి రోజు ఉదయం కొత్తగా నీరు తయారు చేయండి.',
      'టీకా ముందు/తర్వాత మరియు ఎండ వేడి సమయంలో ఉపయోగపడుతుంది.',
    ],
    withdrawalEggEn: '0 days (safe supplement)',
    withdrawalEggTe: '0 రోజులు (సురక్షితం)',
    withdrawalMeatEn: '0 days (safe supplement)',
    withdrawalMeatTe: '0 రోజులు (సురక్షితం)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Excessive continuous use can stress the liver and kidneys because A, D, and E store in the body.',
    sideEffectsTe:
      'ఆపకుండా ఎక్కువ రోజులు ఎక్కువ మోతాదు ఇస్తే కాలేయం, కిడ్నీలపై భారం పడుతుంది.',
    cautionEn:
      'Do NOT mix directly with Dewormers or Vaccines inside the same drinker (give on separate days/times). Avoid overdosing small chicks.',
    cautionTe:
      'టీకా లేదా పురుగుల మందుతో ఒకేసారి నీటిలో కలపకండి. చిన్న పిల్లలకు ఎక్కువ మోతాదు ఇవ్వకండి.',
  },
  {
    id: 'calcium-vitamin-d3',
    genericNameEn: 'Calcium + Vitamin D3',
    genericNameTe: 'కాల్షియం + విటమిన్ D3',
    brandExamples: 'e.g., Ostovet, Calci-D3 Vet, Shelcal Poultry',
    category: 'vitamin',
    typeLabelEn: 'Vitamin',
    typeLabelTe: 'విటమిన్ / మినరల్',
    tone: 'green',
    icon: Egg,
    usedForShortEn: 'Thin egg shell, Leg problem',
    usedForShortTe: 'పలుచని గుడ్డు పెంకు, కాళ్ల సమస్య',
    usedForDetailEn:
      'Prevents soft or thin-shelled eggs in laying hens, strengthens bones, and helps weak legs in adult hens and roosters.',
    usedForDetailTe:
      'గుడ్లు పెట్టే కోళ్లలో పలుచని/మెత్తని గుడ్డు పెంకు సమస్య మరియు కాళ్ల బలహీనత తగ్గించడానికి వాడతారు.',
    formEn: 'Oral Liquid Suspension / Powder',
    formTe: 'తాగే ద్రవం / పొడి',
    packSizes: '250 ml, 500 ml, 1 L, 2 L bottle · 1 kg powder',
    dosageNoteEn:
      'Follow label dilution; mainly needed for laying hens and birds with leg weakness.',
    dosageNoteTe:
      'బాటిల్ లేబుల్ ప్రకారం వాడండి; ముఖ్యంగా గుడ్లు పెట్టే కోళ్లకు చాలా ఉపయోగకరం.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Only if vet advises',
        perKgFeed: 'Balanced chick feed',
        days: '3 days (if advised)',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '2–5 ml / L (label)',
        perKgFeed: 'Per label if powder',
        days: '5–7 days / month',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '2 ml / L (if weak)',
        perKgFeed: 'Usually not needed',
        days: '3–5 days',
      },
    ],
    howToGiveEn: [
      'Shake the suspension bottle thoroughly before every use.',
      'Mix in evening or morning clean drinking water.',
      'Wash the drinker afterward to remove chalky white residue.',
      'Provide sunlight access alongside calcium so Vitamin D3 works well.',
    ],
    howToGiveTe: [
      'ప్రతిసారి వాడే ముందు బాటిల్‌ను బాగా కదిలించండి.',
      'ఉదయం లేదా సాయంత్రం శుభ్రమైన నీటిలో కలపండి.',
      'అడుగున తెల్ల పొడి చేరకుండా తర్వాత డ్రింకర్‌ను కడగండి.',
      'విటమిన్ D3 బాగా పనిచేయడానికి కోళ్లకు కొంత ఎండ తగిలేలా చూడండి.',
    ],
    withdrawalEggEn: '0 days (safe supplement)',
    withdrawalEggTe: '0 రోజులు (సురక్షితం)',
    withdrawalMeatEn: '0 days (safe supplement)',
    withdrawalMeatTe: '0 రోజులు (సురక్షితం)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Overuse in young chicks or non-laying birds can strain kidneys and cause chalky white droppings.',
    sideEffectsTe:
      'చిన్న పిల్లలలో లేదా అవసరం లేకుండా ఎక్కువ ఇస్తే కిడ్నీలపై భారం మరియు తెల్లటి విరేచనాలు వస్తాయి.',
    cautionEn:
      'CRITICAL: Do NOT mix with Tetracycline (Oxytetracycline) or Enrofloxacin antibiotics — Calcium blocks antibiotic absorption!',
    cautionTe:
      'ముఖ్య గమనిక: ఆక్సిటెట్రాసైక్లిన్ లేదా ఎన్రోఫ్లోక్సాసిన్ యాంటీబయాటిక్స్‌తో కలిపి ఇవ్వకండి (మందు పనిచేయదు).',
  },
  {
    id: 'albendazole',
    genericNameEn: 'Albendazole',
    genericNameTe: 'అల్బెండజోల్',
    brandExamples: 'e.g., Albomar, Valbazen, Bendex Vet (2.5% suspension)',
    category: 'dewormer',
    typeLabelEn: 'Dewormer',
    typeLabelTe: 'పురుగుల మందు',
    tone: 'orange',
    icon: Bug,
    usedForShortEn: 'Worms / పురుగులు',
    usedForShortTe: 'నులిపురుగులు, బద్దెపురుగులు',
    usedForDetailEn:
      'Broad-spectrum dewormer for roundworms, tapeworms, and common internal intestinal worms causing weight loss or poor egg laying.',
    usedForDetailTe:
      'బరువు తగ్గడం మరియు గుడ్లు తగ్గడానికి కారణమయ్యే నులిపురుగులు, బద్దెపురుగుల నివారణకు వాడతారు.',
    formEn: 'Oral Suspension Liquid (usually 2.5%)',
    formTe: 'తాగే చిక్కని ద్రవం (సాధారణంగా 2.5%)',
    packSizes: '30 ml, 60 ml, 100 ml, 500 ml bottle',
    dosageNoteEn:
      'Weight-based single dose — check bottle strength (2.5% vs 10%) with your Vet before giving.',
    dosageNoteTe:
      'బరువు ప్రకారం ఇచ్చే మందు — వాడే ముందు 2.5% లేదా 10% బలాన్ని వెట్‌తో నిర్ధారించుకోండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Not < 6 weeks (vet only)',
        perKgFeed: 'Do not mix in feed',
        days: '1 single dose',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Per label / body weight',
        perKgFeed: 'Water preferred',
        days: '1 day (repeat in 14 d if told)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Per label / body weight',
        perKgFeed: 'Water preferred',
        days: '1 day (per vet)',
      },
    ],
    howToGiveEn: [
      'Withdraw drinking water for 1–2 hours early morning (not in peak heat).',
      'Shake bottle well and mix exact vet-calculated dose into small fresh morning water.',
      'Ensure birds finish all medicated water within 2–3 hours, then refill plain water.',
      'Give Liver Tonic + Vitamin B Complex the next 2–3 days for recovery.',
    ],
    howToGiveTe: [
      'ఉదయం 1–2 గంటల పాటు నీరు తీసేయండి (ఎండ ఎక్కువగా ఉన్నప్పుడు చేయకండి).',
      'బాటిల్ బాగా కదిలించి, వెట్ చెప్పిన మోతాదును కొద్ది శుభ్రమైన నీటిలో కలపండి.',
      '2–3 గంటల్లో కోళ్లు ఆ నీరు తాగాక సాధారణ మంచి నీరు పోయండి.',
      'మరుసటి 2–3 రోజులు లివర్ టానిక్ మరియు విటమిన్ బి ఇవ్వండి.',
    ],
    withdrawalEggEn: '4–7 days (check pack label)',
    withdrawalEggTe: '4–7 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    withdrawalMeatEn: '7–14 days (check pack label)',
    withdrawalMeatTe: '7–14 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Temporary dip in egg laying for 2–4 days, mild dullness, or loose droppings as dead worms pass out.',
    sideEffectsTe:
      '2–4 రోజులు గుడ్ల ఉత్పత్తి కొద్దిగా తగ్గడం, చిన్న నీరసం లేదా విరేచనాలలో పురుగులు పడటం జరుగుతుంది.',
    cautionEn:
      'Do NOT give to young chicks under 4–6 weeks without vet advice. Do NOT mix with vaccines or antibiotics on the same day. Keep out of reach of children.',
    cautionTe:
      'వెట్ సలహా లేకుండా 4–6 వారాల లోపు పిల్లలకు ఇవ్వకండి. టీకా లేదా యాంటీబయాటిక్ ఇచ్చిన రోజు ఈ మందు ఇవ్వకండి.',
    rxOnly: true,
  },
  {
    id: 'levamisole',
    genericNameEn: 'Levamisole',
    genericNameTe: 'లెవామిసోల్',
    brandExamples: 'e.g., Nilverm, Levavet, Vermisol (verify strength)',
    category: 'dewormer',
    typeLabelEn: 'Dewormer',
    typeLabelTe: 'పురుగుల మందు',
    tone: 'orange',
    icon: Bug,
    usedForShortEn: 'Worms, Immunity',
    usedForShortTe: 'నులిపురుగులు, రోగనిరోధక శక్తి',
    usedForDetailEn:
      'Controls roundworms and cecal worms while also offering mild immune support (under veterinary guidance).',
    usedForDetailTe:
      'నులిపురుగుల నియంత్రణకు మరియు వెట్ సూచనతో రోగనిరోధక శక్తికి తోడ్పడేందుకు వాడతారు.',
    formEn: 'Water-soluble Powder / Oral Liquid',
    formTe: 'నీటిలో కరిగే పొడి / ద్రవం',
    packSizes: '20 g, 100 g sachet · 100 ml, 250 ml bottle',
    dosageNoteEn:
      'Strict body-weight dosing required — high overdose is toxic to poultry.',
    dosageNoteTe:
      'బరువు ప్రకారం కచ్చితమైన మోతాదు అవసరం — ఎక్కువ మోతాదు కోళ్లకు విషపూరితం కావచ్చు.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'Vet calculation only',
        perKgFeed: 'Do not mix in feed',
        days: '1 single morning dose',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Per label / body weight',
        perKgFeed: 'Water preferred',
        days: '1 single morning dose',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Per label / body weight',
        perKgFeed: 'Water preferred',
        days: '1 single morning dose',
      },
    ],
    howToGiveEn: [
      'Confirm total weight of birds to be treated and check packet concentration.',
      'Hold water for 1 hour in cool morning so birds drink evenly.',
      'Mix exact dose in fresh clean water; discard leftover after 3 hours.',
      'Clean shed litter the next day to break worm re-infection cycle.',
    ],
    howToGiveTe: [
      'మందు వేయాల్సిన కోళ్ల మొత్తం బరువును లెక్కించి ప్యాక్ బలాన్ని చూడండి.',
      'ఉదయం చల్లగా ఉన్నప్పుడు 1 గంట నీరు ఆపి ఆపై మందు నీరు ఇవ్వండి.',
      '3 గంటల తర్వాత మిగిలిన నీరు పారేసి మంచి నీరు పోయండి.',
      'పురుగులు మళ్లీ రాకుండా మరుసటి రోజు షెడ్ పొట్టు శుభ్రం చేయండి.',
    ],
    withdrawalEggEn: '3–7 days (check pack label)',
    withdrawalEggTe: '3–7 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    withdrawalMeatEn: '7 days (check pack label)',
    withdrawalMeatTe: '7 రోజులు (ప్యాక్ లేబుల్ చూడండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Excess dose causes shaking, drooling, panting, and sudden weakness.',
    sideEffectsTe:
      'మోతాదు ఎక్కువైతే వణుకు, నోటి నుండి నురుగు, ఆయాసం మరియు తీవ్ర నీరసం వస్తాయి.',
    cautionEn:
      'Do NOT combine with Albendazole or other dewormers at the same time. Avoid in weak, dehydrated, or heavily sick birds until stabilized by a vet.',
    cautionTe:
      'అల్బెండజోల్ లేదా ఇతర పురుగుల మందులతో ఒకేసారి ఇవ్వకండి. బాగా బలహీనమైన లేదా జ్వరంతో ఉన్న కోళ్లకు ఇవ్వకండి.',
    rxOnly: true,
  },
  {
    id: 'liver-tonic',
    genericNameEn: 'Liver Tonic',
    genericNameTe: 'లివర్ టానిక్',
    brandExamples: 'e.g., Liv.52 Protec, Brotone, Hepacare, Tefroli',
    category: 'liver-tonic',
    typeLabelEn: 'Liver Tonic',
    typeLabelTe: 'లివర్ టానిక్',
    tone: 'green',
    icon: FlaskConical,
    usedForShortEn: 'Appetite, Digestion',
    usedForShortTe: 'ఆకలి, జీర్ణశక్తి',
    usedForDetailEn:
      'Protects liver after antibiotics or dewormers, boosts feed intake, improves digestion, and helps recovery from toxin/feed stress.',
    usedForDetailTe:
      'యాంటీబయాటిక్ లేదా పురుగుల మందు తర్వాత కాలేయం రక్షణకు, ఆకలి మరియు జీర్ణశక్తి పెరుగుదలకు వాడతారు.',
    formEn: 'Herbal / Oral Liquid Solution',
    formTe: 'మూలికా / తాగే ద్రవ మందు',
    packSizes: '100 ml, 250 ml, 500 ml, 1 L bottle',
    dosageNoteEn:
      'Safe supportive tonic — follow bottle label ml per 100 birds or per litre water.',
    dosageNoteTe:
      'ఇది సురక్షితమైన సహాయక టానిక్ — బాటిల్ లేబుల్ ప్రకారం నీటిలో కలపండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: '1–2 ml / L (label)',
        perKgFeed: 'Water preferred',
        days: '5–7 days',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '2–3 ml / L (label)',
        perKgFeed: 'Per label if powder',
        days: '5–7 days',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '2–3 ml / L (label)',
        perKgFeed: 'Per label if powder',
        days: '5–7 days',
      },
    ],
    howToGiveEn: [
      'Shake bottle gently before pouring.',
      'Mix into fresh clean morning drinking water.',
      'Use for 5 days after completing any antibiotic or deworming course.',
      'Rinse drinker cleanly at end of day and refill plain water.',
    ],
    howToGiveTe: [
      'పోసే ముందు బాటిల్‌ను మెల్లగా కదిలించండి.',
      'ఉదయం శుభ్రమైన తాగునీటిలో కలపండి.',
      'యాంటీబయాటిక్ లేదా పురుగుల మందు కోర్సు తర్వాత 5 రోజులు ఇవ్వండి.',
      'సాయంత్రం డ్రింకర్ కడిగి సాధారణ మంచి నీరు పోయండి.',
    ],
    withdrawalEggEn: '0 days (safe supplement)',
    withdrawalEggTe: '0 రోజులు (సురక్షితం)',
    withdrawalMeatEn: '0 days (safe supplement)',
    withdrawalMeatTe: '0 రోజులు (సురక్షితం)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Rarely causes side effects; strong herbal smell if over-diluted/overdosed.',
    sideEffectsTe:
      'సాధారణంగా దుష్ప్రభావాలు ఉండవు; ఎక్కువ పోస్తే వాసన వల్ల కోళ్లు నీరు తక్కువ తాగవచ్చు.',
    cautionEn:
      'Do NOT store in sunlight. Discard if liquid smells sour or develops fungus. Liver tonic alone cannot cure infections or moldy feed toxicity.',
    cautionTe:
      'ఎండలో ఉంచకండి. బూజు పట్టిన మేత లేదా ఇన్ఫెక్షన్ ఉంటే కేవలం లివర్ టానిక్ సరిపోదు, వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'electrolyte-glucose',
    genericNameEn: 'Electrolyte + Glucose',
    genericNameTe: 'ఎలక్ట్రోలైట్ + గ్లూకోజ్',
    brandExamples: 'e.g., Electral-Vet, Stressvel, Hydro-Lyte Poultry',
    category: 'electrolyte',
    typeLabelEn: 'Electrolyte',
    typeLabelTe: 'ఎలక్ట్రోలైట్',
    tone: 'green',
    icon: Zap,
    usedForShortEn: 'Heat stress, Weakness, Diarrhoea',
    usedForShortTe: 'ఎండ వేడి, నీరసం, విరేచనాలు',
    usedForDetailEn:
      'Replaces lost salts and quick energy during summer heatwaves, chick brooding arrival, transport stress, vaccination, and dehydration from diarrhoea.',
    usedForDetailTe:
      'వేసవి ఎండ వేడి, కొత్త పిల్లల రవాణా ఒత్తిడి, టీకాల తర్వాత మరియు విరేచనాల వల్ల వచ్చే డీహైడ్రేషన్ తగ్గించడానికి వాడతారు.',
    formEn: 'Water-soluble Powder',
    formTe: 'నీటిలో కరిగే పొడి',
    packSizes: '100 g, 200 g, 500 g, 1 kg pack',
    dosageNoteEn:
      'Supportive rehydration — always dissolve completely in cool fresh water.',
    dosageNoteTe:
      'నీటి శాతం కాపాడే పొడి — ఎప్పుడూ చల్లని శుభ్రమైన నీటిలోనే పూర్తిగా కరిగించండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: '1–2 g / L (label)',
        perKgFeed: 'Do not mix dry in feed',
        days: '2–3 days',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '2–3 g / L (label)',
        perKgFeed: 'Water only',
        days: '3–5 days (heat stress)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '2–3 g / L (label)',
        perKgFeed: 'Water only',
        days: '3–5 days (heat stress)',
      },
    ],
    howToGiveEn: [
      'Dissolve recommended powder fully in cool drinking water.',
      'Give during hottest part of day or right after chicks arrive / travel.',
      'Change water every 4–6 hours because glucose ferments quickly in heat.',
      'Wash drinkers thoroughly with clean water afterward to avoid sticky biofilm.',
    ],
    howToGiveTe: [
      'చెప్పిన పొడిని చల్లని శుభ్రమైన నీటిలో పూర్తిగా కరిగించండి.',
      'ఎండ ఎక్కువగా ఉన్న మధ్యాహ్నం లేదా పిల్లలు కొత్తగా వచ్చినప్పుడు ఇవ్వండి.',
      'గ్లూకోజ్ వేడికి త్వరగా పులుస్తుంది కాబట్టి ప్రతి 4–6 గంటలకు నీరు మార్చండి.',
      'పాత్ర జిడ్డుగా మారకుండా తర్వాత శుభ్రంగా కడగండి.',
    ],
    withdrawalEggEn: '0 days (safe supplement)',
    withdrawalEggTe: '0 రోజులు (సురక్షితం)',
    withdrawalMeatEn: '0 days (safe supplement)',
    withdrawalMeatTe: '0 రోజులు (సురక్షితం)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Very high salt dose can cause wet litter and extra thirst/loose stools.',
    sideEffectsTe:
      'ఎక్కువ మోతాదులో ఇస్తే ఉప్పు ఎక్కువై విరేచనాలు మరియు షెడ్‌లో తడి పెరుగుతుంది.',
    cautionEn:
      'Do NOT leave glucose water overnight in drinkers. If diarrhoea is bloody or birds are gasping/collapsing, call a vet immediately.',
    cautionTe:
      'రాత్రంతా డ్రింకర్లలో గ్లూకోజ్ నీరు ఉంచకండి. రక్త విరేచనాలు లేదా ఆయాసం కనిపిస్తే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'povidone-iodine',
    genericNameEn: 'Povidone Iodine',
    genericNameTe: 'పోవిడోన్ అయోడిన్',
    brandExamples: 'e.g., Betadine Vet, Wokadine Solution (5% or 10% external)',
    category: 'wound-spray',
    typeLabelEn: 'Wound Spray',
    typeLabelTe: 'గాయం స్ప్రే / లోషన్',
    tone: 'orange',
    icon: Bandage,
    usedForShortEn: 'Wound cleaning',
    usedForShortTe: 'గాయం శుభ్రత',
    usedForDetailEn:
      'External antiseptic solution/spray to clean small cuts, pecking injuries, scratches, and minor skin wounds to prevent infection.',
    usedForDetailTe:
      'చిన్న కోతలు, కోళ్లు పొడుచుకున్న గాయాలు మరియు గీతలను శుభ్రం చేసి ఇన్ఫెక్షన్ రాకుండా కాపాడేందుకు వాడతారు.',
    formEn: 'External Antiseptic Liquid / Spray / Ointment',
    formTe: 'బయట రాసే ద్రవం / స్ప్రే / ఆయింట్‌మెంట్',
    packSizes: '50 ml, 100 ml, 200 ml, 500 ml bottle',
    dosageNoteEn:
      'EXTERNAL USE ONLY — NEVER give orally in drinking water or beak.',
    dosageNoteTe:
      'బయటి వాడకానికి మాత్రమే — తాగునీటిలో లేదా నోట్లో అస్సలు ఇవ్వకండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: 'EXTERNAL ONLY (diluted)',
        perKgFeed: 'Never mix in feed',
        days: 'Once daily, 2–3 days',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: 'Apply on wound only',
        perKgFeed: 'Never mix in feed',
        days: '1–2x daily, 3–5 days',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: 'Apply on wound only',
        perKgFeed: 'Never mix in feed',
        days: '1–2x daily, 3–5 days',
      },
    ],
    howToGiveEn: [
      'Wash your hands and gently clean dirt/blood around the wound using clean water.',
      'Pat dry gently with clean cotton or sterile gauze.',
      'Dab or spray a thin layer of Povidone Iodine over the skin wound.',
      'Isolate the injured bird until the red mark heals so other birds do not peck it.',
    ],
    howToGiveTe: [
      'చేతులు కడుక్కుని, గాయం చుట్టూ ఉన్న మట్టి/రక్తాన్ని శుభ్రమైన నీటితో కడగండి.',
      'శుభ్రమైన దూదితో మెల్లగా తుడిచి ఆరనివ్వండి.',
      'గాయంపై పోవిడోన్ అయోడిన్‌ను పలుచగా రాయండి లేదా స్ప్రే చేయండి.',
      'ఇతర కోళ్లు పొడవకుండా గాయం తగ్గేవరకు ఆ కోడిని వేరుగా ఉంచండి.',
    ],
    withdrawalEggEn: '0 days (external skin use only)',
    withdrawalEggTe: '0 రోజులు (బయట వాడకానికి మాత్రమే)',
    withdrawalMeatEn: '0 days (external skin use only)',
    withdrawalMeatTe: '0 రోజులు (బయట వాడకానికి మాత్రమే)',
    hasWithdrawalWarning: false,
    sideEffectsEn:
      'Mild skin staining (brown) or temporary sting on raw wounds.',
    sideEffectsTe:
      'చర్మంపై గోధుమ రంగు మరకలు లేదా గాయంపై కొద్దిగా మంటగా అనిపించవచ్చు.',
    cautionEn:
      'NEVER put inside the eyes or mouth. For deep wounds, dog/predator bites, pus swelling, or heavy bleeding, stop and consult a veterinarian immediately.',
    cautionTe:
      'కళ్లలో లేదా నోట్లో అస్సలు వేయకండి. లోతైన గాయాలు, కుక్క కాట్లు లేదా చీము ఉంటే వెంటనే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'gentamicin-eye-drops',
    genericNameEn: 'Gentamicin Eye Drops',
    genericNameTe: 'జెంటామైసిన్ కంటి చుక్కలు',
    brandExamples: 'e.g., Genticyn, Genta-Drops (0.3% sterile eye/ear drops)',
    category: 'eye-drops',
    typeLabelEn: 'Eye Drops',
    typeLabelTe: 'కంటి / చెవి చుక్కలు',
    tone: 'green',
    icon: Eye,
    usedForShortEn: 'Eye swelling, Watery eye',
    usedForShortTe: 'కన్ను వాపు, కంటి నుండి నీరు',
    usedForDetailEn:
      'Bacterial eye infections causing redness, foamy watery discharge, stuck eyelids, or mild eye swelling (confirm with vet).',
    usedForDetailTe:
      'బ్యాక్టీరియా వల్ల వచ్చే కళ్లు ఎరుపు, నురుగు/నీరు కారడం, రెప్పలు అతుక్కోవడం లేదా కన్ను వాపు తగ్గించడానికి వాడతారు.',
    formEn: 'Sterile Eye/Ear Drops (0.3% solution)',
    formTe: 'కంటి / చెవి చుక్కల బాటిల్ (0.3%)',
    packSizes: '5 ml, 10 ml sterile dropper bottle',
    dosageNoteEn:
      'Direct eye drops only — do NOT put into drinking water. Verify with vet first.',
    dosageNoteTe:
      'కంటిలో వేసే చుక్కలు మాత్రమే — తాగునీటిలో కలపకండి. ముందుగా వెట్‌తో నిర్ధారించుకోండి.',
    dosageRows: [
      {
        groupEn: 'Chick',
        groupTe: 'కోడిపిల్ల',
        perLitreWater: '1 drop/eye (vet advised)',
        perKgFeed: 'Eye only (not feed)',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Hen',
        groupTe: 'కోడిపెట్ట',
        perLitreWater: '1–2 drops/eye (morning & eve)',
        perKgFeed: 'Eye only (not feed)',
        days: '3–5 days (per vet)',
      },
      {
        groupEn: 'Rooster',
        groupTe: 'కోడిపుంజు',
        perLitreWater: '1–2 drops/eye (morning & eve)',
        perKgFeed: 'Eye only (not feed)',
        days: '3–5 days (per vet)',
      },
    ],
    howToGiveEn: [
      'Wash your hands and wipe away crust/pus gently using sterile cotton + clean lukewarm water.',
      'Hold the bird calmly without pressing its throat or chest.',
      'Put 1–2 drops gently into the affected eye without touching the dropper tip to the eye.',
      'Isolate swollen-eye birds from the flock to stop spread (e.g., Coryza/CRD).',
    ],
    howToGiveTe: [
      'చేతులు కడుక్కుని, గోరువెచ్చని శుభ్రమైన నీటితో కంటి వద్ద ఉన్న చీమును మెల్లగా తుడవండి.',
      'కోడిని మెల్లగా పట్టుకుని డ్రాపర్ కొన కంటికి తగలకుండా 1–2 చుక్కలు వేయండి.',
      'వ్యాధి ఇతర కోళ్లకు వ్యాపించకుండా కన్ను వాచిన కోడిని వేరుగా ఉంచండి.',
      'ప్రతిసారి వాడిన తర్వాత మూతను గట్టిగా మూయండి.',
    ],
    withdrawalEggEn: '3–5 days (if prolonged use — check vet)',
    withdrawalEggTe: '3–5 రోజులు (వెట్‌ను సంప్రదించండి)',
    withdrawalMeatEn: '5–7 days (if prolonged use — check vet)',
    withdrawalMeatTe: '5–7 రోజులు (వెట్‌ను సంప్రదించండి)',
    hasWithdrawalWarning: true,
    sideEffectsEn:
      'Mild temporary stinging. Using expired/contaminated drops can worsen eye infection.',
    sideEffectsTe:
      'తాత్కాలికంగా చిన్న మంట ఉండవచ్చు. గడువు ముగిసిన లేదా అపరిశుభ్ర డ్రాప్స్ వాడితే ఇన్ఫెక్షన్ పెరుగుతుంది.',
    cautionEn:
      'Do NOT touch the dropper tip to feathers/eyes. Discard opened bottle after 30 days. Swollen eye + foul nose smell/gasping can mean Coryza/CRD or Fowl Pox — call a vet immediately.',
    cautionTe:
      'తెరిచిన 30 రోజుల తర్వాత డ్రాప్స్ వాడకండి. కన్ను వాపుతో పాటు ముక్కు దుర్వాసన/ఆయాసం ఉంటే వెంటనే వెట్‌కు కాల్ చేయండి.',
    rxOnly: true,
  },
];

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_MEDICINES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

interface MedicineGuideScreenProps {
  onBack: () => void;
  onOpenDosageCalculator?: () => void;
}

export function MedicineGuideScreen({
  onBack,
  onOpenDosageCalculator,
}: MedicineGuideScreenProps) {
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<MedicineCategoryKey>('all');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [selectedMedicine, setSelectedMedicine] = useState<MedicineItem | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_MEDICINES_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2400);
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      showToast(
        exists
          ? 'Removed from Saved / సేవ్ నుండి తొలగించబడింది'
          : 'Medicine Saved / మందు సేవ్ అయింది'
      );
      return next;
    });
  };

  const handleDosageCalculatorClick = () => {
    if (onOpenDosageCalculator) {
      onOpenDosageCalculator();
      return;
    }
    showToast('Dosage Calculator coming soon / త్వరలో వస్తుంది');
  };

  const filteredMedicines = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return MEDICINES.filter((med) => {
      if (activeCategory === 'saved' && !savedIds.includes(med.id)) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'saved' &&
        med.category !== activeCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        med.genericNameEn.toLowerCase().includes(q) ||
        med.genericNameTe.toLowerCase().includes(q) ||
        med.brandExamples.toLowerCase().includes(q) ||
        med.typeLabelEn.toLowerCase().includes(q) ||
        med.typeLabelTe.toLowerCase().includes(q) ||
        med.usedForShortEn.toLowerCase().includes(q) ||
        med.usedForShortTe.toLowerCase().includes(q) ||
        med.usedForDetailEn.toLowerCase().includes(q) ||
        med.usedForDetailTe.toLowerCase().includes(q)
      );
    });
  }, [searchText, activeCategory, savedIds]);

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
          <span>Back / వెనుకకు</span>
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
            Medicine Guide
          </h1>
          <p className="truncate text-[12px] font-bold text-[#F97316]">మందుల సమాచారం</p>
        </div>
      </div>

      {/* Top Warning Card - Light Orange with Red Left Border */}
      <section className="rounded-[18px] border border-[#F97316]/35 border-l-[5px] border-l-[#DC2626] bg-[#FFF7ED] p-3.5 shadow-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          <div className="space-y-1 text-[11.5px] font-bold leading-snug text-[#991B1B]">
            <p>
              Do not give medicine without Vet advice. Wrong dose can kill birds. This guide is
              information only.
            </p>
            <p className="text-[11px] text-[#7F1D1D]">
              పశువైద్యుడి సలహా లేకుండా మందు ఇవ్వకండి. తప్పు మోతాదు కోళ్లను చంపుతుంది. ఇది
              సమాచారం కోసం మాత్రమే.
            </p>
          </div>
        </div>
      </section>

      {/* Search Box */}
      <div className="relative px-0.5">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/55" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search medicine / మందు వెతకండి"
          className="min-h-[46px] w-full rounded-2xl border border-[#0B4D2E]/15 bg-white pl-10 pr-9 text-sm font-bold text-[#0B4D2E] shadow-xs placeholder:font-semibold placeholder:text-[#4B5C50]/65 focus:border-[#F97316] focus:outline-none"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => setSearchText('')}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B4D2E]/10 text-[#0B4D2E]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filter Chips (Telugu below English) */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTER_CHIPS.map((chip) => {
          const active = activeCategory === chip.key;
          const isSavedChip = chip.key === 'saved';
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setActiveCategory(chip.key)}
              className={`flex shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 text-center transition-colors ${
                active
                  ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                  : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
              }`}
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold leading-tight">
                {isSavedChip && (
                  <Bookmark className="h-3 w-3" fill={active ? '#F97316' : 'none'} />
                )}
                {chip.en}
                {isSavedChip && savedIds.length > 0 ? ` (${savedIds.length})` : ''}
              </span>
              <span
                className={`mt-0.5 text-[9.5px] font-semibold leading-tight ${
                  active ? 'text-[#FFFDF0]/90' : 'text-[#4B5C50]'
                }`}
              >
                {chip.te}
              </span>
            </button>
          );
        })}
      </div>

      {/* Medicine Cards List */}
      <div className="space-y-2.5">
        {filteredMedicines.length === 0 ? (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
            <Bookmark className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {activeCategory === 'saved'
                ? 'No saved medicines yet'
                : 'No matching medicines found'}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
              {activeCategory === 'saved'
                ? 'ఇంకా ఏ మందును సేవ్ చేయలేదు. బుక్‌మార్క్ ఐకాన్ నొక్కి సేవ్ చేయండి.'
                : 'సరైన మందు కనుగొనబడలేదు. వేరే పేరు లేదా సమస్యతో వెతకండి.'}
            </p>
          </div>
        ) : (
          filteredMedicines.map((med) => {
            const Icon = med.icon;
            const isSaved = savedIds.includes(med.id);
            const isOrange = med.tone === 'orange';
            return (
              <div
                key={med.id}
                className="flex items-center gap-2 rounded-[18px] border border-[#0B4D2E]/10 bg-white p-3 shadow-[0_3px_10px_rgba(11,77,46,0.06)]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedMedicine(med)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99]"
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                      isOrange
                        ? 'bg-[#F97316]/18 text-[#F97316]'
                        : 'bg-[#16A34A]/15 text-[#0B4D2E]'
                    }`}
                  >
                    <Icon className="h-6 w-6" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-extrabold leading-tight text-[#0B4D2E]">
                      {med.genericNameEn}
                    </p>
                    <p className="truncate text-[11.5px] font-bold text-[#F97316]">
                      {med.genericNameTe}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                          isOrange
                            ? 'bg-[#FFF7ED] text-[#C2410C] border border-[#F97316]/30'
                            : 'bg-[#ECFDF3] text-[#0B4D2E] border border-[#16A34A]/30'
                        }`}
                      >
                        {med.typeLabelEn}
                      </span>
                      <span className="truncate text-[10px] font-bold text-[#4B5C50]">
                        {med.usedForShortEn}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-[#4B5C50]/85">
                      {med.usedForShortTe}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(med.id)}
                    aria-label={isSaved ? 'Remove saved medicine' : 'Save medicine'}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                      isSaved
                        ? 'border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                        : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]/50'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={isSaved ? '#F97316' : 'none'} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMedicine(med)}
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-[#0B4D2E]"
                  >
                    <span>View / చూడండి</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Medicine Detail Bottom Sheet / Modal */}
      {selectedMedicine && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setSelectedMedicine(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-[#FFFDF0] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-[#0B4D2E]/10 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                    selectedMedicine.tone === 'orange'
                      ? 'bg-[#F97316]/20 text-[#F97316]'
                      : 'bg-[#16A34A]/18 text-[#0B4D2E]'
                  }`}
                >
                  <selectedMedicine.icon className="h-6 w-6" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                        selectedMedicine.tone === 'orange'
                          ? 'bg-[#F97316] text-white'
                          : 'bg-[#0B4D2E] text-white'
                      }`}
                    >
                      {selectedMedicine.typeLabelEn} / {selectedMedicine.typeLabelTe}
                    </span>
                    {selectedMedicine.rxOnly && (
                      <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[9.5px] font-extrabold text-[#B91C1C] border border-[#DC2626]/30">
                        Vet Advice / వెట్ సలహా
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
                    {selectedMedicine.genericNameEn}
                  </h2>
                  <p className="text-[13.5px] font-bold text-[#F97316]">
                    {selectedMedicine.genericNameTe}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMedicine(null)}
                aria-label="Close detail"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0B4D2E] shadow-xs"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              {/* Brand Examples Note */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white px-3 py-2 text-[11px]">
                <span className="font-extrabold text-[#0B4D2E]">
                  Brand examples / ఉదాహరణ బ్రాండ్‌లు:{' '}
                </span>
                <span className="font-semibold text-[#4B5C50]">
                  {selectedMedicine.brandExamples}
                </span>
              </div>

              {/* Used For */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F97316]">
                  Used For / దేనికి వాడతారు
                </p>
                <p className="mt-1 text-[12.5px] font-extrabold text-[#0B4D2E]">
                  {selectedMedicine.usedForShortEn} · {selectedMedicine.usedForShortTe}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#4B5C50]">
                  {selectedMedicine.usedForDetailEn}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                  {selectedMedicine.usedForDetailTe}
                </p>
              </div>

              {/* Form & Pack Sizes */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[12px] font-extrabold text-[#0B4D2E]">
                  Form &amp; Pack Sizes / రూపం &amp; ప్యాక్ సైజులు
                </p>
                <p className="mt-1 text-[11.5px] font-bold text-[#0B4D2E]">
                  {selectedMedicine.formEn}
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {selectedMedicine.formTe}
                </p>
                <p className="mt-1.5 inline-block rounded-xl bg-[#FFFDF0] px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B4D2E] border border-[#0B4D2E]/12">
                  Packs: {selectedMedicine.packSizes}
                </p>
              </div>

              {/* Dosage Table */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  <HeartPulse className="h-4 w-4 text-[#F97316]" />
                  <span>Dosage / మోతాదు</span>
                </div>
                <p className="mt-1 rounded-xl bg-[#FFF7ED] px-2.5 py-1.5 text-[10.5px] font-bold text-[#9A3412]">
                  {selectedMedicine.dosageNoteEn}
                </p>
                <p className="mt-1 text-[10px] font-semibold text-[#7C2D12]">
                  {selectedMedicine.dosageNoteTe}
                </p>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-[10.5px]">
                    <thead>
                      <tr className="border-b border-[#0B4D2E]/12 text-[#0B4D2E]">
                        <th className="pb-1.5 pr-1.5 font-extrabold">Bird</th>
                        <th className="pb-1.5 pr-1.5 font-extrabold text-[#0B4D2E]">
                          Per L Water
                        </th>
                        <th className="pb-1.5 pr-1.5 font-extrabold text-[#0B4D2E]">
                          Per Kg Feed
                        </th>
                        <th className="pb-1.5 font-extrabold text-[#F97316]">Days</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B4D2E]/8">
                      {selectedMedicine.dosageRows.map((row) => (
                        <tr key={row.groupEn}>
                          <td className="py-1.5 pr-1.5 font-extrabold text-[#0B4D2E]">
                            <div>{row.groupEn}</div>
                            <div className="text-[9.5px] font-semibold text-[#4B5C50]">
                              {row.groupTe}
                            </div>
                          </td>
                          <td className="py-1.5 pr-1.5 font-bold text-[#0B4D2E]">
                            {row.perLitreWater}
                          </td>
                          <td className="py-1.5 pr-1.5 font-semibold text-[#4B5C50]">
                            {row.perKgFeed}
                          </td>
                          <td className="py-1.5 font-bold text-[#C2410C]">{row.days}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* How to Give */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  <Clock className="h-4 w-4 text-[#16A34A]" />
                  <span>How to Give / ఎలా ఇవ్వాలి</span>
                </div>
                <ol className="space-y-1.5 text-[11.5px] font-semibold text-[#0B4D2E]">
                  {selectedMedicine.howToGiveEn.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[10px] font-extrabold text-white">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-bold text-[#0B4D2E]">{step}</p>
                        <p className="text-[10.5px] text-[#4B5C50]">
                          {selectedMedicine.howToGiveTe[idx]}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Withdrawal Period */}
              <div
                className={`rounded-2xl p-3 ${
                  selectedMedicine.hasWithdrawalWarning
                    ? 'border-2 border-[#F97316] bg-[#FFF7ED]'
                    : 'border border-[#16A34A]/30 bg-[#ECFDF3]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  <Droplets
                    className={`h-4 w-4 ${
                      selectedMedicine.hasWithdrawalWarning
                        ? 'text-[#F97316]'
                        : 'text-[#16A34A]'
                    }`}
                  />
                  <span>Withdrawal Period / వేచి ఉండాల్సిన సమయం</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-white p-2 border border-[#0B4D2E]/10">
                    <p className="font-extrabold text-[#0B4D2E]">Egg / గుడ్డు</p>
                    <p className="mt-0.5 font-extrabold text-[#F97316]">
                      {selectedMedicine.withdrawalEggEn}
                    </p>
                    <p className="text-[9.5px] font-semibold text-[#4B5C50]">
                      {selectedMedicine.withdrawalEggTe}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2 border border-[#0B4D2E]/10">
                    <p className="font-extrabold text-[#0B4D2E]">Meat / మాంసం</p>
                    <p className="mt-0.5 font-extrabold text-[#F97316]">
                      {selectedMedicine.withdrawalMeatEn}
                    </p>
                    <p className="text-[9.5px] font-semibold text-[#4B5C50]">
                      {selectedMedicine.withdrawalMeatTe}
                    </p>
                  </div>
                </div>
                {selectedMedicine.hasWithdrawalWarning && (
                  <div className="mt-2 rounded-xl bg-[#F97316] px-3 py-2 text-center text-white">
                    <p className="text-[11px] font-extrabold leading-snug">
                      Do not sell egg/meat during this period
                    </p>
                    <p className="text-[10.5px] font-bold leading-snug text-[#FFFDF0]">
                      ఈ సమయంలో గుడ్డు/మాంసం అమ్మకండి
                    </p>
                  </div>
                )}
              </div>

              {/* Side Effects */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[12px] font-extrabold text-[#0B4D2E]">
                  Side Effects / దుష్ప్రభావాలు
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#0B4D2E]">
                  {selectedMedicine.sideEffectsEn}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                  {selectedMedicine.sideEffectsTe}
                </p>
              </div>

              {/* Caution */}
              <div className="rounded-2xl border-2 border-[#DC2626]/60 bg-[#FEF2F2] p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                  <div>
                    <p className="text-[12px] font-extrabold text-[#991B1B]">
                      Caution / జాగ్రత్త
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#7F1D1D]">
                      {selectedMedicine.cautionEn}
                    </p>
                    <p className="mt-1 text-[10.5px] font-semibold leading-snug text-[#7F1D1D]">
                      {selectedMedicine.cautionTe}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDosageCalculatorClick}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Dosage Calculator / మోతాదు లెక్క</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(selectedMedicine.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold shadow-xs active:scale-[0.98] ${
                      savedIds.includes(selectedMedicine.id)
                        ? 'border-2 border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                        : 'border border-[#0B4D2E]/20 bg-white text-[#0B4D2E]'
                    }`}
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={savedIds.includes(selectedMedicine.id) ? '#F97316' : 'none'}
                    />
                    <span>
                      {savedIds.includes(selectedMedicine.id)
                        ? 'Saved / సేవ్ అయింది'
                        : 'Save Medicine'}
                    </span>
                  </button>

                  <a
                    href="tel:1962"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>Call Vet / కాల్</span>
                  </a>
                </div>
              </div>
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
