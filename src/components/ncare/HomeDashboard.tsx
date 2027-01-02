import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bird,
  BookOpen,
  Calculator,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Egg,
  FileText,
  HeartPulse,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Minus,
  Phone,
  Pill,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Square,
  Stethoscope,
  Store,
  Syringe,
  TrendingUp,
  UserRound,
  Wallet,
  Wheat,
  X,
} from 'lucide-react';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  getCategoryLabel,
  MARKET_LOCATION_PRESETS,
  type MarketGroup,
} from '../../data/marketAdsData';
import { ASSETS, CATEGORY_PHOTOS } from '../../data/ncareData';
import type {
  Language,
  MarketAd,
  NCareStore,
  PartnerType,
  ScreenId,
} from '../../types';
import { getUrgentHomeHatchAlerts } from '../../utils/broodingAlerts';
import { getTodayISO } from '../../utils/storage';
import {
  getNextVaccineSummaryForBatches,
  getVaccineStatusMeta,
} from '../../utils/vaccineSchedule';
import { getFeedStockSummary } from './FeedStockTrackerPanel';
import { LiveMarketRateCard } from './LiveMarketRateCard';
import { LiveMarketSheet, type LiveMarketSnapshot } from './LiveMarketSheet';
import type { PoultryHealthModuleId } from './PoultryHealthModulesScreen';
import { RoosterLogo } from './RoosterLogo';
import { WeatherAlertCard } from './WeatherAlertCard';

interface HomeDashboardProps {
  store: NCareStore;
  language: Language;
  marketAds?: MarketAd[];
  alertsCount?: number;
  overdueAlertsCount?: number;
  onNavigate: (screen: ScreenId) => void;
  onOpenMarket: (opts?: {
    query?: string;
    group?: 'all' | MarketGroup | 'verified';
    openFilters?: boolean;
    tab?: 'sell' | 'buy';
  }) => void;
  onSelectAd?: (adId: string) => void;
  onOpenAdPost?: () => void;
  onOpenHealthModule?: (moduleId: PoultryHealthModuleId) => void;
  onOpenPartnerCategory?: (category: 'all' | PartnerType) => void;
  onToggleAlerts?: () => void;
  onToggleLanguage?: () => void;
  onUpdateLocation?: (location: string) => void;
  onOpenVoice: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onToggleTask: (task: 'feedDone' | 'waterDone' | 'eggsDone' | 'cleanDone') => void;
}

type FeedMixType = 'home' | 'commercial' | 'mixed';

const AMAZON_AFFILIATE_LINK = 'https://link.amazon/B0j9EilNd';
const FARM_ESSENTIALS_IMG =
  '/assets/aistudio/Meta_AI_939770221_1695818208649467_4654822163553159301_n_20261230_181911_7a8322e6.webp';

const HOME_CATEGORIES: Array<{
  group: MarketGroup;
  photo: string;
  te: string;
  en: string;
}> = [
  { group: 'birds', photo: CATEGORY_PHOTOS['nattu-kodi'], te: 'నాటు కోడి', en: 'Nattu Kodi' },
  { group: 'ducks', photo: CATEGORY_PHOTOS.ducks, te: 'బాతులు', en: 'Ducks' },
  { group: 'quail', photo: CATEGORY_PHOTOS.quail, te: 'కౌజు పిట్టలు', en: 'Quail' },
  { group: 'goats', photo: CATEGORY_PHOTOS.goats, te: 'మేకలు', en: 'Goats' },
  { group: 'sheep', photo: CATEGORY_PHOTOS.sheep, te: 'గొర్రెలు', en: 'Sheep' },
];

