import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bird,
  CheckSquare,
  ChevronRight,
  Egg,
  Leaf,
  Loader2,
  LogOut,
  Minus,
  Plus,
  Square,
  Stethoscope,
  Syringe,
  TrendingUp,
  Wheat,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Language, NCareStore, ScreenId } from '../../types';
import { getUrgentHomeHatchAlerts } from '../../utils/broodingAlerts';
import { getTodayISO } from '../../utils/storage';
import {
  getNextVaccineSummaryForBatches,
  getVaccineStatusMeta,
} from '../../utils/vaccineSchedule';
import { getFeedStockSummary } from './FeedStockTrackerPanel';
import { LiveMarketRateCard } from './LiveMarketRateCard';
import { LiveMarketSheet, type LiveMarketSnapshot } from './LiveMarketSheet';
import { PoultryHealthBanner } from './PoultryHealthBanner';
import { WeatherAlertCard } from './WeatherAlertCard';

interface HomeDashboardProps {
  store: NCareStore;
  language: Language;
  onNavigate: (screen: ScreenId) => void;
  onOpenVoice: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onToggleTask: (task: 'feedDone' | 'waterDone' | 'eggsDone' | 'cleanDone') => void;
}

type FeedMixType = 'home' | 'commercial' | 'mixed';

const AMAZON_AFFILIATE_LINK = 'https://link.amazon/B0j9EilNd';
const FARM_ESSENTIALS_IMG =
  '/assets/aistudio/Meta_AI_939770221_1695818208649467_4654822163553159301_n_20261230_181911_7a8322e6.webp';

