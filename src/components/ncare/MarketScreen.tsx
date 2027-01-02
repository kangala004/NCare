import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Heart,
  LayoutGrid,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { ApprovedFarmsBuyNearMe } from './ApprovedFarmsBuyNearMe';
import { BuyRequestsPanel } from './BuyRequestsPanel';
import { LiveMarketRateCard } from './LiveMarketRateCard';
import { LiveMarketSheet, type LiveMarketSnapshot } from './LiveMarketSheet';
import { MarketAdsMap } from './MarketAdsMap';
import { RoosterLogo } from './RoosterLogo';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  calcDistanceKm,
  formatPriceUnit,
  getCategoryLabel,
  getMarketGroup,
  MARKET_BADGES,
  MARKET_BREED_OPTIONS,
  MARKET_GROUP_CHIPS,
  MARKET_LOCATION_PRESETS,
  PANDEM_TYPE_OPTIONS,
  resolveAdCoords,
  type MarketGroup,
} from '../../data/marketAdsData';
import { t } from '../../i18n/translations';
import type {
  FarmerProfile,
  Language,
  MarketAd,
  MarketAdCategory,
  MarketRateSubmission,
  OwnerListing,
  SellerRating,
  VerifiedSellerPublic,
} from '../../types';
import { requestCurrentGps } from '../../utils/gps';
import { formatShortDate, getTodayISO } from '../../utils/storage';

interface MarketScreenProps {
  ads: MarketAd[];
  savedAdIds?: string[];
  language: Language;
  cloudSignedIn?: boolean;
  cloudAdsCount?: number;
  cloudSigningIn?: boolean;
  cloudError?: string;
  currentUid?: string;
  farmerProfile?: FarmerProfile;
  onCloudSignIn?: () => void;
  onToggleSaveAd?: (adId: string) => void;
  onBack: () => void;
  onSelectAd: (adId: string) => void;
  onOpenMyAds: () => void;
  onOpenAdPost: () => void;
  approvedFarms?: OwnerListing[];
  onOpenOwnerSell?: () => void;
  marketRates?: MarketRateSubmission[];
  sellerRatings?: SellerRating[];
  verifiedSellersMap?: Record<string, VerifiedSellerPublic>;
  unreadChatsCount?: number;
  onOpenMyChats?: () => void;
  onSubmitMarketRate?: (rate: Omit<MarketRateSubmission, 'id' | 'ownerUid'>) => void;
  initialQuery?: string;
  initialGroup?: 'all' | MarketGroup | 'verified';
  initialOpenFilters?: boolean;
  initialTab?: 'sell' | 'buy';
}

const RADIUS_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' },
  { value: 999, label: 'All' },
];

