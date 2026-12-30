import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bandage,
  Bookmark,
  Bug,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Egg,
  Flame,
  Heart,
  Leaf,
  MessageCircle,
  PhoneCall,
  Search,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const SAVED_REMEDIES_KEY = 'sv_farms_saved_home_remedies_v1';

type RemedyCategoryKey =
  | 'all'
  | 'saved'
  | 'cold'
  | 'diarrhoea'
  | 'weakness'
  | 'lice'
  | 'wound'
  | 'egg'
  | 'digestion';

interface RemedyFilterChip {
  key: RemedyCategoryKey;
  en: string;
  te: string;
}

const FILTER_CHIPS: RemedyFilterChip[] = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'saved', en: 'Saved', te: 'సేవ్ చేసినవి' },
  { key: 'cold', en: 'Cold', te: 'జలుబు' },
  { key: 'diarrhoea', en: 'Diarrhoea', te: 'విరేచనాలు' },
  { key: 'weakness', en: 'Weakness', te: 'నీరసం' },
  { key: 'lice', en: 'Lice/Mites', te: 'పేలు/చిమట' },
  { key: 'wound', en: 'Wound', te: 'గాయం' },
  { key: 'egg', en: 'Egg Problem', te: 'గుడ్డు సమస్య' },
  { key: 'digestion', en: 'Digestion', te: 'జీర్ణం' },
];

interface IngredientRow {
  itemEn: string;
  itemTe: string;
  qty10: string;
  qty100: string;
}

interface HomeRemedyItem {
  id: string;
  titleEn: string;
  titleTe: string;
  tagEn: string;
  tagTe: string;
  categories: Exclude<RemedyCategoryKey, 'all' | 'saved'>[];
  tone: 'green' | 'orange';
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  forProblemEn: string;
  forProblemTe: string;
  ingredients: IngredientRow[];
  prepareEn: string[];
  prepareTe: string[];
  howToGiveEn: string;
  howToGiveTe: string;
  daysEn: string;
  daysTe: string;
  dosageChickEn: string;
  dosageChickTe: string;
  dosageHenEn: string;
  dosageHenTe: string;
  dosageRoosterEn: string;
  dosageRoosterTe: string;
  cautionEn: string;
  cautionTe: string;
}

