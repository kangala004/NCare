import type {
  AIScanResultData,
  BreedKey,
  EggBreakdown,
  EggTypeKey,
  NCareStore,
  RiskLevel,
  ScanType,
} from '../types';
import { addDaysISO, getTodayISO } from '../utils/storage';

export const NCARE_STORAGE_KEY = 'ncare_app_data_v2';

export const ASSETS = {
  hero: '/src/assets/images/hero_naatu_kollu_1797845688551.jpg',
  chickCare: '/src/assets/images/chick_brooding_care_1797845691613.jpg',
  feedGrains: '/src/assets/images/country_feed_grains_1797845691578.jpg',
  rooster: '/src/assets/images/healthy_rooster_portrait_1797845693171.jpg',
  farmerAvatar: '/src/assets/images/farmer_avatar_ts_1797847424728.jpg',
  farmEggsHarvest: '/src/assets/images/farm_eggs_harvest_1797847423800.jpg',
  henEyeCloseup: '/src/assets/images/hen_eye_closeup_1797847425313.jpg',
  breedAseel: '/src/assets/images/breed_aseel_1797850832193.jpg',
  breedKadaknath: '/src/assets/images/breed_kadaknath_1797850833368.jpg',
  breedSonali: '/src/assets/images/breed_sonali_1797850831860.jpg',
  breedNaatuHen: '/src/assets/images/breed_naatu_hen_1797850833544.jpg',
  breedChicks: '/src/assets/images/breed_chicks_1797850833044.jpg',
  droppingsScan: '/src/assets/images/droppings_scan_clean_1797850857901.jpg',
  watermark: '/assets/naatu-kodi-watermark.png',
  logo: '/assets/aistudio/Meta_AI_ncare_logo_transparent_20261221_174458_9ea29fca.png',
  logoEmblem: '/assets/ncare-emblem.png',
};

export const NAV_ICONS = {
  home: '/assets/nav/nav-home.png',
  batch: '/assets/nav/nav-batch.png',
  aiDoctor: '/assets/nav/nav-ai-doctor.png',
  eggs: '/assets/nav/nav-eggs.png',
  money: '/assets/nav/nav-money.png',
  market: '/assets/nav/nav-market.png',
  settings: '/assets/nav/nav-settings.png',
  profile: '/assets/nav/nav-profile.png',
};

export const SPLASH_ASSETS = {
  splashFull: '/assets/aistudio/Meta_AI_937289108_2204061713530408_245706604208730027_n_20261225_134835_874c38b6.webp',
  yardBg: '/assets/splash/splash-yard-bg.jpg',
  roosterWalk: '/assets/splash/rooster-walk.png',
  roosterPeck: '/assets/splash/rooster-peck.png',
  henWalk: '/assets/splash/hen-walk.png',
  henPeck: '/assets/splash/hen-peck.png',
};

export const BREED_LABELS: Record<BreedKey, { te: string; en: string; emoji: string }> = {
  aseel: { te: 'అసీల్', en: 'Aseel', emoji: '🐓' },
  kadaknath: { te: 'కడక్‌నాథ్', en: 'Kadaknath', emoji: '🖤' },
  sonali: { te: 'సోనాలి', en: 'Sonali', emoji: '🐔' },
  local: { te: 'లోకల్ (నాటు కోడి)', en: 'Local Naatu Kodi', emoji: '🐓' },
  'naatu-hen': { te: 'నాటు కోడి పెట్ట', en: 'Naatu Hen', emoji: '🐔' },
  chicks: { te: 'కోడిపిల్లలు', en: 'Chicks', emoji: '🐥' },
};

export const BREED_IMAGES: Record<BreedKey, string> = {
  aseel: ASSETS.breedAseel,
  kadaknath: ASSETS.breedKadaknath,
  sonali: ASSETS.breedSonali,
  local: ASSETS.rooster,
  'naatu-hen': ASSETS.breedNaatuHen,
  chicks: ASSETS.breedChicks,
};

