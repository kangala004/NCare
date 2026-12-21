import type { SymptomOption, VaccineTemplate } from '../types';

export const ASSETS = {
  hero: '/src/assets/images/hero_naatu_kollu_1797845688551.jpg',
  chickCare: '/src/assets/images/chick_brooding_care_1797845691613.jpg',
  feedGrains: '/src/assets/images/country_feed_grains_1797845691578.jpg',
  healthyRooster: '/src/assets/images/healthy_rooster_portrait_1797845693171.jpg',
};

export const SYMPTOM_OPTIONS: SymptomOption[] = [
  {
    id: 'droopy',
    labelTe: 'తూగడం',
    labelEn: 'Drowsiness / Droopy',
    hintTe: 'కళ్ళు మూసుకుని మూలన కూర్చోవడం',
    hintEn: 'Eyes closed, sitting alone',
  },
  {
    id: 'droppings',
    labelTe: 'పచ్చ/తెల్ల రెట్ట',
    labelEn: 'Green / White Droppings',
    hintTe: 'నీళ్లలాంటి లేదా రక్తపు రెట్ట',
    hintEn: 'Watery, green, white or bloody stool',
  },
  {
    id: 'nasal',
    labelTe: 'ముక్కు కారడం',
    labelEn: 'Nasal Discharge',
    hintTe: 'ముక్కు, కళ్ల నుండి నీరు కారడం',
    hintEn: 'Runny nose or watery eyes',
  },
  {
    id: 'swollen-legs',
    labelTe: 'కాళ్ళ వాపు',
    labelEn: 'Swollen Legs / Joints',
    hintTe: 'నడవలేకపోవడం, కీళ్ల వాపు',
    hintEn: 'Limping or swollen joints',
  },
  {
    id: 'egg-drop',
    labelTe: 'గుడ్లు తగ్గడం',
    labelEn: 'Egg Drop',
    hintTe: 'రోజువారీ గుడ్ల సంఖ్య తగ్గడం',
    hintEn: 'Fewer or soft-shelled eggs',
  },
  {
    id: 'breathing',
    labelTe: 'శ్వాస ఇబ్బంది',
    labelEn: 'Breathing Trouble',
    hintTe: 'నోరు తెరిచి శ్వాస తీసుకోవడం, గురక',
    hintEn: 'Gasping, wheezing, coughing',
  },
  {
    id: 'feather-loss',
    labelTe: 'ఈకలు రాలడం',
    labelEn: 'Feather Loss',
    hintTe: 'ఈకలు ముడతలు పడడం లేదా ఊడడం',
    hintEn: 'Ruffled or falling feathers',
  },
];

export const EMERGENCY_SYMPTOMS: SymptomOption[] = [
  {
    id: 'mass-death',
    labelTe: 'ఆకస్మికంగా చాలా కోళ్లు చనిపోవడం',
    labelEn: 'Sudden mass deaths',
    hintTe: '1–2 రోజుల్లో ఎక్కువ కోళ్లు ఒకేసారి చనిపోవడం',
    hintEn: 'Many birds dying suddenly within 1–2 days',
    isEmergency: true,
  },
  {
    id: 'blue-comb',
    labelTe: 'తల / జట్టు నీలంగా వాపు',
    labelEn: 'Swollen blue comb',
    hintTe: 'జట్టు లేదా గొంతు నీలం/ఊదా రంగులోకి మారడం',
    hintEn: 'Comb or wattle turning bluish/purple and swollen',
    isEmergency: true,
  },
];