const HOME_REMEDIES: HomeRemedyItem[] = [
  {
    id: 'turmeric-water',
    titleEn: 'Turmeric Water',
    titleTe: 'పసుపు నీరు',
    tagEn: 'Weakness, Immunity',
    tagTe: 'నీరసం, రోగనిరోధక శక్తి',
    categories: ['weakness'],
    tone: 'orange',
    icon: Sparkles,
    forProblemEn: 'Mild weakness, dullness, seasonal stress, and supporting general immunity.',
    forProblemTe: 'చిన్నపాటి నీరసం, మందకొడితనం మరియు సాధారణ రోగనిరోధక శక్తి పెంపుదల కోసం.',
    ingredients: [
      { itemEn: 'Pure turmeric powder', itemTe: 'శుద్ధమైన పసుపు పొడి', qty10: '1/2 tsp (2 g)', qty100: '2 tbsp (20 g)' },
      { itemEn: 'Clean drinking water', itemTe: 'శుభ్రమైన తాగునీరు', qty10: '2 Litres', qty100: '20 Litres' },
    ],
    prepareEn: [
      'Take clean, cool drinking water in a washed drinker.',
      'Mix the pure turmeric powder thoroughly until there are no lumps.',
      'Keep the water away from direct sunlight.',
    ],
    prepareTe: [
      'శుభ్రంగా కడిగిన డ్రింకర్‌లో చల్లని, శుభ్రమైన నీరు పోయండి.',
      'పసుపు పొడిని ఉండలు లేకుండా బాగా కలపండి.',
      'ఈ నీటిని ఎండ తగలకుండా నీడలో ఉంచండి.',
    ],
    howToGiveEn: 'Offer as morning drinking water for 3 to 4 hours, then replace with plain fresh water.',
    howToGiveTe: 'ఉదయం 3–4 గంటల పాటు తాగునీటిలో ఇవ్వండి, ఆపై సాధారణ మంచి నీరు మార్చండి.',
    daysEn: '2–3 days (once a week for general care)',
    daysTe: '2–3 రోజులు (సాధారణ సంరక్షణకు వారానికి ఒకసారి)',
    dosageChickEn: '1 pinch per 1 L water (mild mix)',
    dosageChickTe: '1 లీటరు నీటికి చిన్న చిటికెడు మాత్రమే',
    dosageHenEn: '1/2 tsp per 2 L water',
    dosageHenTe: '2 లీటర్ల నీటికి 1/2 చెంచా',
    dosageRoosterEn: '1/2 tsp per 2 L water',
    dosageRoosterTe: '2 లీటర్ల నీటికి 1/2 చెంచా',
    cautionEn: 'Do not use too much turmeric as birds may stop drinking bitter water. Stop and call a vet if birds stop eating, have fever, or deaths occur.',
    cautionTe: 'ఎక్కువ పసుపు వేస్తే నీరు చేదుగా మారి కోళ్లు తాగవు. కోళ్లు మేత తినకపోతే లేదా మరణాలు జరిగితే వెంటనే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'garlic-ginger-water',
    titleEn: 'Garlic + Ginger Water',
    titleTe: 'వెల్లుల్లి + అల్లం నీరు',
    tagEn: 'Cold, Sneezing',
    tagTe: 'జలుబు, తుమ్ములు',
    categories: ['cold'],
    tone: 'green',
    icon: Wind,
    forProblemEn: 'Mild cold, light sneezing, and weather-change discomfort during winter or rain.',
    forProblemTe: 'వర్షం లేదా చలి మార్పుల వల్ల వచ్చే చిన్నపాటి జలుబు మరియు తుమ్ముల కోసం.',
    ingredients: [
      { itemEn: 'Crushed garlic cloves', itemTe: 'దంచిన వెల్లుల్లి రెబ్బలు', qty10: '3–4 cloves', qty100: '30–35 cloves' },
      { itemEn: 'Fresh ginger (crushed)', itemTe: 'పచ్చి అల్లం (దంచినది)', qty10: '1 small piece (5 g)', qty100: '50 g' },
      { itemEn: 'Water (boiled & cooled)', itemTe: 'మరిగించి చల్లార్చిన నీరు', qty10: '2 Litres', qty100: '20 Litres' },
    ],
    prepareEn: [
      'Crush fresh garlic and ginger coarsely.',
      'Boil in 1 cup water (1 L for 100 birds) for 5 minutes and let it cool completely.',
      'Strain the liquid through a clean cloth and mix into clean drinking water.',
    ],
    prepareTe: [
      'పచ్చి వెల్లుల్లి, అల్లం మెత్తగా దంచండి.',
      'కొద్ది నీటిలో 5 నిమిషాలు మరిగించి పూర్తిగా చల్లారనివ్వండి.',
      'శుభ్రమైన వస్త్రంతో వడపోసి తాగునీటిలో కలపండి.',
    ],
    howToGiveEn: 'Give in clean drinkers during morning hours; discard leftover mix after 4 hours.',
    howToGiveTe: 'ఉదయం శుభ్రమైన పాత్రలో తాగడానికి ఇవ్వండి; 4 గంటల తర్వాత మిగిలిన నీరు పారేయండి.',
    daysEn: '3 days',
    daysTe: '3 రోజులు',
    dosageChickEn: '1 tsp strained extract per 1 L water',
    dosageChickTe: '1 లీటరు నీటికి 1 చెంచా వడపోసిన రసం',
    dosageHenEn: '2–3 tsp extract per 1 L water',
    dosageHenTe: '1 లీటరు నీటికి 2–3 చెంచాల రసం',
    dosageRoosterEn: '3 tsp extract per 1 L water',
    dosageRoosterTe: '1 లీటరు నీటికి 3 చెంచాల రసం',
    cautionEn: 'Never give hot liquid or strong raw paste directly into the beak. Call a vet urgently for gasping, swollen eyes, or thick nasal discharge.',
    cautionTe: 'వేడి నీరు లేదా ఘాటైన ముద్దను నేరుగా నోట్లో వేయకండి. ఆయాసం, కన్ను వాపు లేదా చీము వస్తే వెంటనే పశువైద్యుడికి కాల్ చేయండి.',
  },
  {
    id: 'tulsi-leaves-water',
    titleEn: 'Tulsi Leaves Water',
    titleTe: 'తులసి ఆకుల నీరు',
    tagEn: 'Cold, Breathing',
    tagTe: 'జలుబు, శ్వాస ఇబ్బంది',
    categories: ['cold'],
    tone: 'green',
    icon: Leaf,
    forProblemEn: 'Mild cough, light cold, and seasonal throat irritation in native chickens.',
    forProblemTe: 'చిన్నపాటి దగ్గు, జలుబు మరియు వాతావరణ మార్పుల సమయంలో ఉపశమనం కోసం.',
    ingredients: [
      { itemEn: 'Fresh Tulsi leaves', itemTe: 'తాజా తులసి ఆకులు', qty10: '10–15 leaves', qty100: '1 big handful (100 g)' },
      { itemEn: 'Clean water', itemTe: 'శుభ్రమైన నీరు', qty10: '2 Litres', qty100: '20 Litres' },
    ],
    prepareEn: [
      'Wash fresh Tulsi leaves thoroughly in clean water.',
      'Boil the leaves in small water for 5–7 minutes, cool completely, and strain.',
      'Mix the strained Tulsi water into regular drinking water.',
    ],
    prepareTe: [
      'తాజా తులసి ఆకులను శుభ్రంగా కడగండి.',
      'కొద్ది నీటిలో 5–7 నిమిషాలు మరిగించి, చల్లార్చి వడపోయండి.',
      'వడపోసిన తులసి నీటిని తాగునీటిలో కలపండి.',
    ],
    howToGiveEn: 'Serve fresh in the morning drinker; change to clean plain water by afternoon.',
    howToGiveTe: 'ఉదయం తాగునీటిలో ఇవ్వండి; మధ్యాహ్నం సాధారణ మంచి నీరు మార్చండి.',
    daysEn: '3–4 days',
    daysTe: '3–4 రోజులు',
    dosageChickEn: '1 tbsp cooled infusion per 1 L water',
    dosageChickTe: '1 లీటరు నీటికి 1 పెద్ద చెంచా తులసి నీరు',
    dosageHenEn: '2–3 tbsp per 1 L water',
    dosageHenTe: '1 లీటరు నీటికి 2–3 పెద్ద చెంచాలు',
    dosageRoosterEn: '3 tbsp per 1 L water',
    dosageRoosterTe: '1 లీటరు నీటికి 3 పెద్ద చెంచాలు',
    cautionEn: 'Supportive care only. If birds breathe with open beak, stretch neck, or make rattling sounds, stop and call a vet immediately.',
    cautionTe: 'ఇది సహాయక సంరక్షణ మాత్రమే. నోరు తెరిచి ఆయాసపడినా, మెడ సాగదీసినా వెంటనే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'buttermilk',
    titleEn: 'Buttermilk',
    titleTe: 'మజ్జిగ',
    tagEn: 'Diarrhoea, Digestion',
    tagTe: 'విరేచనాలు, జీర్ణం',
    categories: ['diarrhoea', 'digestion'],
    tone: 'orange',
    icon: Droplets,
    forProblemEn: 'Mild loose droppings, summer heat discomfort, and supporting gut balance.',
    forProblemTe: 'చిన్నపాటి విరేచనాలు, ఎండ వేడి మరియు జీర్ణశక్తి మెరుగుదల కోసం.',
    ingredients: [
      { itemEn: 'Fresh thin buttermilk (no salt/spices)', itemTe: 'తాజా పలుచని మజ్జిగ (ఉప్పు, మసాలా లేకుండా)', qty10: '200 ml', qty100: '2 Litres' },
      { itemEn: 'Cool clean water', itemTe: 'చల్లని శుభ్రమైన నీరు', qty10: '1.8 Litres', qty100: '18 Litres' },
    ],
    prepareEn: [
      'Use only fresh, non-sour homemade curd diluted into thin buttermilk.',
      'Do NOT add salt, chili, or any seasoning.',
      'Mix gently into cool drinking water inside shade drinkers.',
    ],
    prepareTe: [
      'పులుపు లేని తాజా ఇంట్లో చేసిన పెరుగుతో పలుచని మజ్జిగ తయారు చేయండి.',
      'ఉప్పు, కారం లేదా మసాలా అస్సలు కలపకండి.',
      'నీడలో ఉన్న శుభ్రమైన డ్రింకర్లలో నీటితో కలిపి ఉంచండి.',
    ],
    howToGiveEn: 'Give for 2–3 hours in morning/noon, then wash drinker thoroughly and fill plain water.',
    howToGiveTe: 'ఉదయం లేదా మధ్యాహ్నం 2–3 గంటలు ఇచ్చి, డ్రింకర్ శుభ్రంగా కడిగి మంచి నీరు పోయండి.',
    daysEn: '2–3 days',
    daysTe: '2–3 రోజులు',
    dosageChickEn: '1:10 diluted in clean water (very light)',
    dosageChickTe: 'నీటిలో 1:10 నిష్పత్తిలో పలుచగా',
    dosageHenEn: '100 ml buttermilk per 1 L water',
    dosageHenTe: '1 లీటరు నీటికి 100 మి.లీ. మజ్జిగ',
    dosageRoosterEn: '100 ml buttermilk per 1 L water',
    dosageRoosterTe: '1 లీటరు నీటికి 100 మి.లీ. మజ్జిగ',
    cautionEn: 'Never leave buttermilk overnight or in hot sun—it spoils quickly and harms birds. Call a vet immediately for bloody or green diarrhoea.',
    cautionTe: 'మజ్జిగను ఎండలో లేదా రాత్రంతా ఉంచకండి—పాడైపోయి హాని చేస్తుంది. రక్త విరేచనాలు లేదా ఆకుపచ్చ విరేచనాలు కనిపిస్తే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'neem-leaves',
    titleEn: 'Neem Leaves',
    titleTe: 'వేప ఆకులు',
    tagEn: 'Lice, Mites, Cleaning shed',
    tagTe: 'పేలు, చిమట, షెడ్ శుభ్రత',
    categories: ['lice'],
    tone: 'green',
    icon: Bug,
    forProblemEn: 'Mild lice/mites prevention, dust-bath hygiene, and natural shed cleaning.',
    forProblemTe: 'పేలు, చిమట నివారణ మరియు షెడ్ శుభ్రత కోసం.',
    ingredients: [
      { itemEn: 'Fresh or dried neem leaves', itemTe: 'పచ్చి లేదా ఎండిన వేప ఆకులు', qty10: '1 handful (50 g)', qty100: '500 g' },
      { itemEn: 'Water (for shed wash/spray)', itemTe: 'నీరు (షెడ్ చల్లడానికి)', qty10: '2 Litres', qty100: '15–20 Litres' },
      { itemEn: 'Clean wood ash (optional dust bath)', itemTe: 'శుభ్రమైన కట్టెల బూడిద (ఐచ్ఛికం)', qty10: '1 cup', qty100: '2–3 kg' },
    ],
    prepareEn: [
      'Boil neem leaves in water for 10 minutes, cool completely, and strain.',
      'For dry dust bath, crush dried neem leaves into clean dry wood ash.',
      'Clear old wet litter before spraying cooled neem water on corners and perches.',
    ],
    prepareTe: [
      'వేప ఆకులను నీటిలో 10 నిమిషాలు మరిగించి, చల్లార్చి వడపోయండి.',
      'డస్ట్ బాత్ కోసం ఎండిన వేప ఆకుల పొడిని శుభ్రమైన బూడిదలో కలపండి.',
      'పాత తడి పొట్టు తీసి, చల్లారిన వేప నీటిని గోడల మూలల్లో, కర్రలపై చల్లండి.',
    ],
    howToGiveEn: 'Use externally only—spread dry mix in dust-bath tray or spray cooled neem water on shed surfaces.',
    howToGiveTe: 'బయటి వాడకానికి మాత్రమే—షెడ్‌లో చల్లడానికి లేదా డస్ట్ బాత్ ట్రేలో వాడండి.',
    daysEn: 'Once a week for shed hygiene',
    daysTe: 'షెడ్ శుభ్రతకు వారానికి ఒకసారి',
    dosageChickEn: 'Keep shed dry; light ash-free clean litter only',
    dosageChickTe: 'పిల్లల దగ్గర బూడిద వద్దు; పొడిగా శుభ్రంగా ఉంచండి',
    dosageHenEn: 'External dust bath + shed spray',
    dosageHenTe: 'డస్ట్ బాత్ + షెడ్ స్ప్రే (బయట మాత్రమే)',
    dosageRoosterEn: 'External dust bath + shed spray',
    dosageRoosterTe: 'డస్ట్ బాత్ + షెడ్ స్ప్రే (బయట మాత్రమే)',
    cautionEn: 'Do not spray directly into birds’ eyes or beak. If heavy mites/lice persist or birds look pale/weak, ask a vet for approved treatment.',
    cautionTe: 'కోళ్ల కళ్లలో లేదా ముక్కుపై నేరుగా చల్లకండి. పేలు ఎక్కువగా ఉండి కోళ్లు బలహీనపడితే వెట్ సూచించిన మందులు వాడండి.',
  },
  {
    id: 'coconut-oil-turmeric',
    titleEn: 'Coconut Oil + Turmeric Paste',
    titleTe: 'కొబ్బరి నూనె + పసుపు',
    tagEn: 'Small Wound',
    tagTe: 'చిన్న గాయం',
    categories: ['wound'],
    tone: 'orange',
    icon: Bandage,
    forProblemEn: 'Tiny superficial scratches or minor pecking marks on skin.',
    forProblemTe: 'చిన్న గీతలు లేదా కోళ్లు ఒకదానినొకటి పొడుచుకున్న చిన్న గాయాల కోసం.',
    ingredients: [
      { itemEn: 'Pure coconut oil', itemTe: 'స్వచ్ఛమైన కొబ్బరి నూనె', qty10: '1 tbsp', qty100: '5 tbsp (as needed)' },
      { itemEn: 'Pure turmeric powder', itemTe: 'శుద్ధమైన పసుపు పొడి', qty10: '1/2 tsp', qty100: '2.5 tsp' },
    ],
    prepareEn: [
      'Gently clean the small scratch with clean lukewarm water and pat dry with sterile cloth.',
      'Mix coconut oil and turmeric powder into a smooth thick paste.',
      'Apply a very thin layer cleanly around the small wound.',
    ],
    prepareTe: [
      'చిన్న గాయాన్ని గోరువెచ్చని శుభ్రమైన నీటితో తుడిచి ఆరనివ్వండి.',
      'కొబ్బరి నూనె మరియు పసుపు కలిపి మెత్తని పేస్ట్ చేయండి.',
      'గాయంపై పలుచగా రాయండి.',
    ],
    howToGiveEn: 'External use only. Keep the wounded bird separated so other birds do not peck at it.',
    howToGiveTe: 'బయటి పూతకు మాత్రమే. ఇతర కోళ్లు పొడవకుండా గాయపడిన కోడిని వేరేగా ఉంచండి.',
    daysEn: 'Once daily for 2–3 days',
    daysTe: 'రోజుకు ఒకసారి, 2–3 రోజులు',
    dosageChickEn: 'Very thin external dab (avoid deep skin)',
    dosageChickTe: 'చాలా పలుచగా బయట మాత్రమే రాయండి',
    dosageHenEn: 'Thin layer on minor scratch only',
    dosageHenTe: 'చిన్న గీతపై పలుచని పొర',
    dosageRoosterEn: 'Thin layer on minor scratch only',
    dosageRoosterTe: 'చిన్న గీతపై పలుచని పొర',
    cautionEn: 'NEVER use for deep bleeding cuts, swollen pus wounds, dog/predator bites, or eye injuries. Stop and see a vet immediately.',
    cautionTe: 'లోతైన రక్తపు గాయాలు, చీము, కుక్క/జంతువుల కాట్లు లేదా కంటి గాయాలకు వాడకండి—వెంటనే వెట్‌ను చూపించండి.',
  },
  {
    id: 'jaggery-water',
    titleEn: 'Jaggery Water',
    titleTe: 'బెల్లం నీరు',
    tagEn: 'Weakness, Heat Stress',
    tagTe: 'నీరసం, ఎండ వేడి',
    categories: ['weakness'],
    tone: 'orange',
    icon: Sun,
    forProblemEn: 'Mild energy drop after transport, brooding stress, or hot summer afternoons.',
    forProblemTe: 'రవాణా తర్వాత, కొత్త పిల్లలు వచ్చినప్పుడు లేదా ఎండ వేడి సమయంలో నీరసం తగ్గించడానికి.',
    ingredients: [
      { itemEn: 'Clean chemical-free jaggery', itemTe: 'శుద్ధమైన బెల్లం', qty10: '20–30 g (2 tbsp)', qty100: '200–250 g' },
      { itemEn: 'Clean cool drinking water', itemTe: 'చల్లని శుభ్రమైన తాగునీరు', qty10: '2 Litres', qty100: '20 Litres' },
    ],
    prepareEn: [
      'Dissolve the jaggery completely in a small cup of clean water.',
      'Strain out any dust or particles using a clean cloth.',
      'Mix into the fresh drinking water drinker.',
    ],
    prepareTe: [
      'బెల్లాన్ని కొద్ది శుభ్రమైన నీటిలో పూర్తిగా కరిగించండి.',
      'మలినాలు లేకుండా వస్త్రంతో వడపోయండి.',
      'తాగునీటి డ్రింకర్‌లో కలపండి.',
    ],
    howToGiveEn: 'Offer for 2–3 hours during cool morning or evening; wash drinker afterward to avoid ants.',
    howToGiveTe: 'ఉదయం లేదా సాయంత్రం 2–3 గంటలు ఇవ్వండి; చీమలు రాకుండా తర్వాత డ్రింకర్ కడగండి.',
    daysEn: '1–2 days as needed',
    daysTe: 'అవసరాన్ని బట్టి 1–2 రోజులు',
    dosageChickEn: 'Very mild mix (10–15 g per 1 L water)',
    dosageChickTe: 'లీటరు నీటికి 10–15 గ్రా. బెల్లం (పలుచగా)',
    dosageHenEn: '15 g per 1 L water',
    dosageHenTe: 'లీటరు నీటికి 15 గ్రా. బెల్లం',
    dosageRoosterEn: '15 g per 1 L water',
    dosageRoosterTe: 'లీటరు నీటికి 15 గ్రా. బెల్లం',
    cautionEn: 'Do not give sugary water all day as it ferments and draws bacteria. If birds pant continuously or collapse, contact a vet urgently.',
    cautionTe: 'రోజంతా తీపి నీరు ఉంచితే పులిసి బ్యాక్టీరియా పెరుగుతుంది. కోళ్లు ఆయాసపడుతూ పడిపోతే వెంటనే వెట్‌కు కాల్ చేయండి.',
  },
  {
    id: 'banana-curd',
    titleEn: 'Banana + Curd',
    titleTe: 'అరటిపండు + పెరుగు',
    tagEn: 'Digestion, Weak Chick',
    tagTe: 'జీర్ణం, బలహీన పిల్లలు',
    categories: ['digestion', 'weakness'],
    tone: 'green',
    icon: Flame,
    forProblemEn: 'Mild stomach upset, recovery after stress, and gentle energy for weak chicks.',
    forProblemTe: 'జీర్ణ సమస్యలు మరియు బలహీనమైన కోడిపిల్లలకు సులభమైన పోషణ కోసం.',
    ingredients: [
      { itemEn: 'Ripe banana (mashed)', itemTe: 'బాగా పండిన అరటిపండు', qty10: '1 medium banana', qty100: '8–10 bananas' },
      { itemEn: 'Fresh unsalted curd', itemTe: 'తాజా ఉప్పు లేని పెరుగు', qty10: '2 tbsp (30 g)', qty100: '300 g' },
    ],
    prepareEn: [
      'Peel ripe bananas and mash smoothly with a clean spoon.',
      'Blend in fresh homemade curd (room temperature, not ice-cold).',
      'Serve in a clean flat tray.',
    ],
    prepareTe: [
      'పండిన అరటిపండు తొక్క తీసి మెత్తగా గుజ్జు చేయండి.',
      'ఫ్రిజ్ చల్లదనం లేని తాజా పెరుగును బాగా కలపండి.',
      'శుభ్రమైన వెడల్పు పళ్లెంలో పెట్టండి.',
    ],
    howToGiveEn: 'Give small portion as soft morning supplement; remove leftover food after 1 hour.',
    howToGiveTe: 'ఉదయం కొద్ది మోతాదులో పెట్టండి; 1 గంట తర్వాత మిగిలినది తీసేయండి.',
    daysEn: '2 days',
    daysTe: '2 రోజులు',
    dosageChickEn: '1/2 tsp soft mash per chick',
    dosageChickTe: 'పిల్లకు 1/2 చెంచా మెత్తని గుజ్జు',
    dosageHenEn: '1–2 tbsp per bird',
    dosageHenTe: 'కోడికి 1–2 పెద్ద చెంచాలు',
    dosageRoosterEn: '2 tbsp per bird',
    dosageRoosterTe: 'పుంజుకు 2 పెద్ద చెంచాలు',
    cautionEn: 'Never feed spoiled/sour curd or leftover fermented mix. Stop and consult a vet if diarrhoea persists beyond 24 hours.',
    cautionTe: 'పాడైన పెరుగు లేదా మిగిలిపోయిన గుజ్జు పెట్టకండి. 24 గంటలు దాటినా విరేచనాలు తగ్గకపోతే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'crushed-shell-calcium',
    titleEn: 'Calcium - Crushed Shell',
    titleTe: 'గుల్ల పొడి',
    tagEn: 'Thin Egg Shell',
    tagTe: 'పలుచని గుడ్డు పెంకు',
    categories: ['egg'],
    tone: 'orange',
    icon: Egg,
    forProblemEn: 'Thin, soft, or easily cracking eggshells in laying hens.',
    forProblemTe: 'గుడ్ల పెంకు పలుచగా ఉండటం లేదా త్వరగా పగిలిపోవడం తగ్గించడానికి.',
    ingredients: [
      { itemEn: 'Boiled, dried & crushed oyster/clean eggshell', itemTe: 'ఉడికించి, ఎండబెట్టి దంచిన గుల్ల పొడి / గుడ్డు పెంకుల పొడి', qty10: '2 tbsp (30 g)', qty100: '200–300 g' },
      { itemEn: 'Regular poultry feed', itemTe: 'సాధారణ కోళ్ల మేత', qty10: '1 kg', qty100: '10 kg' },
    ],
    prepareEn: [
      'Wash clean shells/eggshells thoroughly and boil for 10 minutes to kill germs.',
      'Dry completely under sunlight and crush finely into coarse grit (not dusty powder).',
      'Offer in a separate small bowl or sprinkle over evening feed.',
    ],
    prepareTe: [
      'గుల్లలు లేదా గుడ్డు పెంకులను శుభ్రంగా కడిగి 10 నిమిషాలు ఉడికించండి.',
      'ఎండలో పూర్తిగా ఆరబెట్టి చిన్న రవ్వలా దంచండి.',
      'వేరే చిన్న గిన్నెలో ఉంచండి లేదా సాయంత్రం మేతపై చల్లండి.',
    ],
    howToGiveEn: 'Provide free-choice in a separate clean bowl (best in evening) for laying hens.',
    howToGiveTe: 'గుడ్లు పెట్టే కోళ్లకు సాయంత్రం వేరే గిన్నెలో అందుబాటులో ఉంచండి.',
    daysEn: 'Regular 3–4 days per week for layers',
    daysTe: 'గుడ్లు పెట్టే కోళ్లకు వారానికి 3–4 రోజులు',
    dosageChickEn: 'Do NOT give to young chicks',
    dosageChickTe: 'చిన్న కోడిపిల్లలకు ఇవ్వకండి',
    dosageHenEn: '2–3 g per laying hen daily',
    dosageHenTe: 'గుడ్డు పెట్టే కోడికి రోజుకు 2–3 గ్రా.',
    dosageRoosterEn: 'Not required for roosters',
    dosageRoosterTe: 'పుంజులకు అవసరం లేదు',
    cautionEn: 'Never feed raw unboiled eggshells (teaches egg-eating habit and carries germs). Excessive calcium harms kidneys; ask a vet if soft eggs continue.',
    cautionTe: 'పచ్చి గుడ్డు పెంకులు వేయకండి—కోళ్లు గుడ్లు తినే అలవాటు చేసుకుంటాయి. సమస్య కొనసాగితే వెట్‌ను సంప్రదించండి.',
  },
  {
    id: 'aloe-vera-water',
    titleEn: 'Aloe Vera Gel in Water',
    titleTe: 'కలబంద గుజ్జు నీరు',
    tagEn: 'Digestion, Immunity',
    tagTe: 'జీర్ణం, రోగనిరోధక శక్తి',
    categories: ['digestion', 'weakness'],
    tone: 'green',
    icon: Droplets,
    forProblemEn: 'Mild digestive sluggishness, summer cooling, and general wellness support.',
    forProblemTe: 'జీర్ణక్రియ మెరుగుదల, వేసవి చల్లదనం మరియు సాధారణ ఆరోగ్య సంరక్షణ కోసం.',
    ingredients: [
      { itemEn: 'Fresh clear Aloe Vera gel (washed)', itemTe: 'శుభ్రంగా కడిగిన తెల్లని కలబంద గుజ్జు', qty10: '1 tbsp (15 g)', qty100: '150 g' },
      { itemEn: 'Clean cool drinking water', itemTe: 'చల్లని శుభ్రమైన తాగునీరు', qty10: '2 Litres', qty100: '20 Litres' },
    ],
    prepareEn: [
      'Cut a fresh aloe leaf, drain the yellow bitter sap completely, and wash well.',
      'Scoop out ONLY the clear inner gel (remove green skin completely).',
      'Blend the gel smoothly in a little water and mix into clean drinkers.',
    ],
    prepareTe: [
      'తాజా కలబంద ఆకు కోసి, పసుపు రంగు రసాన్ని పూర్తిగా తొలగించి బాగా కడగండి.',
      'లోపలి తెల్లని గుజ్జును మాత్రమే తీసుకోండి (ఆకుపచ్చ తొక్క తీసేయండి).',
      'కొద్ది నీటిలో బాగా కలిపి తాగునీటి డ్రింకర్‌లో కలపండి.',
    ],
    howToGiveEn: 'Serve in morning drinking water for 3 hours, then refill clean plain water.',
    howToGiveTe: 'ఉదయం 3 గంటలు తాగునీటిలో ఇచ్చి, ఆపై సాధారణ మంచి నీరు మార్చండి.',
    daysEn: '2–3 days (once a week in summer)',
    daysTe: '2–3 రోజులు (వేసవిలో వారానికి ఒకసారి)',
    dosageChickEn: '1/2 tsp blended gel per 1 L water (mild)',
    dosageChickTe: 'లీటరు నీటికి 1/2 చెంచా గుజ్జు మాత్రమే',
    dosageHenEn: '1.5 tsp per 1 L water',
    dosageHenTe: 'లీటరు నీటికి 1.5 చెంచాలు',
    dosageRoosterEn: '1.5 tsp per 1 L water',
    dosageRoosterTe: 'లీటరు నీటికి 1.5 చెంచాలు',
    cautionEn: 'Always remove yellow sap and green skin, as they can cause loose stools. Stop and call a vet if birds stop drinking or appear severely sick.',
    cautionTe: 'పసుపు రసం, ఆకుపచ్చ తొక్క తీయకపోతే విరేచనాలు రావచ్చు. కోళ్లు తీవ్రంగా అస్వస్థంగా ఉంటే వెంటనే వెట్‌ను సంప్రదించండి.',
  },
];

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_REMEDIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