export function MarketScreen({
  ads,
  savedAdIds = [],
  language,
  cloudSignedIn = false,
  cloudAdsCount = 0,
  cloudSigningIn = false,
  cloudError = '',
  currentUid,
  farmerProfile,
  onCloudSignIn,
  onToggleSaveAd,
  onBack,
  onSelectAd,
  onOpenMyAds,
  onOpenAdPost,
  approvedFarms = [],
  onOpenOwnerSell,
  marketRates = [],
  sellerRatings = [],
  verifiedSellersMap = {},
  unreadChatsCount = 0,
  onOpenMyChats,
  onSubmitMarketRate,
  initialQuery = '',
  initialGroup = 'all',
  initialOpenFilters = false,
  initialTab = 'sell',
}: MarketScreenProps) {
  const te = language === 'te';
  const [marketTab, setMarketTab] = useState<'sell' | 'buy'>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<'all' | MarketAdCategory>('all');
  const [selectedGroup, setSelectedGroup] = useState<'all' | MarketGroup>(
    initialGroup === 'verified' ? 'all' : initialGroup
  );
  const [selectedBreed, setSelectedBreed] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all'); // specific village/town filter
  const [centerLabel, setCenterLabel] = useState<string>('');
  const [centerCoords, setCenterCoords] = useState<{ lat: number; lng: number }>(
    { lat: 16.9, lng: 79.8 }
  );
  const [radiusKm, setRadiusKm] = useState(999);
  const [selectedBadge, setSelectedBadge] = useState<string>('all');
  const [selectedPandemType, setSelectedPandemType] = useState<string>('all');
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(initialGroup === 'verified');
  const [maxPrice, setMaxPrice] = useState<number>(3000);
  const [sortBy, setSortBy] = useState<'distance' | 'price-low' | 'price-high'>('distance');
  const [viewMode, setViewMode] = useState<'grid' | 'location' | 'map'>('grid');
  const [showFilters, setShowFilters] = useState(initialOpenFilters);
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [rateArea, setRateArea] = useState(farmerProfile?.village || '');
  const [rateHen, setRateHen] = useState('');
  const [rateRooster, setRateRooster] = useState('');
  const [rateChick, setRateChick] = useState('');
  const [rateEgg, setRateEgg] = useState('');
  const [rateError, setRateError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMessage, setGpsMessage] = useState('');
  const [liveSheetOpen, setLiveSheetOpen] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMarketSnapshot | null>(null);

  const myAdsCount = useMemo(() => ads.filter((a) => a.isMine).length, [ads]);

  useEffect(() => {
    requestCurrentGps(
      (coords) => {
        setCenterCoords(coords);
        setCenterLabel(te ? 'నా GPS' : 'My GPS');
      },
      () => {
        // Stay on All Locations gracefully without hardcoding a town
      },
      te,
      { highAccuracy: false }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach dynamically recalculated km distance relative to active center (include sold ads so buyers see SOLD status)
  const adsWithDistance = useMemo(() => {
    return ads
      .map((ad) => {
        const coords = resolveAdCoords(ad);
        return {
          ...ad,
          computedDistanceKm: coords
            ? calcDistanceKm(centerCoords, coords)
            : ad.distanceKm,
        };
      });
  }, [ads, centerCoords]);

  // Build unique villages with active ad counts for location-wise quick chips
  const locationCounts = useMemo(() => {
    const map = new Map<string, { village: string; count: number; minDist: number }>();
    adsWithDistance.forEach((ad) => {
      const existing = map.get(ad.village);
      if (existing) {
        existing.count += 1;
        existing.minDist = Math.min(existing.minDist, ad.computedDistanceKm);
      } else {
        map.set(ad.village, {
          village: ad.village,
          count: 1,
          minDist: ad.computedDistanceKm,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.minDist - b.minDist);
  }, [adsWithDistance]);

  // Compute Today's Average Market Rates (prefer user-submitted local rates by area, fallback to active ads)
  const { avgRates, lastRateDate } = useMemo(() => {
    const areaFilter = (selectedLocation !== 'all' ? selectedLocation : '').trim().toLowerCase();
    const scopedRates = areaFilter
      ? marketRates.filter((r) => r.area.toLowerCase().includes(areaFilter))
      : marketRates;
    const pool = scopedRates.length > 0 ? scopedRates : marketRates;
    const latestDate = pool
      .map((r) => r.date)
      .filter(Boolean)
      .sort()
      .pop();

    const avgNum = (vals: Array<number | undefined>) => {
      const nums = vals.filter((v): v is number => typeof v === 'number' && v > 0);
      return nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
    };

    const items: Array<{ id: MarketAdCategory; emoji: string; te: string; en: string; avg: number; count: number; unit: string }> = [];
    const specs: Array<{
      id: MarketAdCategory;
      emoji: string;
      te: string;
      en: string;
      unit: string;
      pick: (r: MarketRateSubmission) => number | undefined;
    }> = [
      { id: 'nattu-kodi', emoji: '🐓', te: 'నాటుకోడి', en: 'Hen', unit: '/kg', pick: (r) => r.henPerKg },
      { id: 'punju', emoji: '🦚', te: 'పుంజు', en: 'Rooster', unit: '/kg', pick: (r) => r.roosterPerKg },
      { id: 'pillalu', emoji: '🐥', te: 'పిల్లలు', en: 'Chicks', unit: '/pc', pick: (r) => r.chickEach },
      { id: 'gudlu', emoji: '🥚', te: 'గుడ్లు', en: 'Eggs', unit: '/pc', pick: (r) => r.eggEach },
    ];

    for (const s of specs) {
      const submittedVals = pool.map(s.pick).filter((v): v is number => typeof v === 'number' && v > 0);
      const fromRates = avgNum(submittedVals);
      if (fromRates !== null) {
        items.push({ id: s.id, emoji: s.emoji, te: s.te, en: s.en, avg: fromRates, count: submittedVals.length, unit: s.unit });
        continue;
      }
      const list = adsWithDistance.filter(
        (a) => a.status === 'active' && a.category === s.id && a.price > 0
      );
      if (list.length > 0) {
        const avg = Math.round(list.reduce((sum, a) => sum + a.price, 0) / list.length);
        items.push({ id: s.id, emoji: s.emoji, te: s.te, en: s.en, avg, count: list.length, unit: '' });
      }
    }

    return { avgRates: items, lastRateDate: latestDate };
  }, [marketRates, selectedLocation, adsWithDistance]);

  const sellerRatingMap = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of sellerRatings) {
      const cur = map.get(r.sellerUid) || { sum: 0, count: 0 };
      cur.sum += r.rating;
      cur.count += 1;
      map.set(r.sellerUid, cur);
    }
    return map;
  }, [sellerRatings]);

  const activeSavedCount = useMemo(
    () => adsWithDistance.filter((ad) => savedAdIds.includes(ad.id)).length,
    [adsWithDistance, savedAdIds]
  );

  const activeAds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adsWithDistance
      .filter((ad) => (onlySaved ? savedAdIds.includes(ad.id) : true))
      .filter((ad) =>
        onlyVerified ? Boolean(ad.ownerUid && verifiedSellersMap[ad.ownerUid]) : true
      )
      .filter((ad) => (selectedGroup === 'all' ? true : getMarketGroup(ad.category) === selectedGroup))
      .filter((ad) => (selectedCategory === 'all' ? true : ad.category === selectedCategory))
      .filter((ad) => (selectedBreed === 'all' ? true : ad.breed === selectedBreed))
      .filter((ad) => (selectedLocation === 'all' ? true : ad.village === selectedLocation))
      .filter((ad) =>
        selectedLocation === 'all' && !onlySaved ? ad.computedDistanceKm <= radiusKm : true
      )
      .filter((ad) => (selectedBadge === 'all' ? true : ad.badge === selectedBadge))
      .filter((ad) =>
        selectedPandemType === 'all' ? true : ad.pandemType === selectedPandemType
      )
      .filter((ad) => ad.price <= maxPrice)
      .filter((ad) => {
        if (!q) return true;
        const catLabel = getCategoryLabel(ad.category);
        return (
          ad.titleTe.toLowerCase().includes(q) ||
          ad.titleEn.toLowerCase().includes(q) ||
          ad.village.toLowerCase().includes(q) ||
          ad.mandal.toLowerCase().includes(q) ||
          ad.badge.toLowerCase().includes(q) ||
          ad.category.toLowerCase().includes(q) ||
          catLabel.en.toLowerCase().includes(q) ||
          catLabel.te.toLowerCase().includes(q) ||
          (ad.breed ? ad.breed.toLowerCase().includes(q) : false) ||
          (ad.pandemType ? ad.pandemType.toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        const aVer = Boolean(a.ownerUid && verifiedSellersMap[a.ownerUid]);
        const bVer = Boolean(b.ownerUid && verifiedSellersMap[b.ownerUid]);
        const sameArea =
          a.village.trim().toLowerCase() === b.village.trim().toLowerCase();
        if (sameArea && a.price === b.price && aVer !== bVer) {
          return aVer ? -1 : 1;
        }
        if (sortBy === 'price-low') {
          if (a.price !== b.price) return a.price - b.price;
          if (aVer !== bVer) return aVer ? -1 : 1;
          return a.computedDistanceKm - b.computedDistanceKm;
        }
        if (sortBy === 'price-high') {
          if (b.price !== a.price) return b.price - a.price;
          if (aVer !== bVer) return aVer ? -1 : 1;
          return a.computedDistanceKm - b.computedDistanceKm;
        }
        if (a.computedDistanceKm !== b.computedDistanceKm) {
          return a.computedDistanceKm - b.computedDistanceKm;
        }
        if (aVer !== bVer) return aVer ? -1 : 1;
        return 0;
      });
  }, [
    adsWithDistance,
    onlySaved,
    onlyVerified,
    verifiedSellersMap,
    savedAdIds,
    query,
    selectedCategory,
    selectedGroup,
    selectedBreed,
    selectedLocation,
    radiusKm,
    selectedBadge,
    selectedPandemType,
    maxPrice,
    sortBy,
  ]);

  // Group filtered ads strictly location-wise (sorted nearest village first)
  const groupedByLocation = useMemo(() => {
    const groups = new Map<
      string,
      { village: string; mandal: string; minDist: number; items: typeof activeAds }
    >();
    activeAds.forEach((ad) => {
      const existing = groups.get(ad.village);
      if (existing) {
        existing.items.push(ad);
        existing.minDist = Math.min(existing.minDist, ad.computedDistanceKm);
      } else {
        groups.set(ad.village, {
          village: ad.village,
          mandal: ad.mandal,
          minDist: ad.computedDistanceKm,
          items: [ad],
        });
      }
    });
    return Array.from(groups.values()).sort((a, b) => a.minDist - b.minDist);
  }, [activeAds]);

  const handleUseLiveGps = () => {
    setGpsLoading(true);
    setGpsMessage('');
    requestCurrentGps(
      (coords) => {
        setCenterCoords(coords);
        setCenterLabel(te ? 'నా GPS' : 'My GPS');
        setSelectedLocation('all');
        setRadiusKm(999);
        setGpsMessage(
          te
            ? 'మీ GPS స్థానం ఆధారంగా దూరాలు లెక్కించబడ్డాయి!'
            : 'Distances updated from live GPS!'
        );
        setGpsLoading(false);
        window.setTimeout(() => setShowLocationSheet(false), 600);
      },
      (msg) => {
        setGpsMessage(msg);
        setGpsLoading(false);
      },
      te,
      { highAccuracy: true }
    );
  };

  const handleSelectTown = (name: string, lat: number, lng: number) => {
    setCenterLabel(name);
    setCenterCoords({ lat, lng });
    setSelectedLocation('all');
    setGpsMessage('');
    setShowLocationSheet(false);
  };

  const renderAdCard = (ad: (typeof activeAds)[number]) => {
    const unit = formatPriceUnit(ad.priceUnit);
    const isSaved = savedAdIds.includes(ad.id);
    const ratingInfo = ad.ownerUid ? sellerRatingMap.get(ad.ownerUid) : undefined;
    return (
      <article
        key={ad.id}
        className={`ncare-card relative flex flex-col overflow-hidden transition-transform active:scale-[0.99] ${
          ad.status === 'sold' ? 'opacity-85' : ''
        }`}
      >
        {onToggleSaveAd && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSaveAd(ad.id);
            }}
            aria-label={isSaved ? 'Remove from saved' : 'Save ad'}
            className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-xs backdrop-blur-xs"
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                isSaved ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#4B5C50]'
              }`}
            />
          </button>
        )}
        <button
          type="button"
          onClick={() => onSelectAd(ad.id)}
          className="flex flex-1 flex-col text-left"
        >
          {/* Ad Photo + Badge */}
          <div className="relative h-[126px] w-full overflow-hidden bg-[#F4EFE0]">
            <img
              src={ad.photos[0]}
              alt={ad.titleTe}
              className={`h-full w-full object-cover object-center ${
                ad.status === 'sold' ? 'grayscale-[35%]' : ''
              }`}
            />
            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#14532D]/90 px-2 py-0.5 text-[9.5px] font-extrabold text-white shadow-xs">
              {ad.badge}
            </span>
            {ad.status === 'sold' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <span className="-rotate-12 rounded-lg border-2 border-white bg-[#DC2626] px-3 py-1 text-[11.5px] font-extrabold tracking-wider text-white shadow-md">
                  {te ? 'అమ్ముడైంది' : 'SOLD'}
                </span>
              </div>
            )}
            {ad.photos.length > 1 && (
              <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white">
                1/{ad.photos.length}
              </span>
            )}
          </div>

          {/* Details */}
          <div className="flex flex-1 flex-col p-2">
            <p className="text-[14.5px] font-extrabold leading-tight text-[#FF7A00] tabular-nums">
              ₹{ad.price.toLocaleString('en-IN')}{' '}
              <span className="text-[9.5px] font-bold text-[#92400E]">
                {te ? unit.te : unit.en}
              </span>
            </p>
            <h3 className="mt-0.5 line-clamp-2 text-[12px] font-extrabold leading-snug text-[#14532D]">
              {te ? ad.titleTe : ad.titleEn || ad.titleTe}
            </h3>
            {ad.pandemType && (
              <span className="mt-1 inline-flex w-fit max-w-full items-center truncate rounded-full border border-[#FF7A00]/35 bg-[#FFF8E1] px-1.5 py-0.5 text-[9px] font-extrabold text-[#14532D]">
                🐓 {ad.pandemType}
              </span>
            )}
            <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
              {te ? `పరిమాణం: ${ad.quantity}` : `Qty: ${ad.quantity}`}
              {ad.age ? ` · ${ad.age}` : ''}
              {ad.weight ? ` · ${ad.weight}` : ''}
            </p>
            {ratingInfo && (
              <p className="mt-0.5 inline-flex items-center gap-0.5 text-[9.5px] font-extrabold text-[#92400E]">
                <Star className="h-2.5 w-2.5 fill-[#FACC15] text-[#EAB308]" />
                <span>{(ratingInfo.sum / ratingInfo.count).toFixed(1)}</span>
                <span className="text-[#6B7280]">({ratingInfo.count})</span>
              </p>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
              <span className="truncate text-[9.5px] font-bold text-[#0B4D2E]">
                {ad.ownerName}
              </span>
              <VerifiedSellerBadge
                verified={Boolean(ad.ownerUid && verifiedSellersMap[ad.ownerUid])}
                language={language}
                size="xs"
              />
            </div>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[9.5px] font-bold text-[#6B7280]">
              <MapPin className="h-2.5 w-2.5 shrink-0 text-[#FF7A00]" />
              <span className="truncate">
                {ad.village} · {ad.computedDistanceKm} {te ? 'కి.మీ' : 'km'}
              </span>
            </p>
          </div>
        </button>

        {/* Call & WhatsApp Action Buttons */}
        <div className="grid grid-cols-2 gap-1 border-t border-[#F0E8D4] px-1.5 py-1.5">
          <a
            href={buildTelUrl(ad.ownerPhone)}
            className="flex min-h-[30px] items-center justify-center gap-1 rounded-lg bg-[#14532D] px-1 text-[10px] font-extrabold text-white"
          >
            <Phone className="h-2.5 w-2.5 shrink-0" />
            <span>{t(language, 'call')}</span>
          </a>
          <a
            href={buildWhatsAppUrl(ad)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[30px] items-center justify-center gap-1 rounded-lg bg-[#FF7A00] px-1 text-[10px] font-extrabold text-white"
          >
            <MessageCircle className="h-2.5 w-2.5 shrink-0" />
            <span>{t(language, 'whatsapp')}</span>
          </a>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-36">
      {/* Sticky Cream Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3 pb-2 pt-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label={te ? 'వెనుకకు' : 'Back'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[17px] font-extrabold leading-tight text-[#14532D]">
                {t(language, 'marketTitle')}
              </h1>
            </div>
          </div>

          {/* Right side: KodiMitra logo badge */}
          <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-2 py-1 shadow-xs">
            <RoosterLogo size={28} />
            <div className="leading-none">
              <p className="text-[11px] font-extrabold">
                <span className="text-[#0B4D2E]">Kodi</span>
                <span className="text-[#F97316]">Mitra</span>
              </p>
              <p className="text-[8.5px] font-bold text-[#F97316]">{t(language, 'appSubtitle')}</p>
            </div>
          </div>
        </div>

        {/* Top-right Sell & My Ads button row */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-bold text-[#4B5C50]">
            {activeAds.length} {te ? 'ప్రకటనలు' : 'ads'} · {groupedByLocation.length}{' '}
            {te ? 'ప్రాంతాలు' : 'areas'}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenMyChats && (
              <button
                type="button"
                onClick={onOpenMyChats}
                aria-label={te ? 'నా చాట్‌లు' : 'My Chats'}
                className="relative inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full border border-[#0B4D2E]/25 bg-white px-2 text-[#0B4D2E] shadow-xs active:bg-[#E8F5E9]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {unreadChatsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[9px] font-extrabold text-white">
                    {unreadChatsCount > 99 ? '99+' : unreadChatsCount}
                  </span>
                )}
              </button>
            )}
            {onOpenOwnerSell && (
              <button
                type="button"
                onClick={onOpenOwnerSell}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#F97316] px-3 py-1 text-[11px] font-extrabold text-[#FFFDF0] shadow-xs active:scale-[0.98]"
              >
                <span>{t(language, 'sellFarmBtn')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMyAds}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#14532D]/25 bg-white px-2.5 py-1 text-[10.5px] font-extrabold text-[#14532D] shadow-xs active:bg-[#E8F5E9]"
            >
              <span>{t(language, 'myAdsBtn')}</span>
              {myAdsCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#14532D] px-1 text-[9.5px] font-extrabold text-white">
                  {myAdsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {/* For Sale / Want to Buy Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/80 p-1">
          <button
            type="button"
            onClick={() => setMarketTab('sell')}
            className={`min-h-[38px] rounded-xl text-[12px] font-extrabold transition-colors ${
              marketTab === 'sell'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'text-[#4B5C50]'
            }`}
          >
            🐓 {te ? 'అమ్మకానికి' : 'For Sale'}
          </button>
          <button
            type="button"
            onClick={() => setMarketTab('buy')}
            className={`min-h-[38px] rounded-xl text-[12px] font-extrabold transition-colors ${
              marketTab === 'buy'
                ? 'bg-[#FF7A00] text-white shadow-xs'
                : 'text-[#9A3412]'
            }`}
          >
            📋 {t(language, 'buyRequestsBtn')}
          </button>
        </div>

        {marketTab === 'buy' ? (
          <BuyRequestsPanel
            language={language}
            cloudSignedIn={cloudSignedIn}
            currentUid={currentUid}
            farmerProfile={farmerProfile}
            cloudSigningIn={cloudSigningIn}
            onCloudSignIn={onCloudSignIn}
          />
        ) : (
          <>
        {/* Live Firebase Market Sync Bar */}
        {cloudSignedIn ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] px-3 py-2 text-[11px] font-bold text-[#14532D]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span>
                {te
                  ? `లైవ్ మార్కెట్ ఆన్ · ${cloudAdsCount} ఆన్‌లైన్ ప్రకటనలు`
                  : `Live Market Sync On · ${cloudAdsCount} live ads`}
              </span>
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE0C8] bg-white px-3 py-2 shadow-xs">
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-extrabold text-[#14532D]">
                {te ? 'లైవ్ మార్కెట్ సింక్' : 'Live Market Sync'}
              </p>
              <p className="truncate text-[10px] font-semibold text-[#4B5C50]">
                {cloudError ||
                  (te
                    ? 'లైవ్ ప్రకటనల కోసం ఫోన్ నంబర్‌తో లాగిన్ అవ్వండి'
                    : 'Sign in with phone number for live ads')}
              </p>
            </div>
            {onCloudSignIn && (
              <button
                type="button"
                disabled={cloudSigningIn}
                onClick={onCloudSignIn}
                className="shrink-0 rounded-xl bg-[#14532D] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs disabled:opacity-60"
              >
                {cloudSigningIn ? '...' : te ? 'లాగిన్' : 'Sign In'}
              </button>
            )}
          </div>
        )}

        {/* Mandatory Safety Warning */}
        <div className="flex items-start gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF3E0] px-3 py-2.5 text-[#9A3412]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C]" />
          <div className="leading-snug">
            <p className="text-[12px] font-extrabold">
              {te
                ? 'అడ్వాన్స్ డబ్బు పంపవద్దు. నేరుగా చూసి కొనండి.'
                : 'Do not send advance money. Inspect in person before buying.'}
            </p>
          </div>
        </div>

        {/* Live TS & AP Poultry, Egg & Feed Market Prices */}
        <LiveMarketRateCard
          language={language}
          externalSnapshot={liveSnapshot}
          onSnapshotUpdated={setLiveSnapshot}
          onOpenFullTable={() => setLiveSheetOpen(true)}
        />

        {/* Today's Average Market Rates Strip + Submit Price */}
        <section className="ncare-card p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11.5px] font-extrabold text-[#14532D]">
                {te ? 'ఈ రోజు సగటు మార్కెట్ ధర' : "Today's Avg Market Rate"}
              </p>
              {lastRateDate && (
                <p className="text-[9.5px] font-semibold text-[#6B7280]">
                  {te ? `చివరి అప్‌డేట్: ${formatShortDate(lastRateDate, language)}` : `Updated ${formatShortDate(lastRateDate, language)}`}
                </p>
              )}
            </div>
            {onSubmitMarketRate && (
              <button
                type="button"
                onClick={() => {
                  if (!cloudSignedIn && onCloudSignIn) {
                    onCloudSignIn();
                    return;
                  }
                  setRateArea(farmerProfile?.village || (selectedLocation !== 'all' ? selectedLocation : ''));
                  setRateError('');
                  setShowRateModal(true);
                }}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-xl bg-[#14532D] px-2.5 text-[10.5px] font-extrabold text-white"
              >
                <Plus className="h-3 w-3" />
                <span>{te ? 'ధర ఇవ్వండి' : 'Submit Price'}</span>
              </button>
            )}
          </div>
          {avgRates.length > 0 ? (
            <div className="grid grid-cols-4 gap-1.5">
              {avgRates.map((item) => {
                const active = selectedCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedCategory(active ? 'all' : item.id)}
                    className={`rounded-xl border px-1 py-1.5 text-center transition-colors ${
                      active
                        ? 'border-[#14532D] bg-[#E8F5E9]'
                        : 'border-[#F2E9D2] bg-[#FFFDF7]'
                    }`}
                  >
                    <p className="truncate text-[9.5px] font-bold text-[#4B5C50]">
                      {item.emoji} {te ? item.te : item.en}
                    </p>
                    <p className="mt-0.5 text-[12px] font-extrabold text-[#FF7A00] tabular-nums">
                      ₹{item.avg}
                      <span className="text-[8.5px] font-semibold text-[#92400E]">{item.unit}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] font-semibold text-[#6B7280]">
              {te
                ? 'ఇంకా ధరలు నమోదు కాలేదు. మీ ప్రాంతపు నేటి ధరను ఇవ్వండి.'
                : 'No local rates yet. Submit today’s price for your area.'}
            </p>
          )}
        </section>

        {/* Search Bar */}
        <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-[#EAE0C8] bg-white px-3.5 shadow-xs focus-within:border-[#14532D]">
          <Search className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(language, 'searchAdsPlaceholder')}
            className="w-full bg-transparent text-[13.5px] font-semibold text-[#1A1F1C] placeholder:text-[#6B7280] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[#6B7280]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Location Chip, Saved Filter & Filter Button */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setShowLocationSheet(true)}
            className="inline-flex min-h-[36px] min-w-0 items-center gap-1 rounded-full border border-[#EAE0C8] bg-white px-2.5 text-[11.5px] font-extrabold text-[#14532D] shadow-xs"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF7A00]" />
            <span className="truncate">
              {selectedLocation !== 'all'
                ? selectedLocation
                : centerLabel || t(language, 'showAllAreas')}{' '}
              · {radiusKm >= 999 ? t(language, 'all') : `${radiusKm}km`}
            </span>
            <ChevronDown className="h-3 w-3 shrink-0 text-[#6B7280]" />
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-extrabold shadow-xs ${
                onlySaved
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                  : 'border-[#EAE0C8] bg-white text-[#4B5C50]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${onlySaved ? 'fill-[#DC2626]' : ''}`} />
              <span className="tabular-nums">{activeSavedCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-[11.5px] font-extrabold shadow-xs ${
                showFilters ||
                selectedBreed !== 'all' ||
                selectedBadge !== 'all' ||
                selectedPandemType !== 'all' ||
                maxPrice < 3000 ||
                sortBy !== 'distance'
                  ? 'border-[#14532D] bg-[#14532D] text-white'
                  : 'border-[#EAE0C8] bg-white text-[#14532D]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{te ? 'ఫిల్టర్' : 'Filter'}</span>
            </button>
          </div>
        </div>

        {/* Expandable Filter Panel */}
        {showFilters && (
          <div className="ncare-card space-y-3 p-3.5">
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'దూరం' : 'Distance'}
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {RADIUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setRadiusKm(opt.value);
                      setSelectedLocation('all');
                    }}
                    className={`min-h-[34px] rounded-xl text-[11px] font-extrabold ${
                      radiusKm === opt.value
                        ? 'bg-[#14532D] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'రకం' : 'Type'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedBadge('all')}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    selectedBadge === 'all'
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                  }`}
                >
                  {t(language, 'all')}
                </button>
                {MARKET_BADGES.map((badge) => (
                  <button
                    key={badge}
                    type="button"
                    onClick={() => setSelectedBadge(badge)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      selectedBadge === badge
                        ? 'bg-[#14532D] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                    }`}
                  >
                    {badge}
                  </button>
                ))}
              </div>
            </div>

            {/* Breed Filter */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'జాతి' : 'Breed'}
              </p>
              <select
                value={selectedBreed}
                onChange={(e) => setSelectedBreed(e.target.value)}
                aria-label="Filter by breed"
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[12.5px] font-bold text-[#14532D]"
              >
                <option value="all">{te ? 'అన్ని జాతులు' : 'All Breeds'}</option>
                {MARKET_BREED_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {te ? opt.te : opt.en}
                  </option>
                ))}
              </select>
            </div>

            {/* 23 Pandem Kodi Types Dropdown Filter */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                🐓 {te ? 'పందెం కోడి రకం (23 రకాలు)' : 'Pandem Kodi Breed Filter'}
              </p>
              <select
                value={selectedPandemType}
                onChange={(e) => setSelectedPandemType(e.target.value)}
                aria-label="Filter by Pandem Kodi type"
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[12.5px] font-bold text-[#14532D]"
              >
                <option value="all">
                  {te ? 'అన్ని రకాలు' : 'All Pandem Types'}
                </option>
                {PANDEM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {te ? opt.te : opt.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <p className="text-[11px] font-extrabold text-[#14532D]">
                  {te ? 'గరిష్ట ధర:' : 'Max Price:'} <span className="text-[#FF7A00]">₹{maxPrice}</span>
                </p>
                <input
                  type="range"
                  min={100}
                  max={3000}
                  step={50}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="mt-1 w-full accent-[#FF7A00]"
                />
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'క్రమం' : 'Sort by'}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'distance' as const, label: te ? 'దగ్గరలో' : 'Nearest' },
                  { id: 'price-low' as const, label: te ? 'తక్కువ ధర' : 'Price Low' },
                  { id: 'price-high' as const, label: te ? 'ఎక్కువ ధర' : 'Price High' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`min-h-[34px] rounded-xl text-[11px] font-extrabold ${
                      sortBy === opt.id
                        ? 'bg-[#FF7A00] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Category Chips: All, Birds, Eggs, Chicks, Verified Sellers */}
        <div className="-mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1">
          {MARKET_GROUP_CHIPS.map((chip) => {
            const active =
              chip.id === 'verified'
                ? onlyVerified
                : chip.id === 'all'
                  ? selectedGroup === 'all' && selectedCategory === 'all' && !onlyVerified
                  : selectedGroup === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  if (chip.id === 'verified') {
                    setOnlyVerified((v) => !v);
                    return;
                  }
                  if (chip.id === 'all') {
                    setSelectedGroup('all');
                    setSelectedCategory('all');
                    setOnlyVerified(false);
                    return;
                  }
                  setSelectedGroup(chip.id);
                  setSelectedCategory('all');
                }}
                className={`flex shrink-0 items-center justify-center rounded-2xl border px-3.5 py-2 text-center transition-colors ${
                  active
                    ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                    : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
                }`}
              >
                <span className="text-[12px] font-extrabold leading-tight">
                  {te ? chip.te : chip.en}
                </span>
              </button>
            );
          })}
        </div>

        {/* Location-wise Quick Village Filter Pills */}
        <div className="-mx-3.5 flex items-center gap-1.5 overflow-x-auto px-3.5 pb-0.5">
          <button
            type="button"
            onClick={() => setOnlyVerified((v) => !v)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition-colors ${
              onlyVerified
                ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                : 'border-[#0B4D2E]/35 bg-white text-[#0B4D2E]'
            }`}
          >
            {te ? 'ధృవీకరించిన విక్రేతలు మాత్రమే' : 'Verified Sellers Only'}
          </button>
          <button
            type="button"
            onClick={() => setSelectedLocation('all')}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold ${
              selectedLocation === 'all'
                ? 'border-[#FF7A00] bg-[#FF7A00] text-white shadow-xs'
                : 'border-[#EAE0C8] bg-white text-[#14532D]'
            }`}
          >
            📍 {t(language, 'showAllAreas')} ({adsWithDistance.length})
          </button>
          {locationCounts.map((loc) => {
            const active = selectedLocation === loc.village;
            return (
              <button
                key={loc.village}
                type="button"
                onClick={() => setSelectedLocation(active ? 'all' : loc.village)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold ${
                  active
                    ? 'border-[#14532D] bg-[#14532D] text-white shadow-xs'
                    : 'border-[#EAE0C8] bg-white text-[#14532D]'
                }`}
              >
                {loc.village} ({loc.count})
              </button>
            );
          })}
        </div>

        {/* Location-wise vs Grid vs Map View Toggle */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="truncate text-[12px] font-extrabold text-[#14532D]">
            {viewMode === 'map'
              ? te ? 'GPS మ్యాప్ లో కోడి ప్రాంతాలు' : 'GPS Map Locations'
              : viewMode === 'location'
                ? te ? 'ప్రాంతం వారీగా ప్రకటనలు' : 'Ads by Location'
                : te ? 'అన్ని ప్రకటనలు' : 'All Listings'}
          </p>
          <div className="grid shrink-0 grid-cols-3 rounded-xl border border-[#EAE0C8] bg-white p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold ${
                viewMode === 'grid' ? 'bg-[#14532D] text-white' : 'text-[#4B5C50]'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              <span>{t(language, 'gridView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('location')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold ${
                viewMode === 'location' ? 'bg-[#14532D] text-white' : 'text-[#4B5C50]'
              }`}
            >
              <MapPin className="h-3 w-3" />
              <span>{t(language, 'areaView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold ${
                viewMode === 'map' ? 'bg-[#FF7A00] text-white' : 'text-[#4B5C50]'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              <span>{t(language, 'mapView')}</span>
            </button>
          </div>
        </div>

        {/* Admin-Approved Owner Farms — Buy Near Me (PENDING/REJECTED/BLOCKED never shown here) */}
        <ApprovedFarmsBuyNearMe
          listings={approvedFarms}
          centerCoords={centerCoords}
          radiusKm={radiusKm}
          searchQuery={query}
          language={language}
        />

        {/* Ad Cards: Location-wise Grouped OR Flat 2-Column Grid */}
        {activeAds.length === 0 ? (
          <div className="ncare-card p-6 text-center">
            <p className="text-3xl" aria-hidden="true">🐓</p>
            <p className="mt-2 text-sm font-extrabold text-[#14532D]">
              {t(language, 'noAdsTitle')}
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {t(language, 'noAdsDesc')}
            </p>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onOpenAdPost}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FF7A00] px-4 py-2 text-xs font-extrabold text-white shadow-xs"
              >
                <Plus className="h-4 w-4" />
                <span>{t(language, 'postAdBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('all');
                  setSelectedGroup('all');
                  setSelectedBreed('all');
                  setSelectedLocation('all');
                  setSelectedBadge('all');
                  setSelectedPandemType('all');
                  setOnlySaved(false);
                  setOnlyVerified(false);
                  setRadiusKm(999);
                  setMaxPrice(3000);
                }}
                className="min-h-[40px] rounded-xl bg-[#14532D] px-4 py-2 text-xs font-extrabold text-white"
              >
                {t(language, 'showAllAreas')}
              </button>
            </div>
          </div>
        ) : viewMode === 'location' ? (
          <div className="space-y-4">
            {groupedByLocation.map((group) => (
              <section key={group.village} className="space-y-2">
                {/* Location Group Header */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white">
                      <MapPin className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <h2 className="truncate text-[14px] font-extrabold text-[#14532D]">
                        {group.village}
                        {group.mandal && group.mandal !== group.village ? (
                          <span className="ml-1 text-[11px] font-semibold text-[#4B5C50]">
                            · {group.mandal}
                          </span>
                        ) : null}
                      </h2>
                      <p className="text-[10px] font-bold text-[#FF7A00]">
                        {te ? `${group.minDist} కి.మీ దూరంలో` : `${group.minDist} km away`}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#14532D] border border-[#EAE0C8]">
                    {te
                      ? `${group.items.length} ${group.items.length === 1 ? 'ప్రకటన' : 'ప్రకటనలు'}`
                      : `${group.items.length} ${group.items.length === 1 ? 'ad' : 'ads'}`}
                  </span>
                </div>

                {/* 2-Column Ad Grid for this Location */}
                <div className="grid grid-cols-2 gap-2.5">
                  {group.items.map(renderAdCard)}
                </div>
              </section>
            ))}
          </div>
        ) : viewMode === 'map' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[#4B5C50]">
                {te
                  ? 'కోడి ఉన్న ప్రాంతం చూడటానికి మ్యాప్ పిన్ నొక్కండి.'
                  : 'Tap any pin to see where the bird is located.'}
              </p>
              <button
                type="button"
                onClick={handleUseLiveGps}
                disabled={gpsLoading}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#14532D] px-2.5 py-1 text-[10.5px] font-extrabold text-white disabled:opacity-60"
              >
                <LocateFixed className="h-3 w-3" />
                <span>{gpsLoading ? '...' : te ? 'నా GPS' : 'My GPS'}</span>
              </button>
            </div>
            <MarketAdsMap
              ads={activeAds}
              centerCoords={centerCoords}
              showCenterPin
              language={language}
              heightClass="h-[290px]"
              onOpenDetails={onSelectAd}
            />
            <div className="grid grid-cols-2 gap-2.5">
              {activeAds.map(renderAdCard)}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {activeAds.map(renderAdCard)}
          </div>
        )}
          </>
        )}
      </div>

      {/* Location Picker Sheet Modal */}
      {showLocationSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setShowLocationSheet(false)}
        >
          <div
            className="w-full max-w-[430px] rounded-t-[24px] bg-[#FFFBF0] p-4 shadow-2xl sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[17px] font-extrabold text-[#14532D]">
                  {te ? 'ప్రాంతం ఎంచుకోండి' : 'Choose Location'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLocationSheet(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#14532D] shadow-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live GPS Detect */}
            <button
              type="button"
              onClick={handleUseLiveGps}
              disabled={gpsLoading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] text-[13.5px] font-extrabold text-white shadow-xs disabled:opacity-60"
            >
              <LocateFixed className="h-4.5 w-4.5" />
              <span>
                {gpsLoading
                  ? t(language, 'detectingGps')
                  : t(language, 'useMyGps')}
              </span>
            </button>

            {gpsMessage && (
              <p className="mt-2 rounded-xl bg-[#E8F5E9] px-3 py-1.5 text-center text-[11px] font-bold text-[#14532D]">
                {gpsMessage}
              </p>
            )}

            {/* Radius Selector */}
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'దూరం' : 'Radius'}
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {RADIUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRadiusKm(opt.value)}
                    className={`min-h-[34px] rounded-xl text-[11px] font-extrabold ${
                      radiusKm === opt.value
                        ? 'bg-[#FF7A00] text-white'
                        : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Preset Telangana Towns / Villages */}
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-extrabold text-[#14532D]">
                {t(language, 'villageLabel')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {MARKET_LOCATION_PRESETS.map((town) => {
                  const adCount = adsWithDistance.filter(
                    (a) => a.village.toLowerCase() === town.name.toLowerCase()
                  ).length;
                  const active = centerLabel === town.name;
                  return (
                    <button
                      key={town.name}
                      type="button"
                      onClick={() => handleSelectTown(town.name, town.lat, town.lng)}
                      className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left ${
                        active
                          ? 'border-[#14532D] bg-[#E8F5E9]'
                          : 'border-[#EAE0C8] bg-white'
                      }`}
                    >
                      <div className="min-w-0 leading-tight">
                        <p className="truncate text-[13px] font-extrabold text-[#14532D]">
                          {town.te}
                        </p>
                        <p className="truncate text-[10px] font-semibold text-[#6B7280]">
                          {town.name}
                        </p>
                      </div>
                      <span className="ml-1 shrink-0 rounded-full bg-[#FFF8E1] px-2 py-0.5 text-[10px] font-extrabold text-[#FF7A00]">
                        {adCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submit Today's Local Market Price Modal */}
      {showRateModal && onSubmitMarketRate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setShowRateModal(false)}
        >
          <div
            className="w-full max-w-[430px] rounded-t-[24px] bg-[#FFFBF0] p-4 shadow-2xl sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#14532D]">
                {te ? 'మీ ప్రాంతపు నేటి ధర ఇవ్వండి' : "Submit Today's Local Price"}
              </h2>
              <button
                type="button"
                onClick={() => setShowRateModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#14532D] shadow-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#14532D]">
                  {te ? 'ఊరు / ప్రాంతం' : 'Village / Area'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={rateArea}
                  onChange={(e) => setRateArea(e.target.value)}
                  placeholder={te ? 'ఉదా: కరీంనగర్' : 'e.g., Karimnagar'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                    {te ? 'నాటుకోడి (₹/kg)' : 'Hen (₹/kg)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rateHen}
                    onChange={(e) => setRateHen(e.target.value)}
                    placeholder="450"
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                    {te ? 'పుంజు (₹/kg)' : 'Rooster (₹/kg)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rateRooster}
                    onChange={(e) => setRateRooster(e.target.value)}
                    placeholder="550"
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                    {te ? 'కోడిపిల్ల (₹/ఒక్కటి)' : 'Chick (₹/pc)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rateChick}
                    onChange={(e) => setRateChick(e.target.value)}
                    placeholder="65"
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                    {te ? 'గుడ్డు (₹/ఒక్కటి)' : 'Egg (₹/pc)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={rateEgg}
                    onChange={(e) => setRateEgg(e.target.value)}
                    placeholder="10"
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>
              {rateError && (
                <p className="rounded-xl bg-[#FEE2E2] px-3 py-1.5 text-xs font-bold text-[#B91C1C]">
                  {rateError}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  const cleanArea = rateArea.trim();
                  const henPerKg = Number(rateHen) > 0 ? Number(rateHen) : undefined;
                  const roosterPerKg = Number(rateRooster) > 0 ? Number(rateRooster) : undefined;
                  const chickEach = Number(rateChick) > 0 ? Number(rateChick) : undefined;
                  const eggEach = Number(rateEgg) > 0 ? Number(rateEgg) : undefined;
                  if (!cleanArea) {
                    setRateError(te ? 'ఊరు / ప్రాంతం పేరు నమోదు చేయండి.' : 'Enter your village or area.');
                    return;
                  }
                  if (!henPerKg && !roosterPerKg && !chickEach && !eggEach) {
                    setRateError(te ? 'కనీసం ఒక్క ధరనైనా నమోదు చేయండి.' : 'Enter at least one price.');
                    return;
                  }
                  onSubmitMarketRate({
                    area: cleanArea,
                    date: getTodayISO(),
                    henPerKg,
                    roosterPerKg,
                    chickEach,
                    eggEach,
                  });
                  setRateHen('');
                  setRateRooster('');
                  setRateChick('');
                  setRateEgg('');
                  setRateError('');
                  setShowRateModal(false);
                }}
                className="flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#14532D] text-sm font-extrabold text-white"
              >
                {te ? 'ధర సేవ్ చేయండి' : 'Submit Price'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Orange + Ad Post Button above bottom navigation */}
      {marketTab === 'sell' && (
        <button
          type="button"
          onClick={onOpenAdPost}
          className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-white bg-[#FF7A00] px-4 py-2 text-[12px] font-extrabold text-white shadow-[0_6px_18px_rgba(255,122,0,0.42)] transition-transform active:scale-95"
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
          <span>{t(language, 'postAdBtn')}</span>
        </button>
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