export function HomeDashboard({
  store,
  language,
  marketAds = [],
  alertsCount = 0,
  overdueAlertsCount = 0,
  onNavigate,
  onOpenMarket,
  onSelectAd,
  onOpenAdPost,
  onOpenHealthModule,
  onOpenPartnerCategory,
  onToggleAlerts,
  onToggleLanguage,
  onUpdateLocation,
  onOpenVoice,
  onOpenLogin,
  onLogout,
  onToggleTask,
}: HomeDashboardProps) {
  const te = language === 'te';
  const [searchText, setSearchText] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locationDraft, setLocationDraft] = useState(
    store.farmerProfile?.village || store.settings.farmLocation || ''
  );
  const [openingAmazon, setOpeningAmazon] = useState(false);
  const [amazonError, setAmazonError] = useState('');
  const [liveSheetOpen, setLiveSheetOpen] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMarketSnapshot | null>(null);
  const [imgErrs, setImgErrs] = useState<Record<string, boolean>>({});

  // Compact inline Feed Calculator preserved
  const [calcBirds, setCalcBirds] = useState(120);
  const [avgWeightGrams, setAvgWeightGrams] = useState(1000);
  const [feedType, setFeedType] = useState<FeedMixType>('home');

  const today = getTodayISO();
  const monthPrefix = today.slice(0, 7);

  const currentLocation =
    store.farmerProfile?.village ||
    store.settings.farmLocation ||
    (te ? 'తెలంగాణ & AP' : 'Telangana & AP');

  const totalAlive = store.batches.reduce((sum, b) => sum + b.aliveCount, 0);
  const todayEggs = store.eggRecords[today] ?? 0;

  const nextSummary = getNextVaccineSummaryForBatches(store.batches);
  const nextStatus = nextSummary
    ? nextSummary.status
    : store.batches.length > 0
      ? 'done'
      : 'upcoming';
  const nextStatusMeta = getVaccineStatusMeta(nextStatus, language);
  const nextName = nextSummary
    ? te
      ? nextSummary.vaccine.nameTe.split(' ')[0]
      : nextSummary.vaccine.nameEn.split(' ')[0]
    : store.batches.length > 0
      ? te
        ? 'అన్నీ'
        : 'All'
      : te
        ? 'బ్యాచ్ లేదు'
        : 'No batch';
  const nextValue = !nextSummary
    ? store.batches.length > 0
      ? '✓'
      : '—'
    : nextSummary.diff < 0
      ? `${Math.abs(nextSummary.diff)}d`
      : nextSummary.diff === 0
        ? te
          ? 'ఈరోజు'
          : 'Today'
        : `${nextSummary.diff}d`;
  const nextSub = !nextSummary
    ? store.batches.length > 0
      ? nextStatusMeta.label
      : te
        ? 'జోడించు'
        : 'Add'
    : nextStatusMeta.label;

  const monthIncome = store.moneyEntries
    .filter((e) => e.date.startsWith(monthPrefix) && e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const monthExpense = store.moneyEntries
    .filter((e) => e.date.startsWith(monthPrefix) && e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const monthProfit = monthIncome - monthExpense;

  const perBirdGrams =
    avgWeightGrams <= 300 ? 35 : avgWeightGrams <= 800 ? 75 : avgWeightGrams <= 1200 ? 95 : 115;
  const totalDailyKg = (calcBirds * perBirdGrams) / 1000;
  const grainsKg =
    feedType === 'home'
      ? Math.round(totalDailyKg * 0.62)
      : feedType === 'commercial'
        ? Math.round(totalDailyKg * 0.9)
        : Math.round(totalDailyKg * 0.72);
  const greensKg =
    feedType === 'home'
      ? Math.max(1, Math.round(totalDailyKg * 0.32))
      : feedType === 'commercial'
        ? Math.max(1, Math.round(totalDailyKg * 0.1))
        : Math.max(1, Math.round(totalDailyKg * 0.25));
  const dailyCostRs = Math.round(
    totalDailyKg *
      (feedType === 'home'
        ? store.settings.feedPricePerKg * 0.75
        : feedType === 'commercial'
          ? store.settings.feedPricePerKg
          : store.settings.feedPricePerKg * 0.88)
  );

  const tasks = [
    {
      key: 'feedDone' as const,
      label: te ? 'దాణా వేయి' : 'Give feed',
      sub: te ? 'ఉదయం & సాయంత్రం' : 'Morning & evening',
      done: store.dailyTasks.date === today ? store.dailyTasks.feedDone : false,
    },
    {
      key: 'waterDone' as const,
      label: te ? 'నీళ్ళు మార్చు' : 'Change water',
      sub: te ? 'శుభ్రమైన తాగునీరు' : 'Fresh clean water',
      done: store.dailyTasks.date === today ? store.dailyTasks.waterDone : false,
    },
    {
      key: 'eggsDone' as const,
      label: te ? 'గుడ్లు తీయి' : 'Collect eggs',
      sub: te ? 'గుడ్ల రికార్డు సేవ్ చేయండి' : 'Log daily count',
      done: store.dailyTasks.date === today ? store.dailyTasks.eggsDone : false,
    },
    {
      key: 'cleanDone' as const,
      label: te ? 'షెడ్ & పాత్రల శుభ్రత' : 'Clean shed & bowls',
      sub: te ? 'ఫీడర్లు, డ్రింకర్లు, పొట్టు పరిశీలన' : 'Wash feeders, drinkers & litter',
      done: store.dailyTasks.date === today ? Boolean(store.dailyTasks.cleanDone) : false,
    },
  ];

  const activeMarketAds = marketAds.filter((a) => a.status === 'active').slice(0, 8);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onOpenMarket({ query: searchText.trim(), group: 'all', openFilters: false, tab: 'sell' });
  };

  const handleSaveLocation = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    onUpdateLocation?.(clean);
    setLocationDraft(clean);
    setShowLocationModal(false);
  };

  const handleOpenAmazon = () => {
    if (openingAmazon) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAmazonError(
        te ? 'మీ ఇంటర్నెట్ కనెక్షన్‌ని తనిఖీ చేయండి.' : 'Check your internet connection.'
      );
      return;
    }
    setAmazonError('');
    setOpeningAmazon(true);
    window.setTimeout(() => {
      try {
        const link = document.createElement('a');
        link.href = AMAZON_AFFILIATE_LINK;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        window.setTimeout(() => setOpeningAmazon(false), 600);
      }
    }, 300);
  };

  const healthItems: Array<{
    id: PoultryHealthModuleId;
    label: string;
    icon: typeof HeartPulse;
    tint: string;
  }> = [
    { id: 'health-dashboard', label: te ? 'ఆరోగ్యం' : 'Health', icon: HeartPulse, tint: 'bg-[#E8F5E9] text-[#0B4D2E]' },
    { id: 'medicine-guide', label: te ? 'మందులు' : 'Medicine', icon: Pill, tint: 'bg-[#FFF3E0] text-[#C2410C]' },
    { id: 'vaccination', label: te ? 'టీకాలు' : 'Vaccine', icon: Syringe, tint: 'bg-[#E0F2FE] text-[#0369A1]' },
    { id: 'vet-connect', label: te ? 'వెట్ కనెక్ట్' : 'Vet Connect', icon: UserRound, tint: 'bg-[#F3E8FF] text-[#6B21A8]' },
  ];

  const quickTiles: Array<{
    id: string;
    label: string;
    icon: typeof Stethoscope;
    tint: string;
    onClick: () => void;
  }> = [
    {
      id: 'ai-doc',
      label: te ? 'AI డాక్టర్' : 'AI Doctor',
      icon: Stethoscope,
      tint: 'bg-[#FFF3E0] text-[#C2410C]',
      onClick: () => onNavigate('ai-doctor'),
    },
    {
      id: 'feed',
      label: te ? 'దాణా లెక్క' : 'Feed Calculator',
      icon: Calculator,
      tint: 'bg-[#E8F5E9] text-[#0B4D2E]',
      onClick: () => onNavigate('feed'),
    },
    {
      id: 'reminders',
      label: te ? 'రిమైండర్లు' : 'Reminders',
      icon: Bell,
      tint: 'bg-[#FEF3C7] text-[#B45309]',
      onClick: () =>
        onOpenHealthModule ? onOpenHealthModule('health-reminders') : onNavigate('vaccines'),
    },
    {
      id: 'money',
      label: te ? 'డబ్బు ట్రాకర్' : 'Money Tracker',
      icon: Wallet,
      tint: 'bg-[#E8F5E9] text-[#0B4D2E]',
      onClick: () => onNavigate('money'),
    },
    {
      id: 'guide',
      label: te ? 'ఫారం గైడ్' : 'Farm Guide',
      icon: BookOpen,
      tint: 'bg-[#E0F2FE] text-[#0369A1]',
      onClick: () => onNavigate('farm-guide'),
    },
    {
      id: 'chat',
      label: te ? 'కమ్యూనిటీ చాట్' : 'Community Chat',
      icon: MessageSquare,
      tint: 'bg-[#E8F5E9] text-[#0B4D2E]',
      onClick: () => onNavigate('community-chat'),
    },
    {
      id: 'buy-req',
      label: te ? 'కొనుగోలు ఆర్డర్లు' : 'Buy Requests',
      icon: ClipboardList,
      tint: 'bg-[#FFF3E0] text-[#C2410C]',
      onClick: () => onOpenMarket({ tab: 'buy', group: 'all' }),
    },
    {
      id: 'receipt',
      label: te ? 'డీల్ రిసీప్ట్' : 'Deal Receipt',
      icon: FileText,
      tint: 'bg-[#F3F4F6] text-[#0B4D2E]',
      onClick: () => onNavigate('my-deal-receipts'),
    },
  ];

  const partnerCards: Array<{
    type: PartnerType;
    label: string;
    sub: string;
    icon: typeof Store;
    tint: string;
  }> = [
    {
      type: 'medical_store',
      label: te ? 'మెడికల్ స్టోర్' : 'Medical Store',
      sub: te ? 'మందులు & వ్యాక్సిన్లు' : 'Medicines & vaccines',
      icon: Pill,
      tint: 'bg-[#FEF2F2] text-[#B91C1C]',
    },
    {
      type: 'vet_doctor',
      label: te ? 'వెట్ డాక్టర్' : 'Vet Doctor',
      sub: te ? 'చికిత్స & సలహా' : 'Clinic & farm visit',
      icon: Stethoscope,
      tint: 'bg-[#E8F5E9] text-[#0B4D2E]',
    },
    {
      type: 'feed_shop',
      label: te ? 'దాణా షాప్' : 'Feed Shop',
      sub: te ? 'నాణ్యమైన దాణా' : 'Starter & grower feed',
      icon: Wheat,
      tint: 'bg-[#FFF3E0] text-[#C2410C]',
    },
    {
      type: 'hatchery',
      label: te ? 'హ్యాచరీ' : 'Hatchery',
      sub: te ? 'పిల్లలు & గుడ్లు' : 'Chicks & hatching eggs',
      icon: Egg,
      tint: 'bg-[#FEF3C7] text-[#B45309]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFDF0] pb-24">
      {/* 1. DARK GREEN HEADER: Logo, KodiMitra, Tagline, Bell, Language, Location + Change */}
      <header className="rounded-b-[24px] bg-[#0B4D2E] px-3.5 pb-4 pt-3 text-white shadow-[0_6px_18px_rgba(11,77,46,0.22)]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-0.5 shadow-sm">
              <RoosterLogo size={34} />
            </div>
            <div className="min-w-0">
              <p className="text-[20px] font-extrabold leading-none tracking-tight">
                <span className="text-white">Kodi</span>
                <span className="text-[#F97316]">Mitra</span>
              </p>
              <p className="mt-0.5 line-clamp-1 text-[10px] font-semibold text-white/85">
                {te
                  ? 'నాటు కోడి, మేకలు, బాతులు, కౌజు పిట్టలు, గొర్రెల రైతులు & కొనుగోలుదారులు'
                  : 'Nattu Kodi, Goat, Duck, Quail, Sheep Farmers and Buyers'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleLanguage && (
              <button
                type="button"
                onClick={onToggleLanguage}
                className="min-h-[34px] rounded-lg border border-white/25 bg-white/10 px-2 text-[10.5px] font-extrabold text-white"
              >
                {te ? 'EN' : 'తెలుగు'}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleAlerts}
              aria-label={te ? 'నోటిఫికేషన్లు' : 'Notifications'}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white"
            >
              <Bell className="h-4.5 w-4.5" />
              {alertsCount > 0 && (
                <span
                  className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[8.5px] font-extrabold text-white ${
                    overdueAlertsCount > 0 ? 'bg-[#DC2626]' : 'bg-[#F97316]'
                  }`}
                >
                  {alertsCount > 99 ? '99+' : alertsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Location bar with Change button + quick Login/Profile */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/15 pt-2.5">
          <button
            type="button"
            onClick={() => {
              setLocationDraft(store.farmerProfile?.village || store.settings.farmLocation || '');
              setShowLocationModal(true);
            }}
            className="flex min-w-0 items-center gap-1.5 text-left"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
            <span className="truncate text-[12px] font-bold text-white">
              {currentLocation}
            </span>
            <span className="shrink-0 text-[11px] font-extrabold text-[#FDBA74] underline underline-offset-2">
              {te ? 'మార్చు' : 'Change'}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {!store.farmerProfile?.mobile ? (
              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[30px] rounded-lg bg-[#F97316] px-2.5 text-[10.5px] font-extrabold text-white"
              >
                {te ? 'లాగిన్' : 'Login'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                aria-label={te ? 'ప్రొఫైల్' : 'Profile'}
                className="h-8 w-8 overflow-hidden rounded-full border border-white/60 bg-white/15"
              >
                <img
                  src={ASSETS.farmerAvatar}
                  alt={store.farmerProfile?.name || 'Farmer'}
                  className="h-full w-full object-cover object-top"
                />
              </button>
            )}
          </div>
        </div>

        {/* 2. SEARCH BAR with Filter Icon */}
        <form onSubmit={handleSearchSubmit} className="mt-3 flex items-center gap-2">
          <div className="flex min-h-[46px] flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-sm">
            <Search className="h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={
                te
                  ? 'కోడి, మేక, బాతు, గుడ్లు వెతకండి...'
                  : 'Search Kodi, Goat, Duck, Eggs...'
              }
              className="w-full bg-transparent text-[13px] font-semibold text-[#1A1F1C] placeholder:text-[#6B7280] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenMarket({
                query: searchText.trim(),
                group: 'all',
                openFilters: true,
                tab: 'sell',
              })
            }
            aria-label={te ? 'ఫిల్టర్' : 'Filter'}
            className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-[#F97316] text-white shadow-sm active:scale-95"
          >
            <SlidersHorizontal className="h-5 w-5" />
          </button>
        </form>
      </header>

      <div className="space-y-3.5 px-3.5 pt-3.5">
        {/* 3. 5 CATEGORY ROUND PHOTO ICONS IN ONE LINE */}
        <section aria-label={te ? 'వర్గాలు' : 'Categories'}>
          <div className="grid grid-cols-5 gap-1.5">
            {HOME_CATEGORIES.map((cat) => (
              <button
                key={cat.group}
                type="button"
                onClick={() => onOpenMarket({ group: cat.group, tab: 'sell' })}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-1.5 text-center shadow-[0_2px_10px_rgba(11,77,46,0.06)] transition-transform active:scale-95"
              >
                <div className="h-12 w-12 overflow-hidden rounded-full border-2 border-[#EAE0C8] bg-[#FFF8E1]">
                  {!imgErrs[`cat-${cat.group}`] ? (
                    <img
                      src={cat.photo}
                      alt={te ? cat.te : cat.en}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgErrs((prev) => ({ ...prev, [`cat-${cat.group}`]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#0B4D2E]">
                      <Bird className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <span className="line-clamp-1 text-[10px] font-extrabold leading-tight text-[#0B4D2E]">
                  {te ? cat.te : cat.en}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 4. ORANGE BANNER: Want to Sell? Post Your Ad for Free + Post Ad */}
        <section className="flex items-center justify-between gap-3 rounded-[20px] bg-[#F97316] p-4 text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)]">
          <div className="min-w-0">
            <h2 className="text-[16px] font-extrabold leading-tight">
              {te ? 'అమ్మాలనుకుంటున్నారా?' : 'Want to Sell?'}
            </h2>
            <p className="mt-0.5 text-[12px] font-semibold text-white/95">
              {te ? 'మీ ప్రకటనను ఉచితంగా పోస్ట్ చేయండి' : 'Post Your Ad for Free'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (onOpenAdPost ? onOpenAdPost() : onNavigate('ad-post'))}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-white px-3.5 text-[12.5px] font-extrabold text-[#0B4D2E] shadow-xs active:scale-95"
          >
            <Plus className="h-4 w-4 text-[#F97316]" strokeWidth={2.8} />
            <span className="whitespace-nowrap">{te ? 'యాడ్ పోస్ట్' : 'Post Ad'}</span>
          </button>
        </section>

        {/* 5. LIVE MARKET PRICES CARD & WEATHER ALERT CARD */}
        <LiveMarketRateCard
          language={language}
          compact
          externalSnapshot={liveSnapshot}
          onSnapshotUpdated={setLiveSnapshot}
          onOpenFullTable={() => setLiveSheetOpen(true)}
        />
        <WeatherAlertCard language={language} />

        {/* 6. POULTRY HEALTH & VETERINARY CARE CARD */}
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.07)]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'కోళ్ల ఆరోగ్యం & పశువైద్య సంరక్షణ' : 'Poultry Health & Veterinary Care'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('poultry-health')}
              className="shrink-0 text-[11.5px] font-extrabold text-[#F97316]"
            >
              {te ? 'అన్నీ' : 'See All'}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {healthItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onOpenHealthModule
                      ? onOpenHealthModule(item.id)
                      : onNavigate('poultry-health')
                  }
                  className="flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] px-1 py-2 text-center transition-transform active:scale-95"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.tint}`}
                  >
                    <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                  </span>
                  <span className="line-clamp-1 text-[10px] font-extrabold text-[#0B4D2E]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 7. QUICK ACCESS 8 TILES */}
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.07)]">
          <h2 className="mb-2.5 text-[15px] font-extrabold text-[#0B4D2E]">
            {te ? 'త్వరిత సేవలు' : 'Quick Access'}
          </h2>
          <div className="grid grid-cols-4 gap-2">
            {quickTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] px-1 py-2 text-center transition-transform active:scale-95"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${tile.tint}`}
                  >
                    <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                  </span>
                  <span className="line-clamp-2 text-[9.5px] font-extrabold leading-tight text-[#0B4D2E]">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 8. MARKET NEAR YOU (Horizontal Ad Cards) */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'మీ సమీప మార్కెట్' : 'Market Near You'}
            </h2>
            <button
              type="button"
              onClick={() => onOpenMarket({ group: 'all', tab: 'sell' })}
              className="inline-flex items-center gap-0.5 text-[12px] font-extrabold text-[#F97316]"
            >
              <span>{te ? 'అన్నీ చూడండి' : 'See All'}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {activeMarketAds.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[#0B4D2E]/30 bg-white p-4 text-center shadow-xs">
              <p className="text-[13px] font-extrabold text-[#0B4D2E]">
                {te
                  ? 'మీ ప్రాంతంలో ఇంకా ప్రకటనలు లేవు'
                  : 'No live listings near you yet'}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#4B5C50]">
                {te
                  ? 'కోళ్లు, బాతులు, కౌజు పిట్టలు, మేకలు లేదా గొర్రెలను అమ్మడానికి మొదటి యాడ్ పోస్ట్ చేయండి.'
                  : 'Post the first listing to sell birds, ducks, quail, goats, or sheep.'}
              </p>
              <button
                type="button"
                onClick={() => (onOpenAdPost ? onOpenAdPost() : onNavigate('ad-post'))}
                className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                <span>{te ? 'యాడ్ పోస్ట్ చేయండి' : 'Post Ad'}</span>
              </button>
            </div>
          ) : (
            <div className="-mx-3.5 flex gap-3 overflow-x-auto px-3.5 pb-1">
              {activeMarketAds.map((ad) => {
                const catMeta = getCategoryLabel(ad.category);
                const photo = ad.photos[0] || CATEGORY_PHOTOS['nattu-kodi'];
                return (
                  <article
                    key={ad.id}
                    className="w-[216px] shrink-0 overflow-hidden rounded-[20px] bg-white shadow-[0_3px_12px_rgba(11,77,46,0.08)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectAd ? onSelectAd(ad.id) : onOpenMarket({ group: 'all' })
                      }
                      className="block w-full text-left"
                    >
                      <div className="relative h-[120px] w-full bg-[#F4EFE0]">
                        {!imgErrs[`ad-${ad.id}`] ? (
                          <img
                            src={photo}
                            alt={te ? ad.titleTe : ad.titleEn}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setImgErrs((prev) => ({ ...prev, [`ad-${ad.id}`]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#0B4D2E]/40">
                            <Bird className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                      <div className="p-2.5 pb-2">
                        <p className="text-[10px] font-bold text-[#F97316]">
                          {te ? catMeta.te : catMeta.en}
                          {ad.breed ? ` · ${ad.breed}` : ''}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] font-extrabold text-[#0B4D2E]">
                          {te ? ad.titleTe : ad.titleEn}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-[#4B5C50]">
                          {ad.weight || ad.age} · {ad.village || ad.mandal}
                        </p>
                        <p className="mt-1 text-[15px] font-extrabold text-[#0B4D2E] tabular-nums">
                          ₹{ad.price.toLocaleString('en-IN')}
                          <span className="text-[10.5px] font-semibold text-[#4B5C50]">
                            /{ad.priceUnit === 'kg' ? 'kg' : te ? 'ఒక్కటి' : 'pc'}
                          </span>
                        </p>
                      </div>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5 border-t border-[#EAE0C8] p-2">
                      <a
                        href={buildTelUrl(ad.ownerPhone)}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[11px] font-extrabold text-white"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{te ? 'కాల్' : 'Call'}</span>
                      </a>
                      <a
                        href={buildWhatsAppUrl(ad)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#16A34A] text-[11px] font-extrabold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{te ? 'వాట్సాప్' : 'WhatsApp'}</span>
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 9. FARM ESSENTIALS BANNER (Amazon Associates) */}
        <section aria-label={te ? 'ఫామ్ అవసరాలు' : 'Farm Essentials'}>
          <div
            role="button"
            tabIndex={0}
            aria-busy={openingAmazon}
            aria-disabled={openingAmazon}
            onClick={handleOpenAmazon}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenAmazon();
              }
            }}
            className="group relative flex min-h-[144px] w-full cursor-pointer items-stretch overflow-hidden rounded-[22px] border border-[#F2E3C6] bg-gradient-to-r from-[#FDF1DC] via-[#FCEBD3] to-[#F9E3C6] shadow-[0_6px_18px_rgba(11,77,46,0.1)] transition-transform active:scale-[0.99]"
          >
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[56%] overflow-hidden">
              <img
                src={FARM_ESSENTIALS_IMG}
                alt={te ? 'ఫీడర్, డ్రింకర్ మరియు లైట్లు' : 'Poultry feeder, drinker and lights'}
                referrerPolicy="no-referrer"
                className="h-full w-[195%] max-w-none -translate-x-[48%] object-cover object-right"
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#FCEBD3] via-[#FCEBD3]/80 to-transparent"
              />
            </div>

            <div className="relative z-10 flex w-[58%] flex-col justify-center gap-1 p-4 pr-2">
              <p className="text-[10.5px] font-extrabold text-[#F97316]">
                {te ? 'ఫామ్ అవసరాలు' : 'Farm Essentials'}
              </p>
              <h2 className="text-[21px] font-extrabold leading-tight text-[#0B4D2E]">
                {te ? 'ఫీడర్, డ్రింకర్, లైట్లు' : 'Feeder, Drinker, Lights & More'}
              </h2>

              <button
                type="button"
                disabled={openingAmazon}
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenAmazon();
                }}
                className="mt-2 inline-flex min-h-[38px] w-fit items-center gap-2 rounded-full bg-[#F97316] px-4 py-1.5 text-[12px] font-extrabold text-white shadow-[0_4px_12px_rgba(249,115,22,0.32)] disabled:opacity-80"
              >
                {openingAmazon ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{te ? 'తెరుస్తోంది...' : 'Opening...'}</span>
                  </>
                ) : (
                  <>
                    <span>{te ? 'ఇప్పుడే కొనండి' : 'Shop Now'}</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.8} />
                  </>
                )}
              </button>
            </div>
          </div>

          {amazonError && (
            <p
              role="alert"
              className="mt-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-center text-[11.5px] font-bold text-[#B91C1C]"
            >
              {amazonError}
            </p>
          )}

          <p className="mt-1.5 px-1 text-center text-[10px] font-medium text-[#6B7280]">
            As an Amazon Associate, KodiMitra earns from qualifying purchases.
          </p>
        </section>

        {/* 10. PARTNER SHOP: Medical Store, Vet Doctor, Feed Shop, Hatchery */}
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.07)]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'పార్ట్‌నర్ షాప్' : 'Partner Shop'}
            </h2>
            <button
              type="button"
              onClick={() =>
                onOpenPartnerCategory ? onOpenPartnerCategory('all') : onNavigate('plans-shop')
              }
              className="shrink-0 text-[11.5px] font-extrabold text-[#F97316]"
            >
              {te ? 'అన్నీ చూడండి' : 'See All'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {partnerCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.type}
                  type="button"
                  onClick={() =>
                    onOpenPartnerCategory
                      ? onOpenPartnerCategory(card.type)
                      : onNavigate('plans-shop')
                  }
                  className="flex min-h-[68px] items-center gap-2.5 rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] p-2.5 text-left transition-transform active:scale-[0.98]"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tint}`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-extrabold text-[#0B4D2E]">
                      {card.label}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-[#4B5C50]">
                      {card.sub}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* === EXISTING FARM TOOLS & SUMMARY (PRESERVED 100%) === */}
        {store.batches.length === 0 && (
          <section className="ncare-card border-2 border-dashed border-[#0B4D2E]/30 bg-white p-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F5E9] text-[#0B4D2E]">
              <Bird className="h-6 w-6" />
            </div>
            <h2 className="mt-2 text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'ఇంకా బ్యాచ్ లేదు' : 'No batches yet'}
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'కోళ్లు, బాతులు, కౌజు పిట్టలు, మేకలు లేదా గొర్రెల వివరాలు ట్రాక్ చేయడానికి మొదటి బ్యాచ్ జోడించండి.'
                : 'Add your first batch to track birds, ducks, quail, goats, or sheep.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('batches')}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#0B4D2E] px-5 text-sm font-extrabold text-white shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>{te ? 'మొదటి బ్యాచ్ జోడించు' : 'Add First Batch'}</span>
            </button>
          </section>
        )}

        {/* Urgent Incubator / Brooding Alerts */}
        {getUrgentHomeHatchAlerts(store).map((alert) => (
          <button
            key={alert.id}
            type="button"
            onClick={() => onNavigate(alert.targetScreen)}
            className={`flex w-full items-center justify-between gap-2.5 rounded-[16px] border px-3 py-2.5 text-left shadow-xs ${alert.bgClass} ${alert.borderClass}`}
          >
            <div className="min-w-0">
              <p className={`truncate text-[12.5px] font-extrabold ${alert.textClass}`}>
                {te ? alert.titleTe : alert.titleEn}
              </p>
              <p className="mt-0.5 truncate text-[10.5px] font-semibold text-[#4B5C50]">
                {te ? alert.subTe : alert.subEn}
              </p>
            </div>
            <ChevronRight className={`h-4.5 w-4.5 shrink-0 ${alert.textClass}`} />
          </button>
        ))}

        {/* Low Feed Stock Alert */}
        {(() => {
          const fs = getFeedStockSummary(store.feedStock, totalAlive);
          if (!fs.isSet || (fs.level !== 'low' && fs.level !== 'critical')) return null;
          const critical = fs.level === 'critical';
          return (
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className={`flex w-full items-center justify-between gap-2.5 rounded-[16px] border px-3 py-2.5 text-left ${
                critical
                  ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                  : 'border-[#FDBA74] bg-[#FFF7ED]'
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`truncate text-[12.5px] font-extrabold ${
                    critical ? 'text-[#991B1B]' : 'text-[#9A3412]'
                  }`}
                >
                  {te
                    ? `మిగిలిన దాణా: ${fs.currentKg.toFixed(1)} kg (~${fs.daysLeft} రోజులు)`
                    : `Feed left: ${fs.currentKg.toFixed(1)} kg (~${fs.daysLeft} days)`}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#9A3412]" />
            </button>
          );
        })()}

        {/* 3 Summary Stat Cards */}
        <section className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('batches')}
            className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center"
          >
            <p className="text-[10px] font-bold text-[#0B4D2E]">
              {te ? 'మొత్తం సంఖ్య' : 'Total Stock'}
            </p>
            <p className="mt-0.5 text-[20px] font-extrabold text-[#1A1F1C] tabular-nums">
              {totalAlive}
            </p>
            <p className="mt-0.5 text-[9.5px] font-bold text-[#0B4D2E]">
              {store.batches.length} {te ? 'బ్యాచ్‌లు' : 'batches'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('eggs')}
            className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center"
          >
            <p className="text-[10px] font-bold text-[#0B4D2E]">
              {te ? 'ఈ రోజు గుడ్లు' : "Today's Eggs"}
            </p>
            <p className="mt-0.5 text-[20px] font-extrabold text-[#1A1F1C] tabular-nums">
              {todayEggs}
            </p>
            <p className="mt-0.5 text-[9.5px] font-bold text-[#0B4D2E]">
              {store.settings.layingHensCount && store.settings.layingHensCount > 0
                ? `${Math.round((todayEggs / store.settings.layingHensCount) * 100)}%`
                : te ? 'నమోదు' : 'Log'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('vaccines')}
            className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center"
          >
            <p className="text-[10px] font-bold text-[#0B4D2E]">
              {te ? 'తదుపరి టీకా' : 'Next Vaccine'}
            </p>
            <p
              className={`mt-0.5 text-[18px] font-extrabold tabular-nums ${
                nextStatus === 'overdue'
                  ? 'text-[#DC2626]'
                  : nextStatus === 'done'
                    ? 'text-[#16A34A]'
                    : 'text-[#1A1F1C]'
              }`}
            >
              {nextValue}
            </p>
            <p className={`mt-0.5 max-w-full truncate text-[9.5px] font-bold ${nextStatusMeta.textClass}`}>
              {nextSub} · {nextName}
            </p>
          </button>
        </section>

        {/* Inline Feed Calculator Widget (preserved) */}
        <section className="ncare-card p-3">
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="min-w-0 flex-1 text-left"
            >
              <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
                {te ? 'మేత కాలిక్యులేటర్' : 'Feed Calculator'}
              </h2>
              <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                {te ? 'సరైన రోజువారీ మేత' : 'Daily ration & feed mix'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-[#EAE0C8]"
            >
              <img
                src={ASSETS.feedGrains}
                alt="Feed grains"
                className="h-full w-full object-cover object-bottom"
              />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#F2E9D2] bg-[#FFFDF7] px-3 py-2">
            <p className="text-xs font-bold text-[#1A1F1C]">
              {te ? 'సంఖ్య' : 'Count'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalcBirds((n) => Math.max(10, n - 10))}
                aria-label="Decrease count"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#0B4D2E]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[38px] text-center text-base font-extrabold text-[#0B4D2E] tabular-nums">
                {calcBirds}
              </span>
              <button
                type="button"
                onClick={() => setCalcBirds((n) => Math.min(2000, n + 10))}
                aria-label="Increase count"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#0B4D2E]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-[#F2E9D2] bg-[#FFFDF7] px-3 py-2">
            <p className="text-xs font-bold text-[#1A1F1C]">
              {te ? 'సగటు బరువు (గ్రా)' : 'Average Weight (g)'}
            </p>
            <select
              value={avgWeightGrams}
              onChange={(e) => setAvgWeightGrams(Number(e.target.value))}
              className="rounded-lg border border-[#EAE0C8] bg-white px-2.5 py-1.5 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
            >
              <option value={250}>250 {te ? 'గ్రా.' : 'g'}</option>
              <option value={500}>500 {te ? 'గ్రా.' : 'g'}</option>
              <option value={1000}>1000 {te ? 'గ్రా.' : 'g'}</option>
              <option value={1500}>1500 {te ? 'గ్రా.' : 'g'}</option>
            </select>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'home', te: 'ఇంటి మేత', en: 'Home' },
                { id: 'commercial', te: 'కమర్షియల్', en: 'Shop' },
                { id: 'mixed', te: 'మిశ్రమం', en: 'Mixed' },
              ] as const
            ).map((opt) => {
              const active = feedType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFeedType(opt.id)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold ${
                    active
                      ? 'bg-[#0B4D2E] text-white'
                      : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                  }`}
                >
                  {te ? opt.te : opt.en}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#FFF8E1] p-2">
              <p className="text-[10px] font-bold text-[#4B5C50]">{te ? 'గింజలు' : 'Grains'}</p>
              <p className="text-sm font-extrabold text-[#0B4D2E] tabular-nums">{grainsKg} kg</p>
            </div>
            <div className="rounded-xl bg-[#E8F5E9] p-2">
              <p className="text-[10px] font-bold text-[#4B5C50]">{te ? 'ఆకుకూరలు' : 'Greens'}</p>
              <p className="text-sm font-extrabold text-[#0B4D2E] tabular-nums">{greensKg} kg</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="rounded-xl bg-[#FFF3E0] p-2"
            >
              <p className="text-[10px] font-bold text-[#4B5C50]">{te ? 'రోజు ఖర్చు' : 'Daily Cost'}</p>
              <p className="text-sm font-extrabold text-[#C2410C] tabular-nums">₹{dailyCostRs}</p>
            </button>
          </div>
        </section>

        {/* Preserved Secondary Tools Rows */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('offline-check')}
            className="ncare-card p-3 text-left"
          >
            <p className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'సాధారణ వ్యాధులు' : 'Common Diseases'}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
              {te ? 'ఆఫ్‌లైన్ చెకర్' : 'Offline checker'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mortality')}
            className="ncare-card p-3 text-left"
          >
            <p className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'మరణాల రికార్డు' : 'Mortality Record'}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50] tabular-nums">
              {store.batches.reduce((s, b) => s + Math.max(0, b.initialCount - b.aliveCount), 0)}{' '}
              {te ? 'నమోదులు' : 'total'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('weight')}
            className="ncare-card p-3 text-left"
          >
            <p className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'బరువు ట్రాకింగ్' : 'Weight Tracking'}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
              {te ? 'వారం వారం గ్రాఫ్' : 'Weekly growth'}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenVoice}
            className="ncare-card border-[#F97316]/40 bg-[#FFF8EB] p-3 text-left"
          >
            <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0B4D2E]">
              <Mic className="h-3.5 w-3.5 text-[#F97316]" />
              <span>{te ? 'తెలుగు వాయిస్' : 'Voice Entry'}</span>
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#92400E]">
              {te ? 'మాట్లాడి నమోదు చేయండి' : 'Speak to save records'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('vet-locator')}
            className="ncare-card p-3 text-left"
          >
            <p className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'వెట్ డాక్టర్ మ్యాప్' : 'Vet Locator'}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
              {te ? 'సమీప క్లినిక్‌లు' : 'Nearby clinics & GPS'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('farm-care')}
            className="ncare-card p-3 text-left"
          >
            <p className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'బయోసెక్యూరిటీ' : 'Farm Care'}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
              {te ? 'శుభ్రత & రక్షణ' : 'Cleaning & safety'}
            </p>
          </button>
        </div>

        {/* Upgrade Plan Card */}
        <button
          type="button"
          onClick={() => onNavigate('upgrade-plan')}
          className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#F97316]/50 p-3 text-left"
        >
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'ప్లాన్ అప్‌గ్రేడ్' : 'Upgrade Plan'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te ? 'నెలవారీ, వార్షిక & ఫీచర్డ్ యాడ్స్' : 'Monthly, Yearly & Featured Ads'}
            </p>
          </div>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#F97316]" />
        </button>

        {/* Monthly Profit Strip */}
        <button
          type="button"
          onClick={() => onNavigate('money')}
          className="flex w-full items-center justify-between gap-2.5 rounded-[16px] bg-[#0B4D2E] px-4 py-3 text-left text-white shadow-sm"
        >
          <div>
            <p className="text-[11px] font-semibold text-[#FFE082]">
              {monthProfit >= 0
                ? te ? 'ఈ నెల లాభం' : 'This Month Profit'
                : te ? 'ఈ నెల నష్టం' : 'This Month Loss'}
            </p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums">
              ₹{Math.abs(monthProfit).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[#FFE082]">
            <TrendingUp className="h-5 w-5" />
          </div>
        </button>

        {/* Today's Tasks Checklist */}
        <section className="ncare-card p-3">
          <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
            {te ? 'ఈ రోజు పనులు' : "Today's Tasks"}
          </h2>
          <div className="mt-2 space-y-1.5">
            {tasks.map((task) => (
              <button
                key={task.key}
                type="button"
                onClick={() => onToggleTask(task.key)}
                aria-pressed={task.done}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left ${
                  task.done
                    ? 'border-[#0B4D2E]/25 bg-[#E8F5E9] text-[#0B4D2E]'
                    : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                }`}
              >
                {task.done ? (
                  <CheckSquare className="h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
                ) : (
                  <Square className="h-4.5 w-4.5 shrink-0 text-[#F97316]" />
                )}
                <div className="min-w-0">
                  <p className={`text-[13.5px] font-bold ${task.done ? 'line-through' : ''}`}>
                    {task.label}
                  </p>
                  <p className="text-[10px] text-[#4B5C50]">{task.sub}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Account quick action */}
        {store.farmerProfile?.mobile && (
          <div className="flex items-center justify-center pt-1">
            <button
              type="button"
              onClick={onLogout}
              className="text-xs font-extrabold text-[#B91C1C]"
            >
              {te ? 'లాగ్ అవుట్' : 'Logout'}
            </button>
          </div>
        )}
      </div>

      {/* Location Change Modal */}
      {showLocationModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          onClick={() => setShowLocationModal(false)}
        >
          <div
            className="w-full max-w-[430px] rounded-t-[26px] bg-[#FFFDF0] p-4 shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2">
              <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
                {te ? 'మీ ప్రాంతాన్ని మార్చండి' : 'Change Location'}
              </h2>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0B4D2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={locationDraft}
                onChange={(e) => setLocationDraft(e.target.value)}
                placeholder={te ? 'గ్రామం లేదా పట్టణం పేరు' : 'Enter village or town'}
                className="min-h-[44px] flex-1 rounded-xl border border-[#D7CCB0] bg-white px-3 text-[13.5px] font-semibold text-[#1A1F1C]"
              />
              <button
                type="button"
                onClick={() => handleSaveLocation(locationDraft)}
                className="min-h-[44px] rounded-xl bg-[#F97316] px-4 text-xs font-extrabold text-white"
              >
                {te ? 'సేవ్' : 'Save'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {MARKET_LOCATION_PRESETS.slice(0, 8).map((loc) => (
                <button
                  key={loc.name}
                  type="button"
                  onClick={() => handleSaveLocation(te ? loc.te : loc.name)}
                  className="rounded-xl border border-[#EAE0C8] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#0B4D2E]"
                >
                  {te ? loc.te : loc.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {liveSheetOpen && (
        <LiveMarketSheet
          language={language}
          initialTab="table"
          onClose={() => setLiveSheetOpen(false)}
          onRatesUpdated={(snap) => setLiveSnapshot(snap)}
        />
      )}
    </div>
  );
}