interface HomeRemediesScreenProps {
  language: Language;
  onBack: () => void;
}

export function HomeRemediesScreen({ language, onBack }: HomeRemediesScreenProps) {
  const te = language === 'te';
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<RemedyCategoryKey>('all');
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [selectedRemedy, setSelectedRemedy] = useState<HomeRemedyItem | null>(null);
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
    persistHealthKey('sv_farms_saved_home_remedies_v1', savedIds);
  }, [savedIds]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [id, ...prev];
      setToast(
        exists
          ? te ? 'సేవ్ నుండి తొలగించబడింది' : 'Removed from Saved'
          : te ? 'చిట్కా సేవ్ అయింది' : 'Remedy Saved'
      );
      window.setTimeout(() => setToast(''), 2000);
      return next;
    });
  };

  const filteredRemedies = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return HOME_REMEDIES.filter((rem) => {
      if (activeCategory === 'saved' && !savedIds.includes(rem.id)) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'saved' &&
        !rem.categories.includes(activeCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        rem.titleEn.toLowerCase().includes(q) ||
        rem.titleTe.toLowerCase().includes(q) ||
        rem.tagEn.toLowerCase().includes(q) ||
        rem.tagTe.toLowerCase().includes(q)
      );
    });
  }, [searchText, activeCategory, savedIds]);

  const buildShareUrl = (rem: HomeRemedyItem) => {
    const lines = te
      ? [
          `KodiMitra - ఇంటి చిట్కా`,
          `${rem.titleTe}`,
          `సమస్య: ${rem.tagTe}`,
          ``,
          `కావలసినవి (10 కోళ్లకు):`,
          ...rem.ingredients.map((i) => `- ${i.itemTe}: ${i.qty10}`),
          ``,
          `ఎలా ఇవ్వాలి: ${rem.howToGiveTe} (${rem.daysTe})`,
          `జాగ్రత్త: ${rem.cautionTe}`,
        ]
      : [
          `KodiMitra - Home Remedy`,
          `${rem.titleEn}`,
          `For: ${rem.tagEn}`,
          ``,
          `Ingredients (10 birds):`,
          ...rem.ingredients.map((i) => `- ${i.itemEn}: ${i.qty10}`),
          ``,
          `How to give: ${rem.howToGiveEn} (${rem.daysEn})`,
          `Caution: ${rem.cautionEn}`,
        ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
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
            {te ? 'ఇంటి చిట్కాలు' : 'Home Remedies'}
          </h1>
        </div>
      </div>

      {/* Top Warning Card - Light Orange */}
      <section className="rounded-[18px] border border-[#F97316]/35 border-l-[5px] border-l-[#F97316] bg-[#FFF7ED] p-3.5 shadow-xs">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F97316]" />
          <p className="text-[11.5px] font-bold leading-snug text-[#9A3412]">
            {te
              ? 'ఇంటి చిట్కాలు చిన్న సమస్యలకు మాత్రమే. కోళ్లు తినకపోతే, తీవ్ర అనారోగ్యంతో ఉంటే, లేదా మరణాలు పెరిగితే వెంటనే పశువైద్యుడిని సంప్రదించండి.'
              : 'Home remedies are for mild problems only. If birds are very sick, not eating, or deaths increase, contact a Vet immediately.'}
          </p>
        </div>
      </section>

      {/* Search Box */}
      <div className="relative px-0.5">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/55" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder={te ? 'చిట్కా వెతకండి' : 'Search remedy'}
          className="min-h-[46px] w-full rounded-2xl border border-[#0B4D2E]/15 bg-white pl-10 pr-9 text-sm font-bold text-[#0B4D2E] shadow-xs placeholder:font-semibold placeholder:text-[#4B5C50]/65 focus:border-[#F97316] focus:outline-none"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => setSearchText('')}
            aria-label={te ? 'శోధన క్లియర్ చేయి' : 'Clear search'}
            className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B4D2E]/10 text-[#0B4D2E]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filter Chips */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTER_CHIPS.map((chip) => {
          const active = activeCategory === chip.key;
          const isSavedChip = chip.key === 'saved';
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setActiveCategory(chip.key)}
              className={`flex shrink-0 items-center justify-center rounded-2xl border px-3.5 py-2 text-center transition-colors ${
                active
                  ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                  : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
              }`}
            >
              <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold leading-tight">
                {isSavedChip && <Heart className="h-3 w-3" fill={active ? '#F97316' : 'none'} />}
                {te ? chip.te : chip.en}
                {isSavedChip && savedIds.length > 0 ? ` (${savedIds.length})` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Remedies Cards List */}
      <div className="space-y-2.5">
        {filteredRemedies.length === 0 ? (
          <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
            <Bookmark className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
            <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
              {activeCategory === 'saved'
                ? te ? 'ఇంకా ఏ చిట్కాను సేవ్ చేయలేదు' : 'No saved remedies yet'
                : te ? 'సరైన చిట్కా కనుగొనబడలేదు' : 'No matching remedies found'}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
              {activeCategory === 'saved'
                ? te ? 'హార్ట్ ఐకాన్ నొక్కి సేవ్ చేయండి.' : 'Tap the heart icon to save remedies.'
                : te ? 'వేరే పేరుతో వెతకండి.' : 'Try searching with a different keyword.'}
            </p>
          </div>
        ) : (
          filteredRemedies.map((rem) => {
            const Icon = rem.icon;
            const isSaved = savedIds.includes(rem.id);
            const isOrange = rem.tone === 'orange';
            return (
              <div
                key={rem.id}
                className="flex items-center gap-2 rounded-[18px] border border-[#0B4D2E]/10 bg-white p-3 shadow-[0_3px_10px_rgba(11,77,46,0.06)]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedRemedy(rem)}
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
                      {te ? rem.titleTe : rem.titleEn}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#FFFDF0] px-2 py-0.5 text-[10px] font-bold text-[#0B4D2E] border border-[#0B4D2E]/12">
                        {te ? rem.tagTe : rem.tagEn}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(rem.id)}
                    aria-label={
                      isSaved
                        ? te ? 'సేవ్ నుండి తొలగించు' : 'Remove saved remedy'
                        : te ? 'చిట్కా సేవ్ చేయి' : 'Save remedy'
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                      isSaved
                        ? 'border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                        : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]/50'
                    }`}
                  >
                    <Heart className="h-4 w-4" fill={isSaved ? '#F97316' : 'none'} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRemedy(rem)}
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-[#0B4D2E]"
                  >
                    <span>{te ? 'చూడండి' : 'View'}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Remedy Detail Bottom Sheet / Modal */}
      {selectedRemedy && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setSelectedRemedy(null)}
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
                    selectedRemedy.tone === 'orange'
                      ? 'bg-[#F97316]/20 text-[#F97316]'
                      : 'bg-[#16A34A]/18 text-[#0B4D2E]'
                  }`}
                >
                  <selectedRemedy.icon className="h-6 w-6" strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
                    {te ? selectedRemedy.titleTe : selectedRemedy.titleEn}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRemedy(null)}
                aria-label={te ? 'వివరాలు మూసివేయి' : 'Close detail'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0B4D2E] shadow-xs"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              {/* For which problem */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F97316]">
                  {te ? 'ఏ సమస్యకు' : 'For Which Problem'}
                </p>
                <p className="mt-1 text-[12.5px] font-bold text-[#0B4D2E]">
                  {te ? selectedRemedy.tagTe : selectedRemedy.tagEn}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#4B5C50]">
                  {te ? selectedRemedy.forProblemTe : selectedRemedy.forProblemEn}
                </p>
              </div>

              {/* Ingredients - 10 birds vs 100 birds */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="mb-2 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'కావలసినవి' : 'Ingredients'}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[#0B4D2E]/12 text-[#0B4D2E]">
                        <th className="pb-1.5 pr-2 font-extrabold">{te ? 'పదార్థం' : 'Item'}</th>
                        <th className="pb-1.5 pr-2 font-extrabold text-[#16A34A]">
                          {te ? '10 కోళ్లకు' : '10 Birds'}
                        </th>
                        <th className="pb-1.5 font-extrabold text-[#F97316]">
                          {te ? '100 కోళ్లకు' : '100 Birds'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B4D2E]/8">
                      {selectedRemedy.ingredients.map((ing, i) => (
                        <tr key={i}>
                          <td className="py-1.5 pr-2 font-bold text-[#0B4D2E]">
                            {te ? ing.itemTe : ing.itemEn}
                          </td>
                          <td className="py-1.5 pr-2 font-bold text-[#0B4D2E] whitespace-nowrap">
                            {ing.qty10}
                          </td>
                          <td className="py-1.5 font-bold text-[#0B4D2E] whitespace-nowrap">
                            {ing.qty100}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* How to prepare */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="mb-2 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'తయారు చేసే విధానం' : 'How to Prepare'}
                </p>
                <ol className="space-y-1.5 text-[11.5px] font-semibold text-[#0B4D2E]">
                  {(te ? selectedRemedy.prepareTe : selectedRemedy.prepareEn).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[10px] font-extrabold text-white">
                        {idx + 1}
                      </span>
                      <p className="font-bold text-[#0B4D2E]">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>

              {/* How to give + Days */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  <Clock className="h-4 w-4 text-[#16A34A]" />
                  <span>{te ? 'ఎలా ఇవ్వాలి' : 'How to Give'}</span>
                </div>
                <p className="mt-1 text-[11.5px] font-bold text-[#0B4D2E]">
                  {te ? selectedRemedy.howToGiveTe : selectedRemedy.howToGiveEn}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#16A34A]/15 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B4D2E]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{te ? selectedRemedy.daysTe : selectedRemedy.daysEn}</span>
                </p>
              </div>

              {/* Dosage: Chick, Hen, Rooster separate */}
              <div className="rounded-2xl border border-[#0B4D2E]/10 bg-white p-3">
                <p className="mb-2 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'మోతాదు' : 'Dosage'}
                </p>
                <div className="space-y-1.5 text-[11px]">
                  <div className="rounded-xl bg-[#FFFDF0] px-3 py-2">
                    <span className="font-extrabold text-[#F97316]">
                      {te ? 'కోడిపిల్ల: ' : 'Chick: '}
                    </span>
                    <span className="font-bold text-[#0B4D2E]">
                      {te ? selectedRemedy.dosageChickTe : selectedRemedy.dosageChickEn}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#FFFDF0] px-3 py-2">
                    <span className="font-extrabold text-[#16A34A]">
                      {te ? 'కోడిపెట్ట: ' : 'Hen: '}
                    </span>
                    <span className="font-bold text-[#0B4D2E]">
                      {te ? selectedRemedy.dosageHenTe : selectedRemedy.dosageHenEn}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#FFFDF0] px-3 py-2">
                    <span className="font-extrabold text-[#0B4D2E]">
                      {te ? 'కోడిపుంజు: ' : 'Rooster: '}
                    </span>
                    <span className="font-bold text-[#0B4D2E]">
                      {te ? selectedRemedy.dosageRoosterTe : selectedRemedy.dosageRoosterEn}
                    </span>
                  </div>
                </div>
              </div>

              {/* Caution Red/Orange Warning Box */}
              <div className="rounded-2xl border-2 border-[#F97316] bg-[#FEF2F2] p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                  <div>
                    <p className="text-[12px] font-extrabold text-[#991B1B]">
                      {te ? 'జాగ్రత్త' : 'Caution'}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#7F1D1D]">
                      {te ? selectedRemedy.cautionTe : selectedRemedy.cautionEn}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Save, Share WhatsApp, Call Vet */}
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => toggleSave(selectedRemedy.id)}
                  className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold shadow-sm active:scale-[0.98] ${
                    savedIds.includes(selectedRemedy.id)
                      ? 'border-2 border-[#F97316] bg-[#FFF7ED] text-[#F97316]'
                      : 'bg-[#F97316] text-white'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={savedIds.includes(selectedRemedy.id) ? '#F97316' : 'none'}
                  />
                  <span>
                    {savedIds.includes(selectedRemedy.id)
                      ? te ? 'సేవ్ అయింది' : 'Saved'
                      : te ? 'సేవ్ చేయి' : 'Save Remedy'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildShareUrl(selectedRemedy)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{te ? 'WhatsApp షేర్' : 'Share WhatsApp'}</span>
                  </a>

                  <a
                    href="tel:1962"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-3 text-xs font-extrabold text-white shadow-xs active:scale-[0.98]"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{te ? 'వెట్‌కి కాల్' : 'Call Vet'}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
