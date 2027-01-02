import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  LocateFixed,
  Loader2,
  LogIn,
  ShieldAlert,
  Stethoscope,
  Store,
  Wheat,
  Egg,
} from 'lucide-react';
import {
  compressPartnerImage,
  getDistrictDisplayName,
  getDistrictsForState,
  getMandalDisplayName,
  getMandalsForDistrict,
  getPartnerTypeDesc,
  getPartnerTypeLabel,
  getStateDisplayName,
  getVillagesForMandal,
  getWeekDayLabel,
  PARTNER_STATES,
  PARTNER_TYPES,
  WEEK_DAYS,
} from '../../data/partnerLocations';
import type {
  Language,
  PartnerRecord,
  PartnerType,
  WeekDayKey,
} from '../../types';
import { requestCurrentGps } from '../../utils/gps';
import {
  cleanMobile10,
  fetchPartnerPrivateDocs,
  submitPartnerRegistration,
} from '../../utils/partnersSync';

interface PartnerRegisterScreenProps {
  language: Language;
  cloudUser: User | null;
  defaultMobile?: string;
  defaultName?: string;
  editingPartner?: PartnerRecord | null;
  onBack: () => void;
  onOpenLogin: () => void;
  onSuccessDone: () => void;
}

function TypeIcon({ type, className }: { type: PartnerType; className?: string }) {
  switch (type) {
    case 'medical_store':
      return <Store className={className} />;
    case 'vet_doctor':
      return <Stethoscope className={className} />;
    case 'feed_shop':
      return <Wheat className={className} />;
    case 'hatchery':
      return <Egg className={className} />;
  }
}