export const VACCINE_SCHEDULE: VaccineTemplate[] = [
  {
    id: 'mareks',
    dayStart: 1,
    dayEnd: 1,
    nameTe: "మారెక్స్ (Marek's)",
    nameEn: "Marek's Vaccine",
    diseaseTe: 'పక్షవాతం / కణితుల నుండి రక్షణ',
    diseaseEn: 'Protection against paralysis & tumors',
    routeTe: 'చర్మం కింద ఇంజెక్షన్ (హ్యాచరీ / డాక్టర్ ద్వారా)',
    routeEn: 'Subcutaneous injection (at hatchery or by vet)',
    noteTe: 'సాధారణంగా హ్యాచరీలోనే మొదటి రోజు వేస్తారు. మీరు బయట నుండి తెస్తే అడిగి తెలుసుకోండి.',
    noteEn: 'Usually given on Day 1 at the hatchery. Always confirm when buying chicks.',
  },
  {
    id: 'rd-f1',
    dayStart: 5,
    dayEnd: 7,
    nameTe: 'రాణికెట్ / RD (F1 లేదా లసోటా)',
    nameEn: 'Ranikhet / RD (F1 / Lasota)',
    diseaseTe: 'కొక్కెర / రాణికెట్ వ్యాధి',
    diseaseEn: 'Newcastle / Ranikhet Disease',
    routeTe: 'కన్ను లేదా ముక్కులో 1 చుక్క',
    routeEn: '1 drop in eye or nostril',
    noteTe: 'ఉదయం చల్లగా ఉన్నప్పుడు వేయండి. వ్యాక్సిన్ సీసాను చల్లని మంచు డబ్బాలో ఉంచండి.',
    noteEn: 'Give early in the cool morning. Keep vaccine cold in ice flask.',
  },
  {
    id: 'gumboro-1',
    dayStart: 12,
    dayEnd: 14,
    nameTe: 'గంబోరో (IBD)',
    nameEn: 'Gumboro (IBD)',
    diseaseTe: 'రోగనిరోధక శక్తి తగ్గే వ్యాధి',
    diseaseEn: 'Infectious Bursal Disease',
    routeTe: 'కన్ను చుక్క లేదా తాగే నీటిలో (డాక్టర్ సలహాతో)',
    routeEn: 'Eye drop or drinking water (vet guided)',
    noteTe: 'నీటిలో కలిపే ముందు 2 గంటలు నీళ్లు తీసివేయండి. క్లోరిన్ లేని చల్లని నీరు వాడండి.',
    noteEn: 'Remove water for 2 hours prior. Use clean, cool, chlorine-free water.',
  },
  {
    id: 'gumboro-booster',
    dayStart: 21,
    dayEnd: 24,
    nameTe: 'గంబోరో బూస్టర్',
    nameEn: 'Gumboro Booster',
    diseaseTe: 'గంబోరో నుండి అదనపు రక్షణ',
    diseaseEn: 'Stronger immunity against IBD',
    routeTe: 'తాగే నీటిలో / కన్ను చుక్క',
    routeEn: 'Drinking water / eye drop',
    noteTe: 'పిల్లలు ఆరోగ్యంగా ఉన్నప్పుడే వ్యాక్సిన్ వేయించండి.',
    noteEn: 'Vaccinate only when chicks are active and healthy.',
    isBooster: true,
  },
  {
    id: 'rd-booster',
    dayStart: 28,
    dayEnd: 30,
    nameTe: 'రాణికెట్ బూస్టర్ (లసోటా)',
    nameEn: 'Ranikhet Booster (Lasota)',
    diseaseTe: 'కొక్కెర వ్యాధి నివారణ బూస్టర్',
    diseaseEn: 'Newcastle / RD booster',
    routeTe: 'తాగే నీటిలో లేదా కన్ను చుక్క',
    routeEn: 'Drinking water or eye drop',
    noteTe: '1 నెల వయసు పిల్లలకు ఇది చాలా ముఖ్యమైన వ్యాక్సిన్.',
    noteEn: 'Very important booster at 1 month of age.',
    isBooster: true,
  },
  {
    id: 'fowl-pox',
    dayStart: 42,
    dayEnd: 56,
    nameTe: 'కోడి అమ్మవారు (Fowl Pox)',
    nameEn: 'Fowl Pox Vaccine',
    diseaseTe: 'జట్టు, కళ్లపై పొక్కులు వచ్చే వ్యాధి',
    diseaseEn: 'Protects against skin & comb blisters',
    routeTe: 'రెక్క చర్మంలో గుచ్చడం (వెటర్నరీ డాక్టర్ ద్వారా)',
    routeEn: 'Wing-web prick (by licensed vet)',
    noteTe: 'వేసిన 5–7 రోజుల్లో చిన్న పొక్కు రావడం వ్యాక్సిన్ పనిచేసిందని అర్థం.',
    noteEn: 'A small take-mark after 5–7 days shows good vaccine response.',
  },
  {
    id: 'rd-r2b',
    dayStart: 56,
    dayEnd: 65,
    nameTe: 'రాణికెట్ R2B (ముక్తేస్వర్)',
    nameEn: 'Ranikhet R2B (Mukteswar)',
    diseaseTe: 'పెద్ద కోళ్లకు దీర్ఘకాలిక కొక్కెర రక్షణ',
    diseaseEn: 'Long-term protection for free-range growers',
    routeTe: 'ఇంజెక్షన్ (పశువైద్యుడు ద్వారా)',
    routeEn: 'Injection (by veterinary doctor)',
    noteTe: 'నాటు కోళ్లను బయట మేతకు వదిలే ముందు ఇది తప్పనిసరి.',
    noteEn: 'Essential before releasing country birds to full free-range.',
    isBooster: true,
  },
  {
    id: 'deworm-rd-16w',
    dayStart: 112,
    dayEnd: 126,
    nameTe: 'నులిపురుగుల మందు & RD బూస్టర్',
    nameEn: 'Deworming & RD Booster',
    diseaseTe: 'పురుగుల నివారణ మరియు గుడ్ల ఉత్పత్తి పెంపు',
    diseaseEn: 'Worms control & layer health booster',
    routeTe: 'పశువైద్యుడి సూచన ప్రకారం నీటిలో/నోటి ద్వారా',
    routeEn: 'Vet-guided oral / water dose & booster',
    noteTe: 'గుడ్లు పెట్టే ముందు నులిపురుగుల నివారణ చేస్తే ఆరోగ్యం మెరుగ్గా ఉంటుంది.',
    noteEn: 'Deworming before laying starts improves egg yield and bird vitality.',
    isBooster: true,
  },
  {
    id: 'half-year-booster',
    dayStart: 180,
    dayEnd: 190,
    nameTe: '6 నెలల బూస్టర్ (RD + నట్టల నివారణ)',
    nameEn: '6-Month RD & Deworming Booster',
    diseaseTe: 'ప్రతి 6 నెలలకు ఒకసారి పునరావృత రక్షణ',
    diseaseEn: 'Repeat protection every 6 months',
    routeTe: 'పశువైద్యుడి సలహాతో లసోటా / R2B',
    routeEn: 'Vet-guided Lasota / R2B booster',
    noteTe: 'ప్రతి 6 నెలలకు ఒకసారి తప్పకుండా వేయించండి.',
    noteEn: 'Repeat every 6 months for all adult free-range hens and roosters.',
    isBooster: true,
  },
];