export function HomeDashboard({
  store,
  language,
  onNavigate,
  onOpenVoice,
  onOpenLogin,
  onLogout,
  onToggleTask,
}: HomeDashboardProps) {
  const te = language === 'te';
  const [heroErrs, setHeroErrs] = useState<Record<string, boolean>>({});
  const [activeSlide, setActiveSlide] = useState(0);
  const [slidePaused, setSlidePaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const [openingAmazon, setOpeningAmazon] = useState(false);
  const [amazonError, setAmazonError] = useState('');
  const [liveSheetOpen, setLiveSheetOpen] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMarketSnapshot | null>(null);

  const bannerSlides: Array<{
    id: string;
    image: string;
    alt: string;
    title: string;
    chip: string;
    target: ScreenId;
  }> = [
    {
      id: 'farm',
      image: ASSETS.bannerFarmHd,
      alt: te ? 'నాటుకోళ్ల ఫామ్' : 'Native country chicken farm',
      title: te
        ? 'మీ నాటు కోళ్లు ఆరోగ్యంగా, లాభదాయకంగా!'
        : 'Healthy Flock, Better Farm Profit!',
      chip: te
        ? 'ఈ రోజు సూచన: నీరు శుభ్రంగా ఉంచండి'
        : "Today's Tip: Keep drinking water clean",
      target: 'batches',
    },
    {
      id: 'health',
      image: ASSETS.bannerHealthHd,
      alt: te ? 'కోళ్ల ఆరోగ్య పరీక్ష' : 'Bird health check',
      title: te
        ? 'కోళ్ల ఆరోగ్య పరీక్ష & చికిత్స'
        : 'Quick Bird Health Check',
      chip: te
        ? 'లక్షణాలు చూసి తక్షణ సూచనలు పొందండి'
        : 'Check symptoms and care anytime',
      target: 'ai-doctor',
    },
    {
      id: 'market',
      image: ASSETS.bannerMarketHd,
      alt: te ? 'నాటు కోళ్ల గుడ్ల మార్కెట్' : 'Native eggs market',
      title: te
        ? 'నాటు కోళ్లు & గుడ్ల మార్కెట్'
        : 'Native Birds & Eggs Market',
      chip: te
        ? 'మీ ప్రాంతం కొనుగోలుదారులతో నేరుగా'
        : 'Connect with nearby buyers directly',
      target: 'market',
    },
    {
      id: 'partners',
      image: ASSETS.bannerPartnersHd,
      alt: te ? 'పార్ట్‌నర్ షాప్ సేవలు' : 'Partner shop services',
      title: te
        ? 'మెడికల్, ఫీడ్ & హ్యాచరీలు మీ సమీపంలో'
        : 'Medical, Feed & Hatchery Near You',
      chip: te
        ? 'ధృవీకరించబడిన భాగస్వాములను చూడండి'
        : 'Explore verified partners in your state',
      target: 'plans-shop',
    },
  ];

  useEffect(() => {
    if (slidePaused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slidePaused, bannerSlides.length]);

  const handleBannerTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    setSlidePaused(true);
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleBannerTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX !== null) {
      const endX = e.changedTouches[0]?.clientX ?? startX;
      const diff = startX - endX;
      if (Math.abs(diff) > 36) {
        if (diff > 0) {
          setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
        } else {
          setActiveSlide((prev) => (prev - 1 + bannerSlides.length) % bannerSlides.length);
        }
      }
    }
    window.setTimeout(() => setSlidePaused(false), 1800);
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

  // Compact inline Feed Calculator matching left reference phone
  const [calcBirds, setCalcBirds] = useState(120);
  const [avgWeightGrams, setAvgWeightGrams] = useState(1000);
  const [feedType, setFeedType] = useState<FeedMixType>('home');

  const today = getTodayISO();
  const monthPrefix = today.slice(0, 7);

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

  // Quick daily feed estimation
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

  return (
    <div className="space-y-3">
      {/* Greeting Row with Real Farmer Portrait Circle */}
      <div className="flex items-center justify-between gap-2.5 pt-0.5">
        <div className="min-w-0">
          <h1 className="truncate text-[18px] font-bold leading-tight text-[#14532D]">
            {store.farmerProfile?.name
              ? te
                ? `నమస్కారం, ${store.farmerProfile.name}!`
                : `Namaskaram, ${store.farmerProfile.name}!`
              : te
                ? 'నమస్కారం!'
                : 'Namaskaram!'}
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
            {store.farmerProfile?.village
              ? store.farmerProfile.village
              : te
                ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
                : 'Poultry, Goat & Sheep Farm Companion'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!store.farmerProfile?.mobile ? (
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[30px] rounded-lg bg-[#14532D] px-2.5 text-[10.5px] font-extrabold text-white shadow-xs"
            >
              {te ? 'లాగిన్' : 'Login'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              aria-label={te ? 'లాగ్ అవుట్' : 'Logout'}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2 text-[10.5px] font-extrabold text-[#B91C1C] shadow-xs"
            >
              <LogOut className="h-3 w-3" />
              <span>{te ? 'లాగౌట్' : 'Logout'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label={te ? 'ప్రొఫైల్ & సెట్టింగ్స్' : 'Profile & Settings'}
            className="h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-[#14532D] bg-[#D9EAD3] shadow-sm"
          >
            <img
              src={ASSETS.farmerAvatar}
              alt="Telangana poultry farmer"
              className="h-full w-full object-cover object-top"
            />
          </button>
        </div>
      </div>

      {/* Green Farm Header Slides Banner */}
      <section
        aria-label={te ? 'ప్రధాన బ్యానర్ స్లైడ్‌లు' : 'Featured banner slides'}
        onTouchStart={handleBannerTouchStart}
        onTouchEnd={handleBannerTouchEnd}
        onMouseEnter={() => setSlidePaused(true)}
        onMouseLeave={() => setSlidePaused(false)}
        className="relative overflow-hidden rounded-[18px] bg-[#14532D] shadow-[0_4px_14px_rgba(20,83,45,0.16)]"
      >
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          {bannerSlides.map((slide) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onNavigate(slide.target)}
              className="relative h-[154px] w-full shrink-0 text-left focus:outline-none"
            >
              {!heroErrs[slide.id] ? (
                <img
                  src={slide.image}
                  alt={slide.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setHeroErrs((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className="h-full w-full object-cover object-right"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-end bg-[#14532D] pr-6">
                  <Bird className="h-14 w-14 text-white/40" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B4D2E]/88 via-[#0B4D2E]/48 to-transparent" />

              <div className="absolute inset-0 flex flex-col justify-between p-3.5 pb-6">
                <h2 className="max-w-[58%] text-[16px] font-extrabold leading-snug text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                  {slide.title}
                </h2>

                <div className="inline-flex w-fit max-w-[85%] items-center rounded-lg bg-[#FFF8E1]/95 px-2.5 py-1 text-[10px] font-bold text-[#0B4D2E] shadow-xs">
                  <span className="truncate">{slide.chip}</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Slide Indicator Dots */}
        <div
          className="absolute right-3 bottom-2 z-10 flex items-center gap-1.5"
          role="tablist"
          aria-label={te ? 'బ్యానర్ స్లైడ్‌లు' : 'Banner slides'}
        >
          {bannerSlides.map((slide, idx) => {
            const active = idx === activeSlide;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${te ? 'స్లైడ్' : 'Slide'} ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveSlide(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  active
                    ? 'w-5 bg-[#F97316]'
                    : 'w-1.5 bg-white/55 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>
      </section>

      {/* Live Weather & Nattu Kodi Heat/Rain/Cold Alert Strip */}
      <WeatherAlertCard language={language} />

      {/* Friendly Empty State when farmer has zero batches */}
      {store.batches.length === 0 && (
        <section className="ncare-card border-2 border-dashed border-[#16A34A]/40 bg-[#F0FDF4] p-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]">
            <Bird className="h-6 w-6" />
          </div>
          <h2 className="mt-2 text-[16px] font-extrabold text-[#14532D]">
            {te ? 'ఇంకా కోళ్ల బ్యాచ్ లేదు' : 'No chicken batches yet'}
          </h2>
          <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'మీ కోళ్ల వివరాలు, టీకాలు, గుడ్లు, ఖర్చులు నమోదు చేయడానికి మొదటి బ్యాచ్ జోడించండి.'
              : 'Add your first batch to track birds, vaccines, eggs, and expenses.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('batches')}
            className="mt-3 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-sm font-extrabold text-white shadow-sm"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>{te ? 'మొదటి బ్యాచ్ జోడించు' : 'Add First Batch'}</span>
          </button>
        </section>
      )}

      {/* Urgent Incubator Day 1–21 / Chick Brooding Alerts (only when active) */}
      {getUrgentHomeHatchAlerts(store).map((alert) => (
        <button
          key={alert.id}
          type="button"
          onClick={() => onNavigate(alert.targetScreen)}
          className={`flex w-full items-center justify-between gap-2.5 rounded-[16px] border px-3 py-2.5 text-left shadow-[0_2px_10px_rgba(20,83,45,0.06)] transition-transform active:scale-[0.99] ${alert.bgClass} ${alert.borderClass}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 text-[18px] shadow-xs"
              aria-hidden="true"
            >
              {alert.emoji}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none ${alert.badgeClass}`}>
                  {te ? alert.badgeTe : alert.badgeEn}
                </span>
              </div>
              <p className={`mt-1 truncate text-[12.5px] font-extrabold leading-tight ${alert.textClass}`}>
                {te ? alert.titleTe : alert.titleEn}
              </p>
              <p className="mt-0.5 truncate text-[10.5px] font-semibold text-[#4B5C50]">
                {te ? alert.subTe : alert.subEn}
              </p>
            </div>
          </div>
          <ChevronRight className={`h-4.5 w-4.5 shrink-0 ${alert.textClass}`} />
        </button>
      ))}

      {/* Low Feed Stock Alert Strip (only when tracked & running low) */}
      {(() => {
        const fs = getFeedStockSummary(store.feedStock, totalAlive);
        if (!fs.isSet || (fs.level !== 'low' && fs.level !== 'critical')) return null;
        const critical = fs.level === 'critical';
        return (
          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className={`flex w-full items-center justify-between gap-2.5 rounded-[16px] border px-3 py-2.5 text-left shadow-[0_2px_10px_rgba(20,83,45,0.06)] transition-transform active:scale-[0.99] ${
              critical
                ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                : 'border-[#FDBA74] bg-[#FFF7ED]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 text-[18px] shadow-xs" aria-hidden="true">
                🌾
              </span>
              <div className="min-w-0">
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none text-white ${
                    critical ? 'bg-[#DC2626]' : 'bg-[#EA580C]'
                  }`}
                >
                  {critical
                    ? te ? 'దాణా అయిపోతోంది!' : 'Feed Critical!'
                    : te ? 'లో-స్టాక్ అలర్ట్' : 'Low Feed Stock'}
                </span>
                <p
                  className={`mt-1 truncate text-[12.5px] font-extrabold leading-tight ${
                    critical ? 'text-[#991B1B]' : 'text-[#9A3412]'
                  }`}
                >
                  {te
                    ? `మిగిలిన దాణా: ${fs.currentKg.toFixed(1)} kg (~${fs.daysLeft} రోజులు)`
                    : `Feed left: ${fs.currentKg.toFixed(1)} kg (~${fs.daysLeft} days)`}
                </p>
              </div>
            </div>
            <ChevronRight
              className={`h-4.5 w-4.5 shrink-0 ${
                critical ? 'text-[#991B1B]' : 'text-[#9A3412]'
              }`}
            />
          </button>
        );
      })()}

      {/* 3 Small Stat Cards in a Single Row */}
      <section className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onNavigate('batches')}
          className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF3E0] text-base">
            <span aria-hidden="true">🐓</span>
          </div>
          <p className="mt-1 text-[10px] font-bold leading-tight text-[#14532D]">
            {te ? 'మొత్తం కోళ్లు' : 'Total Birds'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {totalAlive}
          </p>
          <p className="mt-0.5 text-[9.5px] font-bold text-[#14532D]">
            ▲ {store.batches.length} {te ? 'బ్యాచ్‌లు' : 'batches'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('eggs')}
          className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF8E1] text-base">
            <span aria-hidden="true">🥚</span>
          </div>
          <p className="mt-1 text-[10px] font-bold leading-tight text-[#14532D]">
            {te ? 'ఈ రోజు గుడ్లు' : "Today's Eggs"}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {todayEggs}
          </p>
          <p className="mt-0.5 text-[9.5px] font-bold text-[#14532D]">
            {store.settings.layingHensCount && store.settings.layingHensCount > 0
              ? `${Math.round((todayEggs / store.settings.layingHensCount) * 100)}% ${te ? 'రేటు' : 'laying'}`
              : te ? 'నమోదు చేయండి' : 'Log today'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vaccines')}
          className="ncare-card flex flex-col items-center px-1.5 py-2.5 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F5E9] text-base">
            <span aria-hidden="true">💉</span>
          </div>
          <p className="mt-1 text-[10px] font-bold leading-tight text-[#14532D]">
            {te ? 'తదుపరి టీకా' : 'Next Vaccine'}
          </p>
          <p className={`mt-0.5 text-[18px] font-extrabold leading-none tabular-nums ${nextStatus === 'overdue' ? 'text-[#DC2626]' : nextStatus === 'done' ? 'text-[#16A34A]' : 'text-[#1A1F1C]'}`}>
            {nextValue}
          </p>
          <p className={`mt-0.5 truncate max-w-full text-[9.5px] font-bold ${nextStatusMeta.textClass}`}>
            {nextSub} · {nextName}
          </p>
        </button>
      </section>

      {/* Orange Full-Width AI Doctor Button */}
      <button
        type="button"
        onClick={() => onNavigate('ai-doctor')}
        className="flex min-h-[60px] w-full items-center justify-between gap-2.5 rounded-[18px] bg-[#FF7A00] px-3.5 py-2.5 text-left text-white shadow-[0_4px_14px_rgba(255,122,0,0.26)] transition-transform hover:bg-[#F57200] active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[16px] font-extrabold leading-tight">
              {te ? 'AI డాక్టర్' : 'AI Doctor'}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-white/95 leading-snug">
              {te
                ? 'కోడిని స్కాన్ చేసి వ్యాధి తెలుసుకోండి'
                : 'Scan chicken photo to check disease'}
            </p>
          </div>
        </div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#FF7A00]">
          <ArrowRight className="h-4 w-4" strokeWidth={2.8} />
        </div>
      </button>

      {/* Live TS & AP Market Prices Strip */}
      <LiveMarketRateCard
        language={language}
        compact
        externalSnapshot={liveSnapshot}
        onSnapshotUpdated={setLiveSnapshot}
        onOpenFullTable={() => setLiveSheetOpen(true)}
      />

      {/* Compact Interactive Feed Calculator Widget matching left reference phone */}
      <section className="ncare-card p-3">
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className="min-w-0 flex-1 text-left"
          >
            <h2 className="text-[15px] font-bold text-[#14532D]">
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
              alt="Feed grains bowl"
              className="h-full w-full object-cover object-bottom"
            />
          </button>
        </div>

        {/* Birds Count row */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF7] px-3 py-2 border border-[#F2E9D2]">
          <div>
            <p className="text-xs font-bold text-[#1A1F1C]">
              {te ? 'కోళ్ల సంఖ్య' : 'Number of Chickens'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCalcBirds((n) => Math.max(10, n - 10))}
              aria-label="Decrease birds"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#14532D]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[38px] text-center text-base font-extrabold text-[#14532D] tabular-nums">
              {calcBirds}
            </span>
            <button
              type="button"
              onClick={() => setCalcBirds((n) => Math.min(2000, n + 10))}
              aria-label="Increase birds"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#14532D]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Avg Weight row */}
        <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF7] px-3 py-2 border border-[#F2E9D2]">
          <div>
            <p className="text-xs font-bold text-[#1A1F1C]">
              {te ? 'సగటు బరువు (గ్రా)' : 'Average Weight (g)'}
            </p>
          </div>
          <select
            value={avgWeightGrams}
            onChange={(e) => setAvgWeightGrams(Number(e.target.value))}
            aria-label="Average bird weight"
            className="rounded-lg border border-[#EAE0C8] bg-white px-2.5 py-1.5 text-sm font-extrabold text-[#14532D] tabular-nums"
          >
            <option value={250}>250 {te ? 'గ్రా.' : 'g'}</option>
            <option value={500}>500 {te ? 'గ్రా.' : 'g'}</option>
            <option value={1000}>1000 {te ? 'గ్రా.' : 'g'}</option>
            <option value={1500}>1500 {te ? 'గ్రా.' : 'g'}</option>
          </select>
        </div>

        {/* 3-Way Feed Type Toggle */}
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-bold text-[#4B5C50]">
            {te ? 'మేత రకం' : 'Feed Type'}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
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
                  className={`min-h-[38px] rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#14532D] text-white shadow-xs'
                      : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                  }`}
                >
                  {te ? opt.te : opt.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Compact Result Tiles */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[#FFF8E1] p-2">
            <span className="text-lg leading-none" aria-hidden="true">🌾</span>
            <p className="mt-1 text-[10px] font-bold text-[#4B5C50]">
              {te ? 'గింజలు' : 'Grains'}
            </p>
            <p className="text-sm font-extrabold text-[#14532D] tabular-nums">
              {grainsKg} kg
            </p>
          </div>
          <div className="rounded-xl bg-[#DCFCE7] p-2">
            <span className="text-lg leading-none" aria-hidden="true">🥬</span>
            <p className="mt-1 text-[10px] font-bold text-[#4B5C50]">
              {te ? 'ఆకుకూరలు' : 'Greens'}
            </p>
            <p className="text-sm font-extrabold text-[#14532D] tabular-nums">
              {greensKg} kg
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className="rounded-xl bg-[#FFF3E0] p-2 transition-colors hover:bg-[#FFE8C2]"
          >
            <span className="text-lg leading-none" aria-hidden="true">💰</span>
            <p className="mt-1 text-[10px] font-bold text-[#4B5C50]">
              {te ? 'రోజు ఖర్చు' : 'Daily Cost'}
            </p>
            <p className="text-sm font-extrabold text-[#C2410C] tabular-nums">
              ₹{dailyCostRs}
            </p>
          </button>
        </div>
      </section>

      {/* Common Diseases Card matching bottom of left reference phone */}
      <button
        type="button"
        onClick={() => onNavigate('offline-check')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 p-3 text-left transition-colors hover:border-[#FF7A00]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E0] text-xl">
            <span aria-hidden="true">🐔</span>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-[#14532D]">
              {te ? 'సాధారణ వ్యాధులు' : 'Common Diseases'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'రాణికెట్ · గంబోరో · కాక్సిడియోసిస్'
                : 'Ranikhet · Gumboro · Coccidiosis'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#4B5C50]" />
      </button>

      {/* Mortality Record Shortcut */}
      <button
        type="button"
        onClick={() => onNavigate('mortality')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 p-3 text-left transition-colors hover:border-[#DC2626]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-xl">
            <span aria-hidden="true">💀</span>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-[#14532D]">
              {te ? 'మరణాల రికార్డు' : 'Mortality Record'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? `మొత్తం మరణాలు: ${store.batches.reduce((s, b) => s + Math.max(0, b.initialCount - b.aliveCount), 0)} · కారణాలు & CSV`
                : `Total deaths: ${store.batches.reduce((s, b) => s + Math.max(0, b.initialCount - b.aliveCount), 0)} · Causes & CSV`}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#4B5C50]" />
      </button>

      {/* Weight Tracking & Telugu Voice Entry Quick Grid */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onNavigate('weight')}
          className="ncare-card flex flex-col items-start gap-1 p-3 text-left transition-colors hover:border-[#14532D]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F5E9] text-base" aria-hidden="true">
            ⚖️
          </span>
          <p className="text-[13px] font-extrabold leading-tight text-[#14532D]">
            {te ? 'బరువు ట్రాకింగ్' : 'Weight Tracking'}
          </p>
          <p className="text-[10px] font-semibold text-[#4B5C50]">
            {te ? 'వారం వారం గ్రాఫ్' : 'Weekly growth curve'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenVoice}
          className="ncare-card flex flex-col items-start gap-1 border-[#FF7A00]/35 bg-[#FFF8EB] p-3 text-left transition-colors hover:border-[#FF7A00]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF7A00] text-base text-white shadow-xs" aria-hidden="true">
            🎤
          </span>
          <p className="text-[13px] font-extrabold leading-tight text-[#14532D]">
            {te ? 'తెలుగు వాయిస్' : 'Telugu Voice'}
          </p>
          <p className="text-[10px] font-semibold text-[#92400E]">
            {te ? '“ఈ రోజు 45 గుడ్లు”' : 'Say “45 eggs” to save'}
          </p>
        </button>
      </div>

      {/* Nearby Vet & Medical Stores Locator Card */}
      <button
        type="button"
        onClick={() => onNavigate('vet-locator')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#14532D]/20 bg-[#F0FDF4] p-3 text-left transition-colors hover:border-[#14532D]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-xl text-white shadow-xs">
            <span aria-hidden="true">🏥</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#14532D]">
              {te ? 'వెట్ డాక్టర్ · మెడికల్ · హ్యాచరీ' : 'Vet Doctor, Medical & Hatchery'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'GPS మ్యాప్‌లో దగ్గరలో ఉన్న పూర్తి జాబితా'
                : 'Live GPS map · Call & directions'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
      </button>

      {/* Direct Upgrade Plan Card */}
      <button
        type="button"
        onClick={() => onNavigate('upgrade-plan')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#F97316]/60 bg-[#FFFDF0] p-3 text-left transition-colors hover:border-[#F97316]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E] text-xl text-white shadow-xs">
            <span aria-hidden="true">👑</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'ప్లాన్ అప్‌గ్రేడ్' : 'Upgrade Plan'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'నెలవారీ, వార్షిక & ఫీచర్డ్ ప్రకటనలు'
                : 'Monthly, Yearly & Featured Ads'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#F97316]" />
      </button>

      {/* Partner Shop Card */}
      <button
        type="button"
        onClick={() => onNavigate('plans-shop')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#FF7A00]/45 bg-[#FFF8EB] p-3 text-left transition-colors hover:border-[#FF7A00]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF7A00] text-xl text-white shadow-xs">
            <span aria-hidden="true">🛒</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#14532D]">
              {te ? 'పార్ట్‌నర్ షాప్' : 'Partner Shop'}
            </p>
            <p className="text-[11px] font-semibold text-[#92400E]">
              {te
                ? 'దాణా, మందులు & కోళ్ల పరికరాలు'
                : 'Feed, medicines & poultry equipment'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#FF7A00]" />
      </button>

      {/* Naatu Kodi Farmer Community Chat Card */}
      <button
        type="button"
        onClick={() => onNavigate('community-chat')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#14532D]/25 bg-[#F0FDF4] p-3 text-left transition-colors hover:border-[#14532D]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-xl text-white shadow-xs">
            <span aria-hidden="true">💬</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#14532D]">
              {te ? 'రైతుల కమ్యూనిటీ చాట్' : 'Farmer Community Chat'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'రోగాలు · దాణా · మార్కెట్ ధరలపై లైవ్ చర్చ'
                : 'Connect live with Naatu Kodi farmers'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
      </button>

      {/* Farm Care: Feeders, Biosecurity & Predator Log Card */}
      <button
        type="button"
        onClick={() => onNavigate('farm-care')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#16A34A]/30 bg-[#F0FDF4] p-3 text-left transition-colors hover:border-[#14532D]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-xl text-white shadow-xs">
            <span aria-hidden="true">🛡️</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-extrabold text-[#14532D]">
              {te ? 'ఫీడర్/డ్రింకర్ · బయోసెక్యూరిటీ · నష్టం' : 'Feeders · Biosecurity · Predators'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'శుభ్రత రిమైండర్ · వారపు చెక్‌లిస్ట్ · జంతు నష్టం'
                : 'Cleaning alerts · Weekly score · Predator log'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
      </button>

      {/* Poultry Health & Veterinary Care Banner Card */}
      <PoultryHealthBanner language={language} onOpen={() => onNavigate('poultry-health')} />

      {/* Farm Complete Guide Card */}
      <button
        type="button"
        onClick={() => onNavigate('farm-guide')}
        className="ncare-card flex w-full items-center justify-between gap-2.5 border-[#0B4D2E]/20 bg-white p-3 text-left transition-colors hover:border-[#F97316]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E] text-xl text-white shadow-xs">
            <span aria-hidden="true">📘</span>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'ఫారం పూర్తి గైడ్' : 'Farm Complete Guide'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'ఫారం డిజైన్, ఖర్చు, లాభం, అమ్మకం'
                : 'Farm design, cost, profit, selling'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#F97316]" />
      </button>

      {/* Monthly Profit Strip */}
      <button
        type="button"
        onClick={() => onNavigate('money')}
        className="flex w-full items-center justify-between gap-2.5 rounded-[16px] bg-[#14532D] px-4 py-3 text-left text-white shadow-sm"
      >
        <div>
          <p className="text-[11px] font-semibold text-[#FFE082]">
            {monthProfit >= 0
              ? te ? 'ఈ నెల లాభం' : 'This Month Profit'
              : te ? 'ఈ నెల నష్టం' : 'This Month Loss'}
          </p>
          <p className="mt-0.5 text-xl font-extrabold tabular-nums">
            Rs. {Math.abs(monthProfit).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[#FFE082]">
          <TrendingUp className="h-5 w-5" />
        </div>
      </button>

      {/* Today's Tasks Checklist */}
      <section className="ncare-card p-3">
        <h2 className="text-[14.5px] font-bold text-[#14532D]">
          {te ? 'ఈ రోజు పనులు' : "Today's Tasks"}
        </h2>
        <div className="mt-2 space-y-1.5">
          {tasks.map((task) => (
            <button
              key={task.key}
              type="button"
              onClick={() => onToggleTask(task.key)}
              aria-pressed={task.done}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                task.done
                  ? 'border-[#14532D]/25 bg-[#E8F5E9] text-[#14532D]'
                  : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
              }`}
            >
              {task.done ? (
                <CheckSquare className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
              ) : (
                <Square className="h-4.5 w-4.5 shrink-0 text-[#FF7A00]" />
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

      {/* Farm Essentials Amazon Affiliate Card (above bottom navigation) */}
      <section aria-label={te ? 'ఫామ్ అవసరాలు' : 'Farm Essentials'} className="pb-2">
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
          className="group relative flex min-h-[144px] w-full cursor-pointer items-stretch overflow-hidden rounded-[22px] border border-[#F2E3C6] bg-gradient-to-r from-[#FDF1DC] via-[#FCEBD3] to-[#F9E3C6] shadow-[0_8px_22px_rgba(11,77,46,0.1)] transition-transform active:scale-[0.99]"
        >
          {/* Right poultry feeder, drinker, warm bulb & green leaves cropped cleanly */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[56%] overflow-hidden">
            <img
              src={FARM_ESSENTIALS_IMG}
              alt={te ? 'కోళ్ల ఫీడర్, డ్రింకర్ మరియు లైట్లు' : 'Poultry feeder, drinker and lights'}
              className="h-full w-[195%] max-w-none -translate-x-[48%] object-cover object-right"
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#FCEBD3] via-[#FCEBD3]/80 to-transparent"
            />
          </div>

          {/* Left Copy & CTA — stays cleanly on cream side with zero overlap */}
          <div className="relative z-10 flex w-[56%] flex-col justify-center gap-1 p-4 pr-2">
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#F97316]">
              {te ? 'ఫామ్ అవసరాలు' : 'FARM ESSENTIALS'}
            </p>
            <h2 className="text-[23px] font-extrabold leading-tight tracking-tight text-[#0B4D2E]">
              {te ? 'ఇప్పుడే కొనండి' : 'Shop Now'}
            </h2>
            <p className="flex flex-wrap items-center gap-x-1 text-[11px] font-bold text-[#0B4D2E]/90">
              <span>{te ? 'ఫీడర్' : 'Feeder'}</span>
              <span className="h-1 w-1 rounded-full bg-[#F97316]" aria-hidden="true" />
              <span>{te ? 'డ్రింకర్' : 'Drinker'}</span>
              <span className="h-1 w-1 rounded-full bg-[#F97316]" aria-hidden="true" />
              <span>{te ? 'లైట్లు' : 'Lights'}</span>
            </p>

            <button
              type="button"
              disabled={openingAmazon}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAmazon();
              }}
              className="mt-2 inline-flex min-h-[36px] w-fit items-center gap-2 rounded-full bg-[#F97316] px-3.5 py-1.5 text-[12.5px] font-extrabold text-white shadow-[0_4px_12px_rgba(249,115,22,0.34)] transition-transform group-hover:translate-x-0.5 disabled:opacity-80"
            >
              {openingAmazon ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{te ? 'తెరుస్తోంది...' : 'Opening...'}</span>
                </>
              ) : (
                <>
                  <span>{te ? 'ఇప్పుడే కొనండి' : 'Shop Now'}</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
                    <ArrowRight className="h-3 w-3 text-white" strokeWidth={2.8} />
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Soft green watercolor accent bottom-left */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-4 -left-4 h-12 w-32 rounded-full bg-[#9BC55F]/20 blur-md"
          />
        </div>

        {amazonError && (
          <p
            role="alert"
            className="mt-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-center text-[11.5px] font-bold text-[#B91C1C]"
          >
            {amazonError}
          </p>
        )}

        <p className="mt-2 px-1 text-center text-[10px] font-medium text-[#6B7280]">
          As an Amazon Associate, KodiMitra earns from qualifying purchases.
        </p>
      </section>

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
