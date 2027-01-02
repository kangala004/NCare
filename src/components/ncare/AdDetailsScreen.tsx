import { useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  IndianRupee,
  LocateFixed,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  ReceiptText,
  Share2,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import {
  buildDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  calcDistanceKm,
  formatPriceUnit,
  getCategoryLabel,
  resolveAdCoords,
} from '../../data/marketAdsData';
import type {
  FarmerProfile,
  Language,
  MarketAd,
  SellerRating,
  VerifiedSellerPublic,
} from '../../types';
import { DealReceiptRequestModal } from './DealReceiptRequestModal';
import { MarketAdsMap } from './MarketAdsMap';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';
import { requestCurrentGps } from '../../utils/gps';

interface AdDetailsScreenProps {
  ad: MarketAd;
  isSaved?: boolean;
  isReported?: boolean;
  language: Language;
  currentUid?: string;
  cloudSignedIn?: boolean;
  farmerProfile?: FarmerProfile;
  sellerRatings?: SellerRating[];
  verifiedSeller?: VerifiedSellerPublic | null;
  onOpenLogin?: () => void;
  onOpenChat?: (ad: MarketAd) => void;
  onRateSeller?: (sellerUid: string, rating: number, comment: string) => void;
  onToggleSave?: () => void;
  onToggleSold?: (adId: string) => void;
  onReport?: () => void;
  onBack: () => void;
}

export function AdDetailsScreen({
  ad,
  isSaved = false,
  isReported = false,
  language,
  currentUid,
  cloudSignedIn = false,
  farmerProfile,
  sellerRatings = [],
  verifiedSeller = null,
  onOpenLogin,
  onOpenChat,
  onRateSeller,
  onToggleSave,
  onToggleSold,
  onReport,
  onBack,
}: AdDetailsScreenProps) {
  const isOwner = Boolean(
    ad.isMine || (currentUid && ad.ownerUid && ad.ownerUid === currentUid)
  );
  const te = language === 'te';
  const [photoIdx, setPhotoIdx] = useState(0);
  const [shareNote, setShareNote] = useState('');
  const [buyerGps, setBuyerGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');
  const [showOffer, setShowOffer] = useState(false);
  const [offerPrice, setOfferPrice] = useState(String(Math.max(1, Math.round(ad.price * 0.9))));
  const [offerQty, setOfferQty] = useState('1');
  const [confirmReport, setConfirmReport] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptToast, setReceiptToast] = useState('');

  const matchingRatings = ad.ownerUid
    ? sellerRatings.filter((r) => r.sellerUid === ad.ownerUid)
    : [];
  const avgSellerRating =
    matchingRatings.length > 0
      ? matchingRatings.reduce((s, r) => s + r.rating, 0) / matchingRatings.length
      : null;
  const myExistingRating = currentUid
    ? matchingRatings.find((r) => r.raterUid === currentUid)
    : undefined;
  const [ratingDraft, setRatingDraft] = useState<number>(myExistingRating?.rating || 0);
  const [ratingComment, setRatingComment] = useState<string>(myExistingRating?.comment || '');
  const [ratingSaved, setRatingSaved] = useState(false);

  const canRateSeller =
    cloudSignedIn &&
    Boolean(ad.ownerUid) &&
    Boolean(currentUid) &&
    ad.ownerUid !== currentUid &&
    Boolean(onRateSeller);

  const photos = ad.photos.length > 0 ? ad.photos : [''];
  const currentPhoto = photos[Math.min(photoIdx, photos.length - 1)];
  const cat = getCategoryLabel(ad.category);
  const unit = formatPriceUnit(ad.priceUnit);
  const adCoords = resolveAdCoords(ad);
  const displayDistanceKm =
    buyerGps && adCoords ? calcDistanceKm(buyerGps, adCoords) : ad.distanceKm;

  const handleCheckMyGps = () => {
    setGpsLoading(true);
    setGpsMsg('');
    requestCurrentGps(
      (next) => {
        setBuyerGps(next);
        if (adCoords) {
          const km = calcDistanceKm(next, adCoords);
          setGpsMsg(
            te
              ? `మీ GPS నుండి ఈ కోడి సుమారు ${km} km దూరంలో ఉంది.`
              : `This bird is about ${km} km from your GPS location.`
          );
        } else {
          setGpsMsg(te ? 'మీ GPS స్థానం గుర్తించబడింది.' : 'Your GPS location detected.');
        }
        setGpsLoading(false);
      },
      (msg) => {
        setGpsMsg(msg);
        setGpsLoading(false);
      },
      te,
      { highAccuracy: true }
    );
  };

  const handleShare = async () => {
    const pandemPart = ad.pandemType ? ` | ${ad.pandemType}` : '';
    const title = te ? ad.titleTe : ad.titleEn || ad.titleTe;
    const shareText = `${title}${pandemPart} - ₹${ad.price} ${te ? unit.te : unit.en} | ${ad.village}${ad.mandal ? `, ${ad.mandal}` : ''}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: ad.titleTe,
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setShareNote(te ? 'వివరాలు కాపీ అయ్యాయి!' : 'Ad details copied!');
      window.setTimeout(() => setShareNote(''), 2400);
    } catch {
      setShareNote(te ? 'షేర్ చేయడానికి లింక్ సిద్ధంగా ఉంది.' : 'Ready to share.');
      window.setTimeout(() => setShareNote(''), 2400);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-52">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={te ? 'వెనుకకు' : 'Back'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-extrabold leading-tight text-[#14532D]">
              {te ? 'ప్రకటన వివరాలు' : 'Ad Details'}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleSave && (
            <button
              type="button"
              onClick={onToggleSave}
              aria-label={isSaved ? 'Remove from saved' : 'Save ad'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white shadow-xs"
            >
              <Heart
                className={`h-4.5 w-4.5 ${
                  isSaved ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#14532D]'
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share ad"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
          >
            <Share2 className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {shareNote && (
        <div className="mx-3.5 mt-2 rounded-xl border border-[#A5D6A7] bg-[#E8F5E9] px-3 py-2 text-center text-xs font-extrabold text-[#14532D]">
          ✅ {shareNote}
        </div>
      )}

      {/* Big Photo Gallery on Top */}
      <section className="relative h-[265px] w-full overflow-hidden bg-[#EAE0C8]">
        {currentPhoto && (
          <img
            src={currentPhoto}
            alt={ad.titleTe}
            className="h-full w-full object-cover object-center"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent" />

        {/* Badge */}
        <span className="absolute left-3 top-3 rounded-full bg-[#14532D] px-3 py-1 text-[11px] font-extrabold text-white shadow-sm">
          {ad.badge}
        </span>

        {/* SOLD Banner if viewed after sold */}
        {ad.status === 'sold' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="-rotate-12 rounded-xl border-2 border-white bg-[#DC2626] px-6 py-2 text-xl font-extrabold tracking-widest text-white shadow-lg">
              {te ? 'అమ్ముడైంది' : 'SOLD'}
            </span>
          </div>
        )}

        {/* Photo count pill 1/4 */}
        <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1 text-[12px] font-extrabold text-white tabular-nums backdrop-blur-xs">
          {photoIdx + 1}/{photos.length}
        </span>

        {/* Prev/Next Gallery Arrows */}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#14532D] shadow-md"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#14532D] shadow-md"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Thumbnail Dots */}
        {photos.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            {photos.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPhotoIdx(idx)}
                aria-label={`Photo ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === photoIdx ? 'w-5 bg-[#FF7A00]' : 'w-2 bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </section>

      <div className="space-y-3 px-3.5 pt-3.5">
        {/* Price, Title & Category Card */}
        <section className="ncare-card p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[26px] font-extrabold leading-none text-[#FF7A00] tabular-nums">
              ₹{ad.price.toLocaleString('en-IN')}{' '}
              <span className="text-[12.5px] font-bold text-[#92400E]">
                {te ? unit.te : unit.en}
              </span>
            </p>
            <span className="shrink-0 rounded-full bg-[#FFF8E1] px-2.5 py-1 text-[11px] font-extrabold text-[#14532D]">
              {cat.emoji} {te ? cat.te : cat.en}
            </span>
          </div>
          <h2 className="mt-2 text-[20px] font-extrabold leading-snug text-[#14532D]">
            {te ? ad.titleTe : ad.titleEn || ad.titleTe}
          </h2>
          {ad.pandemType && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#FF7A00]/40 bg-[#FFF8E1] px-3 py-1">
              <span className="text-[11px] font-bold text-[#92400E]">
                {te ? 'పందెం రకం:' : 'Pandem Type:'}
              </span>
              <span className="text-[12px] font-extrabold text-[#14532D]">
                {ad.pandemType}
              </span>
            </div>
          )}
        </section>

        {/* 4 Small Stat Cards: Age, Weight, Quantity, Type (+ Breed/Pandem Type when selected) */}
        <section className="grid grid-cols-2 gap-2.5">
          {[
            { teLabel: 'వయసు', enLabel: 'Age', value: ad.age },
            { teLabel: 'బరువు', enLabel: 'Weight', value: ad.weight },
            { teLabel: 'ఎన్ని', enLabel: 'Quantity', value: String(ad.quantity) },
            { teLabel: 'రకం', enLabel: 'Type', value: ad.badge },
            ...(ad.breed
              ? [{ teLabel: 'జాతి', enLabel: 'Breed', value: ad.breed }]
              : []),
            ...(ad.gender
              ? [{
                  teLabel: 'లింగం',
                  enLabel: 'Gender',
                  value: ad.gender === 'Male'
                    ? te ? 'పుంజు' : 'Male'
                    : ad.gender === 'Female'
                      ? te ? 'పెట్ట' : 'Female'
                      : te ? 'మిశ్రమం' : 'Mixed',
                }]
              : []),
            ...(ad.eggType
              ? [{
                  teLabel: 'గుడ్డు రకం',
                  enLabel: 'Egg Type',
                  value: ad.eggType === 'Table Eggs'
                    ? te ? 'వంట గుడ్లు' : 'Table Eggs'
                    : te ? 'పొదిగించే గుడ్లు' : 'Hatching Eggs',
                }]
              : []),
            ...(ad.ageInDays
              ? [{
                  teLabel: 'వయసు (రోజులు)',
                  enLabel: 'Age (Days)',
                  value: te ? `${ad.ageInDays} రోజులు` : `${ad.ageInDays} Days`,
                }]
              : []),
            ...(ad.minOrder
              ? [{
                  teLabel: 'కనీస ఆర్డర్',
                  enLabel: 'Min Order',
                  value: String(ad.minOrder),
                }]
              : []),
            ...(ad.pandemType
              ? [{ teLabel: 'పందెం రకం', enLabel: 'Pandem Type', value: ad.pandemType }]
              : []),
          ].map((item) => (
            <div key={item.enLabel} className="ncare-card p-3 text-center">
              <p className="text-[12px] font-bold text-[#4B5C50]">
                {te ? item.teLabel : item.enLabel}
              </p>
              <p className="mt-1 text-[15px] font-extrabold text-[#14532D] tabular-nums">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* Location Card with Live GPS Map & Directions Button */}
        <section className="ncare-card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3E0] text-[#FF7A00]">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#6B7280]">
                  {te ? 'స్థానం (GPS)' : 'Location (GPS)'}
                </p>
                <p className="truncate text-[15px] font-extrabold text-[#14532D]">
                  {ad.village}{ad.mandal && ad.mandal !== ad.village ? `, ${ad.mandal}` : ''}
                </p>
                <p className="text-xs font-bold text-[#FF7A00]">
                  {te ? `${displayDistanceKm} కి.మీ దూరం` : `${displayDistanceKm} km away`}
                  {buyerGps ? (te ? ' (మీ GPS నుండి)' : ' from your GPS') : ''}
                </p>
                {adCoords && (
                  <p className="text-[10px] font-semibold text-[#6B7280] tabular-nums">
                    GPS: {adCoords.lat.toFixed(4)}, {adCoords.lng.toFixed(4)}
                  </p>
                )}
              </div>
            </div>

            <a
              href={buildDirectionsUrl(ad)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#14532D]/20 bg-[#FFF8E1] px-3 text-xs font-extrabold text-[#14532D]"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{te ? 'దారి చూడు' : 'Directions'}</span>
            </a>
          </div>

          {adCoords && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-[#4B5C50]">
                  {te
                    ? 'కోడి ఉన్న ప్రాంతం (మ్యాప్‌లో చూడండి)'
                    : 'Chicken area on GPS map'}
                </p>
                <button
                  type="button"
                  onClick={handleCheckMyGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1 rounded-full bg-[#14532D] px-2.5 py-1 text-[10.5px] font-extrabold text-white disabled:opacity-60"
                >
                  <LocateFixed className="h-3 w-3" />
                  <span>
                    {gpsLoading
                      ? '...'
                      : te
                        ? 'నా GPS నుండి దూరం'
                        : 'My GPS Distance'}
                  </span>
                </button>
              </div>

              {gpsMsg && (
                <p className="rounded-xl bg-[#E8F5E9] px-3 py-1.5 text-[11px] font-bold text-[#14532D]">
                  {gpsMsg}
                </p>
              )}

              <MarketAdsMap
                ads={[{ ...ad, computedDistanceKm: displayDistanceKm }]}
                centerCoords={buyerGps ?? adCoords}
                showCenterPin={Boolean(buyerGps)}
                language={language}
                heightClass="h-[195px]"
                singleMode
              />
            </>
          )}
        </section>

        {/* Description Card */}
        <section className="ncare-card space-y-2.5 p-4">
          <h3 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? 'వివరణ' : 'Description'}
          </h3>
          <p className="text-[14px] font-medium leading-relaxed text-[#1A1F1C]">
            {te ? ad.descriptionTe || ad.descriptionEn : ad.descriptionEn || ad.descriptionTe}
          </p>
          {ad.healthStatus && (
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3">
              <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#14532D]">
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                <span>{te ? 'అమ్మకందారు చెబుతున్నది' : 'Seller says'}</span>
              </p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#1A1F1C]">
                {ad.healthStatus}
              </p>
            </div>
          )}
        </section>

        {/* Owner Card (phone number intentionally hidden) + Seller Rating */}
        <section className="ncare-card space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white shadow-xs">
                <UserCheck className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-[16px] font-extrabold text-[#14532D]">
                    {ad.ownerName}
                  </p>
                  <VerifiedSellerBadge
                    verified={Boolean(verifiedSeller)}
                    language={language}
                    size="xs"
                  />
                </div>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {te ? 'విక్రేత' : 'Seller'}
                  {ad.ownerVillage || ad.village ? ` · ${ad.ownerVillage || ad.village}` : ''}
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold text-[#6B7280]">
                  {te
                    ? `సభ్యునిగా: ${verifiedSeller?.memberSinceDate || ad.createdAt}`
                    : `Member since: ${verifiedSeller?.memberSinceDate || ad.createdAt}`}
                </p>
                {avgSellerRating !== null ? (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#92400E]">
                    <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#EAB308]" />
                    <span>{avgSellerRating.toFixed(1)}</span>
                    <span className="text-[#6B7280]">({matchingRatings.length})</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-[10.5px] font-semibold text-[#6B7280]">
                    {te ? 'ఇంకా రేటింగ్ లేదు' : 'No ratings yet'}
                  </p>
                )}
              </div>
            </div>
            <div className="shrink-0 rounded-xl bg-[#FFF8E1] px-3 py-1.5 text-center">
              <p className="text-[15px] font-extrabold leading-none text-[#14532D] tabular-nums">
                {ad.ownerTotalAds}
              </p>
              <p className="mt-0.5 text-[9.5px] font-bold text-[#6B7280]">
                {te ? 'ప్రకటనలు' : 'Ads'}
              </p>
            </div>
          </div>

          {canRateSeller && ad.ownerUid && (
            <div className="border-t border-[#F0E8D4] pt-2.5">
              <p className="text-[11.5px] font-extrabold text-[#14532D]">
                {te ? 'అమ్మకందారు రేటింగ్ ఇవ్వండి' : 'Rate this seller'}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      setRatingDraft(star);
                      setRatingSaved(false);
                    }}
                    aria-label={`${star} star`}
                    className="p-1"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= ratingDraft
                          ? 'fill-[#FACC15] text-[#EAB308]'
                          : 'text-[#D7CCB0]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              {ratingDraft > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={200}
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder={te ? 'చిన్న అభిప్రాయం (ఐచ్ఛికం)' : 'Short note (optional)'}
                    className="min-h-[38px] flex-1 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onRateSeller?.(ad.ownerUid!, ratingDraft, ratingComment);
                      setRatingSaved(true);
                    }}
                    className="min-h-[38px] shrink-0 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white"
                  >
                    {te ? 'సేవ్' : 'Save'}
                  </button>
                </div>
              )}
              {ratingSaved && (
                <p className="mt-1 text-[11px] font-bold text-[#16A34A]">
                  ✓ {te ? 'రేటింగ్ సేవ్ అయింది' : 'Rating saved'}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Make Offer / Negotiate via WhatsApp */}
        <section className="ncare-card p-3.5">
          <button
            type="button"
            onClick={() => setShowOffer((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#14532D]">
              <IndianRupee className="h-4 w-4 text-[#FF7A00]" />
              {te ? 'మీ ధర అడగండి' : 'Make an Offer'}
            </span>
            <span className="rounded-lg bg-[#FFF3E0] px-2.5 py-1 text-[11px] font-extrabold text-[#C2410C]">
              {showOffer ? (te ? 'మూసివేయి' : 'Hide') : te ? 'ఆఫర్' : 'Offer'}
            </span>
          </button>
          {showOffer && (() => {
            const safeOffer = Math.max(1, Math.round(Number(offerPrice) || ad.price));
            const safeQty = Math.max(1, Math.min(Math.max(1, ad.quantity), Math.round(Number(offerQty) || 1)));
            const totalOffer = safeOffer * safeQty;
            const phoneDigits = ad.ownerPhone.replace(/\D/g, '').slice(-10);
            const offerMsg = te
              ? `నమస్కారం ${ad.ownerName} గారు 🙏\nKodiMitra మార్కెట్‌లో మీ ప్రకటన చూశాను: *${ad.titleTe}*\n• నా ఆఫర్ ధర: ₹${safeOffer} (${unit.te})\n• కావాల్సినవి: ${safeQty}\n• మొత్తం: *₹${totalOffer.toLocaleString('en-IN')}*\nఈ ధరకు ఇస్తారా? దయచేసి చెప్పండి.`
              : `Namaskaram ${ad.ownerName} garu 🙏\nI saw your listing on KodiMitra Market: *${ad.titleEn}*\n• My Offer: ₹${safeOffer} ${unit.en}\n• Quantity: ${safeQty}\n• Total: *₹${totalOffer.toLocaleString('en-IN')}*\nPlease let me know if available.`;
            const offerHref = `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(offerMsg)}`;
            return (
              <div className="mt-3 space-y-2.5 border-t border-[#F0E8D4] pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                      {te ? `మీ ధర (₹ ${unit.te})` : `Offer Price (₹ ${unit.en})`}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                      {te ? `సంఖ్య (గరిష్టం ${ad.quantity})` : `Qty (max ${ad.quantity})`}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, ad.quantity)}
                      value={offerQty}
                      onChange={(e) => setOfferQty(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
                    />
                  </div>
                </div>
                <a
                  href={offerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] text-[13px] font-extrabold text-white shadow-xs"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {te
                      ? `₹${totalOffer.toLocaleString('en-IN')} ఆఫర్ WhatsApp లో పంపండి`
                      : `Send ₹${totalOffer.toLocaleString('en-IN')} Offer on WhatsApp`}
                  </span>
                </a>
              </div>
            );
          })()}
        </section>

        {/* Buyer Safety Warning & Report Ad */}
        <section className="rounded-[16px] border border-[#FDBA74] bg-[#FFF3E0] p-3.5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C2410C]" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold text-[#9A3412]">
                {te
                  ? 'అడ్వాన్స్ డబ్బు పంపవద్దు. నేరుగా చూసి కొనండి.'
                  : 'Do not send advance money. Inspect birds in person before buying.'}
              </p>
            </div>
          </div>

          {onReport && (
            <div className="mt-2.5 flex justify-end border-t border-[#DCFCE7] pt-2">
              {isReported ? (
                <span className="text-[11px] font-bold text-[#B91C1C]">
                  ✓ {te ? 'రిపోర్ట్ నమోదు చేయబడింది' : 'Reported'}
                </span>
              ) : confirmReport ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReport(false)}
                    className="rounded-lg border border-[#EAE0C8] bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#4B5C50]"
                  >
                    {te ? 'రద్దు' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReport();
                      setConfirmReport(false);
                    }}
                    className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-[10.5px] font-extrabold text-white"
                  >
                    {te ? 'అవును, రిపోర్ట్ చేయి' : 'Confirm Report'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReport(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B91C1C]"
                >
                  <Flag className="h-3 w-3" />
                  <span>{te ? 'ప్రకటన రిపోర్ట్ చేయండి' : 'Report this Ad'}</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Fixed Action Buttons above Bottom Navigation */}
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EAE0C8] bg-[#FFFBF0]/95 px-3.5 py-2.5 backdrop-blur-md">
        {ad.status === 'sold' ? (
          <div className="flex items-center gap-2">
            <div className="flex min-h-[48px] flex-1 items-center justify-center rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-center text-[13px] font-extrabold text-[#B91C1C]">
              {te ? 'అమ్ముడైంది — ఈ ప్రకటన ముగిసింది' : 'SOLD — No longer available'}
            </div>
            {isOwner && onToggleSold && (
              <button
                type="button"
                onClick={() => onToggleSold(ad.id)}
                className="min-h-[48px] shrink-0 rounded-2xl bg-[#14532D] px-3.5 text-[12px] font-extrabold text-white shadow-sm"
              >
                {te ? 'యాక్టివ్ చేయండి' : 'Mark Active'}
              </button>
            )}
          </div>
        ) : isOwner && onToggleSold ? (
          <button
            type="button"
            onClick={() => onToggleSold(ad.id)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#DC2626] text-[13.5px] font-extrabold text-white shadow-sm"
          >
            <span>{te ? 'అమ్ముడైందిగా మార్చండి' : 'Mark as Sold'}</span>
          </button>
        ) : (
          <div className="space-y-2">
            {receiptToast && (
              <div className="rounded-xl bg-[#0B4D2E] px-3 py-1.5 text-center text-[11.5px] font-bold text-[#FFFDF0]">
                {receiptToast}
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!cloudSignedIn || !currentUid) {
                    onOpenLogin?.();
                    return;
                  }
                  onOpenChat?.(ad);
                }}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#F97316] px-2 text-[13px] font-extrabold text-white shadow-sm active:scale-[0.99]"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span>{te ? 'చాట్' : 'Chat'}</span>
              </button>
              <a
                href={buildTelUrl(ad.ownerPhone)}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#0B4D2E] px-2 text-[13px] font-extrabold text-white shadow-sm"
              >
                <Phone className="h-4 w-4 shrink-0" />
                <span>{te ? 'కాల్' : 'Call'}</span>
              </a>
              <a
                href={buildWhatsAppUrl(ad)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-2 text-[13px] font-extrabold text-white shadow-sm"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>{te ? 'వాట్సాప్' : 'WhatsApp'}</span>
              </a>
            </div>
            {!isOwner && (
              <button
                type="button"
                onClick={() => {
                  if (!cloudSignedIn || !currentUid) {
                    onOpenLogin?.();
                    return;
                  }
                  if (!ad.ownerUid) {
                    setReceiptToast(
                      te
                        ? 'ఈ ప్రకటన ఆన్‌లైన్ విక్రేత ఖాతాకు అనుసంధానం కాలేదు.'
                        : 'This listing is not linked to an online seller account.'
                    );
                    window.setTimeout(() => setReceiptToast(''), 3200);
                    return;
                  }
                  setShowReceiptModal(true);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0B4D2E] bg-white text-[13px] font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.99]"
              >
                <ReceiptText className="h-4 w-4" />
                <span>
                  {te ? 'ఒప్పంద రసీదు అభ్యర్థించండి' : 'Request Deal Receipt'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {showReceiptModal && currentUid && (
        <DealReceiptRequestModal
          ad={ad}
          buyerUid={currentUid}
          farmerProfile={farmerProfile}
          language={language}
          onClose={() => setShowReceiptModal(false)}
          onSubmitted={() => {
            setShowReceiptModal(false);
            setReceiptToast(
              te
                ? 'రసీదు అభ్యర్థన విక్రేతకు పంపబడింది.'
                : 'Receipt request sent to seller.'
            );
            window.setTimeout(() => setReceiptToast(''), 4000);
          }}
        />
      )}
    </div>
  );
}
