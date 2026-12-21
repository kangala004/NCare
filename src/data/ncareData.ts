import type {
  AIScanResultData,
  BreedKey,
  NCareStore,
  RiskLevel,
  ScanType,
} from '../types';
import { addDaysISO, getTodayISO } from '../utils/storage';

export const NCARE_STORAGE_KEY = 'ncare_app_data_v1';

export const ASSETS = {
  hero: '/src/assets/images/hero_naatu_kollu_1797845688551.jpg',
  chickCare: '/src/assets/images/chick_brooding_care_1797845691613.jpg',
  feedGrains: '/src/assets/images/country_feed_grains_1797845691578.jpg',
  rooster: '/src/assets/images/healthy_rooster_portrait_1797845693171.jpg',
};

export const BREED_LABELS: Record<BreedKey, { te: string; en: string }> = {
  aseel: { te: 'అసీల్', en: 'Aseel' },
  kadaknath: { te: 'కడక్‌నాథ్', en: 'Kadaknath' },
  sonali: { te: 'సోనాలి', en: 'Sonali' },
  local: { te: 'లోకల్ నాటు', en: 'Local Naatu' },
};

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

  // Batch 1: 100 Aseel chickens, started 45 days ago, 96 alive
  const batch1Start = addDaysISO(today, -45);
  // Batch 2: 50 Kadaknath chickens, started 15 days ago, 50 alive
  // Note: Day 14 already passed, next vaccine Day 16/21
  const batch2Start = addDaysISO(today, -15);

  // Seed egg records so today = 38 and current month total = 820
  const eggRecords: Record<string, number> = {};
  eggRecords[today] = 38;
  const remainingTarget = 820 - 38; // 782 across previous days in the month (or prior 20 days if early in month)
  if (dayOfMonth > 1) {
    const prevDays = dayOfMonth - 1;
    const basePerDay = Math.floor(remainingTarget / prevDays);
    let remainder = remainingTarget - basePerDay * prevDays;
    for (let d = 1; d < dayOfMonth; d++) {
      const dd = String(d).padStart(2, '0');
      const val = basePerDay + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      eggRecords[`${currentMonthPrefix}-${dd}`] = val;
    }
  } else {
    // Even if day 1 of month, populate prior dates cleanly while keeping today = 38
    eggRecords[today] = 38;
  }

  return {
    batches: [
      {
        id: 'batch-aseel-1',
        name: 'Batch 1 - అసీల్',
        breed: 'aseel',
        startDate: batch1Start,
        initialCount: 100,
        aliveCount: 96,
        deathLogs: [
          { id: 'd1', date: addDaysISO(today, -36), count: 2, reason: 'చలిగాలి' },
          { id: 'd2', date: addDaysISO(today, -19), count: 2, reason: 'బలహీనత' },
        ],
        weightLogs: [
          { id: 'w1', week: 1, date: addDaysISO(batch1Start, 7), avgGrams: 72 },
          { id: 'w2', week: 2, date: addDaysISO(batch1Start, 14), avgGrams: 165 },
          { id: 'w3', week: 3, date: addDaysISO(batch1Start, 21), avgGrams: 295 },
          { id: 'w4', week: 4, date: addDaysISO(batch1Start, 28), avgGrams: 460 },
          { id: 'w5', week: 5, date: addDaysISO(batch1Start, 35), avgGrams: 640 },
          { id: 'w6', week: 6, date: addDaysISO(batch1Start, 42), avgGrams: 840 },
        ],
        completedVaccines: [1, 7, 14, 21, 28, 42],
      },
      {
        id: 'batch-kadaknath-2',
        name: 'Batch 2 - కడక్‌నాథ్',
        breed: 'kadaknath',
        startDate: batch2Start,
        initialCount: 50,
        aliveCount: 50,
        deathLogs: [],
        weightLogs: [
          { id: 'kw1', week: 1, date: addDaysISO(batch2Start, 7), avgGrams: 60 },
          { id: 'kw2', week: 2, date: addDaysISO(batch2Start, 14), avgGrams: 135 },
        ],
        completedVaccines: [1, 7],
      },
    ],
    eggRecords,
    // Exact monthly net profit on first load = Rs. 8,450 (14,200 - 5,750 = 8,450)
    moneyEntries: [
      {
        id: 'm1',
        date: addDaysISO(today, -2),
        type: 'income',
        category: 'egg-sale',
        amount: 8200,
        note: 'నాటు గుడ్ల అమ్మకం',
      },
      {
        id: 'm2',
        date: addDaysISO(today, -5),
        type: 'income',
        category: 'bird-sale',
        amount: 6000,
        note: '8 అసీల్ పుంజుల అమ్మకం',
      },
      {
        id: 'm3',
        date: addDaysISO(today, -4),
        type: 'expense',
        category: 'feed',
        amount: 4600,
        note: 'మొక్కజొన్న & స్టార్టర్ దాణా బస్తాలు',
      },
      {
        id: 'm4',
        date: addDaysISO(today, -7),
        type: 'expense',
        category: 'vaccine',
        amount: 650,
        note: 'రాణికెట్ & గంబోరో వ్యాక్సిన్',
      },
      {
        id: 'm5',
        date: addDaysISO(today, -1),
        type: 'expense',
        category: 'other',
        amount: 500,
        note: 'వరిపొట్టు మరియు కరెంట్ ఖర్చు',
      },
    ],
    scanHistory: [
      {
        id: 'hist-1',
        date: addDaysISO(today, -3),
        scanType: 'chicken',
        photoDataUrl: ASSETS.rooster,
        result: {
          diseaseNameTe: 'ఆరోగ్యంగా ఉంది',
          diseaseNameEn: 'Healthy',
          riskLevel: 'low',
          symptomsSeen: [
            'జట్టు ఎరుపుగా, చురుకుగా ఉంది',
            'ఈకలు మెరుస్తూ శుభ్రంగా ఉన్నాయి',
            'కళ్లలో వాపు లేదా నీరు లేదు',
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
      feedPricePerKg: 32,
      eggPriceEach: 12,
    },
  };
}
