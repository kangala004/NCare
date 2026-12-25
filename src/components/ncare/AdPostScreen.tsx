import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  LocateFixed,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import {
  MARKET_AGE_OPTIONS,
  MARKET_BADGES,
  MARKET_BREED_OPTIONS,
  MARKET_CATEGORIES,
  MARKET_PRESET_PHOTOS,
  MARKET_WEIGHT_OPTIONS,
  PANDEM_KODI_VALUE,
  PANDEM_TYPE_OPTIONS,
} from '../../data/marketAdsData';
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
  onBack: () => void;
  onSaveAd: (ad: MarketAd) => void;
}

const POST_CATEGORIES = MARKET_CATEGORIES.filter(
  (c): c is { id: MarketAdCategory; te: string; en: string; emoji: string } =>
    c.id !== 'all'
);

async function fileToResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 560;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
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
  onBack,
  onSaveAd,
}: AdPostScreenProps) {
  const te = language === 'te';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [photos, setPhotos] = useState<string[]>(
    editingAd?.photos?.length ? editingAd.photos : [MARKET_PRESET_PHOTOS[0]]
  );
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [category, setCategory] = useState<MarketAdCategory>(
    editingAd?.category || 'nattu-kodi'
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
  const [quantity, setQuantity] = useState(editingAd?.quantity || 5);
  const [price, setPrice] = useState(editingAd ? String(editingAd.price) : '800');
  const [priceUnit, setPriceUnit] = useState<MarketPriceUnit>(
    editingAd?.priceUnit || 'piece'
  );
  const [village, setVillage] = useState(editingAd?.village || 'Kothagudem');
  const [mandal, setMandal] = useState(editingAd?.mandal || 'Kothagudem');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | undefined>(
    editingAd?.gpsCoords
  );
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [descriptionTe, setDescriptionTe] = useState(editingAd?.descriptionTe || '');
  const [descriptionEn, setDescriptionEn] = useState(editingAd?.descriptionEn || '');
  const [ownerName, setOwnerName] = useState(
    editingAd?.ownerName || farmerProfile?.name || 'రాజు గారు'
  );
  const [ownerPhone, setOwnerPhone] = useState(
    editingAd?.ownerPhone || farmerProfile?.mobile || '9848012345'
  );
  const [error, setError] = useState('');

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = Math.max(0, 5 - photos.length);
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
      setPhotos((prev) => [...prev, ...loaded].slice(0, 5));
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
    const numericPrice = Math.max(0, Number(price) || 0);
    const cleanPhone = ownerPhone.replace(/\D/g, '').slice(-10);

    if (photos.length === 0) {
      setError(te ? 'కనీసం 1 ఫోటో జోడించండి.' : 'Please add at least 1 photo.');
      return;
    }
    if (numericPrice <= 0) {
      setError(te ? 'సరైన ధర (₹) నమోదు చేయండి.' : 'Please enter a valid price.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setError(te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.' : 'Enter a valid 10-digit mobile number.');
      return;
    }

    const catMeta = POST_CATEGORIES.find((c) => c.id === category);
    const finalTitleTe = titleTe.trim() || `${catMeta?.te || 'నాటు కోడి'} (${badge})`;
    const finalTitleEn = titleEn.trim() || `${badge} ${catMeta?.en || 'Nattu Kodi'}`;

    const isPandem = breed === PANDEM_KODI_VALUE;
    const selectedPandemType = isPandem
      ? pandemType || PANDEM_TYPE_OPTIONS[0].value
      : undefined;

    const ad: MarketAd = {
      id: editingAd?.id || `ad-${Date.now()}`,
      titleTe: finalTitleTe,
      titleEn: finalTitleEn,
      category,
      breed,
      pandemType: selectedPandemType,
      badge,
      price: Math.round(numericPrice),
      priceUnit,
      age,
      weight,
      quantity: Math.max(1, quantity),
      village: village.trim() || 'Kothagudem',
      mandal: mandal.trim() || 'Kothagudem',
      distanceKm: editingAd?.distanceKm ?? 2,
      gpsCoords,
      descriptionTe:
        descriptionTe.trim() ||
        `${finalTitleTe}. ఆరోగ్యకరమైనది, స్వయంగా చూసి తీసుకెళ్లవచ్చు.`,
      descriptionEn:
        descriptionEn.trim() ||
        `${finalTitleEn}. Healthy stock available for local pickup.`,
      photos: photos.slice(0, 5),
      ownerName: ownerName.trim() || 'Farmer',
      ownerPhone: cleanPhone,
      ownerVillage: village.trim() || 'Kothagudem',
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
            {editingAd ? 'ప్రకటన మార్చండి' : 'కొత్త ప్రకటన'}
          </h1>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {editingAd ? 'Edit Ad Post' : 'Post New Ad'}
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-3.5 px-3.5 pt-3">
        {/* 1. Photos (1 to 5) */}
        <section className="ncare-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-[14.5px] font-extrabold text-[#14532D]">
                ఫోటోలు జోడించండి (1–5)
              </h2>
              <p className="text-[10.5px] font-semibold text-[#6B7280]">
                Add Photos · {photos.length}/5 selected
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSamplePicker((s) => !s)}
              className="rounded-full border border-[#14532D]/20 bg-[#FFF8E1] px-2.5 py-1 text-[10.5px] font-extrabold text-[#14532D]"
            >
              {te ? 'నమూనా ఫోటోలు' : 'Samples'}
            </button>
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
                    Cover
                  </span>
                )}
              </div>
            ))}

            {photos.length < 5 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#FF7A00] bg-[#FFF8EB] text-[#FF7A00]"
              >
                <Camera className="h-5 w-5" />
                <span className="text-[10px] font-extrabold">Add</span>
              </button>
            )}
          </div>

          {showSamplePicker && (
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-[#F0E8D4] pt-2.5">
              {MARKET_PRESET_PHOTOS.map((src, i) => {
                const picked = photos.includes(src);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (picked) {
                        setPhotos((prev) => prev.filter((p) => p !== src));
                      } else if (photos.length < 5) {
                        setPhotos((prev) => [...prev, src]);
                      }
                    }}
                    className={`relative h-14 overflow-hidden rounded-xl border-2 ${
                      picked ? 'border-[#14532D]' : 'border-transparent'
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    {picked && (
                      <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#14532D] text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Category Chips & Type Badge */}
        <section className="ncare-card space-y-3 p-4">
          <div>
            <p className="mb-1.5 text-[13.5px] font-extrabold text-[#14532D]">
              వర్గం / Category
            </p>
            <div className="grid grid-cols-2 gap-2">
              {POST_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-extrabold ${
                      active
                        ? 'border-[#14532D] bg-[#14532D] text-white shadow-xs'
                        : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.en}</span>
                    <span className={`text-[10px] ${active ? 'text-[#FFE082]' : 'text-[#6B7280]'}`}>
                      {cat.te}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="ad-breed-select"
              className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]"
            >
              జాతి / Breed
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
                  {opt.value}
                </option>
              ))}
            </select>
          </div>

          {breed === PANDEM_KODI_VALUE && (
            <div className="rounded-xl border border-[#FF7A00]/40 bg-[#FFF8E1] p-2.5">
              <label
                htmlFor="ad-pandem-type-select"
                className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]"
              >
                పందెం రకం / Pandem Type
              </label>
              <select
                id="ad-pandem-type-select"
                value={pandemType || PANDEM_TYPE_OPTIONS[0].value}
                onChange={(e) => setPandemType(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] focus:border-[#FF7A00] focus:outline-none"
              >
                {PANDEM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-[12px] font-extrabold text-[#14532D]">
              రకం బ్యాడ్జ్ / Type Badge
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
          <div>
            <label className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]">
              శీర్షిక / Ad Title (Telugu)
            </label>
            <input
              type="text"
              value={titleTe}
              onChange={(e) => setTitleTe(e.target.value)}
              placeholder="ఉదా: నాటు కోడి (ఫ్రీ రేంజ్)"
              className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-bold text-[#4B5C50]">
              English Title (Optional)
            </label>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="e.g., Healthy Free Range Nattu Kodi"
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>

          {/* Age & Weight Dropdowns */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[12px] font-extrabold text-[#14532D]">
                వయసు / Age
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

            <div>
              <label className="mb-1 block text-[12px] font-extrabold text-[#14532D]">
                బరువు / Weight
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
          </div>

          {/* Quantity Stepper */}
          <div className="flex items-center justify-between rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 py-2">
            <div>
              <p className="text-[12.5px] font-extrabold text-[#14532D]">ఎన్ని / Quantity</p>
              <p className="text-[10px] font-semibold text-[#6B7280]">Available count</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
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
                aria-label="Increase quantity"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14532D] text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Price ₹ with Per Piece / Per Kg toggle */}
          <div>
            <label className="mb-1 block text-[12.5px] font-extrabold text-[#14532D]">
              ధర (₹) / Price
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
                  Per Piece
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
                  Per Kg
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. GPS Location & Village */}
        <section className="ncare-card space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                స్థానం / Location
              </h2>
              <p className="text-[10.5px] font-semibold text-[#6B7280]">
                GPS Location & Village
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              disabled={gpsLoading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-[11px] font-extrabold text-white disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>{gpsLoading ? 'Fetching...' : 'Use GPS'}</span>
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
              placeholder="గ్రామం / Village"
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
            />
            <input
              type="text"
              value={mandal}
              onChange={(e) => setMandal(e.target.value)}
              placeholder="మండలం / Mandal"
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
            />
          </div>
        </section>

        {/* 5. Description & Owner Contact */}
        <section className="ncare-card space-y-2.5 p-4">
          <textarea
            rows={2}
            value={descriptionTe}
            onChange={(e) => setDescriptionTe(e.target.value)}
            placeholder="తెలుగులో వివరణ (Description in Telugu)"
            className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
          />
          <input
            type="text"
            value={descriptionEn}
            onChange={(e) => setDescriptionEn(e.target.value)}
            placeholder="English description (Optional)"
            className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
          />

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="పేరు / Owner Name"
              className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C]"
            />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="మొబైల్ నంబర్"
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
              ? 'ఆఫ్‌లైన్ సేవ్: అందరికీ కనిపించడానికి Market లో Google Sign-In చేయండి.'
              : 'Saved locally: Sign in with Google on Market to share live.'}
        </p>

        <button
          type="submit"
          className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#FF7A00] text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgba(255,122,0,0.35)] transition-transform active:scale-[0.99]"
        >
          {editingAd
            ? 'మార్పులు సేవ్ చేయండి / Save Changes'
            : 'ప్రకటన ప్రచురించండి / Publish Ad'}
        </button>
      </form>
    </div>
  );
}
