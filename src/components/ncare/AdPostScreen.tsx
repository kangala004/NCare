import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  LocateFixed,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  getMarketGroup,
  MARKET_AGE_OPTIONS,
  MARKET_BADGES,
  MARKET_BREED_OPTIONS,
  MARKET_WEIGHT_OPTIONS,
  PANDEM_KODI_VALUE,
  PANDEM_TYPE_OPTIONS,
  type MarketGroup,
} from '../../data/marketAdsData';
import { CATEGORY_PHOTOS } from '../../data/ncareData';
import type {
  FarmerProfile,
  Language,
  MarketAd,
  MarketAdCategory,
  MarketPriceUnit,
} from '../../types';
import { getTodayISO } from '../../utils/storage';
import { requestCurrentGps } from '../../utils/gps';

interface AdPostScreenProps {
  language: Language;
  editingAd?: MarketAd | null;
  farmerProfile?: FarmerProfile;
  isCloudSignedIn?: boolean;
  onOpenLogin?: () => void;
  onBack: () => void;
  onSaveAd: (ad: MarketAd) => void;
}

const DEFAULT_CATEGORY_TITLES: Record<MarketAdCategory, { te: string; en: string }> = {
  'nattu-kodi': { te: 'నాటు కోడి', en: 'Nattu Kodi' },
  punju: { te: 'పుంజు', en: 'Rooster' },
  pillalu: { te: 'కోడిపిల్లలు', en: 'Chicks' },
  gudlu: { te: 'గుడ్లు', en: 'Eggs' },
  breeding: { te: 'బ్రీడింగ్', en: 'Breeding' },
  ducks: { te: 'బాతులు', en: 'Ducks' },
  quail: { te: 'కౌజు పిట్టలు', en: 'Quail' },
  goats: { te: 'మేకలు', en: 'Goats' },
  sheep: { te: 'గొర్రెలు', en: 'Sheep' },
};

const STEP1_ANIMALS: Array<{
  cat: MarketAdCategory;
  photo: string;
  te: string;
  en: string;
  defaultBreed: string;
}> = [
  { cat: 'nattu-kodi', photo: CATEGORY_PHOTOS['nattu-kodi'], te: 'నాటు కోడి', en: 'Nattu Kodi', defaultBreed: 'Naatu Kodi' },
  { cat: 'ducks', photo: CATEGORY_PHOTOS.ducks, te: 'బాతులు', en: 'Ducks', defaultBreed: 'Khaki Campbell Duck' },
  { cat: 'quail', photo: CATEGORY_PHOTOS.quail, te: 'కౌజు పిట్టలు', en: 'Quail', defaultBreed: 'Japanese Quail' },
  { cat: 'goats', photo: CATEGORY_PHOTOS.goats, te: 'మేకలు', en: 'Goats', defaultBreed: 'Desi Goat' },
  { cat: 'sheep', photo: CATEGORY_PHOTOS.sheep, te: 'గొర్రెలు', en: 'Sheep', defaultBreed: 'Nellore Sheep' },
];