export function PartnerRegisterScreen({
  language,
  cloudUser,
  defaultMobile = '',
  defaultName = '',
  editingPartner = null,
  onBack,
  onOpenLogin,
  onSuccessDone,
}: PartnerRegisterScreenProps) {
  const te = language === 'te';
  const isEditing = Boolean(editingPartner);

  const [step, setStep] = useState<'type' | 'form' | 'success'>(isEditing ? 'form' : 'type');
  const [partnerType, setPartnerType] = useState<PartnerType>(
    editingPartner?.partnerType || 'medical_store'
  );

  // Common required fields
  const [ownerName, setOwnerName] = useState(editingPartner?.ownerName || defaultName);
  const [shopName, setShopName] = useState(editingPartner?.shopName || '');
  const [mobile, setMobile] = useState(editingPartner?.mobile || cleanMobile10(defaultMobile));
  const [whatsapp, setWhatsapp] = useState(editingPartner?.whatsapp || cleanMobile10(defaultMobile));
  const [profilePhoto, setProfilePhoto] = useState(editingPartner?.profilePhoto || '');
  const [shopPhoto, setShopPhoto] = useState(editingPartner?.shopPhoto || '');
  const [state, setState] = useState(editingPartner?.state || 'Telangana');
  const [district, setDistrict] = useState(editingPartner?.district || '');
  const [mandal, setMandal] = useState(editingPartner?.mandal || '');
  const [village, setVillage] = useState(editingPartner?.village || '');
  const [fullAddress, setFullAddress] = useState(editingPartner?.fullAddress || '');
  const [pincode, setPincode] = useState(editingPartner?.pincode || '');
  const [gpsLat, setGpsLat] = useState<number>(editingPartner?.gpsLat || 0);
  const [gpsLng, setGpsLng] = useState<number>(editingPartner?.gpsLng || 0);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [openingTime, setOpeningTime] = useState(editingPartner?.openingTime || '09:00');
  const [closingTime, setClosingTime] = useState(editingPartner?.closingTime || '20:00');
  const [weeklyHoliday, setWeeklyHoliday] = useState<WeekDayKey>(
    editingPartner?.weeklyHoliday || 'sunday'
  );
  const [homeServiceAvailable, setHomeServiceAvailable] = useState(
    editingPartner?.homeServiceAvailable ?? false
  );

  // Medical Store fields
  const [drugLicenseNumber, setDrugLicenseNumber] = useState(
    editingPartner?.medicalDetails?.drugLicenseNumber || ''
  );
  const [licensePhoto, setLicensePhoto] = useState('');
  const [medicinesAvailable, setMedicinesAvailable] = useState(
    editingPartner?.medicalDetails?.medicinesAvailable || ''
  );
  const [vaccinesAvailable, setVaccinesAvailable] = useState(
    editingPartner?.medicalDetails?.vaccinesAvailable ?? true
  );

  // Vet Doctor fields
  const [qualification, setQualification] = useState(editingPartner?.vetDetails?.qualification || '');
  const [registrationNumber, setRegistrationNumber] = useState(
    editingPartner?.vetDetails?.registrationNumber || ''
  );
  const [certificatePhoto, setCertificatePhoto] = useState('');
  const [experienceYears, setExperienceYears] = useState(
    editingPartner?.vetDetails ? String(editingPartner.vetDetails.experienceYears) : ''
  );
  const [consultationFee, setConsultationFee] = useState(
    editingPartner?.vetDetails ? String(editingPartner.vetDetails.consultationFee) : ''
  );
  const [animalsTreated, setAnimalsTreated] = useState(
    editingPartner?.vetDetails?.animalsTreated || ''
  );

  // Feed Shop fields
  const [gstNumber, setGstNumber] = useState(editingPartner?.feedDetails?.gstNumber || '');
  const [feedBrands, setFeedBrands] = useState(editingPartner?.feedDetails?.feedBrands || '');
  const [deliveryArea, setDeliveryArea] = useState(editingPartner?.feedDetails?.deliveryArea || '');

  // Hatchery fields
  const [breedsAvailable, setBreedsAvailable] = useState(
    editingPartner?.hatcheryDetails?.breedsAvailable || ''
  );
  const [chicksAvailable, setChicksAvailable] = useState(
    editingPartner?.hatcheryDetails?.chicksAvailable || ''
  );
  const [eggCapacity, setEggCapacity] = useState(
    editingPartner?.hatcheryDetails ? String(editingPartner.hatcheryDetails.eggCapacity) : ''
  );
  const [advanceBooking, setAdvanceBooking] = useState(
    editingPartner?.hatcheryDetails?.advanceBooking ?? true
  );

  // UI state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedAppId, setSubmittedAppId] = useState('');
  const [photoBusy, setPhotoBusy] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState(isEditing);

  // Load existing private license/cert photos when editing
  useEffect(() => {
    if (!editingPartner) return;
    let active = true;
    fetchPartnerPrivateDocs(editingPartner.id).then((priv) => {
      if (!active || !priv) return;
      if (priv.licensePhoto) setLicensePhoto(priv.licensePhoto);
      if (priv.certificatePhoto) setCertificatePhoto(priv.certificatePhoto);
    });
    return () => {
      active = false;
    };
  }, [editingPartner]);

  const districtOptions = useMemo(() => getDistrictsForState(state), [state]);
  const mandalOptions = useMemo(
    () => (state && district ? getMandalsForDistrict(state, district) : []),
    [state, district]
  );
  const villageOptions = useMemo(
    () => (state && district && mandal ? getVillagesForMandal(state, district, mandal) : []),
    [state, district, mandal]
  );
  const [customDistrictMode, setCustomDistrictMode] = useState(false);
  const [customMandalMode, setCustomMandalMode] = useState(false);
  const showDistrictInput =
    districtOptions.length === 0 ||
    customDistrictMode ||
    (Boolean(district) && !districtOptions.some((d) => d.toLowerCase() === district.toLowerCase()));
  const showMandalInput =
    mandalOptions.length === 0 ||
    customMandalMode ||
    (Boolean(mandal) && !mandalOptions.some((m) => m.toLowerCase() === mandal.toLowerCase()));

  const handleImagePick = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'profilePhoto' | 'shopPhoto' | 'licensePhoto' | 'certificatePhoto',
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(field);
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    try {
      const compressed = await compressPartnerImage(file, 680, 140000);
      setter(compressed);
    } catch {
      setErrors((prev) => ({
        ...prev,
        [field]: te
          ? 'ఫోటో ప్రాసెస్ చేయడంలో లోపం. దయచేసి చిన్న ఫోటో ఎంచుకోండి.'
          : 'Could not process image. Please choose a smaller photo.',
      }));
    } finally {
      setPhotoBusy('');
      e.target.value = '';
    }
  };

  const handleCaptureGps = () => {
    setGpsBusy(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.gps;
      return next;
    });
    requestCurrentGps(
      (coords) => {
        setGpsLat(coords.lat);
        setGpsLng(coords.lng);
        setGpsBusy(false);
      },
      (msg) => {
        setErrors((prev) => ({ ...prev, gps: msg }));
        setGpsBusy(false);
      },
      te,
      { highAccuracy: true }
    );
  };

  const validateForm = (): boolean => {
    const next: Record<string, string> = {};
    const reqMsg = te ? 'ఈ వివరం తప్పనిసరి.' : 'This field is required.';

    if (!ownerName.trim()) next.ownerName = reqMsg;
    if (!shopName.trim()) next.shopName = reqMsg;

    const cleanMob = cleanMobile10(mobile);
    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      next.mobile = te
        ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
        : 'Enter a valid 10-digit mobile number.';
    }

    const cleanWa = cleanMobile10(whatsapp);
    if (!/^[6-9]\d{9}$/.test(cleanWa)) {
      next.whatsapp = te
        ? 'సరైన 10 అంకెల వాట్సాప్ నంబర్ నమోదు చేయండి.'
        : 'Enter a valid 10-digit WhatsApp number.';
    }

    if (!profilePhoto) {
      next.profilePhoto = te ? 'ప్రొఫైల్ ఫోటో అప్‌లోడ్ చేయండి.' : 'Upload profile photo.';
    }
    if (!shopPhoto) {
      next.shopPhoto = te ? 'దుకాణం లేదా క్లినిక్ ఫోటో అప్‌లోడ్ చేయండి.' : 'Upload shop or clinic photo.';
    }

    if (!state) next.state = reqMsg;
    if (!district) next.district = reqMsg;
    if (!mandal) next.mandal = reqMsg;
    if (!village.trim()) next.village = reqMsg;
    if (!fullAddress.trim()) next.fullAddress = reqMsg;

    if (!/^\d{6}$/.test(pincode.trim())) {
      next.pincode = te ? 'సరైన 6 అంకెల పిన్‌కోడ్ నమోదు చేయండి.' : 'Enter a valid 6-digit pincode.';
    }

    if (!gpsLat || !gpsLng) {
      next.gps = te
        ? 'దయచేసి మీ ప్రస్తుత లొకేషన్ ను సేవ్ చేయండి.'
        : 'Please capture your current GPS location.';
    }

    if (!openingTime) next.openingTime = reqMsg;
    if (!closingTime) next.closingTime = reqMsg;

    if (partnerType === 'medical_store') {
      if (!drugLicenseNumber.trim()) next.drugLicenseNumber = reqMsg;
      if (!licensePhoto) {
        next.licensePhoto = te ? 'డ్రగ్ లైసెన్స్ ఫోటో తప్పనిసరి.' : 'Drug license photo is required.';
      }
      if (!medicinesAvailable.trim()) next.medicinesAvailable = reqMsg;
    }

    if (partnerType === 'vet_doctor') {
      if (!qualification.trim()) next.qualification = reqMsg;
      if (!registrationNumber.trim()) next.registrationNumber = reqMsg;
      if (!certificatePhoto) {
        next.certificatePhoto = te
          ? 'రిజిస్ట్రేషన్ సర్టిఫికెట్ ఫోటో తప్పనిసరి.'
          : 'Registration certificate photo is required.';
      }
      if (!experienceYears.trim() || Number.isNaN(Number(experienceYears))) {
        next.experienceYears = reqMsg;
      }
      if (!consultationFee.trim() || Number.isNaN(Number(consultationFee))) {
        next.consultationFee = reqMsg;
      }
      if (!animalsTreated.trim()) next.animalsTreated = reqMsg;
    }

    if (partnerType === 'feed_shop') {
      if (!feedBrands.trim()) next.feedBrands = reqMsg;
      if (!deliveryArea.trim()) next.deliveryArea = reqMsg;
    }

    if (partnerType === 'hatchery') {
      if (!breedsAvailable.trim()) next.breedsAvailable = reqMsg;
      if (!chicksAvailable.trim()) next.chicksAvailable = reqMsg;
      if (!eggCapacity.trim() || Number(eggCapacity) <= 0) {
        next.eggCapacity = te ? 'సరైన గుడ్ల సామర్థ్యం నమోదు చేయండి.' : 'Enter valid egg capacity.';
      }
    }

    if (!termsAccepted) {
      next.termsAccepted = te
        ? 'దయచేసి 10% కమిషన్ నిబంధనలు & షరతులను అంగీకరించండి.'
        : 'Please accept the Terms & Conditions including the 10% commission.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!cloudUser) {
      setSubmitError(
        te
          ? 'నమోదు సమర్పించడానికి ముందుగా లాగిన్ అవ్వండి.'
          : 'Please login before submitting your registration.'
      );
      return;
    }

    if (!validateForm()) {
      setSubmitError(
        te
          ? 'దయచేసి ఎరుపు రంగులో ఉన్న తప్పనిసరి వివరాలను పూర్తి చేయండి.'
          : 'Please complete all required fields highlighted below.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPartnerRegistration(
        {
          existingPartnerId: editingPartner?.id,
          existingApplicationId: editingPartner?.applicationId,
          existingStatus: editingPartner?.status,
          partnerType,
          ownerName: ownerName.trim(),
          shopName: shopName.trim(),
          mobile: cleanMobile10(mobile),
          whatsapp: cleanMobile10(whatsapp),
          profilePhoto,
          shopPhoto,
          state: state.trim(),
          district: district.trim(),
          mandal: mandal.trim(),
          village: village.trim(),
          fullAddress: fullAddress.trim(),
          pincode: pincode.trim(),
          gpsLat,
          gpsLng,
          openingTime,
          closingTime,
          weeklyHoliday,
          homeServiceAvailable,
          ...(partnerType === 'medical_store'
            ? {
                medicalDetails: {
                  drugLicenseNumber: drugLicenseNumber.trim(),
                  medicinesAvailable: medicinesAvailable.trim(),
                  vaccinesAvailable,
                },
                licensePhoto,
              }
            : {}),
          ...(partnerType === 'vet_doctor'
            ? {
                vetDetails: {
                  qualification: qualification.trim(),
                  registrationNumber: registrationNumber.trim(),
                  experienceYears: Number(experienceYears) || 0,
                  consultationFee: Number(consultationFee) || 0,
                  animalsTreated: animalsTreated.trim(),
                },
                certificatePhoto,
              }
            : {}),
          ...(partnerType === 'feed_shop'
            ? {
                feedDetails: {
                  gstNumber: gstNumber.trim(),
                  feedBrands: feedBrands.trim(),
                  deliveryArea: deliveryArea.trim(),
                },
              }
            : {}),
          ...(partnerType === 'hatchery'
            ? {
                hatcheryDetails: {
                  breedsAvailable: breedsAvailable.trim(),
                  chicksAvailable: chicksAvailable.trim(),
                  eggCapacity: Number(eggCapacity) || 0,
                  advanceBooking,
                },
              }
            : {}),
        },
        cloudUser
      );
      setSubmittedAppId(res.applicationId);
      setStep('success');
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_REGISTERED') {
        setSubmitError(te ? 'ఇప్పటికే నమోదు చేయబడింది.' : 'Already registered.');
      } else {
        setSubmitError(
          te
            ? 'నమోదు సేవ్ కాలేదు. మీ ఇంటర్నెట్ కనెక్షన్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
            : 'Could not submit registration. Check your internet connection and try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // SUCCESS SCREEN
  if (step === 'success') {
    return (
      <div className="space-y-4 pb-10 pt-4">
        <div className="rounded-[24px] border border-[#EAE0C8] bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-[22px] font-extrabold text-[#0B4D2E]">
            {te ? 'నమోదు సమర్పించబడింది' : 'Registration Submitted'}
          </h1>
          <p className="mt-2 text-xs font-bold text-[#4B5C50]">
            {te ? 'దరఖాస్తు సంఖ్య' : 'Application ID'}
          </p>
          <p className="mt-1 inline-block rounded-xl bg-[#FFFDF0] px-4 py-2 text-lg font-extrabold tracking-wider text-[#F97316] border border-[#FDBA74]/50">
            {submittedAppId}
          </p>
          <p className="mt-4 text-sm font-semibold leading-relaxed text-[#0B4D2E]">
            {editingPartner?.status === 'APPROVED'
              ? te
                ? 'మీ భాగస్వామి ప్రొఫైల్ వివరాలు విజయవంతంగా అప్‌డేట్ చేయబడ్డాయి.'
                : 'Your partner profile details have been updated successfully.'
              : te
                ? 'అడ్మిన్ ఆమోదం తర్వాత మీ భాగస్వామి ప్రొఫైల్ చూపబడుతుంది.'
                : 'Your partner profile will show after admin approval.'}
          </p>

          <button
            type="button"
            onClick={onSuccessDone}
            className="mt-6 min-h-[48px] w-full rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-sm"
          >
            {te ? 'భాగస్వామి షాప్‌కి వెళ్లండి' : 'Back to Partner Shop'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (step === 'form' && !isEditing) {
              setStep('type');
            } else {
              onBack();
            }
          }}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-extrabold text-[#0B4D2E]">
          {step === 'type'
            ? te ? 'దశ 1 / 2' : 'Step 1 of 2'
            : te ? 'దశ 2 / 2' : 'Step 2 of 2'}
        </span>
      </div>

      <div>
        <p className="text-[11px] font-extrabold text-[#F97316]">
          {te
            ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
            : 'Poultry, Goat & Sheep Farm Companion'}
        </p>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#0B4D2E]">
          {isEditing
            ? editingPartner?.status === 'REJECTED'
              ? te ? 'సవరించి మళ్లీ సమర్పించండి' : 'Edit and Resubmit'
              : te ? 'ప్రొఫైల్ సవరించండి' : 'Edit Partner Profile'
            : te ? 'భాగస్వామిగా నమోదు' : 'Register as Partner'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {step === 'type'
            ? te
              ? 'ముందుగా మీ భాగస్వామి రకాన్ని ఎంచుకోండి'
              : 'Select your partner type to continue'
            : getPartnerTypeLabel(partnerType, language)}
        </p>
      </div>

      {/* Login Notice for Guests */}
      {!cloudUser && (
        <div className="rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] p-3.5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F97316]" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-bold text-[#0B4D2E]">
                {te
                  ? 'భాగస్వామి నమోదు పూర్తి చేయడానికి లాగిన్ అవసరం.'
                  : 'Login is required to submit your partner registration.'}
              </p>
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 text-xs font-extrabold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{te ? 'లాగిన్ అవ్వండి' : 'Login Now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejected Reason Banner */}
      {editingPartner?.status === 'REJECTED' && editingPartner.rejectionReason && (
        <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-xs font-bold text-[#B91C1C]">
          {te ? 'తిరస్కరణ కారణం: ' : 'Rejection Reason: '}
          {editingPartner.rejectionReason}
        </div>
      )}

      {/* STEP 1: Select Partner Type */}
      {step === 'type' && (
        <div className="space-y-3">
          {PARTNER_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setPartnerType(type);
                setStep('form');
              }}
              className="flex w-full items-center gap-3.5 rounded-[20px] border border-[#EAE0C8] bg-white p-4 text-left shadow-xs transition-colors active:border-[#F97316] active:bg-[#FFF7ED]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B4D2E] text-white">
                <TypeIcon type={type} className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15.5px] font-extrabold text-[#0B4D2E]">
                  {getPartnerTypeLabel(type, language)}
                </p>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {getPartnerTypeDesc(type, language)}
                </p>
              </div>
            </button>
          ))}

          <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs font-bold text-[#0B4D2E]">
            {te
              ? 'మొదటి 3 నెలలు ఉచితం. ఉచిత ట్రయల్ తర్వాత ప్లాట్‌ఫారమ్ రుసుము వర్తిస్తుంది.'
              : 'First 3 months free. After free trial, platform fee applies.'}
          </div>
        </div>
      )}

      {/* STEP 2: Full Registration Form */}
      {step === 'form' && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* Basic Details Card */}
          <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రాథమిక వివరాలు' : 'Basic Details'}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {te ? 'యజమాని పేరు *' : 'Owner Name *'}
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={te ? 'పూర్తి పేరు నమోదు చేయండి' : 'Enter full name'}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
              />
              {errors.ownerName && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.ownerName}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {te ? 'దుకాణం లేదా క్లినిక్ పేరు *' : 'Shop or Clinic Name *'}
              </label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder={te ? 'దుకాణం లేదా క్లినిక్ పేరు' : 'Enter shop or clinic name'}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
              />
              {errors.shopName && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.shopName}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
                </label>
                <div className="flex overflow-hidden rounded-xl border border-[#EAE0C8] bg-[#FFFDF0]">
                  <span className="flex items-center border-r border-[#EAE0C8] px-3 text-sm font-extrabold text-[#0B4D2E]">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    disabled={isEditing}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={te ? '10 అంకెల నంబర్' : '10 digit number'}
                    className="min-h-[44px] w-full bg-transparent px-3 text-sm font-semibold text-[#1A1F1C] disabled:opacity-60"
                  />
                </div>
                {errors.mobile && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.mobile}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'వాట్సాప్ నంబర్ *' : 'WhatsApp Number *'}
                </label>
                <div className="flex overflow-hidden rounded-xl border border-[#EAE0C8] bg-[#FFFDF0]">
                  <span className="flex items-center border-r border-[#EAE0C8] px-3 text-sm font-extrabold text-[#0B4D2E]">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={te ? '10 అంకెల నంబర్' : '10 digit number'}
                    className="min-h-[44px] w-full bg-transparent px-3 text-sm font-semibold text-[#1A1F1C]"
                  />
                </div>
                {errors.whatsapp && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.whatsapp}</p>}
              </div>
            </div>

            {/* Photos Upload */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'ప్రొఫైల్ ఫోటో *' : 'Profile Photo *'}
                </label>
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#0B4D2E]/30 bg-[#FFFDF0] text-center">
                  {profilePhoto ? (
                    <img src={profilePhoto} alt="Profile" className="h-full w-full object-cover" />
                  ) : photoBusy === 'profilePhoto' ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6 text-[#0B4D2E]" />
                      <span className="mt-1 text-[10.5px] font-bold text-[#4B5C50]">
                        {te ? 'ఫోటో ఎంచుకోండి' : 'Upload Photo'}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e, 'profilePhoto', setProfilePhoto)}
                  />
                </label>
                {errors.profilePhoto && (
                  <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.profilePhoto}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'దుకాణం ఫోటో *' : 'Shop Photo *'}
                </label>
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#0B4D2E]/30 bg-[#FFFDF0] text-center">
                  {shopPhoto ? (
                    <img src={shopPhoto} alt="Shop" className="h-full w-full object-cover" />
                  ) : photoBusy === 'shopPhoto' ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6 text-[#0B4D2E]" />
                      <span className="mt-1 text-[10.5px] font-bold text-[#4B5C50]">
                        {te ? 'ఫోటో ఎంచుకోండి' : 'Upload Photo'}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e, 'shopPhoto', setShopPhoto)}
                  />
                </label>
                {errors.shopPhoto && (
                  <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.shopPhoto}</p>
                )}
              </div>
            </div>
          </section>

          {/* Location Details Card */}
          <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రాంతం మరియు చిరునామా' : 'Location and Address'}
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'రాష్ట్రం *' : 'State *'}
                </label>
                <select
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value);
                    setDistrict('');
                    setMandal('');
                    setVillage('');
                    setCustomDistrictMode(false);
                    setCustomMandalMode(false);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#1A1F1C]"
                >
                  {PARTNER_STATES.map((st) => (
                    <option key={st} value={st}>
                      {getStateDisplayName(st, language)}
                    </option>
                  ))}
                </select>
                {errors.state && <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.state}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'జిల్లా *' : 'District *'}
                </label>
                {showDistrictInput ? (
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => {
                        setDistrict(e.target.value);
                        if (mandalOptions.length === 0) {
                          setCustomMandalMode(true);
                        }
                      }}
                      placeholder={te ? 'జిల్లా పేరు నమోదు చేయండి' : 'Enter district name'}
                      className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#1A1F1C]"
                    />
                    {districtOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomDistrictMode(false);
                          setDistrict('');
                          setMandal('');
                          setCustomMandalMode(false);
                        }}
                        className="text-[10.5px] font-bold text-[#0B4D2E] underline"
                      >
                        {te ? 'జాబితా నుండి ఎంచుకోండి' : 'Choose from list'}
                      </button>
                    )}
                  </div>
                ) : (
                  <select
                    value={district}
                    onChange={(e) => {
                      if (e.target.value === '__other__') {
                        setCustomDistrictMode(true);
                        setDistrict('');
                        setMandal('');
                        setCustomMandalMode(true);
                        return;
                      }
                      setDistrict(e.target.value);
                      setMandal('');
                      setVillage('');
                      setCustomMandalMode(false);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#1A1F1C]"
                  >
                    <option value="">{te ? 'జిల్లా ఎంచుకోండి' : 'Select District'}</option>
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {getDistrictDisplayName(d, language)}
                      </option>
                    ))}
                    <option value="__other__">
                      {te ? 'ఇతర జిల్లా (టైప్ చేయండి)' : 'Other (Type manually)'}
                    </option>
                  </select>
                )}
                {errors.district && <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.district}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'మండలం *' : 'Mandal / Taluk *'}
                </label>
                {showMandalInput ? (
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={mandal}
                      disabled={!district.trim()}
                      onChange={(e) => setMandal(e.target.value)}
                      placeholder={te ? 'మండలం / తాలూకా పేరు' : 'Enter mandal or taluk'}
                      className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#1A1F1C] disabled:opacity-50"
                    />
                    {mandalOptions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomMandalMode(false);
                          setMandal('');
                        }}
                        className="text-[10.5px] font-bold text-[#0B4D2E] underline"
                      >
                        {te ? 'జాబితా నుండి ఎంచుకోండి' : 'Choose from list'}
                      </button>
                    )}
                  </div>
                ) : (
                  <select
                    value={mandal}
                    disabled={!district}
                    onChange={(e) => {
                      if (e.target.value === '__other__') {
                        setCustomMandalMode(true);
                        setMandal('');
                        return;
                      }
                      setMandal(e.target.value);
                      setVillage('');
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#1A1F1C] disabled:opacity-50"
                  >
                    <option value="">{te ? 'మండలం ఎంచుకోండి' : 'Select Mandal'}</option>
                    {mandalOptions.map((m) => (
                      <option key={m} value={m}>
                        {getMandalDisplayName(m, language)}
                      </option>
                    ))}
                    <option value="__other__">
                      {te ? 'ఇతర మండలం (టైప్ చేయండి)' : 'Other (Type manually)'}
                    </option>
                  </select>
                )}
                {errors.mandal && <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.mandal}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'గ్రామం లేదా పట్టణం *' : 'Village or Town *'}
                </label>
                <input
                  type="text"
                  list="partner-village-list"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={te ? 'గ్రామం పేరు' : 'Village or town'}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#1A1F1C]"
                />
                <datalist id="partner-village-list">
                  {villageOptions.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
                {errors.village && <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.village}</p>}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {te ? 'పూర్తి చిరునామా *' : 'Full Address *'}
              </label>
              <textarea
                rows={2}
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder={te ? 'వీధి పేరు, ల్యాండ్‌మార్క్' : 'Street name, landmark'}
                className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-3 text-sm font-semibold text-[#1A1F1C]"
              />
              {errors.fullAddress && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.fullAddress}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {te ? 'పిన్‌కోడ్ *' : 'Pincode *'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={te ? '6 అంకెల పిన్‌కోడ్' : '6 digit pincode'}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
              />
              {errors.pincode && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.pincode}</p>}
            </div>

            <div>
              <button
                type="button"
                disabled={gpsBusy}
                onClick={handleCaptureGps}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-extrabold ${
                  gpsLat && gpsLng
                    ? 'bg-[#DCFCE7] text-[#0B4D2E] border border-[#86EFAC]'
                    : 'bg-[#0B4D2E] text-white'
                }`}
              >
                {gpsBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LocateFixed className="h-4 w-4" />
                )}
                <span>
                  {gpsBusy
                    ? te ? 'లొకేషన్ పొందుతున్నాము...' : 'Getting location...'
                    : gpsLat && gpsLng
                      ? te ? 'ప్రస్తుత లొకేషన్ సేవ్ అయింది' : 'Current Location Saved'
                      : te ? 'నా ప్రస్తుత లొకేషన్ ఉపయోగించండి' : 'Use My Current Location'}
                </span>
              </button>
              {errors.gps && <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.gps}</p>}
            </div>
          </section>

          {/* Timings & Service Card */}
          <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'సమయాలు మరియు సేవలు' : 'Timings and Services'}
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'తెరిచే సమయం *' : 'Opening Time *'}
                </label>
                <input
                  type="time"
                  value={openingTime}
                  onChange={(e) => setOpeningTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-bold text-[#1A1F1C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'మూసే సమయం *' : 'Closing Time *'}
                </label>
                <input
                  type="time"
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-bold text-[#1A1F1C]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {te ? 'వారపు సెలవు *' : 'Weekly Holiday *'}
              </label>
              <select
                value={weeklyHoliday}
                onChange={(e) => setWeeklyHoliday(e.target.value as WeekDayKey)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#1A1F1C]"
              >
                {WEEK_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {getWeekDayLabel(d, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                {partnerType === 'vet_doctor'
                  ? te ? 'ఇంటి సందర్శన అందుబాటులో ఉందా? *' : 'Home Visit Available? *'
                  : te ? 'హోమ్ డెలివరీ అందుబాటులో ఉందా? *' : 'Home Delivery Available? *'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHomeServiceAvailable(true)}
                  className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                    homeServiceAvailable
                      ? 'bg-[#0B4D2E] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                  }`}
                >
                  {te ? 'అవును' : 'Yes'}
                </button>
                <button
                  type="button"
                  onClick={() => setHomeServiceAvailable(false)}
                  className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                    !homeServiceAvailable
                      ? 'bg-[#0B4D2E] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                  }`}
                >
                  {te ? 'కాదు' : 'No'}
                </button>
              </div>
            </div>
          </section>

          {/* TYPE-SPECIFIC FIELDS */}
          {partnerType === 'medical_store' && (
            <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
              <h2 className="text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'మెడికల్ స్టోర్ వివరాలు' : 'Medical Store Details'}
              </h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'డ్రగ్ లైసెన్స్ నంబర్ *' : 'Drug License Number *'}
                </label>
                <input
                  type="text"
                  value={drugLicenseNumber}
                  onChange={(e) => setDrugLicenseNumber(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.drugLicenseNumber && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.drugLicenseNumber}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'లైసెన్స్ ఫోటో *' : 'License Photo *'}
                </label>
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#0B4D2E]/30 bg-[#FFFDF0]">
                  {licensePhoto ? (
                    <img src={licensePhoto} alt="License" className="h-full w-full object-cover" />
                  ) : photoBusy === 'licensePhoto' ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6 text-[#0B4D2E]" />
                      <span className="mt-1 text-[11px] font-bold text-[#4B5C50]">
                        {te ? 'లైసెన్స్ ఫోటో అప్‌లోడ్ చేయండి' : 'Upload License Photo'}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e, 'licensePhoto', setLicensePhoto)}
                  />
                </label>
                {errors.licensePhoto && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.licensePhoto}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'అందుబాటులో ఉన్న మందులు *' : 'Medicines Available *'}
                </label>
                <textarea
                  rows={2}
                  value={medicinesAvailable}
                  onChange={(e) => setMedicinesAvailable(e.target.value)}
                  placeholder={te ? 'విటమిన్లు, యాంటీబయోటిక్స్ మొదలైనవి' : 'Vitamins, antibiotics, tonics'}
                  className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.medicinesAvailable && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.medicinesAvailable}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'టీకాలు అందుబాటులో ఉన్నాయా?' : 'Vaccines Available'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVaccinesAvailable(true)}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                      vaccinesAvailable
                        ? 'bg-[#0B4D2E] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'అవును' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaccinesAvailable(false)}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                      !vaccinesAvailable
                        ? 'bg-[#0B4D2E] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'కాదు' : 'No'}
                  </button>
                </div>
              </div>
            </section>
          )}

          {partnerType === 'vet_doctor' && (
            <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
              <h2 className="text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'వెట్ డాక్టర్ వివరాలు' : 'Vet Doctor Details'}
              </h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'విద్యార్హత *' : 'Qualification *'}
                </label>
                <input
                  type="text"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.qualification && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.qualification}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'రిజిస్ట్రేషన్ నంబర్ *' : 'Registration Number *'}
                </label>
                <input
                  type="text"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.registrationNumber && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.registrationNumber}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'సర్టిఫికెట్ ఫోటో *' : 'Certificate Photo *'}
                </label>
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#0B4D2E]/30 bg-[#FFFDF0]">
                  {certificatePhoto ? (
                    <img src={certificatePhoto} alt="Certificate" className="h-full w-full object-cover" />
                  ) : photoBusy === 'certificatePhoto' ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6 text-[#0B4D2E]" />
                      <span className="mt-1 text-[11px] font-bold text-[#4B5C50]">
                        {te ? 'సర్టిఫికెట్ అప్‌లోడ్ చేయండి' : 'Upload Certificate Photo'}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e, 'certificatePhoto', setCertificatePhoto)}
                  />
                </label>
                {errors.certificatePhoto && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.certificatePhoto}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                    {te ? 'అనుభవ సంవత్సరాలు *' : 'Experience Years *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                  />
                  {errors.experienceYears && (
                    <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.experienceYears}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                    {te ? 'సంప్రదింపు రుసుము *' : 'Consultation Fee *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                  />
                  {errors.consultationFee && (
                    <p className="mt-1 text-[10.5px] font-bold text-[#DC2626]">{errors.consultationFee}</p>
                  )}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'చికిత్స చేసే జంతువులు *' : 'Animals Treated *'}
                </label>
                <input
                  type="text"
                  value={animalsTreated}
                  onChange={(e) => setAnimalsTreated(e.target.value)}
                  placeholder={te ? 'కోళ్లు, పశువులు, మేకలు' : 'Poultry, cattle, goats'}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.animalsTreated && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.animalsTreated}</p>
                )}
              </div>
            </section>
          )}

          {partnerType === 'feed_shop' && (
            <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
              <h2 className="text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'ఫీడ్ షాప్ వివరాలు' : 'Feed Shop Details'}
              </h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'జీఎస్టీ నంబర్ (ఐచ్ఛికం)' : 'GST Number (Optional)'}
                </label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'దాణా బ్రాండ్లు *' : 'Feed Brands *'}
                </label>
                <textarea
                  rows={2}
                  value={feedBrands}
                  onChange={(e) => setFeedBrands(e.target.value)}
                  className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.feedBrands && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.feedBrands}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'డెలివరీ ప్రాంతం *' : 'Delivery Area *'}
                </label>
                <input
                  type="text"
                  value={deliveryArea}
                  onChange={(e) => setDeliveryArea(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.deliveryArea && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.deliveryArea}</p>
                )}
              </div>
            </section>
          )}

          {partnerType === 'hatchery' && (
            <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
              <h2 className="text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'హ్యాచరీ వివరాలు' : 'Hatchery Details'}
              </h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'అందుబాటులో ఉన్న జాతులు *' : 'Breeds Available *'}
                </label>
                <input
                  type="text"
                  value={breedsAvailable}
                  onChange={(e) => setBreedsAvailable(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.breedsAvailable && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.breedsAvailable}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'అందుబాటులో ఉన్న కోడిపిల్లలు *' : 'Chicks Available *'}
                </label>
                <input
                  type="text"
                  value={chicksAvailable}
                  onChange={(e) => setChicksAvailable(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.chicksAvailable && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.chicksAvailable}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'గుడ్ల సామర్థ్యం *' : 'Egg Capacity *'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={eggCapacity}
                  onChange={(e) => setEggCapacity(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-sm font-semibold text-[#1A1F1C]"
                />
                {errors.eggCapacity && (
                  <p className="mt-1 text-[11px] font-bold text-[#DC2626]">{errors.eggCapacity}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B4D2E]">
                  {te ? 'ముందస్తు బుకింగ్' : 'Advance Booking'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdvanceBooking(true)}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                      advanceBooking
                        ? 'bg-[#0B4D2E] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'అవును' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdvanceBooking(false)}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold ${
                      !advanceBooking
                        ? 'bg-[#0B4D2E] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF0] text-[#4B5C50]'
                    }`}
                  >
                    {te ? 'కాదు' : 'No'}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Fees Note */}
          <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs font-bold text-[#0B4D2E]">
            {te
              ? 'మొదటి 3 నెలలు ఉచితం. ఉచిత ట్రయల్ తర్వాత ప్లాట్‌ఫారమ్ రుసుము వర్తిస్తుంది.'
              : 'First 3 months free. After free trial, platform fee applies.'}
          </div>

          {/* Terms & Conditions — 10% Commission */}
          <section className="space-y-2.5 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'నిబంధనలు మరియు షరతులు (10% కమిషన్)' : 'Terms and Conditions (10% Commission)'}
            </h2>
            <ul className="list-disc space-y-1.5 pl-4 text-[11.5px] font-semibold leading-snug text-[#4B5C50]">
              <li>
                {te
                  ? 'యాప్ ద్వారా వచ్చే ప్రతి నిర్ధారిత ఆన్‌లైన్ బుకింగ్ లేదా ఆర్డర్‌పై 10% ప్లాట్‌ఫారమ్ కమిషన్ వర్తిస్తుంది (మీకు 90% చెల్లించబడుతుంది).'
                  : 'A 10% platform commission applies to every confirmed online booking or order through the app (you receive 90%).'}
              </li>
              <li>
                {te
                  ? 'ఉదాహరణ: ₹250 ఫీజు లేదా ఆర్డర్ అయితే ప్లాట్‌ఫారమ్ కమిషన్ ₹25, మీ ఆదాయం ₹225.'
                  : 'Example: For a ₹250 fee or order, platform commission is ₹25 and your earnings are ₹225.'}
              </li>
              <li>
                {te
                  ? 'మీ వాటా మొత్తం అడ్మిన్ పరిశీలన తర్వాత మాన్యువల్‌గా చెల్లించి తేదీతో అప్‌డేట్ చేయబడుతుంది.'
                  : 'Your share is settled manually by Admin after verification and marked complete with the date.'}
              </li>
              <li>
                {te
                  ? 'సరైన వివరాలు మరియు చెల్లుబాటు అయ్యే పత్రాలు సమర్పించాలి; అడ్మిన్ ఆమోదం తర్వాతే మీ జాబితా కనిపిస్తుంది.'
                  : 'Genuine details and valid documents are required; your listing appears only after Admin approval.'}
              </li>
              <li>
                {te
                  ? 'నిర్ణీత సమయంలో సేవ లేదా సమాధానం ఇవ్వకపోతే రైతుకు రీఫండ్ ప్రక్రియ ప్రారంభించబడుతుంది.'
                  : 'If a service or reply is not delivered within the promised time, a refund will be processed to the farmer.'}
              </li>
            </ul>

            <label
              className={`mt-2 flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 ${
                errors.termsAccepted
                  ? 'border-[#DC2626] bg-[#FEF2F2]'
                  : termsAccepted
                    ? 'border-[#16A34A] bg-[#F0FDF4]'
                    : 'border-[#EAE0C8] bg-[#FFFDF0]'
              }`}
            >
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (e.target.checked && errors.termsAccepted) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.termsAccepted;
                      return copy;
                    });
                  }
                }}
                className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#0B4D2E]"
              />
              <span className="text-[11.5px] font-extrabold leading-snug text-[#0B4D2E]">
                {te
                  ? '10% ప్లాట్‌ఫారమ్ కమిషన్ మరియు పై నిబంధనలు, షరతులను నేను చదివి అంగీకరిస్తున్నాను.'
                  : 'I have read and agree to the Terms and Conditions, including the 10% platform commission.'}
              </span>
            </label>
            {errors.termsAccepted && (
              <p className="text-[11px] font-bold text-[#DC2626]">{errors.termsAccepted}</p>
            )}
          </section>

          {submitError && (
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-extrabold text-[#B91C1C]">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !cloudUser}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4.5 w-4.5 animate-spin" />}
            <span>
              {submitting
                ? te ? 'సమర్పిస్తున్నాము...' : 'Submitting...'
                : isEditing
                  ? editingPartner?.status === 'REJECTED'
                    ? te ? 'సవరించి మళ్లీ సమర్పించండి' : 'Edit and Resubmit'
                    : te ? 'మార్పులను సేవ్ చేయండి' : 'Save Changes'
                  : te ? 'నమోదు సమర్పించండి' : 'Submit Registration'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
