import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MARKET_LOCATION_PRESETS } from '../../data/marketAdsData';
import type {
  FarmerProfile,
  Language,
  OwnerAvailableTime,
  OwnerListing,
} from '../../types';
import {
  AVAILABLE_TIME_LABELS,
  fetchMyOwnerListings,
  formatDateOnly,
  formatDateTimeLabel,
  getCachedMyListings,
  getTrialDaysLeft,
  submitOwnerListing,
  updateOwnerListing,
  type OwnerListingFormInput,
} from '../../utils/ownerListingsApi';
import { compressImageToDataUrl } from '../../utils/storage';
import { LocationPinPicker } from './LocationPinPicker';

interface OwnerSellScreenProps {
  language: Language;
  farmerProfile?: FarmerProfile;
  onBack: () => void;
  onListingChanged: () => void;
}

const DEFAULT_PIN = {
  lat: MARKET_LOCATION_PRESETS[0].lat,
  lng: MARKET_LOCATION_PRESETS[0].lng,
};

function createEmptyForm(profile?: FarmerProfile): OwnerListingFormInput {
  return {
    ownerName: profile?.name || '',
    mobile: profile?.mobile || '',
    whatsapp: profile?.mobile || '',
    farmName: '',
    village: '',
    town: '',
    district: 'Bhadradri Kothagudem',
    locationPin: { ...DEFAULT_PIN },
    photos: [],
    liveChickenPricePerKg: 320,
    eggPricePerPiece: 10,
    eggPricePerDozen: 110,
    chicksAvailable: false,
    chicksPrice: 40,
    totalBirds: 50,
    availableTime: 'full-day',
  };
}

function listingToForm(item: OwnerListing): OwnerListingFormInput {
  return {
    ownerName: item.ownerName,
    mobile: item.mobile,
    whatsapp: item.whatsapp,
    farmName: item.farmName,
    village: item.village,
    town: item.town,
    district: item.district,
    locationPin: { ...item.locationPin },
    photos: [...item.photos],
    liveChickenPricePerKg: item.liveChickenPricePerKg,
    eggPricePerPiece: item.eggPricePerPiece,
    eggPricePerDozen: item.eggPricePerDozen,
    chicksAvailable: item.chicksAvailable,
    chicksPrice: item.chicksPrice,
    totalBirds: item.totalBirds,
    availableTime: item.availableTime,
  };
}

