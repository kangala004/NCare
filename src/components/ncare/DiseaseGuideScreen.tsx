import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Bug,
  Camera,
  CheckCircle2,
  ChevronRight,
  Egg,
  Eye,
  HeartPulse,
  Leaf,
  MessageCircle,
  PhoneCall,
  Pill,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  Syringe,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const SAVED_DISEASES_KEY = 'sv_farms_saved_diseases_v1';

type DiseaseCategory = 'viral' | 'bacterial' | 'parasite' | 'deficiency' | 'other';
type DangerLevel = 'High' | 'Medium' | 'Low';
type DiseaseFilterKey =
  | 'all'
  | 'saved'
  | 'viral'
  | 'bacterial'
  | 'parasite'
  | 'deficiency'
  | 'high-danger';

type SymptomId =
  | 'not-eating'
  | 'dull'
  | 'sneezing'
  | 'breathing-sound'
  | 'green-diarrhoea'
  | 'white-diarrhoea'
  | 'blood-diarrhoea'
  | 'eye-swelling'
  | 'leg-weakness'
  | 'neck-twisting'
  | 'egg-drop'
  | 'sudden-death';

interface SymptomChip {
  id: SymptomId;
  en: string;
  te: string;
}

const SYMPTOM_CHIPS: SymptomChip[] = [
  { id: 'not-eating', en: 'Not eating', te: 'మేత తినకపోవడం' },
  { id: 'dull', en: 'Dull', te: 'నీరసం' },
  { id: 'sneezing', en: 'Sneezing', te: 'తుమ్ములు' },
  { id: 'breathing-sound', en: 'Breathing sound', te: 'శ్వాస శబ్దం' },
  { id: 'green-diarrhoea', en: 'Green diarrhoea', te: 'ఆకుపచ్చ విరేచనాలు' },
  { id: 'white-diarrhoea', en: 'White diarrhoea', te: 'తెల్లటి విరేచనాలు' },
  { id: 'blood-diarrhoea', en: 'Blood diarrhoea', te: 'రక్త విరేచనాలు' },
  { id: 'eye-swelling', en: 'Eye swelling', te: 'కన్ను వాపు' },
  { id: 'leg-weakness', en: 'Leg weakness', te: 'కాళ్ల బలహీనత' },
  { id: 'neck-twisting', en: 'Neck twisting', te: 'మెడ తిరగడం' },
  { id: 'egg-drop', en: 'Egg drop', te: 'గుడ్లు తగ్గడం' },
  { id: 'sudden-death', en: 'Sudden death', te: 'ఆకస్మిక మరణం' },
];

const FILTER_CHIPS: Array<{ key: DiseaseFilterKey; en: string; te: string }> = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'saved', en: 'Saved', te: 'సేవ్ చేసినవి' },
  { key: 'viral', en: 'Viral', te: 'వైరల్' },
  { key: 'bacterial', en: 'Bacterial', te: 'బ్యాక్టీరియా' },
  { key: 'parasite', en: 'Parasite', te: 'పరాన్నజీవి' },
  { key: 'deficiency', en: 'Deficiency', te: 'లోపాలు' },
  { key: 'high-danger', en: 'High Danger', te: 'అధిక ప్రమాదం' },
];

interface DiseaseItem {
  id: string;
  nameEn: string;
  nameTe: string;
  category: DiseaseCategory;
  categoryLabelEn: string;
  categoryLabelTe: string;
  danger: DangerLevel;
  mainSymptomEn: string;
  mainSymptomTe: string;
  matchedSymptomIds: SymptomId[];
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  causeEn: string;
  causeTe: string;
  symptomsEn: string[];
  symptomsTe: string[];
  ageGroupEn: string;
  ageGroupTe: string;
  spreadEn: string;
  spreadTe: string;
  firstActionEn: string[];
  firstActionTe: string[];
  treatmentEn: string;
  treatmentTe: string;
  preventionEn: string;
  preventionTe: string;
  hasVaccine: boolean;
  urgentVetEn: string;
  urgentVetTe: string;
}