export const BREED_OPTIONS: Array<{
  key: BreedKey;
  te: string;
  en: string;
  image: string;
  emoji: string;
}> = [
  { key: 'aseel', te: 'అసీల్', en: 'Aseel', image: ASSETS.breedAseel, emoji: '🐓' },
  { key: 'kadaknath', te: 'కడక్‌నాథ్', en: 'Kadaknath', image: ASSETS.breedKadaknath, emoji: '🖤' },
  { key: 'sonali', te: 'సోనాలి', en: 'Sonali', image: ASSETS.breedSonali, emoji: '🐔' },
  { key: 'local', te: 'లోకల్ (నాటు కోడి)', en: 'Local Naatu Kodi', image: ASSETS.rooster, emoji: '🐓' },
  { key: 'naatu-hen', te: 'నాటు కోడి పెట్ట', en: 'Naatu Hen', image: ASSETS.breedNaatuHen, emoji: '🐔' },
  { key: 'chicks', te: 'కోడిపిల్లలు', en: 'Chicks', image: ASSETS.breedChicks, emoji: '🐥' },
];

export const EGG_TYPES: Array<{
  key: EggTypeKey;
  te: string;
  shortTe: string;
  en: string;
  emoji: string;
  color: string;
  bgSoft: string;
  image: string;
}> = [
  {
    key: 'naatu',
    te: 'నాటు కోడి గుడ్లు',
    shortTe: 'నాటు',
    en: 'Naatu Kodi Eggs',
    emoji: '🥚',
    color: '#14532D',
    bgSoft: '#DCFCE7',
    image: ASSETS.rooster,
  },
  {
    key: 'kadaknath',
    te: 'కడక్‌నాథ్ కోడి గుడ్లు',
    shortTe: 'కడక్‌నాథ్',
    en: 'Kadaknath Eggs',
    emoji: '🖤',
    color: '#7C2D12',
    bgSoft: '#FFEDD5',
    image: ASSETS.breedKadaknath,
  },
  {
    key: 'other',
    te: 'ఇతరులు',
    shortTe: 'ఇతరులు',
    en: 'Other Eggs',
    emoji: '🪺',
    color: '#92400E',
    bgSoft: '#FEF3C7',
    image: ASSETS.farmEggsHarvest,
  },
];

export function splitEggTotal(total: number): EggBreakdown {
  const safe = Math.max(0, Math.round(total));
  const naatu = Math.round(safe * 0.6);
  const kadaknath = Math.round(safe * 0.28);
  const other = Math.max(0, safe - naatu - kadaknath);
  return { naatu, kadaknath, other };
}

export interface VaccinePlanItem {
  day: number;
  nameTe: string;
  nameEn: string;
  methodTe: string;
  methodEn: string;
}

export const NCARE_VACCINE_PLAN: VaccinePlanItem[] = [
  { day: 1, nameTe: 'మారెక్స్ వ్యాక్సిన్', nameEn: "Marek's Disease", methodTe: 'చర్మం కింద ఇంజెక్షన్', methodEn: 'Injection' },
  { day: 7, nameTe: 'రాణికెట్ (F1 / లసోటా)', nameEn: 'Ranikhet / RD (F1)', methodTe: 'కన్ను చుక్క', methodEn: 'Eye drop' },
  { day: 14, nameTe: 'గంబోరో (IBD)', nameEn: 'Gumboro (IBD)', methodTe: 'కన్ను చుక్క / నీటిలో', methodEn: 'Eye drop / Water' },
  { day: 21, nameTe: 'గంబోరో బూస్టర్', nameEn: 'Gumboro Booster', methodTe: 'తాగే నీటిలో', methodEn: 'Drinking water' },
  { day: 28, nameTe: 'రాణికెట్ బూస్టర్ (లసోటా)', nameEn: 'Ranikhet Booster', methodTe: 'తాగే నీటిలో', methodEn: 'Drinking water' },
  { day: 42, nameTe: 'కోడి అమ్మవారు', nameEn: 'Fowl Pox', methodTe: 'రెక్క చర్మంలో', methodEn: 'Wing-web' },
  { day: 56, nameTe: 'రాణికెట్ R2B', nameEn: 'Ranikhet R2B', methodTe: 'ఇంజెక్షన్', methodEn: 'Injection' },
  { day: 84, nameTe: 'నట్టల నివారణ + RD బూస్టర్', nameEn: 'Deworming & RD Booster', methodTe: 'డాక్టర్ సలహాతో', methodEn: 'Vet guided' },
];

export interface OfflineSymptomItem {
  id: string;
  labelTe: string;
  labelEn: string;
}

