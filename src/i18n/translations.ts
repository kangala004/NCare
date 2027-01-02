import type { Language } from '../types';

export const DEFAULT_LANGUAGE: Language = 'en';

export const TRANSLATIONS = {
  // Brand & Global
  appName: { te: 'KodiMitra', en: 'KodiMitra' },
  appSubtitle: {
    te: 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు',
    en: 'Poultry, Goat & Sheep Farm Companion',
  },
  tagline: {
    te: 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు',
    en: 'Poultry, Goat & Sheep Farm Companion',
  },
  loading: { te: 'లోడ్ అవుతోంది...', en: 'Loading...' },
  save: { te: 'సేవ్ చేయి', en: 'Save' },
  cancel: { te: 'రద్దు', en: 'Cancel' },
  close: { te: 'మూసివేయి', en: 'Close' },
  back: { te: 'వెనుకకు', en: 'Back' },
  delete: { te: 'తొలగించు', en: 'Delete' },
  edit: { te: 'మార్చు', en: 'Edit' },
  add: { te: 'జోడించు', en: 'Add' },
  search: { te: 'వెతకండి', en: 'Search' },
  all: { te: 'అన్నీ', en: 'All' },
  viewAll: { te: 'అన్నీ చూడు', en: 'View All' },
  call: { te: 'కాల్ చేయి', en: 'Call' },
  whatsapp: { te: 'వాట్సాప్', en: 'WhatsApp' },
  share: { te: 'షేర్', en: 'Share' },
  retry: { te: 'మళ్ళీ ప్రయత్నించు', en: 'Try Again' },
  done: { te: 'పూర్తి', en: 'Done' },
  offlineSaved: {
    te: 'ఇంటర్నెట్ లేదు. సేవ్ చేసిన వివరాలు తర్వాత ఆటోమేటిక్‌గా సింక్ అవుతాయి.',
    en: 'Offline. Saved entries will sync automatically when back online.',
  },
  notSpecified: { te: 'పేర్కొనలేదు', en: 'Not specified' },
  enableGps: { te: 'GPS లొకేషన్ ఆన్ చేయి', en: 'Enable GPS Location' },
  detectingGps: { te: 'మీ స్థానం వెతుకుతోంది...', en: 'Finding your location...' },
  gpsUnavailable: {
    te: 'మీ స్థానం దొరకలేదు. ఊరు ఎంచుకోండి.',
    en: 'Location unavailable. Pick your town.',
  },

  // Bottom Navigation (Rule #8: Home, Batch, AI Doctor, Market, Money)
  navHome: { te: 'హోమ్', en: 'Home' },
  navBatch: { te: 'బ్యాచ్', en: 'Batch' },
  navAiDoctor: { te: 'AI డాక్టర్', en: 'AI Doctor' },
  navMarket: { te: 'మార్కెట్', en: 'Market' },
  navMoney: { te: 'డబ్బులు', en: 'Money' },

  // Login / Phone OTP
  loginHeading: { te: 'ఫోన్ నంబర్‌తో లాగిన్', en: 'Login with Phone Number' },
  loginSub: {
    te: 'మీ ఫామ్ వివరాలు సురక్షితంగా సేవ్ అవుతాయి',
    en: 'Your farm records stay safely synced',
  },
  farmerNameLabel: { te: 'మీ పేరు', en: 'Your Name' },
  farmerNamePlaceholder: { te: 'మీ పేరు రాయండి', en: 'Enter your name' },
  mobileLabel: { te: 'మొబైల్ నంబర్', en: 'Mobile Number' },
  mobilePlaceholder: { te: '10 అంకెల నంబర్', en: '10-digit mobile number' },
  sendOtp: { te: 'OTP పంపండి', en: 'Send OTP' },
  sendingOtp: { te: 'పంపుతోంది...', en: 'Sending...' },
  enterOtp: { te: '6 అంకెల OTP నమోదు చేయండి', en: 'Enter 6-digit OTP' },
  verifyOtp: { te: 'లాగిన్ అవ్వండి', en: 'Verify & Login' },
  verifyingOtp: { te: 'తనిఖీ చేస్తోంది...', en: 'Verifying...' },
  resendOtp: { te: 'OTP మళ్ళీ పంపండి', en: 'Resend OTP' },
  changeNumber: { te: 'నంబర్ మార్చు', en: 'Change Number' },
  otpSentTo: { te: 'OTP పంపబడింది', en: 'OTP sent to' },
  errNameRequired: { te: 'దయచేసి మీ పేరు రాయండి', en: 'Please enter your name' },
  errPhoneInvalid: {
    te: 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి',
    en: 'Enter a valid 10-digit mobile number',
  },
  errOtpInvalid: { te: 'సరైన 6 అంకెల OTP ఇవ్వండి', en: 'Enter the 6-digit OTP code' },
  errOtpWrong: { te: 'OTP తప్పు. మళ్ళీ ప్రయత్నించండి.', en: 'Wrong OTP. Please try again.' },
  errPhoneAuthDisabled: {
    te: 'Firebase Console లో Phone లాగిన్ ఆన్ చేయలేదు.',
    en: 'Phone sign-in is not enabled yet in Firebase Console.',
  },
  errQuota: {
    te: 'చాలాసార్లు ప్రయత్నించారు. కొంచెం సేపట్లో మళ్ళీ చూడండి.',
    en: 'Too many attempts. Please try again shortly.',
  },
  errCaptcha: {
    te: 'భద్రతా తనిఖీ విఫలమైంది. మళ్ళీ ప్రయత్నించండి.',
    en: 'Verification check failed. Please try again.',
  },
  loginPrivacyNote: {
    te: 'మీ ఫోన్ నంబర్ ఇతర రైతులకు కనిపించదు.',
    en: 'Your phone number stays hidden from other farmers.',
  },

  // Home Dashboard
  namaste: { te: 'నమస్కారం', en: 'Namaste' },
  farmerDefault: { te: 'రైతు', en: 'Farmer' },
  tapForLocation: { te: 'లొకేషన్ కోసం నొక్కండి', en: 'Tap for location' },
  addFirstBatch: { te: 'మొదటి బ్యాచ్ జోడించు', en: 'Add First Batch' },
  emptyFarmTitle: { te: 'ఇంకా కోళ్ల బ్యాచ్ లేదు', en: 'No chicken batches yet' },
  emptyFarmDesc: {
    te: 'మీ కోళ్ల వివరాలు, టీకాలు, గుడ్లు, ఖర్చులు నమోదు చేయడానికి మొదటి బ్యాచ్ జోడించండి.',
    en: 'Add your first batch to track birds, vaccines, eggs, and expenses.',
  },
  totalBirds: { te: 'మొత్తం కోళ్లు', en: 'Total Birds' },
  avgWeight: { te: 'సగటు బరువు (గ్రా)', en: 'Avg Weight (g)' },
  todaysEggs: { te: 'నేటి గుడ్లు', en: "Today's Eggs" },
  deadToday: { te: 'నేటి మరణాలు', en: 'Dead Today' },
  monthlyProfit: { te: 'ఈ నెల లాభం', en: 'Monthly Profit' },
  monthlyIncome: { te: 'ఆదాయం', en: 'Income' },
  monthlyExpense: { te: 'ఖర్చు', en: 'Expense' },
  dailyTasks: { te: 'రోజువారీ పనులు', en: 'Daily Tasks' },
  quickActions: { te: 'త్వరిత చర్యలు', en: 'Quick Actions' },
  scanBird: { te: 'కోడి స్కాన్', en: 'Scan Bird' },
  symptomCheck: { te: 'లక్షణాలు చూడు', en: 'Check Symptoms' },
  vaccines: { te: 'టీకాలు', en: 'Vaccines' },
  feedCalc: { te: 'మేత లెక్క', en: 'Feed Calc' },
  eggs: { te: 'గుడ్లు', en: 'Eggs' },
  money: { te: 'డబ్బులు', en: 'Money' },
  mortality: { te: 'మరణాలు', en: 'Deaths' },
  weight: { te: 'బరువు', en: 'Weight' },
  vetMap: { te: 'డాక్టర్ మ్యాప్', en: 'Vet Map' },
  community: { te: 'రైతుల చాట్', en: 'Farmer Chat' },
  voiceHelper: { te: 'తెలుగు వాయిస్', en: 'Telugu Voice' },
  liveRates: { te: 'మార్కెట్ ధరలు', en: 'Market Prices' },
  shopPlans: { te: 'పార్ట్‌నర్ షాప్', en: 'Partner Shop' },
  upcomingVaccine: { te: 'తదుపరి టీకా', en: 'Next Vaccine' },
  noUpcomingVaccine: { te: 'పెండింగ్ టీకాలు లేవు', en: 'No pending vaccines' },
  batchSummary: { te: 'నా బ్యాచ్‌లు', en: 'My Batches' },
  mortalityRate: { te: 'మరణాల శాతం', en: 'Mortality Rate' },
  chicksLabel: { te: 'పిల్లలు', en: 'Chicks' },
  gramsUnit: { te: 'గ్రా', en: 'g' },
  birdsUnit: { te: 'కోళ్లు', en: 'birds' },

  // Batches Screen
  myBatches: { te: 'నా బ్యాచ్‌లు', en: 'My Batches' },
  newBatch: { te: 'కొత్త బ్యాచ్', en: 'New Batch' },
  noBatchesTitle: { te: 'బ్యాచ్‌లు ఏవీ లేవు', en: 'No batches yet' },
  noBatchesDesc: {
    te: 'మీ నాటుకోళ్ల పెంపకం లెక్కలు ప్రారంభించడానికి మొదటి బ్యాచ్ జోడించండి.',
    en: 'Start tracking your native chicken flock by adding your first batch.',
  },
  breed: { te: 'జాతి', en: 'Breed' },
  startDate: { te: 'ప్రారంభ తేదీ', en: 'Start Date' },
  daysOld: { te: 'రోజులు', en: 'days old' },
  active: { te: 'నడుస్తోంది', en: 'Active' },
  soldOut: { te: 'అమ్ముడైంది', en: 'Sold' },

  // AI Doctor Screens
  aiDoctorTitle: { te: 'AI డాక్టర్', en: 'AI Doctor' },
  aiDoctorSub: { te: '2 నిమిషాల్లో కోడి ఆరోగ్యం తనిఖీ చేయండి', en: 'Check bird health in 2 minutes' },
  cameraScanTitle: { te: 'ఫోటో స్కాన్', en: 'Photo Scan' },
  cameraScanDesc: { te: 'కోడి ఫోటో తీసి వ్యాధి అనుమానం తెలుసుకోండి', en: 'Snap a photo to check signs' },
  symptomCheckTitle: { te: 'లక్షణాల తనిఖీ', en: 'Symptom Check' },
  symptomCheckDesc: { te: 'ఇంటర్నెట్ లేకపోయినా పనిచేస్తుంది', en: 'Works even without internet' },
  vetLocatorTitle: { te: 'వెటర్నరీ డాక్టర్లు', en: 'Nearby Vets' },
  vetLocatorDesc: { te: 'మీ GPS ఆధారంగా దగ్గరలోని క్లినిక్‌లు', en: 'Clinics near your GPS location' },
  recentScans: { te: 'గత స్కాన్‌లు', en: 'Recent Scans' },
  noScansYet: { te: 'ఇంకా స్కాన్‌లు చేయలేదు', en: 'No scans yet' },
  checkSymptomsBtn: { te: 'లక్షణాలు ఎంచుకోండి', en: 'Select Symptoms' },
  scanDisclaimer: {
    te: 'ఇది ప్రాథమిక సమాచారం మాత్రమే. తీవ్రమైన లక్షణాలు ఉంటే పశువైద్యుడిని సంప్రదించండి.',
    en: 'Preliminary guidance only. Consult a veterinarian for serious signs.',
  },
  aiScanOfflineError: {
    te: 'ఫోటో విశ్లేషణకు ఇంటర్నెట్ అవసరం. ఇప్పుడే లక్షణాల తనిఖీ వాడండి.',
    en: 'Internet is needed for photo analysis. Use Symptom Check offline.',
  },
  takePhoto: { te: 'ఫోటో తీయి', en: 'Take Photo' },
  uploadPhoto: { te: 'గ్యాలరీ నుండి ఎంచుకో', en: 'Choose Photo' },
  analyzePhoto: { te: 'స్కాన్ చేయి', en: 'Analyze Photo' },
  analyzing: { te: 'పరిశీలిస్తోంది...', en: 'Analyzing...' },
  likelyIssue: { te: 'అనుమానిత సమస్య', en: 'Possible Issue' },
  firstAid: { te: 'మొదటి సహాయం', en: 'First Aid' },
  prevention: { te: 'నివారణ', en: 'Prevention' },
  seeVet: { te: 'డాక్టర్‌ను ఎప్పుడు కలవాలి', en: 'When to See a Vet' },
  riskHigh: { te: 'ఎక్కువ ప్రమాదం', en: 'High Risk' },
  riskMedium: { te: 'మధ్యస్థ ప్రమాదం', en: 'Medium Risk' },
  riskLow: { te: 'తక్కువ ప్రమాదం', en: 'Low Risk' },
  resetSymptoms: { te: 'క్లియర్ చేయి', en: 'Clear' },
  selectAtLeastOne: { te: 'కనీసం ఒక లక్షణం ఎంచుకోండి', en: 'Select at least one symptom' },

  // Market Screen
  marketTitle: { te: 'నాటుకోడి మార్కెట్', en: 'Poultry Market' },
  sellFarmBtn: { te: 'నేను అమ్ముతాను', en: 'Sell' },
  postAdBtn: { te: 'ప్రకటన పెట్టు', en: 'Post Ad' },
  myAdsBtn: { te: 'నా ప్రకటనలు', en: 'My Ads' },
  buyRequestsBtn: { te: 'కొనుగోలు అభ్యర్థనలు', en: 'Buy Requests' },
  approvedFarmsBtn: { te: 'అనుమతి పొందిన ఫామ్స్', en: 'Approved Farms' },
  showAllAreas: { te: 'అన్ని ప్రాంతాలు', en: 'All Areas' },
  nearMe: { te: 'నా దగ్గర', en: 'Near Me' },
  gridView: { te: 'గ్రిడ్', en: 'Grid' },
  mapView: { te: 'మ్యాప్', en: 'Map' },
  areaView: { te: 'ప్రాంతం', en: 'Area' },
  noAdsTitle: {
    te: 'ఇంకా ప్రకటనలు లేవు – మొదటి ప్రకటన పోస్ట్ చేయండి',
    en: 'No ads yet – post the first ad',
  },
  noAdsDesc: {
    te: 'అమ్మడానికి కోళ్లు, పుంజులు, పిల్లలు, గుడ్లు లేదా ప్రజనన కోళ్లు ఉన్నాయా? "ప్రకటన పెట్టు" నొక్కండి.',
    en: 'Have hens, roosters, chicks, eggs, or breeding birds? Tap "Post Ad" to list them.',
  },
  phoneHiddenLabel: { te: 'నంబర్ భద్రతగా ఉంది', en: 'Number hidden' },
  contactSeller: { te: 'విక్రేతను సంప్రదించు', en: 'Contact Seller' },
  contactBuyer: { te: 'కొనుగోలుదారును సంప్రదించు', en: 'Contact Buyer' },
  catAll: { te: 'అన్నీ', en: 'All' },
  catNattuKodi: { te: 'నాటుకోడి', en: 'Nattu Kodi' },
  catPunju: { te: 'పుంజులు', en: 'Roosters' },
  catPillalu: { te: 'పిల్లలు', en: 'Chicks' },
  catGudlu: { te: 'గుడ్లు', en: 'Eggs' },
  perKg: { te: 'కిలోకు', en: '/kg' },
  perPiece: { te: 'ఒక్కటి', en: '/pc' },
  soldBadge: { te: 'అమ్ముడైంది', en: 'Sold' },
  activeBadge: { te: 'అందుబాటులో', en: 'Available' },
  ageLabel: { te: 'వయస్సు', en: 'Age' },
  weightLabel: { te: 'బరువు', en: 'Weight' },
  qtyLabel: { te: 'సంఖ్య', en: 'Qty' },
  locationLabel: { te: 'స్థలం', en: 'Location' },
  saveAd: { te: 'సేవ్ చేయి', en: 'Save' },
  savedAd: { te: 'సేవ్ అయింది', en: 'Saved' },
  reportAd: { te: 'రిపోర్ట్', en: 'Report' },
  searchAdsPlaceholder: { te: 'కోడి, ఊరు, జాతి వెతకండి...', en: 'Search bird, village, breed...' },

  // Money Screen
  moneyTitle: { te: 'డబ్బుల లెక్కలు', en: 'Money & Profit' },
  addIncome: { te: 'ఆదాయం జోడించు', en: 'Add Income' },
  addExpense: { te: 'ఖర్చు జోడించు', en: 'Add Expense' },
  noMoneyTitle: { te: 'ఇంకా ఆదాయ ఖర్చులు లేవు', en: 'No money records yet' },
  noMoneyDesc: {
    te: 'కోళ్ల అమ్మకం, మేత, మందుల ఖర్చులు నమోదు చేయండి.',
    en: 'Record bird sales, feed, and medicine expenses.',
  },
  profitLabel: { te: 'నికర లాభం', en: 'Net Profit' },

  // Settings & Profile
  settingsTitle: { te: 'సెట్టింగ్స్', en: 'Settings' },
  profileTitle: { te: 'నా ప్రొఫైల్', en: 'My Profile' },
  languageTitle: { te: 'భాష', en: 'Language' },
  alertsTitle: { te: 'అలర్ట్‌లు', en: 'Alerts' },
  backupTitle: { te: 'బ్యాకప్ & రిపోర్ట్', en: 'Backup & Report' },
  helpTitle: { te: 'సహాయం', en: 'Help' },
  aboutTitle: { te: 'యాప్ గురించి', en: 'About' },
  adminPanelTitle: { te: 'అడ్మిన్ ప్యానెల్', en: 'Admin Panel' },
  logoutBtn: { te: 'లాగౌట్', en: 'Logout' },
  villageLabel: { te: 'ఊరు / పట్టణం', en: 'Village / Town' },
  phonePrivateHint: {
    te: 'ఈ ఫోన్ నంబర్ మీ ప్రొఫైల్‌లో మాత్రమే కనిపిస్తుంది.',
    en: 'Your phone number is visible only in your profile.',
  },
  profileSaved: { te: 'ప్రొఫైల్ సేవ్ అయింది', en: 'Profile saved' },
  feedPriceLabel: { te: 'మేత ధర (₹/కిలో)', en: 'Feed Price (₹/kg)' },
  eggPriceLabel: { te: 'గుడ్డు ధర (₹)', en: 'Egg Price (₹)' },

  // Community Chat
  chatTitle: { te: 'రైతుల చాట్', en: 'Farmer Chat' },
  chatPlaceholder: { te: 'సందేశం రాయండి...', en: 'Write a message...' },
  sendBtn: { te: 'పంపు', en: 'Send' },
  chatSignInNeeded: {
    te: 'చాట్ చూడటానికి మరియు రాయడానికి ఫోన్ నంబర్‌తో లాగిన్ అవ్వండి.',
    en: 'Sign in with your phone number to join the farmer chat.',
  },
  chatNoMessages: {
    te: 'ఇంకా సందేశాలు లేవు. మొదటి సందేశం పంపండి!',
    en: 'No messages yet. Say hello to fellow farmers!',
  },
  chatRoomGeneral: { te: 'సాధారణం', en: 'General' },
  chatRoomDisease: { te: 'వ్యాధులు', en: 'Health' },
  chatRoomMarket: { te: 'మార్కెట్', en: 'Market' },
  chatRoomFeed: { te: 'మేత', en: 'Feed' },

  // Weather & Vet Map
  weatherTitle: { te: 'వాతావరణం', en: 'Weather' },
  gpsWeatherHint: {
    te: 'మీ ప్రాంతపు వాతావరణం కోసం GPS ఆన్ చేయండి',
    en: 'Enable GPS for local weather alerts',
  },
  vetSearchPlaceholder: { te: 'ఊరు లేదా పట్టణం వెతకండి...', en: 'Search village or town...' },
  useMyGps: { te: 'నా GPS వాడు', en: 'Use My GPS' },
  directions: { te: 'దారి చూడు', en: 'Directions' },
  nearbyVetsEmpty: {
    te: 'మీ ప్రాంతంలో వెటర్నరీ క్లినిక్‌లు చూపించడానికి GPS ఆన్ చేయండి లేదా ఊరు పేరు వెతకండి.',
    en: 'Enable GPS or search a town to find nearby veterinary clinics.',
  },

  // Egg Record & Incubator
  eggsTitle: { te: 'గుడ్ల రికార్డు', en: 'Egg Records' },
  noEggsYet: { te: 'ఇంకా గుడ్ల నమోదు లేదు', en: 'No egg records yet' },

  // Buy Requests
  buyReqTitle: { te: 'కొనుగోలు అభ్యర్థనలు', en: 'Buy Requests' },
  postBuyReq: { te: 'నాకు కావాలి', en: 'Post Request' },
  noBuyReq: { te: 'ప్రస్తుతం కొనుగోలు అభ్యర్థనలు లేవు', en: 'No open buy requests' },
  fulfilled: { te: 'పూర్తైంది', en: 'Fulfilled' },
  open: { te: 'తెరిచి ఉంది', en: 'Open' },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS;

export function t(lang: Language, key: TranslationKey): string {
  const entry = TRANSLATIONS[key];
  return entry ? entry[lang] : key;
}

export function pickLang(lang: Language, te: string, en: string): string {
  return lang === 'te' ? te : en;
}