export function OwnerSellScreen({
  language,
  farmerProfile,
  onBack,
  onListingChanged,
}: OwnerSellScreenProps) {
  const te = language === 'te';
  const [myListings, setMyListings] = useState<OwnerListing[]>(() => getCachedMyListings());
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'list' | 'form'>('form');
  const [editingListing, setEditingListing] = useState<OwnerListing | null>(null);
  const [isResubmit, setIsResubmit] = useState(false);

  const [form, setForm] = useState<OwnerListingFormInput>(() => createEmptyForm(farmerProfile));
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMine = async () => {
    setLoading(true);
    const list = await fetchMyOwnerListings(farmerProfile?.mobile);
    setMyListings(list);
    if (list.length > 0 && !editingListing) {
      setMode('list');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadMine();
  }, [farmerProfile?.mobile]);

  const handleOpenNew = () => {
    setEditingListing(null);
    setIsResubmit(false);
    setForm(createEmptyForm(farmerProfile));
    setSameAsMobile(true);
    setError('');
    setNotice('');
    setMode('form');
  };

  const handleOpenEdit = (item: OwnerListing, resubmit = false) => {
    setEditingListing(item);
    setIsResubmit(resubmit);
    setForm(listingToForm(item));
    setSameAsMobile(item.mobile === item.whatsapp);
    setError('');
    setNotice('');
    setMode('form');
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 5 - form.photos.length;
    if (remaining <= 0) {
      setError(te ? 'గరిష్టంగా 5 ఫోటోలు మాత్రమే అప్‌లోడ్ చేయవచ్చు.' : 'Maximum 5 photos allowed.');
      return;
    }
    setUploadingPhoto(true);
    setError('');
    try {
      const picked = Array.from(files).slice(0, remaining);
      const compressed: string[] = [];
      for (const file of picked) {
        const result = await compressImageToDataUrl(file, 760, 0.68);
        compressed.push(result.dataUrl);
      }
      setForm((prev) => ({
        ...prev,
        photos: [...prev.photos, ...compressed].slice(0, 5),
      }));
    } catch {
      setError(te ? 'ఫోటో చదవలేకపోయాము. మళ్లీ ప్రయత్నించండి.' : 'Could not process image. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setForm((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanMobile = form.mobile.replace(/\D/g, '').slice(-10);
    const cleanWhatsapp = (sameAsMobile ? cleanMobile : form.whatsapp.replace(/\D/g, '').slice(-10));

    if (form.ownerName.trim().length < 2) {
      setError(te ? 'ఓనర్ పేరు నమోదు చేయండి.' : 'Enter Owner Name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError(
        te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.' : 'Enter a valid 10-digit Mobile Number.'
      );
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanWhatsapp)) {
      setError(
        te ? 'సరైన 10 అంకెల WhatsApp నంబర్ నమోదు చేయండి.' : 'Enter a valid 10-digit WhatsApp Number.'
      );
      return;
    }
    if (form.farmName.trim().length < 2) {
      setError(te ? 'ఫామ్ పేరు నమోదు చేయండి.' : 'Enter Farm Name.');
      return;
    }
    if (form.village.trim().length < 2 || form.district.trim().length < 2) {
      setError(te ? 'గ్రామం & జిల్లా నమోదు చేయండి.' : 'Enter Village and District.');
      return;
    }
    if (form.photos.length < 1) {
      setError(te ? 'కనీసం 1 ఫామ్ ఫోటో అప్‌లోడ్ చేయండి.' : 'Upload at least 1 farm photo.');
      return;
    }
    if (form.liveChickenPricePerKg <= 0 && form.eggPricePerPiece <= 0 && form.eggPricePerDozen <= 0) {
      setError(
        te ? 'కోడి లేదా గుడ్డు ధర నమోదు చేయండి.' : 'Enter Live Chicken or Egg price.'
      );
      return;
    }
    if (form.totalBirds < 1) {
      setError(
        te ? 'అందుబాటులో ఉన్న కోళ్ల సంఖ్య కనీసం 1 ఉండాలి.' : 'Total Birds Available must be at least 1.'
      );
      return;
    }

    const payload: OwnerListingFormInput = {
      ...form,
      ownerName: form.ownerName.trim(),
      mobile: cleanMobile,
      whatsapp: cleanWhatsapp,
      farmName: form.farmName.trim(),
      village: form.village.trim(),
      town: form.town.trim(),
      district: form.district.trim(),
    };

    setSubmitting(true);
    try {
      if (editingListing) {
        const res = await updateOwnerListing(editingListing.id, payload, {
          resubmit: isResubmit,
          authMobile: farmerProfile?.mobile || editingListing.mobile,
        });
        setMyListings((prev) =>
          prev.map((item) => (item.id === res.listing.id ? res.listing : item))
        );
        if (res.listing.status === 'pending') {
          setNotice(
            res.movedToPending
              ? te
                ? 'మీరు మొబైల్ / లొకేషన్ / ఫోటో మార్చినందున లిస్టింగ్ మళ్లీ పెండింగ్‌కి వెళ్లింది. అడ్మిన్ ఆమోదించిన తర్వాత కొనుగోలుదారులకు కనిపిస్తుంది.'
                : 'Because you changed Mobile, Location, or Photo, your listing is back to PENDING. It will appear to buyers after admin approval.'
              : te
                ? 'మీరు లిస్టింగ్ సమర్పించారు. అడ్మిన్ ఆమోదించిన తర్వాత కొనుగోలుదారులకు కనిపిస్తుంది (24 గంటల్లో).'
                : 'Your listing has been submitted. It will appear to buyers after admin approval (within 24 hours).'
          );
        } else {
          setNotice(
            te
              ? 'మీ ధర / సంఖ్య / సమయం వెంటనే అప్‌డేట్ అయ్యాయి!'
              : 'Price, quantity & available time updated live!'
          );
        }
      } else {
        const created = await submitOwnerListing(payload);
        setMyListings((prev) => [created, ...prev]);
        setNotice(
          te
            ? 'మీరు లిస్టింగ్ సమర్పించారు. అడ్మిన్ ఆమోదించిన తర్వాత కొనుగోలుదారులకు కనిపిస్తుంది (24 గంటల్లో).'
            : 'Your listing has been submitted. It will appear to buyers after admin approval (within 24 hours).'
        );
      }

      setEditingListing(null);
      setIsResubmit(false);
      setMode('list');
      onListingChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : te
            ? 'సబ్మిట్ కాలేదు. మళ్లీ ప్రయత్నించండి.'
            : 'Submit failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF0] pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#14532D]/15 bg-[#FFFDF0]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label={te ? 'వెనుకకు' : 'Back'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#14532D]/20 bg-white text-[#14532D] shadow-xs"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[17px] font-extrabold leading-tight text-[#14532D]">
                {te ? 'నేను అమ్ముతాను' : 'Sell'}
              </h1>
              <p className="truncate text-[10.5px] font-semibold text-[#16A34A]">
                {te ? 'KodiMitra — ఓనర్ ఫామ్ లిస్టింగ్' : 'KodiMitra — Owner Farm Listing Approval'}
              </p>
            </div>
          </div>

          {myListings.length > 0 && mode === 'list' && (
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl bg-[#F97316] px-3 text-[11px] font-extrabold text-[#FFFDF0] shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{te ? 'కొత్త ఫామ్' : 'Add'}</span>
            </button>
          )}
        </div>

        {/* Switcher when owner has existing listings */}
        {myListings.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-[#14532D]/15 bg-white p-1">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`min-h-[34px] rounded-lg text-[11.5px] font-extrabold ${
                mode === 'list' ? 'bg-[#14532D] text-[#FFFDF0]' : 'text-[#14532D]'
              }`}
            >
              {te ? `నా లిస్టింగ్‌లు (${myListings.length})` : `My Listings (${myListings.length})`}
            </button>
            <button
              type="button"
              onClick={handleOpenNew}
              className={`min-h-[34px] rounded-lg text-[11.5px] font-extrabold ${
                mode === 'form' && !editingListing
                  ? 'bg-[#F97316] text-[#FFFDF0]'
                  : 'text-[#14532D]'
              }`}
            >
              {te ? '+ కొత్త లిస్టింగ్' : '+ New Listing'}
            </button>
          </div>
        )}
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {notice && (
          <div className="rounded-2xl border border-[#16A34A]/40 bg-[#16A34A]/10 p-3.5 text-[12.5px] font-bold leading-relaxed text-[#14532D]">
            <p className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#16A34A]" />
              <span>{notice}</span>
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-[#F97316] bg-[#F97316]/10 p-3 text-[12px] font-bold text-[#14532D]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#14532D]/15 bg-white p-6 text-center text-[13px] font-bold text-[#14532D]">
            {te ? 'లోడ్ అవుతోంది...' : 'Loading your farm listings...'}
          </div>
        ) : mode === 'list' ? (
          <div className="space-y-3">
            {myListings.map((item) => {
              const isPending = item.status === 'pending';
              const isApproved = item.status === 'approved';
              const isRejected = item.status === 'rejected';
              const daysLeft = getTrialDaysLeft(item.trialExpiryDate);

              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#14532D]/15 bg-white shadow-xs"
                >
                  {/* Status Banner */}
                  <div
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-[#FFFDF0] ${
                      item.blocked
                        ? 'bg-[#14532D]'
                        : isApproved
                          ? 'bg-[#16A34A]'
                          : isRejected
                            ? 'bg-[#B91C1C]'
                            : 'bg-[#F97316]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold">
                      {isApproved ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : isRejected ? (
                        <ShieldAlert className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                      <span>
                        {item.blocked
                          ? te
                            ? 'అడ్మిన్ ద్వారా దాచబడింది'
                            : 'HIDDEN BY ADMIN'
                          : isApproved
                            ? te
                              ? 'ఆమోదించబడింది'
                              : 'APPROVED'
                            : isRejected
                              ? te
                                ? 'తిరస్కరించబడింది'
                                : 'REJECTED'
                              : te
                                ? 'ఆమోదం పెండింగ్'
                                : 'PENDING'}
                      </span>
                    </span>
                    <span className="text-[10.5px] font-bold">
                      {formatDateOnly(item.submittedAt, te)}
                    </span>
                  </div>

                  {/* Status Message */}
                  <div className="p-3.5 space-y-3">
                    {isPending && (
                      <div className="rounded-xl border border-[#F97316]/35 bg-[#F97316]/10 p-3 text-[12px] font-bold leading-relaxed text-[#14532D]">
                        {te
                          ? 'మీరు లిస్టింగ్ సమర్పించారు. అడ్మిన్ ఆమోదించిన తర్వాత కొనుగోలుదారులకు కనిపిస్తుంది (24 గంటల్లో).'
                          : 'Your listing has been submitted. It will be visible to buyers after admin approval (within 24 hours).'}
                      </div>
                    )}

                    {isApproved && !item.blocked && (
                      <div className="rounded-xl border border-[#16A34A]/35 bg-[#16A34A]/10 p-3 text-[12px] font-bold leading-relaxed text-[#14532D]">
                        <p className="flex items-start gap-1.5">
                          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                          <span>
                            {te
                              ? 'అభినందనలు! మీ లిస్టింగ్ ఆమోదించబడింది. ఇప్పుడు కొనుగోలుదారులు మీకు కాల్ చేయవచ్చు.'
                              : 'Congratulations! Your listing is approved. Buyers can now call you directly.'}
                          </span>
                        </p>
                        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-[#FFFDF0] p-2.5 text-[11px]">
                          <div>
                            <p className="font-semibold text-[#14532D]/70">
                              {te ? 'ట్రయల్ ప్రారంభం' : 'Trial Start'}
                            </p>
                            <p className="font-extrabold text-[#14532D]">
                              {formatDateOnly(item.trialStartDate, te)}
                            </p>
                          </div>
                          <div>
                            <p className="font-semibold text-[#14532D]/70">
                              {te ? 'ట్రయల్ గడువు' : 'Trial Expiry'}
                            </p>
                            <p className="font-extrabold text-[#F97316]">
                              {formatDateOnly(item.trialExpiryDate, te)}
                            </p>
                          </div>
                        </div>
                        {item.planType === 'paid' ? (
                          <p className="mt-1.5 text-[11px] font-extrabold text-[#16A34A]">
                            {te ? '✓ పెయిడ్ ఓనర్ ప్లాన్ యాక్టివ్' : '✓ Paid Owner Plan Active'}
                          </p>
                        ) : daysLeft !== null ? (
                          <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-[#14532D]">
                            <CalendarClock className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span>
                              {te
                                ? `ఉచిత 3 నెలల ట్రయల్ · ${daysLeft} రోజులు మిగిలి ఉన్నాయి`
                                : `FREE 3 Months Trial · ${daysLeft} days left`}
                            </span>
                          </p>
                        ) : null}
                      </div>
                    )}

                    {item.blocked && (
                      <div className="rounded-xl border border-[#14532D]/30 bg-[#FFFDF0] p-3 text-[12px] font-bold text-[#14532D]">
                        {te
                          ? 'ఈ లిస్టింగ్ ప్రస్తుతం అడ్మిన్ ద్వారా దాచబడింది. కొనుగోలుదారులకు కనిపించడం లేదు.'
                          : 'This listing is currently hidden by admin and not visible in Buy Near Me.'}
                      </div>
                    )}

                    {isRejected && (
                      <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEE2E2]/45 p-3 text-[12px] font-bold text-[#7F1D1D]">
                        <p>
                          {te ? 'కారణం' : 'Reason'}:{' '}
                          {item.rejectReason ||
                            (te ? 'వివరాలు సరిచేయాలి' : 'Details need correction')}
                        </p>
                        {item.rejectNote && (
                          <p className="mt-1 text-[11.5px] font-semibold">{item.rejectNote}</p>
                        )}
                      </div>
                    )}

                    {/* Farm Summary */}
                    <div className="flex gap-3">
                      {item.photos[0] && (
                        <img
                          src={item.photos[0]}
                          alt={item.farmName}
                          className="h-20 w-20 shrink-0 rounded-xl border border-[#14532D]/15 object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <h2 className="truncate text-[15px] font-extrabold text-[#14532D]">
                          {item.farmName}
                        </h2>
                        <p className="truncate text-[12px] font-bold text-[#14532D]/80">
                          {item.ownerName} · {item.mobile}
                        </p>
                        <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-[#16A34A]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                          <span className="truncate">
                            {item.village}, {item.town ? `${item.town}, ` : ''}
                            {item.district}
                          </span>
                        </p>
                        <p className="text-[11.5px] font-extrabold text-[#F97316] tabular-nums">
                          {te
                            ? `కోడి ₹${item.liveChickenPricePerKg}/కిలో · గుడ్డు ₹${item.eggPricePerPiece}${item.eggPricePerDozen > 0 ? ` (₹${item.eggPricePerDozen}/డజను)` : ''}`
                            : `Chicken ₹${item.liveChickenPricePerKg}/kg · Egg ₹${item.eggPricePerPiece}${item.eggPricePerDozen > 0 ? ` (₹${item.eggPricePerDozen}/dz)` : ''}`}
                        </p>
                        <p className="text-[10.5px] font-semibold text-[#14532D]/70">
                          {item.totalBirds} {te ? 'కోళ్లు' : 'Birds'} ·{' '}
                          {te
                            ? AVAILABLE_TIME_LABELS[item.availableTime].te
                            : AVAILABLE_TIME_LABELS[item.availableTime].en}{' '}
                          · {te ? 'సమర్పించింది' : 'Submitted'}{' '}
                          {formatDateTimeLabel(item.submittedAt, te)}
                        </p>
                      </div>
                    </div>

                    {/* Edit / Resubmit Buttons */}
                    <div className="flex gap-2 pt-1">
                      {isRejected ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item, true)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-[12.5px] font-extrabold text-[#FFFDF0] shadow-xs"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>{te ? 'మళ్లీ సమర్పించండి' : 'Resubmit Listing'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item, false)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-[#FFFDF0] text-[12.5px] font-extrabold text-[#14532D]"
                        >
                          <Pencil className="h-4 w-4" />
                          <span>{te ? 'వివరాలు మార్చండి' : 'Edit Listing'}</span>
                        </button>
                      )}
                    </div>

                    {isApproved && (
                      <p className="text-[10.5px] font-semibold text-[#14532D]/70">
                        {te
                          ? '* ధర, సంఖ్య, సమయం మార్చితే వెంటనే అప్‌డేట్ అవుతుంది. మొబైల్, లొకేషన్ లేదా ఫోటో మార్చితే మళ్లీ అడ్మిన్ ఆమోదానికి వెళ్తుంది.'
                          : '* Price, quantity, and time update instantly. Changing mobile, location, or photo moves the listing back to admin approval.'}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* COMPLETE OWNER LISTING FORM */
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {editingListing && editingListing.status === 'approved' && (
              <div className="rounded-2xl border border-[#F97316]/40 bg-[#F97316]/10 p-3 text-[11.5px] font-bold text-[#14532D]">
                {te
                  ? 'ధర / సంఖ్య / సమయం మార్చితే నేరుగా అప్‌డేట్ అవుతుంది. మొబైల్ నంబర్, లొకేషన్ లేదా ఫోటో మార్చితే మళ్లీ పెండింగ్‌కి వెళ్తుంది.'
                  : 'Price, quantity, and available time update immediately. Changing mobile number, location, or photo sends the listing back to pending approval.'}
              </div>
            )}

            {/* Owner Details Card */}
            <div className="space-y-3 rounded-2xl border border-[#14532D]/15 bg-white p-3.5 shadow-xs">
              <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                {te ? '1. ఓనర్ & ఫామ్ వివరాలు' : '1. Owner & Farm Details'}
              </h2>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-bold text-[#14532D]">
                  {te ? 'ఓనర్ పేరు *' : 'Owner Name *'}
                </span>
                <input
                  type="text"
                  required
                  value={form.ownerName}
                  onChange={(e) => setForm((p) => ({ ...p, ownerName: e.target.value }))}
                  placeholder={te ? 'ఉదా: రమేష్ గారు' : 'e.g. Ramesh'}
                  className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={form.mobile}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setForm((p) => ({
                        ...p,
                        mobile: val,
                        whatsapp: sameAsMobile ? val : p.whatsapp,
                      }));
                    }}
                    placeholder="9XXXXXXXXX"
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D] tabular-nums"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'వాట్సాప్ నంబర్ *' : 'WhatsApp Number *'}
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    disabled={sameAsMobile}
                    value={sameAsMobile ? form.mobile : form.whatsapp}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        whatsapp: e.target.value.replace(/\D/g, '').slice(0, 10),
                      }))
                    }
                    placeholder="9XXXXXXXXX"
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D] tabular-nums disabled:opacity-65"
                  />
                </label>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-[11.5px] font-bold text-[#16A34A]">
                <input
                  type="checkbox"
                  checked={sameAsMobile}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameAsMobile(checked);
                    if (checked) {
                      setForm((p) => ({ ...p, whatsapp: p.mobile }));
                    }
                  }}
                  className="h-4 w-4 accent-[#16A34A]"
                />
                <span>
                  {te ? 'మొబైల్ నంబరే వాట్సాప్ నంబర్' : 'WhatsApp number same as Mobile'}
                </span>
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-bold text-[#14532D]">
                  {te ? 'ఫామ్ పేరు *' : 'Farm Name *'}
                </span>
                <input
                  type="text"
                  required
                  value={form.farmName}
                  onChange={(e) => setForm((p) => ({ ...p, farmName: e.target.value }))}
                  placeholder={te ? 'ఉదా: శ్రీ వెంకటేశ్వర నాటుకోడి ఫామ్' : 'e.g. Sri Venkateswara Farm'}
                  className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'గ్రామం *' : 'Village *'}
                  </span>
                  <input
                    type="text"
                    required
                    value={form.village}
                    onChange={(e) => setForm((p) => ({ ...p, village: e.target.value }))}
                    placeholder={te ? 'ఉదా: పాల్వంచ' : 'e.g. Palwancha'}
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'పట్టణం' : 'Town'}
                  </span>
                  <input
                    type="text"
                    value={form.town}
                    onChange={(e) => setForm((p) => ({ ...p, town: e.target.value }))}
                    placeholder={te ? 'ఉదా: కొత్తగూడెం' : 'e.g. Kothagudem'}
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-bold text-[#14532D]">
                  {te ? 'జిల్లా *' : 'District *'}
                </span>
                <input
                  type="text"
                  required
                  value={form.district}
                  onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                  placeholder={te ? 'ఉదా: భద్రాద్రి కొత్తగూడెం' : 'e.g. Bhadradri Kothagudem'}
                  className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#14532D]"
                />
              </label>
            </div>

            {/* Location Pin Picker */}
            <div className="space-y-2 rounded-2xl border border-[#14532D]/15 bg-white p-3.5 shadow-xs">
              <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                {te ? '2. ఫామ్ లొకేషన్ పిన్ *' : '2. Location Pin *'}
              </h2>
              <LocationPinPicker
                value={form.locationPin}
                onChange={(coords) => setForm((p) => ({ ...p, locationPin: coords }))}
                language={language}
              />
            </div>

            {/* Photos Upload (min 1, max 5) */}
            <div className="space-y-2.5 rounded-2xl border border-[#14532D]/15 bg-white p-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                  {te ? '3. ఫామ్ ఫోటోలు (1–5) *' : '3. Farm Photos (1–5) *'}
                </h2>
                <span className="text-[11px] font-extrabold text-[#16A34A]">
                  {form.photos.length}/5
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {form.photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square overflow-hidden rounded-xl border border-[#14532D]/15"
                  >
                    <img
                      src={photo}
                      alt={te ? `ఫామ్ ఫోటో ${idx + 1}` : `Farm photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      aria-label={te ? 'ఫోటో తొలగించు' : 'Remove photo'}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#14532D]/85 text-[#FFFDF0]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {form.photos.length < 5 && (
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#16A34A]/50 bg-[#16A34A]/5 p-2 text-center text-[#14532D]">
                    <Camera className="h-5 w-5 text-[#16A34A]" />
                    <span className="text-[10px] font-extrabold">
                      {uploadingPhoto
                        ? te ? 'అప్‌లోడ్ అవుతోంది...' : 'Uploading...'
                        : te ? '+ ఫోటో' : '+ Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        void handlePhotoUpload(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {form.photos.length === 0 && (
                <p className="text-[11px] font-semibold text-[#F97316]">
                  {te
                    ? '* కనీసం 1 స్పష్టమైన నాటుకోడి ఫామ్ ఫోటో అప్‌లోడ్ చేయండి.'
                    : '* Upload at least 1 clear farm photo.'}
                </p>
              )}
            </div>

            {/* Pricing, Chicks, Quantity & Time */}
            <div className="space-y-3 rounded-2xl border border-[#14532D]/15 bg-white p-3.5 shadow-xs">
              <h2 className="text-[13.5px] font-extrabold text-[#14532D]">
                {te ? '4. ధరలు & లభ్యత' : '4. Rates & Stock'}
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'జీవ కోడి ₹/కిలో *' : 'Live Chicken ₹/kg *'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={form.liveChickenPricePerKg}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        liveChickenPricePerKg: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-extrabold text-[#14532D] tabular-nums"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'మొత్తం కోళ్లు *' : 'Total Birds *'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={form.totalBirds}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        totalBirds: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-extrabold text-[#14532D] tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'గుడ్డు ధర ₹/ఒకటి' : 'Egg Price ₹/piece'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={form.eggPricePerPiece}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        eggPricePerPiece: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-extrabold text-[#14532D] tabular-nums"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'గుడ్డు ధర ₹/డజను' : 'Egg Price ₹/dozen'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={form.eggPricePerDozen}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        eggPricePerDozen: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-3 text-[13.5px] font-extrabold text-[#14532D] tabular-nums"
                  />
                </label>
              </div>

              {/* Chicks Available Yes/No + Price */}
              <div className="space-y-2 rounded-xl border border-[#14532D]/15 bg-[#FFFDF0] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-extrabold text-[#14532D]">
                    {te ? 'కోడిపిల్లలు ఉన్నాయా?' : 'Chicks Available?'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, chicksAvailable: true }))}
                      className={`min-h-[32px] rounded-lg px-3 text-[11px] font-extrabold ${
                        form.chicksAvailable
                          ? 'bg-[#16A34A] text-[#FFFDF0]'
                          : 'border border-[#14532D]/20 bg-white text-[#14532D]'
                      }`}
                    >
                      {te ? 'అవును' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, chicksAvailable: false, chicksPrice: 0 }))}
                      className={`min-h-[32px] rounded-lg px-3 text-[11px] font-extrabold ${
                        !form.chicksAvailable
                          ? 'bg-[#14532D] text-[#FFFDF0]'
                          : 'border border-[#14532D]/20 bg-white text-[#14532D]'
                      }`}
                    >
                      {te ? 'లేవు' : 'No'}
                    </button>
                  </div>
                </div>

                {form.chicksAvailable && (
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#14532D]">
                      {te ? 'కోడిపిల్ల ధర (₹ ఒక్కో పిల్లకు)' : 'Chick Price (₹ per chick)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={form.chicksPrice}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          chicksPrice: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="h-10 w-full rounded-xl border border-[#14532D]/20 bg-white px-3 text-[13px] font-extrabold text-[#14532D] tabular-nums"
                    />
                  </label>
                )}
              </div>

              {/* Available Time */}
              <div className="space-y-1.5">
                <span className="block text-[11.5px] font-bold text-[#14532D]">
                  {te ? 'అందుబాటులో ఉండే సమయం *' : 'Available Time *'}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['morning', 'evening', 'full-day'] as OwnerAvailableTime[]).map((slot) => {
                    const active = form.availableTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, availableTime: slot }))}
                        className={`min-h-[42px] rounded-xl border px-1.5 text-center leading-tight ${
                          active
                            ? 'border-[#14532D] bg-[#14532D] text-[#FFFDF0]'
                            : 'border-[#14532D]/20 bg-[#FFFDF0] text-[#14532D]'
                        }`}
                      >
                        <span className="block text-[11.5px] font-extrabold">
                          {te ? AVAILABLE_TIME_LABELS[slot].te : AVAILABLE_TIME_LABELS[slot].en}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex gap-2">
              {editingListing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingListing(null);
                    setIsResubmit(false);
                    setMode('list');
                  }}
                  className="min-h-[50px] shrink-0 rounded-2xl border border-[#14532D]/25 bg-white px-4 text-[13px] font-extrabold text-[#14532D]"
                >
                  <Trash2 className="sr-only" />
                  {te ? 'రద్దు' : 'Cancel'}
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="flex min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#F97316] px-4 text-[13.5px] font-extrabold text-[#FFFDF0] shadow-[0_6px_18px_rgba(249,115,22,0.35)] disabled:opacity-60"
              >
                {submitting
                  ? te ? 'పంపుతున్నాము...' : 'Submitting...'
                  : isResubmit
                    ? te ? 'మళ్లీ సమర్పించండి' : 'Resubmit'
                    : te ? 'ఆమోదం కోసం పంపండి' : 'Submit for Approval'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