export const OFFLINE_SYMPTOMS: OfflineSymptomItem[] = [
  { id: 'nasal', labelTe: 'ముక్కు కారడం', labelEn: 'Runny nose' },
  { id: 'green-stool', labelTe: 'పచ్చి రెట్ట', labelEn: 'Green droppings' },
  { id: 'blood-stool', labelTe: 'రక్తం రెట్ట', labelEn: 'Bloody droppings' },
  { id: 'limping', labelTe: 'కుంటడం', labelEn: 'Limping' },
  { id: 'no-appetite', labelTe: 'తినకపోవడం', labelEn: 'Not eating' },
  { id: 'eye-swelling', labelTe: 'కన్ను వాపు', labelEn: 'Swollen eye' },
  { id: 'droopy-head', labelTe: 'తల వాలిపోవడం', labelEn: 'Droopy head / neck' },
];

export interface OfflineRuleResult extends AIScanResultData {
  key: string;
}

export function diagnoseOfflineSymptoms(selectedIds: string[]): OfflineRuleResult {
  const has = (id: string) => selectedIds.includes(id);

  if (has('blood-stool')) {
    return {
      key: 'coccidiosis',
      diseaseNameTe: 'కాక్సిడియోసిస్ (రక్త విరేచనాలు)',
      diseaseNameEn: 'Coccidiosis',
      riskLevel: 'high',
      symptomsSeen: [
        'రెట్టలో రక్తం లేదా ముదురు గోధుమ రంగు కనిపించడం',
        'కోళ్లు తినకుండా మూలన కూర్చోవడం',
        'తడి వరిపొట్టు వల్ల వ్యాప్తి వేగంగా పెరుగుతుంది',
      ],
      immediateSteps: [
        'జబ్బు కోళ్లను వెంటనే వేరుగా ఉంచండి.',
        'తడిగా ఉన్న వరిపొట్టును తీసేసి పొడి పొట్టు వేయండి.',
        'నీటి పాత్రలు, దాణా పాత్రలు శుభ్రంగా కడగండి.',
        'వెంటనే పశు వైద్యుడిని సంప్రదించి సరైన చికిత్స తీసుకోండి.',
      ],
      isolateBird: true,
    };
  }

  if (has('green-stool') || has('droopy-head')) {
    return {
      key: 'ranikhet',
      diseaseNameTe: 'రాణికెట్ వ్యాధి (కొక్కెర)',
      diseaseNameEn: 'Ranikhet',
      riskLevel: 'high',
      symptomsSeen: [
        'పచ్చని లేదా నీళ్లలాంటి రెట్ట వేయడం',
        'తల వాలిపోవడం లేదా మెడ తిరగడం',
        'కోడి బలహీనంగా ఉండి దాణా తినకపోవడం',
      ],
      immediateSteps: [
        'జబ్బు కోడిని ఆరోగ్యకరమైన కోళ్ల నుండి వెంటనే దూరంగా ఉంచండి.',
        'షెడ్ చుట్టూ సున్నం చల్లి, శుభ్రత పాటించండి.',
        'మంచి తాగునీరు అందుబాటులో ఉంచి ఒత్తిడి తగ్గించండి.',
        'తక్షణమే పశు వైద్యుడికి (1962) సమాచారం ఇవ్వండి.',
      ],
      isolateBird: true,
    };
  }

  if (has('nasal') && has('eye-swelling')) {
    return {
      key: 'coryza',
      diseaseNameTe: 'కొరైజా (జలుబు / కన్ను వాపు)',
      diseaseNameEn: 'Coryza',
      riskLevel: 'medium',
      symptomsSeen: [
        'ముక్కు నుండి చిక్కని నీరు లేదా దుర్వాసన',
        'కళ్లు వాచి మూసుకుపోవడం',
        'శ్వాస తీసుకోవడంలో ఇబ్బంది పడటం',
      ],
      immediateSteps: [
        'ప్రభావిత కోళ్లను వేరు చేయండి.',
        'రాత్రిపూట చలిగాలి తగలకుండా షెడ్‌కు పరదాలు కట్టండి.',
        'శుభ్రమైన తడి గుడ్డతో ముక్కు, కళ్ల దగ్గర సున్నితంగా తుడవండి.',
        'పశు వైద్యుడిని సంప్రదించండి.',
      ],
      isolateBird: true,
    };
  }

  if (has('eye-swelling')) {
    return {
      key: 'fowl-pox',
      diseaseNameTe: 'కోడి అమ్మవారు అనుమానం',
      diseaseNameEn: 'Fowl Pox',
      riskLevel: 'medium',
      symptomsSeen: [
        'కన్ను చుట్టూ లేదా జట్టుపై వాపు / పొక్కులు',
        'ఆహారం సరిగ్గా తినలేకపోవడం',
        'దోమల వల్ల ఇతర కోళ్లకు కూడా వ్యాపించే అవకాశం',
      ],
      immediateSteps: [
        'జబ్బు ఉన్న కోడిని వేరు ఉంచండి.',
        'షెడ్‌లో దోమలు రాకుండా జాగ్రత్తలు తీసుకోండి.',
        'మృదువైన దాణా మరియు శుభ్రమైన తాగునీరు ఇవ్వండి.',
        'మిగిలిన కోళ్ల వ్యాక్సినేషన్ కోసం వైద్యుడిని కలవండి.',
      ],
      isolateBird: true,
    };
  }

  if (has('limping')) {
    return {
      key: 'mareks-worms',
      diseaseNameTe: 'కాళ్ల బలహీనత / పురుగుల అనుమానం',
      diseaseNameEn: 'Worms / Joint Issue',
      riskLevel: 'medium',
      symptomsSeen: [
        'నడిచేటప్పుడు కుంటడం లేదా కాళ్లు వాపు',
        'తినడం తగ్గి బరువు పెరగకపోవడం',
        'బయట తడి నేలపై ఎక్కువ తిరగడం వల్ల నొప్పి',
      ],
      immediateSteps: [
        'కోడికి పొడి, మెత్తని చోట విశ్రాంతి ఇవ్వండి.',
        'దాణా, నీరు దగ్గర్లోనే అందేలా పెట్టండి.',
        'షెడ్‌లో తడి లేకుండా పొడిగా ఉంచండి.',
        'రెండు రోజుల్లో తగ్గకపోతే వెటర్నరీ డాక్టర్‌ను చూపండి.',
      ],
      isolateBird: true,
    };
  }

  if (has('no-appetite')) {
    return {
      key: 'gumboro-worms',
      diseaseNameTe: 'నులిపురుగులు / గంబోరో అనుమానం',
      diseaseNameEn: 'Worms / Gumboro',
      riskLevel: 'medium',
      symptomsSeen: [
        'దాణా తినకుండా నీరసంగా ఉండటం',
        'ఈకలు ముడతలు పడినట్లు కనిపించడం',
        'పెరుగుదల మందగించడం',
      ],
      immediateSteps: [
        'బలహీనమైన కోళ్లను ప్రత్యేకంగా గమనించండి.',
        'శుభ్రమైన నీటిలో కొద్దిగా బెల్లం లేదా ఓఆర్‌ఎస్ (ORS) ఇవ్వండి.',
        'వ్యాక్సిన్ షెడ్యూల్ మరియు నట్టల నివారణ తేదీని తనిఖీ చేయండి.',
        'వెటర్నరీ డాక్టర్ సలహా తీసుకోండి.',
      ],
      isolateBird: false,
    };
  }

  return {
    key: 'general',
    diseaseNameTe: 'సాధారణ జలుబు / పర్యవేక్షణ అవసరం',
    diseaseNameEn: 'Coryza / General Check',
    riskLevel: 'low',
    symptomsSeen: [
      'చిన్నపాటి అసౌకర్యం కనిపిస్తోంది',
      'దాణా మరియు నీరు తాగే అలవాటును గమనించండి',
      'మరిన్ని లక్షణాలు కనిపిస్తే వెంటనే చెక్ చేయండి',
    ],
    immediateSteps: [
      'రోజూ శుభ్రమైన తాగునీరు మార్చండి.',
      'షెడ్‌లో మంచి గాలి వెలుతురు ఉండేలా చూడండి.',
      'లక్షణాలు పెరిగితే వెంటనే పశు వైద్యుడిని కలవండి.',
    ],
    isolateBird: false,
  };
}