async function fileToResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const encode = (maxDim: number, quality: number) => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return String(reader.result);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', quality);
        };
        let output = encode(560, 0.65);
        if (output.length > 150000) {
          output = encode(420, 0.5);
        }
        resolve(output);
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function AdPostScreen({
  language,
  editingAd,
  farmerProfile,
  isCloudSignedIn = false,
  onOpenLogin,
  onBack,
  onSaveAd,
}: AdPostScreenProps) {
  const te = language === 'te';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [photos, setPhotos] = useState<string[]>(
    editingAd?.photos?.length ? editingAd.photos.slice(0, 4) : []
  );
  const [healthStatus, setHealthStatus] = useState(editingAd?.healthStatus || '');
  const [category, setCategory] = useState<MarketAdCategory>(
    editingAd?.category || 'nattu-kodi'
  );
  const marketGroup: MarketGroup = getMarketGroup(category);
  const [gender, setGender] = useState<'Male' | 'Female' | 'Mixed'>(
    editingAd?.gender || 'Mixed'
  );
  const [eggType, setEggType] = useState<'Table Eggs' | 'Hatching Eggs'>(
    editingAd?.eggType || 'Table Eggs'
  );
  const [ageInDays, setAgeInDays] = useState(
    editingAd?.ageInDays ? String(editingAd.ageInDays) : '7'
  );
  const [minOrder, setMinOrder] = useState(
    editingAd?.minOrder ? String(editingAd.minOrder) : '1'
  );
  const [breed, setBreed] = useState<string>(
    editingAd?.breed || MARKET_BREED_OPTIONS[0].value
  );
  const [pandemType, setPandemType] = useState<string>(
    editingAd?.pandemType || ''
  );
  const [badge, setBadge] = useState<string>(editingAd?.badge || 'Free Range');
  const [titleTe, setTitleTe] = useState(editingAd?.titleTe || '');
  const [titleEn, setTitleEn] = useState(editingAd?.titleEn || '');
  const [age, setAge] = useState(editingAd?.age || '1 Year');
  const [weight, setWeight] = useState(editingAd?.weight || '1.5 kg');
  const [weightKgInput, setWeightKgInput] = useState(() => {
    const match = (editingAd?.weight || '').match(/[\d.]+/);
    return match ? match[0] : '20';
  });
  const [quantity, setQuantity] = useState(editingAd?.quantity || 5);
  const [price, setPrice] = useState(editingAd ? String(editingAd.price) : '800');
  const [priceUnit, setPriceUnit] = useState<MarketPriceUnit>(
    editingAd?.priceUnit || 'piece'
  );
  const [village, setVillage] = useState(editingAd?.village || farmerProfile?.village || '');
  const [mandal, setMandal] = useState(editingAd?.mandal || '');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | undefined>(
    editingAd?.gpsCoords
  );
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [descriptionTe, setDescriptionTe] = useState(editingAd?.descriptionTe || '');
  const [descriptionEn, setDescriptionEn] = useState(editingAd?.descriptionEn || '');
  const [ownerName, setOwnerName] = useState(
    editingAd?.ownerName || farmerProfile?.name || ''
  );
  const [ownerPhone, setOwnerPhone] = useState(
    editingAd?.ownerPhone || farmerProfile?.mobile || ''
  );
  const [error, setError] = useState('');

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = Math.max(0, 4 - photos.length);
    if (remaining <= 0) return;

    const loaded: string[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        const dataUrl = await fileToResizedDataUrl(file);
        loaded.push(dataUrl);
      } catch {
        // skip unreadable image
      }
    }
    if (loaded.length > 0) {
      setPhotos((prev) => [...prev, ...loaded].slice(0, 4));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDetectGps = () => {
    setGpsLoading(true);
    setGpsStatus('');
    requestCurrentGps(
      ({ lat, lng }) => {
        setGpsCoords({ lat, lng });
        setGpsStatus(
          te
            ? `GPS సేవ్ అయింది (${lat}, ${lng})`
            : `GPS saved (${lat}, ${lng})`
        );
        setGpsLoading(false);
      },
      (msg) => {
        setGpsStatus(msg);
        setGpsLoading(false);
      },
      te,
      { highAccuracy: true }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn) {
      setError(
        te
          ? 'ప్రకటన పోస్ట్ చేయడానికి ఫోన్ OTP తో లాగిన్ అవ్వండి.'
          : 'Please log in with Phone OTP before posting an ad.'
      );
      return;
    }
    const numericPrice = Math.max(0, Number(price) || 0);
    const cleanPhone = ownerPhone.replace(/\D/g, '').slice(-10);

    if (photos.length === 0) {
      setError(te ? 'కనీసం 1 నిజమైన ఫోటో అప్‌లోడ్ చేయండి.' : 'Please upload at least 1 real photo.');
      return;
    }
    if (numericPrice <= 0) {
      setError(te ? 'సరైన ధర (₹) నమోదు చేయండి.' : 'Please enter a valid price.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError(
        te
          ? '6-9 తో మొదలయ్యే సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.'
          : 'Enter a valid 10-digit Indian mobile number (starting with 6–9).'
      );
      return;
    }

    const catMeta = DEFAULT_CATEGORY_TITLES[category];
    const finalTitleTe = titleTe.trim() || `${catMeta?.te || 'నాటు కోడి'} (${badge})`;
    const finalTitleEn = titleEn.trim() || `${badge} ${catMeta?.en || 'Nattu Kodi'}`;

    const isPandem = breed === PANDEM_KODI_VALUE;
    const selectedPandemType = isPandem
      ? pandemType || PANDEM_TYPE_OPTIONS[0].value
      : undefined;

    const safeAgeDays = Math.max(1, Math.round(Number(ageInDays) || 1));
    const safeMinOrder = Math.max(1, Math.round(Number(minOrder) || 1));
    const finalAge =
      marketGroup === 'eggs'
        ? te ? 'తాజా గుడ్లు' : 'Fresh Eggs'
        : marketGroup === 'chicks'
          ? te ? `${safeAgeDays} రోజులు` : `${safeAgeDays} Days`
          : age;
    const isLivestock = marketGroup === 'goats' || marketGroup === 'sheep';
    const parsedKg = Number(weightKgInput);
    const finalWeight =
      marketGroup === 'eggs'
        ? eggType
        : isLivestock
          ? `${Number.isFinite(parsedKg) && parsedKg > 0 ? parsedKg : 20} kg`
          : weight;

    const ad: MarketAd = {
      id: editingAd?.id || `ad-${Date.now()}`,
      titleTe: finalTitleTe,
      titleEn: finalTitleEn,
      category,
      breed: marketGroup === 'eggs' ? undefined : breed,
      pandemType: marketGroup === 'eggs' ? undefined : selectedPandemType,
      gender:
        marketGroup === 'birds' ||
        marketGroup === 'ducks' ||
        marketGroup === 'quail' ||
        marketGroup === 'goats' ||
        marketGroup === 'sheep'
          ? gender
          : undefined,
      eggType: marketGroup === 'eggs' ? eggType : undefined,
      ageInDays: marketGroup === 'chicks' ? safeAgeDays : undefined,
      minOrder: marketGroup === 'eggs' || marketGroup === 'chicks' ? safeMinOrder : undefined,
      badge,
      price: Math.round(numericPrice),
      priceUnit: marketGroup === 'eggs' || marketGroup === 'chicks' ? 'piece' : priceUnit,
      age: finalAge,
      weight: finalWeight,
      quantity: Math.max(1, quantity),
      village: village.trim(),
      mandal: mandal.trim(),
      distanceKm: editingAd?.distanceKm ?? 2,
      gpsCoords,
      descriptionTe:
        descriptionTe.trim() ||
        `${finalTitleTe}. ఆరోగ్యకరమైనది, స్వయంగా చూసి తీసుకెళ్లవచ్చు.`,
      descriptionEn:
        descriptionEn.trim() ||
        `${finalTitleEn}. Healthy stock available for local pickup.`,
      healthStatus: healthStatus.trim() || undefined,
      photos: photos.slice(0, 4),
      ownerName: ownerName.trim() || 'Farmer',
      ownerPhone: cleanPhone,
      ownerVillage: village.trim(),
      ownerTotalAds: editingAd?.ownerTotalAds ?? 1,
      status: editingAd?.status || 'active',
      isMine: true,
      createdAt: editingAd?.createdAt || getTodayISO(),
    };

    onSaveAd(ad);
  };

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 py-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-[19px] font-extrabold leading-tight text-[#14532D]">
            {editingAd
              ? te ? 'ప్రకటన మార్చండి' : 'Edit Listing'
              : te ? 'కొత్త ప్రకటన' : 'Post New Ad'}
          </h1>
        </div>
      </header>

      {!isCloudSignedIn && (
        <section className="mx-3.5 mt-3 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F97316] text-white">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-2.5 text-[16px] font-extrabold text-[#14532D]">
            {te ? 'ఫోన్ OTP లాగిన్ అవసరం' : 'Phone OTP Login Required'}
          </h2>
          <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'ప్రకటన పోస్ట్ చేయడానికి మీ మొబైల్ నంబర్‌తో OTP లాగిన్ అవ్వండి.'
              : 'Verify your mobile number with Phone OTP to post a real listing.'}
          </p>
          {onOpenLogin && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#14532D] px-5 text-xs font-extrabold text-white shadow-xs"
            >
              {te ? 'ఫోన్ OTP తో లాగిన్ అవ్వండి' : 'Login with Phone OTP'}
            </button>
          )}
        </section>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5 px-3.5 pt-3">
        {/* 1. Photos (1 to 4 real photos) */}
        <section className="ncare-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-[14.5px] font-extrabold text-[#14532D]">
                {te ? 'ఫోటోలు అప్‌లోడ్ చేయండి (1–4)' : 'Upload Photos (1–4)'}
              </h2>
              <p className="text-[10.5px] font-semibold text-[#6B7280]">
                {photos.length}/4 {te ? 'ఫోటోలు ఎంచుకున్నారు' : 'selected'}
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotoFiles}
            className="hidden"
          />

          <div className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((src, idx) => (
              <div
                key={`${idx}-${src.slice(-16)}`}
                className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#EAE0C8]"
              >
                <img src={src} alt={`Photo ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove photo"
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
                {idx === 0 && (
                  <span className="absolute bottom-0 inset-x-0 bg-[#14532D]/85 text-center text-[8.5px] font-extrabold text-white">
                    {te ? 'ప్రధాన' : 'Cover'}
                  </span>
                )}
              </div>
            ))}

            {photos.length < 4 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#FF7A00] bg-[#FFF8EB] text-[#FF7A00]"
              >
                <Camera className="h-5 w-5" />
                <span className="text-[10px] font-extrabold">{te ? 'ఫోటో' : 'Add'}</span>
              </button>
            )}
          </div>
          {photos.length === 0 && (
            <p className="mt-2 text-[11px] font-semibold text-[#B45309]">
              {te
                ? 'కోడి లేదా గుడ్ల నిజమైన ఫోటోను కనీసం 1 అప్‌లోడ్ చేయండి.'
                : 'Upload at least 1 real photo of your birds or eggs.'}
            </p>
          )}
        </section>

        {/* 2. Step 1: What do you want to sell? (5 Animal Cards + Eggs/Chicks) */}
        <section className="ncare-card space-y-3 p-4">
          <div>
            <p className="mb-2 text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'మీరు ఏమి అమ్మాలనుకుంటున్నారు?' : 'What do you want to sell?'}
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {STEP1_ANIMALS.map((item) => {
                const active =
                  item.cat === 'nattu-kodi'
                    ? category === 'nattu-kodi' || category === 'punju' || category === 'breeding'
                    : category === item.cat;
                return (
                  <button
                    key={item.cat}
                    type="button"
                    onClick={() => {
                      setCategory(item.cat);
                      setBreed(item.defaultBreed);
                      setPandemType('');
                      if (item.cat === 'goats' || item.cat === 'sheep') {
                        setPriceUnit('piece');
                      }
                    }}
                    className={`flex flex-col items-center gap-1 rounded-2xl border p-1.5 text-center transition-colors ${
                      active
                        ? 'border-[#F97316] bg-[#FFF7ED] shadow-xs'
                        : 'border-[#EAE0C8] bg-[#FFFDF7]'
                    }`}
                  >
                    <img
                      src={item.photo}
                      alt={te ? item.te : item.en}
                      referrerPolicy="no-referrer"
                      className={`h-11 w-11 rounded-full object-cover ${
                        active ? 'ring-2 ring-[#F97316]' : 'ring-1 ring-[#EAE0C8]'
                      }`}
                    />
                    <span
                      className={`text-[9.5px] font-extrabold leading-tight ${
                        active ? 'text-[#C2410C]' : 'text-[#0B4D2E]'
                      }`}
                    >
                      {te ? item.te : item.en}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {[
                { cat: 'gudlu' as MarketAdCategory, te: 'గుడ్లు', en: 'Eggs' },
                { cat: 'pillalu' as MarketAdCategory, te: 'పిల్లలు', en: 'Chicks' },
                { cat: 'punju' as MarketAdCategory, te: 'పుంజు', en: 'Rooster' },
                { cat: 'breeding' as MarketAdCategory, te: 'బ్రీడింగ్', en: 'Breeding' },
              ].map((item) => {
                const active = category === item.cat;
                return (
                  <button
                    key={item.cat}
                    type="button"
                    onClick={() => {
                      setCategory(item.cat);
                      if (item.cat === 'gudlu' || item.cat === 'pillalu') {
                        setPriceUnit('piece');
                      }
                    }}
                    className={`flex min-h-[38px] items-center justify-center rounded-xl border px-1.5 text-[11px] font-extrabold ${
                      active
                        ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white shadow-xs'
                        : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#0B4D2E]'
                    }`}
                  >
                    {te ? item.te : item.en}
                  </button>
                );
              })}
            </div>
          </div>

          {marketGroup === 'eggs' ? (
            <div>
              <p className="mb-1.5 text-[12.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'గుడ్డు రకం' : 'Egg Type'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['Table Eggs', 'Hatching Eggs'] as const).map((et) => (
                  <button
                    key={et}
                    type="button"
                    onClick={() => setEggType(et)}
                    className={`min-h-[42px] rounded-xl border text-xs font-extrabold ${
                      eggType === et
                        ? 'border-[#F97316] bg-[#F97316] text-white'
                        : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#0B4D2E]'
                    }`}
                  >
                    {et === 'Table Eggs'
                      ? te ? 'వంట గుడ్లు' : 'Table Eggs'
                      : te ? 'పొదిగించే గుడ్లు' : 'Hatching Eggs'}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="ad-breed-select"
                className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]"
              >
                {te ? 'జాతి' : 'Breed'}
              </label>
              <select
                id="ad-breed-select"
                value={breed}
                onChange={(e) => {
                  const nextBreed = e.target.value;
                  setBreed(nextBreed);
                  if (nextBreed === PANDEM_KODI_VALUE) {
                    setPandemType((prev) => prev || PANDEM_TYPE_OPTIONS[0].value);
                  } else {
                    setPandemType('');
                  }
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#14532D] focus:border-[#14532D] focus:outline-none"
              >
                {MARKET_BREED_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {te ? opt.te : opt.en}
                  </option>
                ))}
              </select>
            </div>
          )}

          {marketGroup !== 'eggs' && breed === PANDEM_KODI_VALUE && (
            <div className="rounded-xl border border-[#FF7A00]/40 bg-[#FFF8E1] p-2.5">
              <label
                htmlFor="ad-pandem-type-select"
                className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]"
              >
                {te ? 'పందెం రకం' : 'Pandem Type'}
              </label>
              <select
                id="ad-pandem-type-select"
                value={pandemType || PANDEM_TYPE_OPTIONS[0].value}
                onChange={(e) => setPandemType(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] focus:border-[#FF7A00] focus:outline-none"
              >
                {PANDEM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {te ? opt.te : opt.en}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-[12px] font-extrabold text-[#14532D]">
              {te ? 'రకం బ్యాడ్జ్' : 'Type Badge'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MARKET_BADGES.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBadge(b)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold ${
                    badge === b
                      ? 'bg-[#FF7A00] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Title & Specs (Age, Weight, Quantity, Price) */}
        <section className="ncare-card space-y-3 p-4">
          {te ? (
            <>
              <div>
                <label className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]">
                  ప్రకటన శీర్షిక
                </label>
                <input
                  type="text"
                  value={titleTe}
                  onChange={(e) => setTitleTe(e.target.value)}
                  placeholder="ఉదా: నాటు కోడి (ఫ్రీ రేంజ్)"
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]">
                  Ad Title
                </label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="e.g., Healthy Free Range Nattu Kodi"
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
                />
              </div>
            </>
          )}

          {/* Category-specific fields: Birds/Ducks/Quail, Goats/Sheep, Eggs, Chicks */}
          {(marketGroup === 'birds' ||
            marketGroup === 'ducks' ||
            marketGroup === 'quail' ||
            marketGroup === 'goats' ||
            marketGroup === 'sheep') && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-extrabold text-[#14532D]">
                    {te ? 'వయసు *' : 'Age *'}
                  </label>
                  <select
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-sm font-bold text-[#14532D]"
                  >
                    {MARKET_AGE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {marketGroup === 'goats' || marketGroup === 'sheep' ? (
                  <div>
                    <label className="mb-1 block text-[12px] font-extrabold text-[#14532D]">
                      {te ? 'బరువు (కిలోలలో) *' : 'Weight in kg *'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      step="0.5"
                      inputMode="decimal"
                      value={weightKgInput}
                      onChange={(e) => setWeightKgInput(e.target.value)}
                      placeholder={te ? 'ఉదా: 25' : 'e.g. 25'}
                      className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#14532D] tabular-nums"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-[12px] font-extrabold text-[#14532D]">
                      {te ? 'బరువు' : 'Weight'}
                    </label>
                    <select
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-sm font-bold text-[#14532D]"
                    >
                      {MARKET_WEIGHT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'లింగం' : 'Gender'}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Male', 'Female', 'Mixed'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`min-h-[40px] rounded-xl border text-xs font-extrabold ${
                        gender === g
                          ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                          : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#0B4D2E]'
                      }`}
                    >
                      {g === 'Male'
                        ? marketGroup === 'goats' || marketGroup === 'sheep'
                          ? te ? 'పోతు' : 'Male'
                          : te ? 'పుంజు' : 'Male'
                        : g === 'Female'
                          ? te ? 'ఆడ' : 'Female'
                          : te ? 'మిశ్రమం' : 'Mixed'}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {marketGroup === 'chicks' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వయసు (రోజులలో)' : 'Age in Days'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  inputMode="numeric"
                  value={ageInDays}
                  onChange={(e) => setAgeInDays(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'కనీస ఆర్డర్' : 'Minimum Order'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  inputMode="numeric"
                  value={minOrder}
                  onChange={(e) => setMinOrder(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#0B4D2E]"
                />
              </div>
            </div>
          )}

          {marketGroup === 'eggs' && (
            <div>
              <label className="mb-1 block text-[12px] font-extrabold text-[#0B4D2E]">
                {te ? 'కనీస ఆర్డర్ (గుడ్లు)' : 'Minimum Order (eggs)'}
              </label>
              <input
                type="number"
                min={1}
                max={9999}
                inputMode="numeric"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#0B4D2E]"
              />
            </div>
          )}

          {/* Quantity Stepper */}
          <div className="flex items-center justify-between rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 py-2">
            <div>
              <p className="text-[12.5px] font-extrabold text-[#14532D]">
                {te ? 'పరిమాణం' : 'Quantity'}
              </p>
              <p className="text-[10px] font-semibold text-[#6B7280]">
                {te ? 'అందుబాటులో ఉన్న సంఖ్య' : 'Available count'}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label={te ? 'సంఖ్య తగ్గించు' : 'Decrease quantity'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE0C8] bg-white text-[#14532D]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[34px] text-center text-lg font-extrabold text-[#14532D] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(999, q + 1))}
                aria-label={te ? 'సంఖ్య పెంచు' : 'Increase quantity'}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14532D] text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Price ₹ */}
          <div>
            <label className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]">
              {marketGroup === 'eggs'
                ? te ? 'ఒక్క గుడ్డు ధర (₹)' : 'Price per Egg (₹)'
                : marketGroup === 'chicks'
                  ? te ? 'ఒక్క పిల్ల ధర (₹)' : 'Price per Chick (₹)'
                  : marketGroup === 'goats' || marketGroup === 'sheep'
                    ? te ? 'ధర (₹)' : 'Price (₹)'
                    : te ? 'ఒక్క పక్షి ధర (₹)' : 'Price per Bird (₹)'}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex min-h-[46px] flex-1 items-center rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3">
                <span className="mr-1 text-base font-extrabold text-[#FF7A00]">₹</span>
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-transparent text-base font-extrabold text-[#1A1F1C] tabular-nums focus:outline-none"
                />
              </div>

              {marketGroup !== 'eggs' && marketGroup !== 'chicks' && (
                <div className="grid grid-cols-2 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-1">
                  <button
                    type="button"
                    onClick={() => setPriceUnit('piece')}
                    className={`rounded-lg px-2.5 py-2 text-[11px] font-extrabold ${
                      priceUnit === 'piece'
                        ? 'bg-[#FF7A00] text-white'
                        : 'text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'ఒక్కోటి' : 'Per Piece'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceUnit('kg')}
                    className={`rounded-lg px-2.5 py-2 text-[11px] font-extrabold ${
                      priceUnit === 'kg'
                        ? 'bg-[#FF7A00] text-white'
                        : 'text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'కిలోకు' : 'Per Kg'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. GPS Location & Village */}
        <section className="ncare-card space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                {te ? 'స్థానం' : 'Location'}
              </h2>
              <p className="text-[10.5px] font-semibold text-[#6B7280]">
                {te ? 'GPS లొకేషన్ & గ్రామం' : 'GPS Location & Village'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              disabled={gpsLoading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-[11px] font-extrabold text-white disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>
                {gpsLoading
                  ? te ? 'తీసుకుంటోంది...' : 'Fetching...'
                  : te ? 'GPS వాడండి' : 'Use GPS'}
              </span>
            </button>
          </div>

          {gpsStatus && (
            <p className="rounded-xl bg-[#E8F5E9] px-3 py-1.5 text-[11px] font-bold text-[#14532D]">
              {gpsStatus}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={te ? 'గ్రామం' : 'Village'}
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
            />
            <input
              type="text"
              value={mandal}
              onChange={(e) => setMandal(e.target.value)}
              placeholder={te ? 'మండలం' : 'Mandal'}
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
            />
          </div>
        </section>

        {/* 5. Description & Owner Contact */}
        <section className="ncare-card space-y-2.5 p-4">
          {te ? (
            <textarea
              rows={2}
              value={descriptionTe}
              onChange={(e) => setDescriptionTe(e.target.value)}
              placeholder="ప్రకటన వివరణ రాయండి"
              className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          ) : (
            <textarea
              rows={2}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder="Write ad description"
              className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          )}

          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-2.5">
            <label
              htmlFor="ad-health-status"
              className="mb-1 flex items-center gap-1.5 text-[12px] font-extrabold text-[#14532D]"
            >
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              <span>
                {te
                  ? 'అమ్మకందారు చెబుతున్నది: ఆరోగ్యం / టీకా స్థితి'
                  : 'Seller says: Health / Vaccination status'}
              </span>
            </label>
            <input
              id="ad-health-status"
              type="text"
              maxLength={200}
              value={healthStatus}
              onChange={(e) => setHealthStatus(e.target.value)}
              placeholder={
                te
                  ? 'ఉదా: RD/Lasota టీకా పూర్తయింది, ఆరోగ్యంగా ఉన్నాయి'
                  : 'e.g., Lasota vaccinated, active & eating well'
              }
              className="min-h-[42px] w-full rounded-xl border border-[#BBF7D0] bg-white px-3 text-xs font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={te ? 'ఓనర్ పేరు' : 'Owner Name'}
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C]"
            />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={te ? 'మొబైల్ నంబర్' : 'Mobile Number'}
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums text-[#1A1F1C]"
            />
          </div>
        </section>

        {error && (
          <p className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-extrabold text-[#B91C1C]">
            {error}
          </p>
        )}

        <p className="text-center text-[11px] font-semibold text-[#4B5C50]">
          {isCloudSignedIn
            ? te
              ? 'లైవ్ సింక్ ఆన్: ఈ ప్రకటన అందరి రైతులకు వెంటనే కనిపిస్తుంది.'
              : 'Live Sync On: This ad will be visible to all farmers immediately.'
            : te
              ? 'ప్రచురించడానికి ముందు ఫోన్ OTP లాగిన్ అవసరం.'
              : 'Phone OTP login is required to publish.'}
        </p>

        <button
          type="submit"
          disabled={!isCloudSignedIn}
          className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#FF7A00] text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgba(255,122,0,0.35)] transition-transform active:scale-[0.99] disabled:opacity-50"
        >
          {editingAd
            ? te ? 'మార్పులు సేవ్ చేయండి' : 'Save Changes'
            : te ? 'ప్రకటన ప్రచురించండి' : 'Publish Ad'}
        </button>
      </form>
    </div>
  );
}