export interface ChickWeekGuide {
  id: string;
  labelTe: string;
  labelEn: string;
  tempC: string;
  tempF: string;
  bulbTipTe: string;
  bulbTipEn: string;
  feedTe: string;
  feedEn: string;
  waterTe: string;
  waterEn: string;
  problemsTe: string[];
  problemsEn: string[];
}

export const CHICK_CARE_WEEKS: ChickWeekGuide[] = [
  {
    id: 'w1',
    labelTe: 'వారం 1',
    labelEn: 'Week 1',
    tempC: '33–35°C',
    tempF: '92–95°F',
    bulbTipTe: 'ప్రతి 40–50 పిల్లలకు 60–100W బల్బును నేల నుండి సుమారు 1 అడుగు ఎత్తులో ఉంచండి. రాత్రి చలిగాలి రాకుండా అట్టపెట్టె/గోనె సంచులతో చుట్టూ రక్షణ కల్పించండి.',
    bulbTipEn: 'Use one 60–100W bulb per 40–50 chicks about 1 foot above dry bedding. Shield from cold drafts with cardboard or gunny sheets.',
    feedTe: 'సన్నగా నూరిన మొక్కజొన్న రవ్వ / చిక్ స్టార్టర్ దాణా (రోజుకు 1 పిల్లకు 10–15 గ్రాములు). మొదటి 2 రోజులు పేపర్‌పై చల్లండి.',
    feedEn: 'Finely ground chick starter mash (10–15 g per chick/day). Scatter lightly on paper for the first 2 days so chicks learn to peck.',
    waterTe: 'మొదటి రోజు గోరువెచ్చని శుభ్రమైన నీటిలో కొద్దిగా బెల్లం లేదా ఓఆర్‌ఎస్ (ORS) కలిపి పెట్టండి. రోజుకు 2 సార్లు నీరు మార్చండి.',
    waterEn: 'Give clean lukewarm water with a little jaggery or ORS on Day 1. Refresh clean water twice daily in shallow drinkers.',
    problemsTe: [
      'చలి ఎక్కువైతే పిల్లలు బల్బు కింద గుంపుగా చేరి అరుస్తాయి.',
      'రెట్ట వెనుక భాగానికి అంటుకోవడం (Pasting) – నీటి పాత్ర శుభ్రంగా ఉంచండి.',
      'తడి నేల వల్ల పిల్లలకు జలుబు రావచ్చు – వరిపొట్టు పొడిగా ఉంచండి.',
    ],
    problemsEn: [
      'Huddling under bulb means too cold—lower bulb or block drafts.',
      'Pasted vents—keep clean lukewarm water available and litter dry.',
      'Damp bedding chills chicks quickly—keep paddy husk fresh and dry.',
    ],
  },
  {
    id: 'w2',
    labelTe: 'వారం 2',
    labelEn: 'Week 2',
    tempC: '30–32°C',
    tempF: '86–90°F',
    bulbTipTe: 'బల్బును కొద్దిగా పైకి (సుమారు 1.5 అడుగులు) ఎత్తండి. పగలు ఎండగా ఉంటే బల్బు ఆపివేసి రాత్రి మాత్రమే వెలిగించండి.',
    bulbTipEn: 'Raise bulb slightly to about 1.5 feet. Turn off during warm sunny daytime hours and keep on only at night.',
    feedTe: 'చిక్ స్టార్టర్ దాణా (రోజుకు 1 పిల్లకు 18–25 గ్రాములు). చిన్న ఫీడర్లలో సగం మాత్రమే నింపి వృథా తగ్గించండి.',
    feedEn: 'Chick starter feed (18–25 g per chick/day). Fill small feeders halfway to prevent scratching waste.',
    waterTe: 'తాగే నీరు ఎల్లప్పుడూ చల్లగా, శుభ్రంగా ఉండాలి. వారం 2లో గంబోరో వ్యాక్సిన్ తేదీని తనిఖీ చేయండి.',
    waterEn: 'Keep drinkers washed daily with clean water. Check Gumboro vaccination date for Days 12–14.',
    problemsTe: [
      'వేడి ఎక్కువైతే పిల్లలు నోరు తెరిచి అంచులకు పారిపోతాయి.',
      'పచ్చ/రక్తపు రెట్ట కనిపిస్తే వెంటనే వరిపొట్టు మార్చి డాక్టర్‌ను అడగండి.',
    ],
    problemsEn: [
      'Moving to outer edges with open beaks means too hot—raise bulb.',
      'Watch for watery/bloody droppings (Coccidiosis)—keep litter completely dry.',
    ],
  },
  {
    id: 'w3',
    labelTe: 'వారం 3',
    labelEn: 'Week 3',
    tempC: '27–29°C',
    tempF: '81–84°F',
    bulbTipTe: 'పగటిపూట బల్బు అవసరం ఉండదు. రాత్రి చలిగాలి తగలకుండా మాత్రమే వెచ్చదనం ఇవ్వండి.',
    bulbTipEn: 'No bulb needed in warm daytime. Use gentle warmth only during cool nights or rainy weather.',
    feedTe: 'స్టార్టర్ దాణా + కొద్దిగా సన్నగా తరిగిన మునగాకు లేదా పాలకూర అలవాటు చేయండి (రోజుకు 28–35 గ్రాములు).',
    feedEn: 'Starter feed plus small finely chopped moringa or spinach leaves (28–35 g per chick/day).',
    waterTe: 'రోజుకు 2 సార్లు శుభ్రమైన నీరు. నీటి పాత్ర చుట్టూ తడి పడకుండా ఇటుక/ప్లాస్టిక్ స్టాండ్‌పై పెట్టండి.',
    waterEn: 'Fresh water twice daily. Place drinker on a low brick or stand to stop wet bedding splashes.',
    problemsTe: [
      'స్థలం చాలకపోతే పిల్లలు ఒకరినొకరు పొడుచుకుంటాయి – స్థలం పెంచండి.',
      'గంబోరో బూస్టర్ సమయం దగ్గరపడుతోంది – వ్యాక్సిన్ క్యాలెండర్ చూడండి.',
    ],
    problemsEn: [
      'Overcrowding causes pecking and weak growth—expand chick pen space.',
      'Prepare for Gumboro booster (Days 21–24).',
    ],
  },
  {
    id: 'w4',
    labelTe: 'వారం 4',
    labelEn: 'Week 4',
    tempC: '24–26°C',
    tempF: '75–79°F',
    bulbTipTe: 'సాధారణ వాతావరణానికి పిల్లలు అలవాటు పడతాయి. వర్షం లేదా చలి రాత్రులలో మాత్రమే బల్బు వాడండి.',
    bulbTipEn: 'Chicks adjust well to normal room temperature. Use a bulb only on cold or rainy nights.',
    feedTe: 'రోజుకు 35–42 గ్రాములు. స్టార్టర్ దాణాతో పాటు నూకలు, సన్న మొక్కజొన్న రవ్వ కలిపి ఇవ్వడం మొదలుపెట్టండి.',
    feedEn: '35–42 g per chick/day. Gradually start blending cracked maize or broken rice with starter feed.',
    waterTe: 'నీటి పాత్రలు పిల్లల వీపు ఎత్తులో ఉండేలా పెట్టి, మధ్యాహ్నం చల్లని నీరు ఇవ్వండి.',
    waterEn: 'Raise drinkers to chick back height so water stays clean and free of husk.',
    problemsTe: [
      'లసోటా (RD బూస్టర్) వ్యాక్సిన్ 28–30వ రోజుల్లో తప్పనిసరిగా వేయించండి.',
      'గద్దలు, పిల్లులు, పాముల నుండి రక్షణకు వల సరిగ్గా వేయండి.',
    ],
    problemsEn: [
      'Complete Ranikhet Lasota booster (Days 28–30).',
      'Secure wire mesh against cats, rats, crows, and hawks.',
    ],
  },
  {
    id: 'w5-8',
    labelTe: 'వారాలు 5–8',
    labelEn: 'Weeks 5–8',
    tempC: 'సాధారణ ఉష్ణోగ్రత',
    tempF: 'Ambient',
    bulbTipTe: 'బల్బు అవసరం లేదు. షెడ్‌లో గాలి వెలుతురు బాగా వచ్చేలా చూసి, వర్షపు నీరు లోపలికి రాకుండా ఆపండి.',
    bulbTipEn: 'No brooder bulb required. Ensure good cross-ventilation and keep rain out of the coop.',
    feedTe: 'రోజుకు 45–65 గ్రాములు. క్రమంగా బయట మేతకు (ఉదయం 1–2 గంటలు) వదలవచ్చు. పప్పు నూకలు, సజ్జలు, ఆకుకూరలు మంచివి.',
    feedEn: '45–65 g per bird/day. Begin short supervised free-range hours with bajra, maize, and fresh greens.',
    waterTe: 'నీడ ఉన్న చోట పెద్ద నీటి పాత్రలు ఉంచండి. వారానికి ఒకసారి సున్నం నీటితో షెడ్ పరిసరాలను శుభ్రం చేయండి.',
    waterEn: 'Keep shady large drinkers outdoors. Dust lime around coop edges once a week.',
    problemsTe: [
      'కోడి అమ్మవారు (Fowl Pox) వ్యాక్సిన్ 6–8 వారాలలో వేయించండి.',
      'బాహ్య పేలు / పురుగుల కోసం బూడిద-సున్నం డబ్బా (డస్ట్ బాత్) ఏర్పాటు చేయండి.',
    ],
    problemsEn: [
      'Give Fowl Pox vaccine between Weeks 6–8.',
      'Provide a dry ash/sand dust bath box to prevent mites and lice.',
    ],
  },
  {
    id: 'w9plus',
    labelTe: '9+ వారాలు',
    labelEn: '9+ Weeks',
    tempC: 'సాధారణ ఉష్ణోగ్రత',
    tempF: 'Ambient',
    bulbTipTe: 'రాత్రిపూట పొడి, సురక్షితమైన షెడ్‌లో పడుకునేందుకు వెదురు కర్రలు (perches) ఏర్పాటు చేయండి.',
    bulbTipEn: 'Provide clean raised wooden/bamboo perches inside a dry, predator-safe night coop.',
    feedTe: 'బయట మేసే నాటు కోళ్లకు ఉదయం, సాయంత్రం కలిపి రోజుకు 60–90 గ్రాముల ధాన్యం / గింజలు సరిపోతాయి.',
    feedEn: 'For free-range growers/adults, 60–90 g grain supplement daily (morning + evening) is usually enough.',
    waterTe: 'రోజుకు ప్రతి కోడికి దాదాపు 200–250 ml శుభ్రమైన తాగునీరు అందుబాటులో ఉంచండి.',
    waterEn: 'Ensure 200–250 ml clean drinking water per adult bird daily, especially in AP/TS summers.',
    problemsTe: [
      '8–9వ వారంలో R2B రాణికెట్ ఇంజెక్షన్ వేయించడం మర్చిపోకండి.',
      'బరువు తక్కువగా లేదా ఒంటరిగా ఉండే కోడిని వెంటనే వేరుగా ఉంచి గమనించండి.',
    ],
    problemsEn: [
      'Don’t miss R2B Ranikhet injection at Weeks 8–9.',
      'Separate any weak, limping, or isolated bird early to protect the flock.',
    ],
  },
];

export const FEED_MIX_RATIO = [
  { key: 'maize', labelTe: 'మొక్కజొన్న నూక (Maize)', labelEn: 'Cracked Maize', pct: 45 },
  { key: 'millet', labelTe: 'సజ్జలు / జొన్నలు (Bajra/Jowar)', labelEn: 'Bajra / Sorghum', pct: 20 },
  { key: 'bran', labelTe: 'తవుడు / బియ్యం నూక (Rice Bran)', labelEn: 'Rice Bran / Broken Rice', pct: 20 },
  { key: 'greens', labelTe: 'మునగాకు / పచ్చిమేత (Greens)', labelEn: 'Moringa / Green Leaves', pct: 10 },
  { key: 'mineral', labelTe: 'సున్నపు రాయి పొడి / ఉప్పు (Shell Grit)', labelEn: 'Shell Grit & Minerals', pct: 5 },
];