export function getDemoScanResult(scanType: ScanType): AIScanResultData {
  if (scanType === 'droppings') {
    return {
      diseaseNameTe: 'కాక్సిడియోసిస్ (రక్త విరేచనాలు)',
      diseaseNameEn: 'Coccidiosis',
      riskLevel: 'high',
      symptomsSeen: [
        'రెట్టలో తేమ ఎక్కువగా, ఎరుపు/గోధుమ ఛాయ కనిపించింది',
        'పేగులో ఇన్ఫెక్షన్ ఉండే అవకాశం ఉంది',
        'తడి వరిపొట్టు వల్ల వ్యాధి పెరిగే ప్రమాదం',
      ],
      immediateSteps: [
        'ఇలాంటి రెట్ట వేసే కోళ్లను వెంటనే వేరు చేయండి.',
        'షెడ్‌లోని తడి వరిపొట్టును తీసేసి పొడి పొట్టు వేయండి.',
        'తాగునీటి పాత్రలను రోజుకు రెండుసార్లు కడగండి.',
        'వెంటనే పశు వైద్యుడిని కలవండి (1962).',
      ],
      isolateBird: true,
      isDemo: true,
    };
  }

  if (scanType === 'eye-nose') {
    return {
      diseaseNameTe: 'కొరైజా (జలుబు / కన్ను వాపు)',
      diseaseNameEn: 'Coryza',
      riskLevel: 'medium',
      symptomsSeen: [
        'కన్ను చుట్టూ కొద్దిగా వాపు కనిపిస్తోంది',
        'ముక్కు దగ్గర తేమ లేదా జలుబు సూచనలు',
        'కోడి ఆహారం తీసుకునే వేగం తగ్గవచ్చు',
      ],
      immediateSteps: [
        'జబ్బు కోడిని ఆరోగ్యకరమైన కోళ్ల నుండి వేరు ఉంచండి.',
        'చల్లని గాలి తగలకుండా రాత్రిపూట షెడ్ మూసి ఉంచండి.',
        'గోరువెచ్చని శుభ్రమైన నీటితో కన్ను/ముక్కు శుభ్రం చేయండి.',
        'ఖచ్చితమైన చికిత్స కోసం వెటర్నరీ డాక్టర్‌ను కలవండి.',
      ],
      isolateBird: true,
      isDemo: true,
    };
  }

  return {
    diseaseNameTe: 'ఆరోగ్యంగా ఉంది',
    diseaseNameEn: 'Healthy',
    riskLevel: 'low',
    symptomsSeen: [
      'జట్టు ఎరుపుగా, చురుకుగా కనిపిస్తోంది',
      'ఈకలు శుభ్రంగా, మెరుస్తూ ఉన్నాయి',
      'కళ్లు స్పష్టంగా ఉండి వాపు లేదు',
    ],
    immediateSteps: [
      'రోజూ శుభ్రమైన నీరు మరియు సమతుల్య దాణా ఇవ్వండి.',
      'వ్యాక్సిన్ షెడ్యూల్ తేదీలను సమయానికి పాటించండి.',
      'షెడ్ శుభ్రంగా, పొడిగా ఉంచండి.',
    ],
    isolateBird: false,
    isDemo: true,
  };
}