const DISEASES: DiseaseItem[] = [
  {
    id: 'ranikhet',
    nameEn: 'Ranikhet / Newcastle Disease',
    nameTe: 'రాణిఖేత్ / కొక్కెర వ్యాధి',
    category: 'viral',
    categoryLabelEn: 'Viral',
    categoryLabelTe: 'వైరల్',
    danger: 'High',
    mainSymptomEn: 'Neck twisting, green diarrhoea, sudden death',
    mainSymptomTe: 'మెడ తిరగడం, ఆకుపచ్చ విరేచనాలు, ఆకస్మిక మరణం',
    matchedSymptomIds: [
      'neck-twisting',
      'green-diarrhoea',
      'sudden-death',
      'dull',
      'not-eating',
      'breathing-sound',
      'egg-drop',
    ],
    icon: ShieldAlert,
    causeEn: 'Newcastle Disease Virus (NDV) — highly contagious viral infection.',
    causeTe: 'న్యూకాజిల్ వ్యాధి వైరస్ (NDV) — అత్యంత వేగంగా వ్యాపించే వైరస్.',
    symptomsEn: [
      'Twisted neck (star-gazing) or paralysis',
      'Greenish watery diarrhoea',
      'Open-mouth breathing / rattling sound',
      'Sudden deaths in unvaccinated birds',
      'Sharp drop in egg laying',
    ],
    symptomsTe: [
      'మెడ తిరగడం లేదా పక్షవాతం',
      'ఆకుపచ్చ రంగు నీటి విరేచనాలు',
      'నోరు తెరిచి ఆయాసపడటం / గురక శబ్దం',
      'టీకా వేయని కోళ్లలో ఆకస్మిక మరణాలు',
      'గుడ్లు ఒక్కసారిగా తగ్గిపోవడం',
    ],
    ageGroupEn: 'All ages (unvaccinated flocks at highest risk)',
    ageGroupTe: 'అన్ని వయసుల కోళ్లు (టీకా వేయని మందకు ఎక్కువ ప్రమాదం)',
    spreadEn: 'Airborne droplets, shared water/feed, droppings, visitors’ footwear, wild birds.',
    spreadTe: 'గాలి ద్వారా, కలుషిత నీరు/మేత, విరేచనాలు, కొత్త మనుషుల చెప్పులు మరియు ఇతర పక్షుల ద్వారా.',
    firstActionEn: [
      'Separate sick birds immediately into a distant isolation pen.',
      'Clean and disinfect shed, drinkers, and feeders; restrict visitors.',
      'Offer clean cool water with electrolytes to remaining birds.',
      'Do NOT sell or move birds from the infected flock.',
    ],
    firstActionTe: [
      'అనారోగ్య కోళ్లను వెంటనే దూరంగా వేరు చేయండి.',
      'షెడ్, డ్రింకర్లు, ఫీడర్లను శుభ్రం చేసి బయటివారి రాక ఆపండి.',
      'మిగిలిన కోళ్లకు శుభ్రమైన ఎలక్ట్రోలైట్ నీరు ఇవ్వండి.',
      'ఈ మంద నుండి కోళ్లను అమ్మడం లేదా తరలించడం ఆపండి.',
    ],
    treatmentEn:
      'There is NO direct cure for viral Ranikhet. Give only supportive care (clean electrolyte water, isolation, hygiene) and follow veterinarian advice for secondary infection prevention.',
    treatmentTe:
      'వైరల్ రాణిఖేత్‌కు నేరుగా మందు లేదు. కేవలం సహాయక సంరక్షణ (ఎలక్ట్రోలైట్ నీరు, వేరు చేయడం, శుభ్రత) ఇచ్చి వెట్ సలహా తీసుకోండి.',
    preventionEn:
      'Strict vaccination schedule: Ranikhet F1/Lasota (Day 5–7 & Day 28), R2B (Week 8–10 & Week 16–18), and booster every 6 months.',
    preventionTe:
      'టీకాల షెడ్యూల్ పాటించండి: రాణిఖేత్ F1/లసోటా (5–7 & 28వ రోజు), R2B (8–10 & 16–18 వారాలు), ప్రతి 6 నెలలకు బూస్టర్.',
    hasVaccine: true,
    urgentVetEn: 'Call Vet / 1962 IMMEDIATELY on neck twisting, green diarrhoea, or sudden deaths.',
    urgentVetTe: 'మెడ తిరగడం, ఆకుపచ్చ విరేచనాలు లేదా ఆకస్మిక మరణాలు కనిపిస్తే వెంటనే 1962 / వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'gumboro',
    nameEn: 'Gumboro / IBD',
    nameTe: 'గంబోరో వ్యాధి (IBD)',
    category: 'viral',
    categoryLabelEn: 'Viral',
    categoryLabelTe: 'వైరల్',
    danger: 'High',
    mainSymptomEn: 'White diarrhoea, dull chicks 3–6 weeks',
    mainSymptomTe: 'తెల్లటి విరేచనాలు, 3–6 వారాల నీరస పిల్లలు',
    matchedSymptomIds: ['white-diarrhoea', 'dull', 'not-eating', 'sudden-death'],
    icon: AlertTriangle,
    causeEn: 'Infectious Bursal Disease Virus — damages the chick’s immune system.',
    causeTe: 'గంబోరో వైరస్ — కోడిపిల్లల రోగనిరోధక శక్తిని బలహీనపరుస్తుంది.',
    symptomsEn: [
      'Chalky white watery diarrhoea sticking to vent feathers',
      'Dullness, ruffled feathers, huddling together',
      'Pecking at own vent and refusing feed',
      'Sudden deaths in 3–6 week old chicks',
    ],
    symptomsTe: [
      'వెనుక భాగంలో అంటుకునే తెల్లటి సుద్దలాంటి విరేచనాలు',
      'నీరసం, రెక్కలు జార్చుకుని గుంపుగా కూర్చోవడం',
      'మేత తినకపోవడం మరియు వెనుక భాగాన్ని పొడుచుకోవడం',
      '3–6 వారాల పిల్లలలో ఆకస్మిక మరణాలు',
    ],
    ageGroupEn: 'Mainly chicks aged 3 to 6 weeks',
    ageGroupTe: 'ముఖ్యంగా 3 నుండి 6 వారాల కోడిపిల్లలు',
    spreadEn: 'Infected droppings, wet dirty litter, contaminated feeders/drinkers, farm gear.',
    spreadTe: 'వ్యాధి సోకిన విరేచనాలు, తడి పొట్టు, కలుషిత డ్రింకర్లు/ఫీడర్ల ద్వారా.',
    firstActionEn: [
      'Separate dull/sick chicks into a warm dry isolated area.',
      'Replace wet soiled litter and disinfect drinkers/shed thoroughly.',
      'Provide clean water with mild electrolyte & glucose support.',
    ],
    firstActionTe: [
      'నీరసంగా ఉన్న పిల్లలను వెచ్చని పొడి ప్రాంతానికి వేరు చేయండి.',
      'తడి పొట్టు తీసివేసి డ్రింకర్లు, షెడ్ శుభ్రం చేయండి.',
      'స్వచ్ఛమైన ఎలక్ట్రోలైట్ & గ్లూకోజ్ నీరు అందించండి.',
    ],
    treatmentEn:
      'Viral disease — no direct antiviral medicine. Focus on hydration, warm brooding, clean litter, and vet-guided supportive care.',
    treatmentTe:
      'వైరస్ వ్యాధి కాబట్టి నేరుగా మందు లేదు. వెచ్చదనం, ఎలక్ట్రోలైట్ నీరు, శుభ్రత పాటిస్తూ వెట్ సలహా తీసుకోండి.',
    preventionEn:
      'Vaccinate chicks with IBD / Gumboro vaccine on Day 14 and booster on Day 21; maintain strict biosecurity.',
    preventionTe: '14వ రోజు గంబోరో టీకా మరియు 21వ రోజు బూస్టర్ వేయించండి; షెడ్ శుభ్రంగా ఉంచండి.',
    hasVaccine: true,
    urgentVetEn: 'Call Vet immediately if multiple 3–6 week chicks show white diarrhoea and die.',
    urgentVetTe: '3–6 వారాల పిల్లలలో తెల్లటి విరేచనాలతో మరణాలు పెరిగితే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'fowl-pox',
    nameEn: 'Fowl Pox',
    nameTe: 'కోళ్ల మసూచి (ఫౌల్ పాక్స్)',
    category: 'viral',
    categoryLabelEn: 'Viral',
    categoryLabelTe: 'వైరల్',
    danger: 'Medium',
    mainSymptomEn: 'Blisters on comb, face',
    mainSymptomTe: 'జుట్టు, ముఖంపై బొబ్బలు / మచ్చలు',
    matchedSymptomIds: ['not-eating', 'dull', 'eye-swelling', 'egg-drop'],
    icon: Thermometer,
    causeEn: 'Avipoxvirus — slow-spreading viral skin/throat infection.',
    causeTe: 'ఏవీపాక్స్ వైరస్ — నెమ్మదిగా వ్యాపించే చర్మ/గొంతు వైరస్ వ్యాధి.',
    symptomsEn: [
      'Wart-like blisters/scabs on comb, wattles, face, and eyelids',
      'Difficulty seeing if scabs swell around eyes',
      'Drop in feed intake and egg laying',
      'Wet form causes yellow patches inside mouth/throat',
    ],
    symptomsTe: [
      'జుట్టు, గడ్డం, ముఖం, కళ్ల చుట్టూ బొబ్బలు / నల్లటి మచ్చలు',
      'కళ్ల చుట్టూ వాపు వల్ల చూపుకు ఇబ్బంది',
      'మేత మరియు గుడ్లు తగ్గిపోవడం',
      'కొన్ని కోళ్లలో నోటి/గొంతు లోపల పసుపు పుండ్లు',
    ],
    ageGroupEn: 'All ages (common in rainy/mosquito seasons)',
    ageGroupTe: 'అన్ని వయసుల కోళ్లు (దోమలు ఎక్కువగా ఉండే వర్షాకాలంలో సాధారణం)',
    spreadEn: 'Mosquitoes, biting insects, direct contact with scabs, pecking wounds.',
    spreadTe: 'దోమలు, కుట్టే కీటకాలు మరియు బొబ్బలతో నేరుగా తాకడం ద్వారా.',
    firstActionEn: [
      'Separate affected birds from healthy flock immediately.',
      'Control mosquitoes around the shed (drain stagnant water, clean brush).',
      'Offer soft feed and clean electrolyte/vitamin water.',
    ],
    firstActionTe: [
      'బొబ్బలు ఉన్న కోళ్లను ఆరోగ్య కోళ్ల నుండి వేరు చేయండి.',
      'షెడ్ చుట్టూ నీరు నిల్వ లేకుండా చేసి దోమలను నియంత్రించండి.',
      'మెత్తని మేత మరియు ఎలక్ట్రోలైట్/విటమిన్ నీరు ఇవ్వండి.',
    ],
    treatmentEn:
      'Supportive care only: do not peel scabs forcefully (causes bleeding/spread). Keep wounds clean and ask a vet for eye/mouth care.',
    treatmentTe:
      'సహాయక సంరక్షణ మాత్రమే: మచ్చలను బలవంతంగా గీకకండి. గాయాన్ని శుభ్రంగా ఉంచి వెట్ సలహా తీసుకోండి.',
    preventionEn: 'Fowl Pox vaccine (wing web prick) at Week 6–8 plus mosquito control.',
    preventionTe: '6–8 వారాల వయసులో ఫౌల్ పాక్స్ టీకా (రెక్క పొరలో) వేయించండి.',
    hasVaccine: true,
    urgentVetEn: 'Call Vet if birds gasp, have mouth lesions, or cannot open eyes to eat.',
    urgentVetTe: 'నోటి లోపల పుండ్లు, ఆయాసం లేదా కళ్లు తెరవలేక మేత తినకపోతే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'mareks',
    nameEn: "Marek's Disease",
    nameTe: 'మారెక్స్ వ్యాధి (పక్షవాతం)',
    category: 'viral',
    categoryLabelEn: 'Viral',
    categoryLabelTe: 'వైరల్',
    danger: 'High',
    mainSymptomEn: 'Leg paralysis, one leg forward one back',
    mainSymptomTe: 'కాళ్ల పక్షవాతం, ఒక కాలు ముందుకు ఒకటి వెనుకకు',
    matchedSymptomIds: ['leg-weakness', 'dull', 'not-eating', 'sudden-death'],
    icon: ShieldAlert,
    causeEn: 'Herpesvirus (MDV) affecting nerves and internal organs.',
    causeTe: 'హెర్పిస్ వైరస్ — నరాలు మరియు అంతర్గత అవయవాలపై ప్రభావం చూపుతుంది.',
    symptomsEn: [
      'Leg paralysis (classic split: one leg forward, one leg back)',
      'Drooping wings or limp neck',
      'Greyish cloudy pupil / blindness in some birds',
      'Progressive weight loss and death',
    ],
    symptomsTe: [
      'కాళ్ల పక్షవాతం (ఒక కాలు ముందుకు, ఒక కాలు వెనుకకు సాగడం)',
      'రెక్కలు లేదా మెడ జారిపోవడం',
      'కొన్ని కోళ్ల కనుపాప బూడిద రంగుకు మారడం',
      'బరువు తగ్గి చివరకు మరణించడం',
    ],
    ageGroupEn: 'Young growers aged 6 to 24 weeks',
    ageGroupTe: 'సాధారణంగా 6 నుండి 24 వారాల యువ కోళ్లు',
    spreadEn: 'Inhaling feather dander/dust inside infected sheds; stays in dust for months.',
    spreadTe: 'వ్యాధి సోకిన కోళ్ల ఈకల దుమ్ము ద్వారా; షెడ్ దుమ్ములో నెలల తరబడి ఉంటుంది.',
    firstActionEn: [
      'Isolate paralyzed birds safely in a clean soft-bedded pen.',
      'Deep clean and disinfect shed dust and equipment thoroughly.',
      'Consult a veterinarian before introducing any new chicks.',
    ],
    firstActionTe: [
      'పక్షవాతం వచ్చిన కోళ్లను మెత్తని పొట్టు ఉన్న వేరే గదిలో ఉంచండి.',
      'షెడ్‌లోని దుమ్ము, ఈకలను శుభ్రం చేసి క్రిమిసంహారం చేయండి.',
      'కొత్త పిల్లలను తెచ్చే ముందు వెట్‌ను సంప్రదించండి.',
    ],
    treatmentEn:
      'There is NO cure once paralysis starts. Supportive water/feed comfort only; consult vet for flock confirmation.',
    treatmentTe:
      'పక్షవాతం వచ్చిన తర్వాత దీనికి మందు లేదు. వెట్ ద్వారా వ్యాధిని నిర్ధారించుకుని జాగ్రత్తలు తీసుకోండి.',
    preventionEn:
      "Vaccinate day-old chicks with Marek's Disease vaccine at the hatchery (Day 1 only).",
    preventionTe: 'హేచరీలోనే 1వ రోజు మారెక్స్ టీకా వేయించిన కోడిపిల్లలను మాత్రమే కొనండి.',
    hasVaccine: true,
    urgentVetEn: 'Call Vet immediately when multiple young birds show leg paralysis.',
    urgentVetTe: 'యువ కోళ్లలో కాళ్ల పక్షవాతం కనిపిస్తే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'crd',
    nameEn: 'CRD / Respiratory Disease',
    nameTe: 'సి.ఆర్.డి. / శ్వాసకోశ వ్యాధి',
    category: 'bacterial',
    categoryLabelEn: 'Bacterial',
    categoryLabelTe: 'బ్యాక్టీరియా',
    danger: 'Medium',
    mainSymptomEn: 'Sneezing, breathing sound, eye swelling',
    mainSymptomTe: 'తుమ్ములు, శ్వాస శబ్దం, కన్ను వాపు',
    matchedSymptomIds: [
      'sneezing',
      'breathing-sound',
      'eye-swelling',
      'not-eating',
      'dull',
      'egg-drop',
    ],
    icon: Wind,
    causeEn: 'Bacterial infection (Mycoplasma / E. coli flare-up), worsened by dust, dampness, and ammonia.',
    causeTe: 'మైకోప్లాస్మా బ్యాక్టీరియా — దుమ్ము, తేమ, చలి గాలి మరియు అమ్మోనియా వాసన వల్ల పెరుగుతుంది.',
    symptomsEn: [
      'Sneezing, coughing, and whistling/rattling breath',
      'Swollen foamy eyes or sticky nasal discharge',
      'Shaking head and rubbing face on wings',
      'Reduced feed intake and egg drop',
    ],
    symptomsTe: [
      'తుమ్ములు, దగ్గు మరియు శ్వాసలో గురక శబ్దం',
      'కళ్ల వాపు, నురుగు/నీరు కారడం లేదా ముక్కు కారడం',
      'తలను విదల్చడం మరియు ముఖాన్ని రెక్కలకు రుద్దుకోవడం',
      'మేత మరియు గుడ్లు తగ్గడం',
    ],
    ageGroupEn: 'All ages (common in monsoon and winter)',
    ageGroupTe: 'అన్ని వయసుల కోళ్లు (వర్షాకాలం, చలికాలంలో ఎక్కువ)',
    spreadEn: 'Cough/sneeze droplets, shared water bowls, crowded poorly ventilated sheds.',
    spreadTe: 'తుమ్ముల తుంపర్లు, ఉమ్మడి తాగునీరు మరియు గాలి ఆడని రద్దీ షెడ్ల ద్వారా.',
    firstActionEn: [
      'Separate sneezing/swollen-eye birds away from healthy flock.',
      'Improve cross-ventilation and remove wet ammonia-smelling litter.',
      'Offer clean warm-side fresh water with electrolyte support.',
    ],
    firstActionTe: [
      'తుమ్ములు/కన్ను వాపు ఉన్న కోళ్లను ఆరోగ్య కోళ్ల నుండి వేరు చేయండి.',
      'షెడ్‌లో గాలి ఆడేలా చేసి తడి పొట్టును మార్చండి.',
      'శుభ్రమైన ఎలక్ట్రోలైట్ నీరు అందించండి.',
    ],
    treatmentEn:
      'Supportive hygiene & ventilation first; consult a vet for appropriate bacterial medicine (never guess antibiotic doses). Check Medicine Guide or Home Remedies for info.',
    treatmentTe:
      'ముందుగా శుభ్రత, గాలి వెలుతురు మెరుగుపరచండి. సరైన మందుల కోసం వెట్‌ను సంప్రదించండి (మీరే మోతాదు ఊహించకండి).',
    preventionEn:
      'Keep litter dry, avoid overcrowding, protect from cold drafts, and quarantine new birds for 14 days.',
    preventionTe: 'పొట్టు పొడిగా ఉంచండి, కొత్త కోళ్లను 14 రోజులు వేరుగా ఉంచి ఆపై కలపండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet immediately for open-mouth gasping, pus in eyes, or spreading cough.',
    urgentVetTe: 'నోరు తెరిచి ఆయాసపడటం లేదా కళ్లలో చీము ఉంటే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'fowl-cholera',
    nameEn: 'Fowl Cholera',
    nameTe: 'ఫౌల్ కలరా',
    category: 'bacterial',
    categoryLabelEn: 'Bacterial',
    categoryLabelTe: 'బ్యాక్టీరియా',
    danger: 'High',
    mainSymptomEn: 'Sudden death, swollen wattles',
    mainSymptomTe: 'ఆకస్మిక మరణం, గడ్డం/ముఖం వాపు',
    matchedSymptomIds: [
      'sudden-death',
      'dull',
      'not-eating',
      'green-diarrhoea',
      'breathing-sound',
      'eye-swelling',
    ],
    icon: AlertTriangle,
    causeEn: 'Pasteurella multocida bacteria — acute contagious disease.',
    causeTe: 'పాశ్చురెల్లా బ్యాక్టీరియా — అత్యంత ప్రమాదకరమైన అంటువ్యాధి.',
    symptomsEn: [
      'Sudden unexpected deaths of healthy-looking adult birds',
      'Swollen hot wattles, face, or joints',
      'Dark purplish comb and fever',
      'Greenish/yellow diarrhoea and thick mucus from beak',
    ],
    symptomsTe: [
      'బాగున్న పెద్ద కోళ్లు కూడా అకస్మాత్తుగా చనిపోవడం',
      'గడ్డం, ముఖం లేదా కీళ్ల వద్ద వాపు & వేడి',
      'జుట్టు ముదురు ఊదా రంగుకు మారడం, జ్వరం',
      'ఆకుపచ్చ/పసుపు విరేచనాలు, ముక్కు నుండి జిగురు',
    ],
    ageGroupEn: 'Mainly older growers and adult birds',
    ageGroupTe: 'ముఖ్యంగా పెద్ద కోళ్లు మరియు ఎదిగిన కోడిపుంజులు',
    spreadEn: 'Contaminated water/feed, dead carcasses, rodents, wild birds.',
    spreadTe: 'కలుషిత నీరు/మేత, చనిపోయిన కోళ్లు, ఎలుకలు మరియు అడవి పక్షుల ద్వారా.',
    firstActionEn: [
      'Isolate sick birds and remove/bury dead birds safely deep away from shed.',
      'Clean and disinfect drinkers, feeders, and surrounding ground.',
      'Keep rodents and wild birds out; give clean electrolyte water.',
    ],
    firstActionTe: [
      'అనారోగ్య కోళ్లను వేరు చేసి, చనిపోయిన కోళ్లను దూరంగా లోతుగా పూడ్చిపెట్టండి.',
      'డ్రింకర్లు, ఫీడర్లు మరియు షెడ్ పరిసరాలను క్రిమిసంహారం చేయండి.',
      'ఎలుకలు రాకుండా చూసి, శుభ్రమైన ఎలక్ట్రోలైట్ నీరు ఇవ్వండి.',
    ],
    treatmentEn:
      'Requires prompt veterinarian-prescribed treatment. Do NOT give random antibiotics; refer to Vet & Medicine Guide for awareness.',
    treatmentTe:
      'వెంటనే పశువైద్యుడి పర్యవేక్షణలో చికిత్స అవసరం. సొంతంగా మందులు వాడకండి.',
    preventionEn:
      'Strict rodent control, clean drinking water, biosecurity, and vet-advised vaccination in high-risk areas.',
    preventionTe: 'ఎలుకల నియంత్రణ, శుభ్రమైన నీరు మరియు బయోసెక్యూరిటీ పాటించండి.',
    hasVaccine: false,
    urgentVetEn: 'EMERGENCY — call Vet / 1962 immediately if adult birds die suddenly with dark comb.',
    urgentVetTe: 'పెద్ద కోళ్లు అకస్మాత్తుగా చనిపోయి జుట్టు నల్లబడితే వెంటనే 1962 / వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'coccidiosis',
    nameEn: 'Coccidiosis',
    nameTe: 'కాక్సిడియోసిస్ (రక్త విరేచనాలు)',
    category: 'parasite',
    categoryLabelEn: 'Parasite',
    categoryLabelTe: 'పరాన్నజీవి',
    danger: 'High',
    mainSymptomEn: 'Blood diarrhoea in chicks',
    mainSymptomTe: 'కోడిపిల్లలలో రక్త విరేచనాలు',
    matchedSymptomIds: ['blood-diarrhoea', 'dull', 'not-eating', 'sudden-death'],
    icon: Bug,
    causeEn: 'Eimeria microscopic intestinal parasite thriving in wet dirty litter.',
    causeTe: 'తడి, మురికి పొట్టులో పెరిగే ఐమీరియా పరాన్నజీవి.',
    symptomsEn: [
      'Bloody or reddish-brown watery droppings',
      'Pale comb/wattles and droopy huddled chicks',
      'Loss of appetite, ruffled feathers, rapid weakness',
      'High chick deaths if untreated',
    ],
    symptomsTe: [
      'రక్త విరేచనాలు లేదా ఎర్రటి గోధుమ రంగు విరేచనాలు',
      'జుట్టు పాలిపోవడం, నీరసంగా గుంపుగా కూర్చోవడం',
      'ఆకలి తగ్గడం, రెక్కలు జార్చుకుని బలహీనపడటం',
      'సకాలంలో చూడకపోతే పిల్లలలో ఎక్కువ మరణాలు',
    ],
    ageGroupEn: 'Chicks & growers aged 2 to 10 weeks',
    ageGroupTe: '2 నుండి 10 వారాల కోడిపిల్లలు',
    spreadEn: 'Pecking wet litter contaminated with parasite eggs (oocysts).',
    spreadTe: 'పరాన్నజీవి గుడ్లు ఉన్న తడి పొట్టును తినడం ద్వారా.',
    firstActionEn: [
      'Separate bloody-dropping birds immediately onto clean dry bedding.',
      'Remove wet litter around drinkers right away and replace with bone-dry litter.',
      'Give clean electrolyte water while arranging veterinary care.',
    ],
    firstActionTe: [
      'రక్త విరేచనాలు ఉన్న కోళ్లను వెంటనే పొడి గదికి వేరు చేయండి.',
      'డ్రింకర్ల దగ్గర ఉన్న తడి పొట్టును తీసివేసి పొడి పొట్టు వేయండి.',
      'వెట్ వచ్చేవరకు శుభ్రమైన ఎలక్ట్రోలైట్ నీరు ఇవ్వండి.',
    ],
    treatmentEn:
      'Needs vet-prescribed anti-coccidial medicine immediately. Do not rely on home remedies for bloody droppings.',
    treatmentTe:
      'రక్త విరేచనాలకు వెంటనే వెట్ సూచించిన కాక్సిడియోసిస్ మందు అవసరం. ఇంటి చిట్కాలతో ఆగకండి.',
    preventionEn:
      'Keep shed floor bone-dry, prevent drinker leakage, clean brooding trays daily, and space birds well.',
    preventionTe: 'షెడ్ నేలను ఎల్లప్పుడూ పొడిగా ఉంచి డ్రింకర్ల లీకేజీ అరికట్టండి.',
    hasVaccine: false,
    urgentVetEn: 'RED ALERT — call Vet / 1962 immediately whenever blood is seen in droppings.',
    urgentVetTe: 'రక్త విరేచనాలు కనిపించిన వెంటనే 1962 / పశువైద్యుడికి అత్యవసరంగా కాల్ చేయండి.',
  },
  {
    id: 'worms',
    nameEn: 'Worms',
    nameTe: 'నులిపురుగులు / బద్దెపురుగులు',
    category: 'parasite',
    categoryLabelEn: 'Parasite',
    categoryLabelTe: 'పరాన్నజీవి',
    danger: 'Low',
    mainSymptomEn: 'Weight loss, egg drop',
    mainSymptomTe: 'బరువు తగ్గడం, గుడ్లు తగ్గడం',
    matchedSymptomIds: ['egg-drop', 'dull', 'not-eating', 'green-diarrhoea'],
    icon: Bug,
    causeEn: 'Internal roundworms and tapeworms picked up from soil, insects, or dirty water.',
    causeTe: 'మట్టి, పురుగులు లేదా అపరిశుభ్ర నీటి నుండి చేరే కడుపులోని పురుగులు.',
    symptomsEn: [
      'Poor weight gain despite normal eating',
      'Drop in egg production and pale yolk/comb',
      'Occasional visible white worms in droppings',
      'Dull feathers and mild loose stools',
    ],
    symptomsTe: [
      'బాగా తింటున్నా బరువు పెరగకపోవడం',
      'గుడ్ల ఉత్పత్తి తగ్గడం, జుట్టు పాలిపోవడం',
      'విరేచనాలలో తెల్లటి పురుగులు కనిపించడం',
      'మందకొడి ఈకలు, తేలికపాటి విరేచనాలు',
    ],
    ageGroupEn: 'Growers and free-range adult hens/roosters',
    ageGroupTe: 'బయట తిరిగే పెద్ద కోళ్లు మరియు యువ కోళ్లు',
    spreadEn: 'Free-range soil, earthworms, snails, contaminated droppings/water.',
    spreadTe: 'మట్టిలో మేత, వానపాములు, కలుషిత నీరు మరియు విరేచనాల ద్వారా.',
    firstActionEn: [
      'Clean wet soil patches and change dirty bedding inside the shed.',
      'Check fresh droppings for visible worms and weigh sample birds.',
      'Consult vet on proper deworming cycle and follow with clean vitamin water.',
    ],
    firstActionTe: [
      'షెడ్ లోపలి తడి మట్టి మరియు పాత పొట్టు శుభ్రం చేయండి.',
      'తాజా విరేచనాలలో పురుగులను పరిశీలించండి.',
      'వెట్ సలహాతో సరైన పురుగుల మందు వేసి ఆపై విటమిన్ నీరు ఇవ్వండి.',
    ],
    treatmentEn:
      'Use vet-guided dewormer (refer to Medicine Guide: Albendazole / Levamisole) and give Liver Tonic afterward.',
    treatmentTe:
      'వెట్ సలహాతో పురుగుల మందు (మందుల సమాచారం చూడండి) వేసి తర్వాత లివర్ టానిక్ ఇవ్వండి.',
    preventionEn: 'Routine deworming every 2–3 months for free-range flocks + dry clean flooring.',
    preventionTe: 'బయట తిరిగే కోళ్లకు ప్రతి 2–3 నెలలకు ఒకసారి పురుగుల మందు వేయించండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet if birds show severe diarrhoea, extreme weakness, or sudden deaths.',
    urgentVetTe: 'తీవ్రమైన విరేచనాలు లేదా మరణాలు జరిగితే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'lice-mites',
    nameEn: 'Lice & Mites',
    nameTe: 'పేలు & చిమట',
    category: 'parasite',
    categoryLabelEn: 'Parasite',
    categoryLabelTe: 'పరాన్నజీవి',
    danger: 'Low',
    mainSymptomEn: 'Restless, feather loss',
    mainSymptomTe: 'చిరాకు, ఈకలు ఊడిపోవడం',
    matchedSymptomIds: ['dull', 'egg-drop'],
    icon: Bug,
    causeEn: 'External blood-sucking/skin parasites living on feathers, roosts, and shed cracks.',
    causeTe: 'ఈకలు, కర్రలు మరియు గోడల పగుళ్లలో నివసించే పేలు, చిమటలు.',
    symptomsEn: [
      'Constant scratching, pecking feathers, restlessness at night',
      'Bare featherless patches and irritated red skin',
      'Pale comb and reduced egg laying from blood loss',
      'Tiny moving specks seen near vent/under wings',
    ],
    symptomsTe: [
      'రాత్రిపూట నిద్రలేక గీరుకోవడం, ఈకలను పొడుచుకోవడం',
      'ఈకలు ఊడిపోయి చర్మం ఎరుపుగా మారడం',
      'రక్తం తగ్గి జుట్టు పాలిపోవడం, గుడ్లు తగ్గడం',
      'రెక్కల కింద, వెనుక భాగంలో చిన్న కీటకాలు కనిపించడం',
    ],
    ageGroupEn: 'All ages (especially broody/laying hens)',
    ageGroupTe: 'అన్ని వయసుల కోళ్లు (ముఖ్యంగా పొదిగే, గుడ్లు పెట్టే కోళ్లు)',
    spreadEn: 'Direct bird contact, shared nesting boxes, wooden perches, wild birds.',
    spreadTe: 'గూళ్లు, కొయ్య కర్రలు మరియు ఇతర కోళ్ల/పక్షుల తాకిడి ద్వారా.',
    firstActionEn: [
      'Clean nesting boxes and replace old straw/litter completely.',
      'Provide dry ash + dried neem leaf dust-bath tray in shade.',
      'Clean wall cracks and wooden roosts in sunlight.',
    ],
    firstActionTe: [
      'గూళ్లలోని పాత గడ్డిని పూర్తిగా తీసివేసి శుభ్రం చేయండి.',
      'నీడలో బూడిద + ఎండిన వేప ఆకుల డస్ట్ బాత్ పెట్టండి.',
      'గోడల పగుళ్లు, కర్రలను ఎండలో శుభ్రం చేయండి.',
    ],
    treatmentEn:
      'Try Home Remedies (Neem leaves dust bath & shed spray) for mild cases; ask a vet for safe approved external treatment if severe.',
    treatmentTe:
      'చిన్న సమస్యకు వేప ఆకుల డస్ట్ బాత్ వాడండి; ఎక్కువగా ఉంటే వెట్ సూచించిన బయటి మందు వాడండి.',
    preventionEn: 'Weekly shed sweeping, sunlight exposure, regular dust-bath maintenance.',
    preventionTe: 'వారానికి ఒకసారి షెడ్ శుభ్రత మరియు డస్ట్ బాత్ నిర్వహించండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet if birds become very pale, stop laying, or chicks weaken from heavy infestation.',
    urgentVetTe: 'కోళ్లు బాగా పాలిపోయి బలహీనపడితే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'calcium-deficiency',
    nameEn: 'Calcium Deficiency',
    nameTe: 'కాల్షియం లోపం',
    category: 'deficiency',
    categoryLabelEn: 'Deficiency',
    categoryLabelTe: 'లోపం',
    danger: 'Low',
    mainSymptomEn: 'Thin egg shell, leg weakness',
    mainSymptomTe: 'పలుచని గుడ్డు పెంకు, కాళ్ల బలహీనత',
    matchedSymptomIds: ['egg-drop', 'leg-weakness'],
    icon: Egg,
    causeEn: 'Low calcium, Vitamin D3, or lack of sunlight in laying hens’ diet.',
    causeTe: 'గుడ్లు పెట్టే కోళ్ల మేతలో కాల్షియం, విటమిన్ D3 లేదా ఎండ తక్కువవడం.',
    symptomsEn: [
      'Thin, soft, shell-less, or easily broken eggs',
      'Hens eating their own eggs',
      'Weak legs or sitting down often (cage/pen fatigue)',
      'Gradual egg drop',
    ],
    symptomsTe: [
      'పలుచని, మెత్తని లేదా పెంకు లేని గుడ్లు',
      'కోళ్లు తమ గుడ్లను తామే తినడం',
      'కాళ్లు బలహీనపడి తరచుగా కూర్చోవడం',
      'గుడ్ల ఉత్పత్తి తగ్గిపోవడం',
    ],
    ageGroupEn: 'Laying hens and fast-growing growers',
    ageGroupTe: 'గుడ్లు పెట్టే కోళ్లు మరియు వేగంగా పెరిగే కోళ్లు',
    spreadEn: 'Not contagious — caused strictly by nutrition/sunlight gap.',
    spreadTe: 'ఇది అంటువ్యాధి కాదు — పోషకాహార లోపం వల్ల మాత్రమే వస్తుంది.',
    firstActionEn: [
      'Offer crushed boiled dried eggshell or oyster shell grit in a separate bowl.',
      'Ensure hens get morning sunlight for natural Vitamin D3.',
      'Upgrade to balanced layer feed and clean drinking water.',
    ],
    firstActionTe: [
      'ఉడికించి ఎండబెట్టిన గుడ్డు పెంకుల పొడి / గుల్ల పొడిని వేరే గిన్నెలో పెట్టండి.',
      'కోళ్లకు ఉదయం ఎండ తగిలేలా చూడండి.',
      'సమతుల్య లేయర్ మేత మరియు శుభ్రమైన నీరు ఇవ్వండి.',
    ],
    treatmentEn:
      'Support with Calcium + Vitamin D3 supplement (check Medicine Guide) and Home Remedies (crushed shell grit).',
    treatmentTe:
      'కాల్షియం + విటమిన్ D3 (మందుల సమాచారం) లేదా గుల్ల పొడి (ఇంటి చిట్కాలు) అందించండి.',
    preventionEn: 'Regular layer grit/calcium + morning sunlight + balanced feed.',
    preventionTe: 'రోజువారీ గుల్ల పొడి, ఉదయం ఎండ మరియు మంచి మేత ఇవ్వండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet if a hen strains with egg-binding or cannot stand at all.',
    urgentVetTe: 'కోడి గుడ్డు పెట్టలేక ఇబ్బంది పడుతున్నా లేదా నిలబడలేకపోయినా వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'vitamin-b-deficiency',
    nameEn: 'Vitamin B Deficiency',
    nameTe: 'విటమిన్ బి లోపం',
    category: 'deficiency',
    categoryLabelEn: 'Deficiency',
    categoryLabelTe: 'లోపం',
    danger: 'Medium',
    mainSymptomEn: 'Curled toes, leg weakness',
    mainSymptomTe: 'వేళ్లు వంకరపోవడం, కాళ్ల బలహీనత',
    matchedSymptomIds: ['leg-weakness', 'dull', 'not-eating'],
    icon: Sparkles,
    causeEn: 'Lack of B vitamins (especially Riboflavin/B2 & B1) in home-mixed or stale feed.',
    causeTe: 'పాత మేత లేదా ఇంట్లో కలిపే మేతలో విటమిన్ బి లోపించడం.',
    symptomsEn: [
      'Curled-toe paralysis (toes curling inward)',
      'Walking on hocks or shaky leg weakness',
      'Poor growth, ruffled feathers, low appetite',
      'Occasional head-retraction signs in young chicks',
    ],
    symptomsTe: [
      'కాలి వేళ్లు లోపలికి వంకరపోవడం',
      'కాళ్ల బలహీనత, వణుకుతూ నడవడం లేదా మోకాళ్లపై కూర్చోవడం',
      'ఎదుగుదల తగ్గడం మరియు ఆకలి తగ్గడం',
    ],
    ageGroupEn: 'Growing chicks aged 2 to 8 weeks',
    ageGroupTe: '2 నుండి 8 వారాల కోడిపిల్లలు',
    spreadEn: 'Not contagious — nutrition deficiency only.',
    spreadTe: 'ఇది అంటువ్యాధి కాదు — పోషణ లోపం మాత్రమే.',
    firstActionEn: [
      'Separate weak chicks so stronger birds do not trample them.',
      'Replace stale/moldy feed with fresh balanced chick starter feed.',
      'Give clean water with supportive Vitamin B Complex tonic.',
    ],
    firstActionTe: [
      'బలహీన పిల్లలను ఇతర కోళ్లు తొక్కకుండా వేరుగా ఉంచండి.',
      'పాత మేత తీసివేసి తాజా సమతుల్య మేత ఇవ్వండి.',
      'తాగునీటిలో విటమిన్ బి కాంప్లెక్స్ టానిక్ ఇవ్వండి.',
    ],
    treatmentEn:
      'Vitamin B Complex water supplement (see Medicine Guide) plus fresh greens and balanced feed.',
    treatmentTe:
      'విటమిన్ బి కాంప్లెక్స్ (మందుల సమాచారం చూడండి) మరియు తాజా ఆకుకూరలు, మంచి మేత ఇవ్వండి.',
    preventionEn: 'Use fresh balanced feed; avoid storing grain in damp areas.',
    preventionTe: 'తాజా సమతుల్య మేతను పొడి ప్రదేశంలో నిల్వ చేసి వాడండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet if leg paralysis spreads fast or comes with neck twisting (rule out Marek’s/Ranikhet).',
    urgentVetTe: 'కాళ్ల పక్షవాతంతో పాటు మెడ తిరగడం కనిపిస్తే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'heat-stress',
    nameEn: 'Heat Stress',
    nameTe: 'వడదెబ్బ / ఎండ వేడి',
    category: 'other',
    categoryLabelEn: 'Other',
    categoryLabelTe: 'ఇతర',
    danger: 'Medium',
    mainSymptomEn: 'Panting, wings open, summer deaths',
    mainSymptomTe: 'ఆయాసం, రెక్కలు విప్పడం, వేసవి మరణాలు',
    matchedSymptomIds: ['breathing-sound', 'dull', 'not-eating', 'egg-drop', 'sudden-death'],
    icon: Sun,
    causeEn: 'High summer temperature (>35°C), hot roof, low airflow, or warm drinking water.',
    causeTe: 'అధిక వేసవి ఎండ (35°C+), వేడెక్కిన పైకప్పు, గాలి తక్కువ మరియు వేడి నీరు.',
    symptomsEn: [
      'Heavy panting with open beak',
      'Holding wings away from body to cool down',
      'Pale comb, sitting flat on floor, refusing feed',
      'Thin eggshells and sudden afternoon deaths',
    ],
    symptomsTe: [
      'నోరు తెరిచి వేగంగా ఆయాసపడటం',
      'చల్లదనం కోసం రెక్కలు విప్పి ఉంచడం',
      'నేలపై పడిపోవడం, మేత తినకపోవడం',
      'మధ్యాహ్నం సమయంలో ఆకస్మిక మరణాలు',
    ],
    ageGroupEn: 'All ages (heavier roosters & laying hens suffer most)',
    ageGroupTe: 'అన్ని వయసుల కోళ్లు (బరువైన పుంజులు, గుడ్లు పెట్టే కోళ్లకు ఎక్కువ)',
    spreadEn: 'Not contagious — environmental heat emergency.',
    spreadTe: 'ఇది అంటువ్యాధి కాదు — ఎండ వేడి వల్ల వచ్చే అత్యవసర సమస్య.',
    firstActionEn: [
      'Move panting birds immediately into deep cool shade with airflow.',
      'Give cool fresh water with Electrolyte + Glucose (or jaggery/thin buttermilk).',
      'Wet the shed roof/gunny curtains with water to drop temperature fast.',
    ],
    firstActionTe: [
      'ఆయాసపడుతున్న కోళ్లను వెంటనే గాలి వచ్చే చల్లని నీడలోకి మార్చండి.',
      'చల్లని నీటిలో ఎలక్ట్రోలైట్ + గ్లూకోజ్ (లేదా బెల్లం నీరు) ఇవ్వండి.',
      'షెడ్ పైకప్పు మరియు గోనె సంచులపై నీరు చల్లండి.',
    ],
    treatmentEn:
      'Immediate cooling + Electrolytes (Medicine Guide) or Jaggery/Buttermilk (Home Remedies). Feed mainly in cool morning/evening.',
    treatmentTe:
      'వెంటనే చల్లబరచడం + ఎలక్ట్రోలైట్ నీరు లేదా మజ్జిగ/బెల్లం నీరు ఇవ్వండి.',
    preventionEn: 'Whitewash/thatch roof, hang wet curtains, reduce bird crowding, keep cool water shaded.',
    preventionTe: 'పైకప్పుకు తెల్ల సున్నం/తాటి ఆకులు వేసి, మధ్యాహ్నం చల్లని నీరు అందించండి.',
    hasVaccine: false,
    urgentVetEn: 'Call Vet if birds keep collapsing even after cooling and hydration.',
    urgentVetTe: 'చల్లబరిచిన తర్వాత కూడా కోళ్లు పడిపోతుంటే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
];

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_DISEASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

interface DiseaseGuideScreenProps {
  language: Language;
  onBack: () => void;
  onOpenMedicineGuide?: () => void;
  onOpenHomeRemedies?: () => void;
  onOpenVaccination?: () => void;
  onOpenScanner?: () => void;
}

export function DiseaseGuideScreen({
  language,
  onBack,
  onOpenMedicineGuide,
  onOpenHomeRemedies,
  onOpenVaccination,
  onOpenScanner,
}: DiseaseGuideScreenProps) {
  const te = language === 'te';
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomId[]>([]);
  const [checkerRan, setCheckerRan] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState<DiseaseFilterKey>('all');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [selectedDisease, setSelectedDisease] = useState<DiseaseItem | null>(null);
  const [toast, setToast] = useState('');

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setSavedIds(loadSavedIds());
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
    persistHealthKey('sv_farms_saved_diseases_v1', savedIds);
  }, [savedIds]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const toggleSymptom = (id: SymptomId) => {
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
    setCheckerRan(false);
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      showToast(
        exists
          ? te
            ? 'సేవ్ నుండి తొలగించబడింది'
            : 'Removed from Saved'
          : te
            ? 'వ్యాధి సేవ్ అయింది'
            : 'Disease Saved'
      );
      return next;
    });
  };

  const checkerResults = useMemo(() => {
    if (!checkerRan || selectedSymptoms.length === 0) return [];
    return DISEASES.map((d) => {
      const matched = selectedSymptoms.filter((s) => d.matchedSymptomIds.includes(s)).length;
      const pct = Math.round((matched / selectedSymptoms.length) * 100);
      return { disease: d, matched, pct };
    })
      .filter((r) => r.matched > 0)
      .sort((a, b) => {
        if (b.pct !== a.pct) return b.pct - a.pct;
        return b.matched - a.matched;
      });
  }, [checkerRan, selectedSymptoms]);

  const handleRunChecker = () => {
    if (selectedSymptoms.length === 0) {
      showToast(te ? 'కనీసం 1 లక్షణం ఎంచుకోండి' : 'Select at least 1 symptom');
      return;
    }
    setCheckerRan(true);
  };

  const handleScannerClick = () => {
    if (onOpenScanner) {
      onOpenScanner();
      return;
    }
    showToast(te ? 'కింద AI డాక్టర్ ట్యాబ్ తెరవండి' : 'Open AI Doctor tab below');
  };

  const filteredDiseases = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return DISEASES.filter((d) => {
      if (activeFilter === 'saved' && !savedIds.includes(d.id)) return false;
      if (activeFilter === 'high-danger' && d.danger !== 'High') return false;
      if (
        activeFilter !== 'all' &&
        activeFilter !== 'saved' &&
        activeFilter !== 'high-danger' &&
        d.category !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.nameEn.toLowerCase().includes(q) ||
        d.nameTe.toLowerCase().includes(q) ||
        d.mainSymptomEn.toLowerCase().includes(q) ||
        d.mainSymptomTe.toLowerCase().includes(q) ||
        d.symptomsEn.some((s) => s.toLowerCase().includes(q)) ||
        d.symptomsTe.some((s) => s.toLowerCase().includes(q)) ||
        d.categoryLabelEn.toLowerCase().includes(q) ||
        d.categoryLabelTe.toLowerCase().includes(q)
      );
    });
  }, [searchText, activeFilter, savedIds]);

  const getDangerBadgeClass = (danger: DangerLevel) => {
    if (danger === 'High') return 'bg-[#DC2626] text-white';
    if (danger === 'Medium') return 'bg-[#F97316] text-white';
    return 'bg-[#16A34A] text-white';
  };

  const getDangerLabel = (danger: DangerLevel) => {
    if (te) {
      if (danger === 'High') return 'అధికం';
      if (danger === 'Medium') return 'మధ్యస్థం';
      return 'తక్కువ';
    }
    return danger;
  };

  const buildWhatsAppVetUrl = (d: DiseaseItem) => {
    const text = te
      ? `నమస్కారం డాక్టర్, KodiMitra వ్యాధి సహాయం:\nఅనుమానిత వ్యాధి: ${d.nameTe}\nప్రమాదం: ${getDangerLabel(d.danger)}\nముఖ్య లక్షణాలు: ${d.mainSymptomTe}`
      : `Namaskaram Doctor, KodiMitra Disease Help:\nPossible issue: ${d.nameEn}\nDanger: ${d.danger}\nMain symptoms: ${d.mainSymptomEn}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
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
            {te ? 'వ్యాధుల గుర్తింపు' : 'Disease Guide'}
          </h1>
        </div>
      </div>

      {/* Section 1: Symptom Checker Card */}
      <section className="rounded-[20px] border border-[#F97316]/30 bg-white p-4 shadow-[0_4px_14px_rgba(249,115,22,0.08)]">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
            {te ? 'ఏ లక్షణం కనిపిస్తోంది?' : 'What symptom do you see?'}
          </h2>
          {selectedSymptoms.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedSymptoms([]);
                setCheckerRan(false);
              }}
              className="rounded-xl bg-[#FFFDF0] px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B4D2E] border border-[#0B4D2E]/15"
            >
              {te ? 'క్లియర్' : 'Clear'}
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {SYMPTOM_CHIPS.map((sym) => {
            const active = selectedSymptoms.includes(sym.id);
            return (
              <button
                key={sym.id}
                type="button"
                onClick={() => toggleSymptom(sym.id)}
                className={`rounded-xl border px-3 py-2 text-center transition-colors ${
                  active
                    ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                    : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                }`}
              >
                <span className="text-[11px] font-extrabold leading-tight">
                  {te ? sym.te : sym.en}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRunChecker}
          className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
        >
          <Activity className="h-4 w-4" />
          <span>{te ? 'వ్యాధి చెక్ చేయి' : 'Check Disease'}</span>
        </button>

        {/* Ranked Symptom Checker Results */}
        {checkerRan && (
          <div className="mt-3 space-y-2 border-t border-[#0B4D2E]/10 pt-3">
            <div className="rounded-xl bg-[#FFF7ED] px-3 py-2 text-[10.5px] font-bold text-[#9A3412] border border-[#F97316]/30">
              <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-[#F97316]" />
              {te
                ? 'ఇది సూచన మాత్రమే — పశువైద్యుడితో నిర్ధారించుకోండి.'
                : 'Guidance only — confirm with a Vet.'}
            </div>

            {checkerResults.length === 0 ? (
              <p className="text-center text-xs font-bold text-[#4B5C50]">
                {te
                  ? 'దగ్గరి మ్యాచ్ దొరకలేదు. వెట్ లేదా 1962 ను సంప్రదించండి.'
                  : 'No close match found. Contact a Vet or 1962.'}
              </p>
            ) : (
              checkerResults.slice(0, 5).map(({ disease, matched, pct }) => (
                <button
                  key={disease.id}
                  type="button"
                  onClick={() => setSelectedDisease(disease)}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#0B4D2E]/12 bg-[#FFFDF0] px-3 py-2.5 text-left active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-[#0B4D2E]">
                      {te ? disease.nameTe : disease.nameEn}
                    </p>
                    <p className="truncate text-[10.5px] font-bold text-[#F97316]">
                      {te
                        ? `${matched}/${selectedSymptoms.length} లక్షణాలు సరిపోలాయి`
                        : `${matched}/${selectedSymptoms.length} symptoms matched`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full bg-[#0B4D2E] px-2 py-0.5 text-[10.5px] font-extrabold text-white">
                      {pct}%
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#0B4D2E]/45" />
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      {/* Section 2: Search + Filter */}
      <div className="space-y-2.5">
        <div className="relative px-0.5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/55" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={te ? 'వ్యాధి వెతకండి' : 'Search disease'}
            className="min-h-[46px] w-full rounded-2xl border border-[#0B4D2E]/15 bg-white pl-10 pr-9 text-sm font-bold text-[#0B4D2E] shadow-xs placeholder:font-semibold placeholder:text-[#4B5C50]/65 focus:border-[#F97316] focus:outline-none"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              aria-label={te ? 'శోధన క్లియర్ చేయండి' : 'Clear search'}
              className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B4D2E]/10 text-[#0B4D2E]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTER_CHIPS.map((chip) => {
            const active = activeFilter === chip.key;
            const isSavedChip = chip.key === 'saved';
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
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold leading-tight">
                  {isSavedChip && (
                    <Bookmark className="h-3 w-3" fill={active ? '#F97316' : 'none'} />
                  )}
                  {te ? chip.te : chip.en}
                  {isSavedChip && savedIds.length > 0 ? ` (${savedIds.length})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Disease Cards List */}
      <div className="space-y-2.5">
        {filteredDiseases.length === 0 ? (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
            <Bookmark className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {activeFilter === 'saved'
                ? te
                  ? 'ఇంకా ఏ వ్యాధిని సేవ్ చేయలేదు'
                  : 'No saved diseases yet'
                : te
                  ? 'సరైన వ్యాధి కనుగొనబడలేదు'
                  : 'No matching diseases found'}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
              {activeFilter === 'saved'
                ? te
                  ? 'బుక్‌మార్క్ నొక్కి సేవ్ చేయండి.'
                  : 'Tap the bookmark icon to save diseases.'
                : te
                  ? 'వేరే పేరు లేదా లక్షణంతో వెతకండి.'
                  : 'Try another disease name or symptom.'}
            </p>
          </div>
        ) : (
          filteredDiseases.map((d) => {
            const Icon = d.icon;
            const isSaved = savedIds.includes(d.id);
            const iconWrapClass =
              d.danger === 'High'
                ? 'bg-[#FEF2F2] text-[#DC2626]'
                : d.danger === 'Medium'
                  ? 'bg-[#FFF7ED] text-[#F97316]'
                  : 'bg-[#ECFDF3] text-[#16A34A]';

            return (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-[18px] border border-[#0B4D2E]/10 bg-white p-3 shadow-[0_3px_10px_rgba(11,77,46,0.06)]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedDisease(d)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[0.99]"
                >
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${iconWrapClass}`}
                  >
                    <Icon className="h-6 w-6" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${getDangerBadgeClass(
                          d.danger
                        )}`}
                      >
                        {getDangerLabel(d.danger)}
                      </span>
                      <span className="rounded-full bg-[#FFFDF0] px-2 py-0.5 text-[9.5px] font-bold text-[#0B4D2E] border border-[#0B4D2E]/12">
                        {te ? d.categoryLabelTe : d.categoryLabelEn}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[14px] font-extrabold leading-tight text-[#0B4D2E]">
                      {te ? d.nameTe : d.nameEn}
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] font-semibold text-[#4B5C50]">
                      {te ? d.mainSymptomTe : d.mainSymptomEn}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(d.id)}
                    aria-label={
                      isSaved
                        ? te
                          ? 'సేవ్ నుండి తీసివేయండి'
                          : 'Remove saved disease'
                        : te
                          ? 'వ్యాధి సేవ్ చేయండి'
                          : 'Save disease'
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                      isSaved
                        ? 'border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                        : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]/50'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={isSaved ? '#F97316' : 'none'} />
                  </button>
                  <ChevronRight className="h-4 w-4 text-[#0B4D2E]/40" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Disease Detail Bottom Sheet / Modal */}
      {selectedDisease && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setSelectedDisease(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-[#FFFDF0] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-[#0B4D2E]/10 pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${getDangerBadgeClass(
                      selectedDisease.danger
                    )}`}
                  >
                    {te
                      ? `${getDangerLabel(selectedDisease.danger)} ప్రమాదం`
                      : `${selectedDisease.danger} Danger`}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0B4D2E] border border-[#0B4D2E]/15">
                    {te ? selectedDisease.categoryLabelTe : selectedDisease.categoryLabelEn}
                  </span>
                </div>
                <h2 className="mt-1.5 text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
                  {te ? selectedDisease.nameTe : selectedDisease.nameEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDisease(null)}
                aria-label={te ? 'మూసివేయి' : 'Close detail'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0B4D2E] shadow-xs"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              {/* Cause */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F97316]">
                  {te ? 'కారణం' : 'Cause'}
                </p>
                <p className="mt-1 text-[11.5px] font-bold text-[#0B4D2E]">
                  {te ? selectedDisease.causeTe : selectedDisease.causeEn}
                </p>
              </div>

              {/* Symptoms */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="mb-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'లక్షణాలు' : 'Symptoms'}
                </p>
                <ul className="space-y-1.5 text-[11.5px]">
                  {(te ? selectedDisease.symptomsTe : selectedDisease.symptomsEn).map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" />
                      <p className="font-bold text-[#0B4D2E]">{s}</p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Age & Spread */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                  <p className="text-[11px] font-extrabold text-[#0B4D2E]">
                    {te ? 'ఏ వయసు కోళ్లకు' : 'Which Age Birds'}
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-[#0B4D2E]">
                    {te ? selectedDisease.ageGroupTe : selectedDisease.ageGroupEn}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                  <p className="text-[11px] font-extrabold text-[#0B4D2E]">
                    {te ? 'ఎలా వ్యాపిస్తుంది' : 'How It Spreads'}
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-[#0B4D2E]">
                    {te ? selectedDisease.spreadTe : selectedDisease.spreadEn}
                  </p>
                </div>
              </div>

              {/* First Action */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="mb-2 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వెంటనే ఏం చేయాలి' : 'First Action'}
                </p>
                <ol className="space-y-1.5 text-[11.5px]">
                  {(te ? selectedDisease.firstActionTe : selectedDisease.firstActionEn).map(
                    (step, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[10px] font-extrabold text-white">
                          {idx + 1}
                        </span>
                        <p className="font-bold text-[#0B4D2E]">{step}</p>
                      </li>
                    )
                  )}
                </ol>
              </div>

              {/* Treatment Guidance + Links */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'చికిత్స సమాచారం' : 'Treatment Guidance'}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#0B4D2E]">
                  {te ? selectedDisease.treatmentTe : selectedDisease.treatmentEn}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDisease(null);
                      if (onOpenMedicineGuide) onOpenMedicineGuide();
                      else
                        showToast(
                          te ? 'మందుల సమాచారం తెరవండి' : 'Open Medicine Guide module'
                        );
                    }}
                    className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-[10.5px] font-extrabold text-[#0B4D2E]"
                  >
                    <Pill className="h-3.5 w-3.5 text-[#F97316]" />
                    <span>{te ? 'మందుల సమాచారం' : 'Medicine Guide'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDisease(null);
                      if (onOpenHomeRemedies) onOpenHomeRemedies();
                      else
                        showToast(
                          te ? 'ఇంటి చిట్కాలు తెరవండి' : 'Open Home Remedies module'
                        );
                    }}
                    className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#16A34A]/30 bg-[#ECFDF3] px-2 text-[10.5px] font-extrabold text-[#0B4D2E]"
                  >
                    <Leaf className="h-3.5 w-3.5 text-[#16A34A]" />
                    <span>{te ? 'ఇంటి చిట్కాలు' : 'Home Remedies'}</span>
                  </button>
                </div>
              </div>

              {/* Prevention + Vaccination Link */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  <span>{te ? 'నివారణ' : 'Prevention'}</span>
                </div>
                <p className="mt-1 text-[11.5px] font-semibold text-[#0B4D2E]">
                  {te ? selectedDisease.preventionTe : selectedDisease.preventionEn}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDisease(null);
                    if (onOpenVaccination) onOpenVaccination();
                    else
                      showToast(
                        te ? 'టీకాల షెడ్యూల్ తెరవండి' : 'Open Vaccination module'
                      );
                  }}
                  className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0B4D2E]/10 px-3 text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  <Syringe className="h-3.5 w-3.5 text-[#0B4D2E]" />
                  <span>
                    {selectedDisease.hasVaccine
                      ? te
                        ? 'టీకాల షెడ్యూల్ చూడండి'
                        : 'View Vaccination Schedule'
                      : te
                        ? 'టీకాలు చెక్ చేయండి'
                        : 'Check Vaccination Schedule'}
                  </span>
                </button>
              </div>

              {/* Urgent Vet Red Warning Box */}
              <div className="rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] p-3">
                <div className="flex items-start gap-2">
                  <HeartPulse className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                  <div>
                    <p className="text-[12px] font-extrabold text-[#991B1B]">
                      {te
                        ? 'వెంటనే వెట్‌కు ఎప్పుడు కాల్ చేయాలి'
                        : 'When to Call Vet Urgently'}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#7F1D1D]">
                      {te ? selectedDisease.urgentVetTe : selectedDisease.urgentVetEn}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleScannerClick}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
                >
                  <Camera className="h-4 w-4" />
                  <span>
                    {te ? 'AI స్కానర్‌తో ఫోటో తనిఖీ' : 'Check Photo with AI Scanner'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="tel:1962"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{te ? 'వెట్‌కు కాల్' : 'Call Vet'}</span>
                  </a>
                  <a
                    href={buildWhatsAppVetUrl(selectedDisease)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{te ? 'వాట్సాప్ వెట్' : 'WhatsApp Vet'}</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSave(selectedDisease.id)}
                  className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border text-xs font-extrabold active:scale-[0.98] ${
                    savedIds.includes(selectedDisease.id)
                      ? 'border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                      : 'border-[#0B4D2E]/20 bg-white text-[#0B4D2E]'
                  }`}
                >
                  <Bookmark
                    className="h-4 w-4"
                    fill={savedIds.includes(selectedDisease.id) ? '#F97316' : 'none'}
                  />
                  <span>
                    {savedIds.includes(selectedDisease.id)
                      ? te
                        ? 'సేవ్ అయింది'
                        : 'Saved'
                      : te
                        ? 'వ్యాధి సేవ్ చేయి'
                        : 'Save Disease'}
                  </span>
                </button>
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