export function getRiskMeta(risk: RiskLevel): {
  labelTe: string;
  labelEn: string;
  bg: string;
  text: string;
  border: string;
} {
  if (risk === 'high') {
    return {
      labelTe: 'ఎక్కువ',
      labelEn: 'High',
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#B91C1C]',
      border: 'border-[#FCA5A5]',
    };
  }
  if (risk === 'medium') {
    return {
      labelTe: 'మధ్యస్థం',
      labelEn: 'Medium',
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#B45309]',
      border: 'border-[#FCD34D]',
    };
  }
  return {
    labelTe: 'తక్కువ',
    labelEn: 'Low',
    bg: 'bg-[#E8F5E9]',
    text: 'text-[#1B5E20]',
    border: 'border-[#A5D6A7]',
  };
}

export function getBatchAgeDays(startDateISO: string): number {
  const today = new Date(`${getTodayISO()}T00:00:00`).getTime();
  const start = new Date(`${startDateISO}T00:00:00`).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((today - start) / (1000 * 60 * 60 * 24)));
}

export function getDailyFeedKgForBatch(aliveCount: number, ageDays: number): number {
  const weeks = ageDays / 7;
  // Village country-chicken practical daily intake (grams/bird)
  const grams = weeks <= 4 ? 32 : weeks <= 12 ? 95 : 115;
  return (aliveCount * grams) / 1000;
}

export function createInitialNCareStore(): NCareStore {
  const today = getTodayISO();
  const currentMonthPrefix = today.slice(0, 7); // YYYY-MM
  const dayOfMonth = Math.max(1, Number(today.slice(8, 10)) || 1);
  const safeMonthDate = (daysAgo: number) =>
    `${currentMonthPrefix}-${String(Math.max(1, dayOfMonth - daysAgo)).padStart(2, '0')}`;

  // 3 batches matching reference image (Total alive = 248 birds: 120 + 80 + 48)
  const batchAStart = addDaysISO(today, -112); // 16 weeks exact
  const batchBStart = addDaysISO(today, -70);  // 10 weeks exact
  const batchCStart = addDaysISO(today, -22);  // ~4 wks (ceil 22/7 = 4), Day 28 Ranikhet in EXACTLY 5 days

  // Seed egg records matching reference: today=36, yesterday=34, day before=38, month total=782
  const eggRecords: Record<string, number> = {};
  const recentPattern = [40, 40, 30, 40, 38, 34, 36]; // oldest -> today
  let seededSum = 0;

  if (dayOfMonth >= 7) {
    for (let i = 0; i < 7; i++) {
      const daysAgo = 6 - i;
      const iso = `${currentMonthPrefix}-${String(dayOfMonth - daysAgo).padStart(2, '0')}`;
      eggRecords[iso] = recentPattern[i];
      seededSum += recentPattern[i];
    }
    const earlierDays = dayOfMonth - 7;
    if (earlierDays > 0) {
      const remaining = Math.max(0, 782 - seededSum);
      const base = Math.floor(remaining / earlierDays);
      let rem = remaining - base * earlierDays;
      for (let d = 1; d <= earlierDays; d++) {
        const val = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;
        eggRecords[`${currentMonthPrefix}-${String(d).padStart(2, '0')}`] = val;
      }
    }
  } else {
    // Early in month fallback: keep exact recent values
    for (let i = 0; i < 7; i++) {
      const iso = addDaysISO(today, -(6 - i));
      eggRecords[iso] = recentPattern[i];
    }
  }

  const eggBreakdowns: Record<string, EggBreakdown> = {};
  Object.entries(eggRecords).forEach(([iso, total]) => {
    eggBreakdowns[iso] = splitEggTotal(total);
  });

  return {
    batches: [
      {
        id: 'batch-a-aseel',
        name: 'బ్యాచ్ A',
        breed: 'aseel',
        startDate: batchAStart,
        initialCount: 130,
        aliveCount: 120,
        pricePerBird: 350,
        deathLogs: [
          { id: 'da1', date: addDaysISO(today, -64), count: 4, reason: 'చలిగాలి' },
          { id: 'da2', date: addDaysISO(today, -28), count: 6, reason: 'బలహీనత' },
        ],
        weightLogs: [
          { id: 'wa1', week: 2, date: addDaysISO(batchAStart, 14), avgGrams: 165 },
          { id: 'wa2', week: 4, date: addDaysISO(batchAStart, 28), avgGrams: 410 },
          { id: 'wa3', week: 8, date: addDaysISO(batchAStart, 56), avgGrams: 890 },
          { id: 'wa4', week: 12, date: addDaysISO(batchAStart, 84), avgGrams: 1340 },
          { id: 'wa5', week: 16, date: addDaysISO(batchAStart, 112), avgGrams: 1750 },
        ],
        completedVaccines: [1, 7, 14, 21, 28, 42, 56, 84],
      },
      {
        id: 'batch-b-kadaknath',
        name: 'బ్యాచ్ B',
        breed: 'kadaknath',
        startDate: batchBStart,
        initialCount: 91,
        aliveCount: 80,
        pricePerBird: 320,
        deathLogs: [
          { id: 'db1', date: addDaysISO(today, -39), count: 6, reason: 'వర్షం/తడి' },
          { id: 'db2', date: addDaysISO(today, -14), count: 5, reason: 'బలహీనత' },
        ],
        weightLogs: [
          { id: 'wb1', week: 2, date: addDaysISO(batchBStart, 14), avgGrams: 145 },
          { id: 'wb2', week: 4, date: addDaysISO(batchBStart, 28), avgGrams: 350 },
          { id: 'wb3', week: 6, date: addDaysISO(batchBStart, 42), avgGrams: 590 },
          { id: 'wb4', week: 8, date: addDaysISO(batchBStart, 56), avgGrams: 840 },
          { id: 'wb5', week: 10, date: addDaysISO(batchBStart, 70), avgGrams: 1080 },
        ],
        completedVaccines: [1, 7, 14, 21, 28, 42, 56],
      },
      {
        id: 'batch-c-local',
        name: 'బ్యాచ్ C',
        breed: 'local',
        startDate: batchCStart,
        initialCount: 50,
        aliveCount: 48,
        pricePerBird: 280,
        deathLogs: [
          { id: 'dc1', date: addDaysISO(today, -10), count: 2, reason: 'చలిగాలి' },
        ],
        weightLogs: [
          { id: 'wc1', week: 1, date: addDaysISO(batchCStart, 7), avgGrams: 68 },
          { id: 'wc2', week: 2, date: addDaysISO(batchCStart, 14), avgGrams: 155 },
          { id: 'wc3', week: 3, date: addDaysISO(batchCStart, 21), avgGrams: 270 },
        ],
        // Day 28 (రాణికెట్ బూస్టర్) is due in EXACTLY 5 days
        completedVaccines: [1, 7, 14, 21],
      },
    ],
    eggRecords,
    eggBreakdowns,
    incubatorRecords: [
      {
        id: 'inc-1',
        startDate: addDaysISO(today, -24),
        eggType: 'naatu',
        eggsPlaced: 100,
        hatchedCount: 82,
        notHatchedCount: 18,
        note: 'మొదటి బ్యాచ్ (21 రోజులు)',
      },
      {
        id: 'inc-2',
        startDate: addDaysISO(today, -21),
        eggType: 'kadaknath',
        eggsPlaced: 50,
        hatchedCount: 38,
        notHatchedCount: 12,
        note: 'కడక్‌నాథ్ హ్యాచింగ్',
      },
    ],
    // Exact monthly totals matching reference Phone 8: Income ₹18,400, Expense ₹9,750, Profit ₹8,650
    moneyEntries: [
      {
        id: 'm1',
        date: safeMonthDate(0),
        type: 'income',
        category: 'egg-sale',
        amount: 2400,
        note: 'వరంగల్ మార్కెట్ గుడ్లు',
      },
      {
        id: 'm2',
        date: safeMonthDate(1),
        type: 'expense',
        category: 'feed',
        amount: 1200,
        note: 'మొక్కజొన్న & దాణా',
      },
      {
        id: 'm3',
        date: safeMonthDate(3),
        type: 'income',
        category: 'bird-sale',
        amount: 5600,
        note: 'నాటు కోళ్ల అమ్మకం',
      },
      {
        id: 'm4',
        date: safeMonthDate(5),
        type: 'expense',
        category: 'vaccine',
        amount: 450,
        note: 'టీకా & మందులు',
      },
      {
        id: 'm5',
        date: safeMonthDate(8),
        type: 'income',
        category: 'bird-sale',
        amount: 10400,
        note: 'బ్యాచ్ హోల్‌సేల్ అమ్మకం',
      },
      {
        id: 'm6',
        date: safeMonthDate(10),
        type: 'expense',
        category: 'feed',
        amount: 8100,
        note: 'నెలవారీ దాణా బస్తాలు',
      },
    ],
    scanHistory: [
      {
        id: 'hist-1',
        date: safeMonthDate(2),
        scanType: 'eye-nose',
        photoDataUrl: ASSETS.henEyeCloseup,
        result: {
          diseaseNameTe: 'ఆరోగ్యంగా ఉంది',
          diseaseNameEn: 'Healthy',
          riskLevel: 'low',
          symptomsSeen: [
            'జట్టు ఎరుపుగా, చురుకుగా ఉంది',
            'కళ్లు స్పష్టంగా ఉండి వాపు లేదా నీరు లేదు',
            'ఈకలు శుభ్రంగా మెరుస్తున్నాయి',
          ],
          immediateSteps: [
            'ఇదే విధంగా శుభ్రమైన నీరు, దాణా కొనసాగించండి.',
            'వ్యాక్సిన్ తేదీలను సమయానికి పాటించండి.',
          ],
          isolateBird: false,
          isDemo: true,
        },
      },
    ],
    dailyTasks: {
      date: today,
      feedDone: false,
      waterDone: false,
      eggsDone: true,
    },
    settings: {
      language: 'te',
      feedPricePerKg: 38,
      eggPriceEach: 8,
    },
  };
}
