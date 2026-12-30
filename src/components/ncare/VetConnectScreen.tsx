import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  MessageCircle,
  Navigation,
  PhoneCall,
  Search,
  Star,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { persistHealthKey } from '../../utils/healthSync';

const BOOKINGS_STORAGE_KEY = 'svfarms_vet_bookings';
const VET_REGISTRATION_KEY = 'svfarms_vet_registration';

type VetFilterKey =
  | 'all'
  | 'vet-doctor'
  | 'para-vet'
  | 'govt'
  | 'private'
  | 'home-visit'
  | 'online';

type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
type PreferredMode = 'Call' | 'WhatsApp' | 'Home Visit' | 'Hospital Visit';
type TimeSlot = 'Morning' | 'Afternoon' | 'Evening';

interface VetProfile {
  id: string;
  initials: string;
  name: string;
  qualification: string;
  roleCategory: 'vet-doctor' | 'para-vet' | 'store';
  typeTag: 'Govt' | 'Private';
  verified: boolean;
  homeVisit: boolean;
  onlineConsult: boolean;
  infoOnly?: boolean;
  village: string;
  mandal: string;
  district: string;
  lat: number;
  lng: number;
  languages: string;
  timing: string;
  availableNow: boolean;
  consultFee: number;
  homeVisitFee: number | null;
  rating: number;
  reviews: number;
  phoneDisplay: string;
  phoneDigits: string;
  noteEn: string;
}

const SAMPLE_VETS: VetProfile[] = [
  {
    id: 'vet-govt-1',
    initials: 'GV',
    name: 'Govt Veterinary Hospital (Dr. Ramesh Rao)',
    qualification: 'BVSc & AH (Govt Vet Officer)',
    roleCategory: 'vet-doctor',
    typeTag: 'Govt',
    verified: true,
    homeVisit: false,
    onlineConsult: false,
    village: 'Gannavaram',
    mandal: 'Gannavaram',
    district: 'Krishna',
    lat: 16.5356,
    lng: 80.8037,
    languages: 'Telugu, English',
    timing: '9:00 AM - 4:00 PM',
    availableNow: true,
    consultFee: 0,
    homeVisitFee: null,
    rating: 4.6,
    reviews: 84,
    phoneDisplay: '98765 43210',
    phoneDigits: '9876543210',
    noteEn: 'Govt Hospital - Home Visit: No (Bring bird / report)',
  },
  {
    id: 'vet-pvt-2',
    initials: 'SK',
    name: 'Dr. Srinivas Kumar',
    qualification: 'BVSc, Poultry Care Clinic',
    roleCategory: 'vet-doctor',
    typeTag: 'Private',
    verified: true,
    homeVisit: true,
    onlineConsult: true,
    village: 'Vijayawada',
    mandal: 'Vijayawada Rural',
    district: 'NTR',
    lat: 16.5062,
    lng: 80.648,
    languages: 'Telugu, English, Hindi',
    timing: '8:30 AM - 7:30 PM',
    availableNow: true,
    consultFee: 150,
    homeVisitFee: 350,
    rating: 4.8,
    reviews: 129,
    phoneDisplay: '98765 43211',
    phoneDigits: '9876543211',
    noteEn: 'Home Visit: Yes · Online Consult: Yes',
  },
  {
    id: 'vet-para-3',
    initials: 'VP',
    name: 'Venkatesh P. (Gopalamitra)',
    qualification: 'Para Vet / Livestock Diploma',
    roleCategory: 'para-vet',
    typeTag: 'Private',
    verified: true,
    homeVisit: true,
    onlineConsult: false,
    village: 'Tenali',
    mandal: 'Tenali',
    district: 'Guntur',
    lat: 16.2428,
    lng: 80.64,
    languages: 'Telugu',
    timing: '7:00 AM - 6:00 PM',
    availableNow: true,
    consultFee: 100,
    homeVisitFee: 200,
    rating: 4.5,
    reviews: 57,
    phoneDisplay: '98765 43212',
    phoneDigits: '9876543212',
    noteEn: 'Vaccination & village-level home visit support',
  },
  {
    id: 'vet-spec-4',
    initials: 'AL',
    name: 'Dr. Anitha Lakshmi',
    qualification: 'MVSc (Poultry Science Specialist)',
    roleCategory: 'vet-doctor',
    typeTag: 'Private',
    verified: true,
    homeVisit: false,
    onlineConsult: true,
    village: 'Guntur',
    mandal: 'Guntur East',
    district: 'Guntur',
    lat: 16.3067,
    lng: 80.4365,
    languages: 'Telugu, English',
    timing: '10:00 AM - 8:00 PM',
    availableNow: true,
    consultFee: 250,
    homeVisitFee: null,
    rating: 4.9,
    reviews: 162,
    phoneDisplay: '98765 43213',
    phoneDigits: '9876543213',
    noteEn: 'Online video/photo consult for outbreaks & egg drop',
  },
  {
    id: 'vet-store-5',
    initials: 'SM',
    name: 'Sri Sai Vet Medical Store',
    qualification: 'Medical Store (Info Only)',
    roleCategory: 'store',
    typeTag: 'Private',
    verified: false,
    homeVisit: false,
    onlineConsult: false,
    infoOnly: true,
    village: 'Eluru',
    mandal: 'Eluru',
    district: 'Eluru',
    lat: 16.7107,
    lng: 81.0952,
    languages: 'Telugu, English',
    timing: '9:00 AM - 8:00 PM',
    availableNow: false,
    consultFee: 0,
    homeVisitFee: null,
    rating: 4.2,
    reviews: 34,
    phoneDisplay: '98765 43214',
    phoneDigits: '9876543214',
    noteEn: 'Information only — confirm prescription with a Vet Doctor',
  },
  {
    id: 'vet-asha-6',
    initials: 'KR',
    name: 'Kavitha R. (Livestock Assistant)',
    qualification: 'ASHA / Village Livestock Assistant',
    roleCategory: 'para-vet',
    typeTag: 'Govt',
    verified: true,
    homeVisit: true,
    onlineConsult: false,
    village: 'Nuzvid',
    mandal: 'Nuzvid',
    district: 'Eluru',
    lat: 16.788,
    lng: 80.8467,
    languages: 'Telugu',
    timing: '8:00 AM - 5:00 PM',
    availableNow: true,
    consultFee: 0,
    homeVisitFee: 0,
    rating: 4.7,
    reviews: 41,
    phoneDisplay: '98765 43215',
    phoneDigits: '9876543215',
    noteEn: 'Village-level livestock first support & vaccine camp info',
  },
];

const FILTER_CHIPS: Array<{ key: VetFilterKey; en: string; te: string }> = [
  { key: 'all', en: 'All', te: 'అన్నీ' },
  { key: 'vet-doctor', en: 'Vet Doctor', te: 'పశువైద్యుడు' },
  { key: 'para-vet', en: 'Para Vet', te: 'పారా వెట్' },
  { key: 'govt', en: 'Govt Hospital', te: 'ప్రభుత్వ' },
  { key: 'private', en: 'Private', te: 'ప్రైవేట్' },
  { key: 'home-visit', en: 'Home Visit', te: 'ఇంటికి వస్తారు' },
  { key: 'online', en: 'Online Consult', te: 'ఆన్‌లైన్' },
];

const PROBLEM_OPTIONS = [
  { value: 'Sudden Death', te: 'ఆకస్మిక మరణం' },
  { value: 'Not Eating', te: 'మేత తినకపోవడం' },
  { value: 'Diarrhoea', te: 'విరేచనాలు' },
  { value: 'Cold/Breathing', te: 'జలుబు / ఆయాసం' },
  { value: 'Leg Weakness', te: 'కాళ్ల బలహీనత' },
  { value: 'Egg Problem', te: 'గుడ్డు సమస్య' },
  { value: 'Vaccination', te: 'టీకా' },
  { value: 'Other', te: 'ఇతర సమస్య' },
];

const MODE_TE: Record<PreferredMode, string> = {
  Call: 'కాల్',
  WhatsApp: 'WhatsApp',
  'Home Visit': 'ఇంటికి రావడం',
  'Hospital Visit': 'ఆసుపత్రి సందర్శన',
};

const SLOT_TE: Record<TimeSlot, string> = {
  Morning: 'ఉదయం',
  Afternoon: 'మధ్యాహ్నం',
  Evening: 'సాయంత్రం',
};

const STATUS_TE: Record<BookingStatus, string> = {
  Pending: 'పెండింగ్',
  Confirmed: 'ఖరారైంది',
  Completed: 'పూర్తైంది',
  Cancelled: 'రద్దయింది',
};

const BIRD_TYPE_OPTIONS = [
  { value: 'Hen', en: 'Hen', te: 'కోడిపెట్ట' },
  { value: 'Rooster', en: 'Rooster', te: 'కోడిపుంజు' },
  { value: 'Chick', en: 'Chick', te: 'కోడిపిల్ల' },
  { value: 'Mixed', en: 'Mixed', te: 'అన్నీ' },
];

const VET_TYPE_TE: Record<'Govt' | 'Private', string> = {
  Govt: 'ప్రభుత్వ',
  Private: 'ప్రైవేట్',
};

const VET_LANG_TE_MAP: Record<string, string> = {
  Telugu: 'తెలుగు',
  English: 'ఇంగ్లీష్',
  Hindi: 'హిందీ',
};

function formatBirdTypeDisplay(val: string, te: boolean): string {
  const base = val.split(' / ')[0].trim();
  const found = BIRD_TYPE_OPTIONS.find((o) => o.value === base);
  if (found) return te ? found.te : found.en;
  if (val.includes(' / ')) {
    const [enPart, tePart] = val.split(' / ');
    return te ? tePart || enPart : enPart;
  }
  return val;
}

function formatProblemDisplay(val: string, te: boolean): string {
  const found = PROBLEM_OPTIONS.find((p) => p.value === val);
  return found ? (te ? found.te : found.value) : val;
}

function formatLanguagesDisplay(raw: string, te: boolean): string {
  if (!te) return raw;
  return raw
    .split(',')
    .map((s) => VET_LANG_TE_MAP[s.trim()] || s.trim())
    .join(', ');
}

interface VetBooking {
  id: string;
  vetId: string;
  vetName: string;
  vetPhoneDigits: string;
  farmerName: string;
  mobile: string;
  village: string;
  birdsCount: number;
  birdType: string;
  problem: string;
  description: string;
  preferredMode: PreferredMode;
  dateLabel: string;
  slot: TimeSlot;
  status: BookingStatus;
  createdAt: string;
}

interface VetRegistration {
  id: string;
  name: string;
  qualification: string;
  regNumber: string;
  mobile: string;
  village: string;
  homeVisit: 'Yes' | 'No';
  fee: string;
  status: 'Pending Approval';
  submittedAt: string;
}

function calcKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

function loadBookings(): VetBooking[] {
  try {
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VetBooking[]) : [];
  } catch {
    return [];
  }
}

function loadRegistration(): VetRegistration | null {
  try {
    const raw = window.localStorage.getItem(VET_REGISTRATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.name ? (parsed as VetRegistration) : null;
  } catch {
    return null;
  }
}

interface VetConnectScreenProps {
  onBack: () => void;
  language: Language;
}

export function VetConnectScreen({ onBack, language }: VetConnectScreenProps) {
  const te = language === 'te';
  const [activeTab, setActiveTab] = useState<'vets' | 'bookings'>('vets');
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState<VetFilterKey>('all');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationMsg, setLocationMsg] = useState('');
  const [toast, setToast] = useState('');

  const [bookings, setBookings] = useState<VetBooking[]>(() => loadBookings());
  const [cancelTarget, setCancelTarget] = useState<VetBooking | null>(null);

  // Booking modal state
  const [bookingVet, setBookingVet] = useState<VetProfile | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<VetBooking | null>(null);
  const [farmerName, setFarmerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [village, setVillage] = useState('');
  const [birdsCount, setBirdsCount] = useState('');
  const [birdType, setBirdType] = useState('Hen');
  const [problem, setProblem] = useState(PROBLEM_OPTIONS[0].value);
  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [preferredMode, setPreferredMode] = useState<PreferredMode>('Call');
  const [dateChoice, setDateChoice] = useState<'Today' | 'Tomorrow'>('Today');
  const [slot, setSlot] = useState<TimeSlot>('Morning');
  const [bookingError, setBookingError] = useState('');

  // Vet Registration modal
  const [showRegModal, setShowRegModal] = useState(false);
  const [savedReg, setSavedReg] = useState<VetRegistration | null>(() => loadRegistration());
  const [regName, setRegName] = useState('');
  const [regQual, setRegQual] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regVillage, setRegVillage] = useState('');
  const [regHomeVisit, setRegHomeVisit] = useState<'Yes' | 'No'>('Yes');
  const [regFee, setRegFee] = useState('');
  const [regError, setRegError] = useState('');

  const didMountRef = useRef(false);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    const onSynced = () => {
      skipPersistRef.current = true;
      setBookings(loadBookings());
      setSavedReg(loadRegistration());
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
    persistHealthKey('svfarms_vet_bookings', bookings);
  }, [bookings]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const firstAvailableVet = SAMPLE_VETS.find((v) => v.availableNow) || SAMPLE_VETS[0];

  const handleNearMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationMsg(
        te
          ? 'లొకేషన్ అందుబాటులో లేదు — మీ ఊరి పేరు టైప్ చేయండి.'
          : 'Location not supported — enter village name in search.'
      );
      return;
    }
    setLocationMsg(te ? 'లొకేషన్ చూస్తున్నాం...' : 'Checking location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationMsg(
          te
            ? 'మీ దగ్గరి దూరం చూపిస్తున్నాం.'
            : 'Showing distance from your location.'
        );
      },
      () => {
        setLocationMsg(
          te
            ? 'లొకేషన్ అనుమతి నిరాకరించబడింది — సెర్చ్‌లో ఊరి పేరు టైప్ చేయండి.'
            : 'Location denied — please enter village name in search.'
        );
      },
      { timeout: 8000 }
    );
  };

  const filteredVets = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const withDist = SAMPLE_VETS.map((v) => ({
      vet: v,
      distKm: userCoords ? calcKm(userCoords, { lat: v.lat, lng: v.lng }) : null,
    })).filter(({ vet }) => {
      if (activeFilter === 'vet-doctor' && vet.roleCategory !== 'vet-doctor') return false;
      if (activeFilter === 'para-vet' && vet.roleCategory !== 'para-vet') return false;
      if (activeFilter === 'govt' && vet.typeTag !== 'Govt') return false;
      if (activeFilter === 'private' && vet.typeTag !== 'Private') return false;
      if (activeFilter === 'home-visit' && !vet.homeVisit) return false;
      if (activeFilter === 'online' && !vet.onlineConsult) return false;
      if (!q) return true;
      return (
        vet.name.toLowerCase().includes(q) ||
        vet.qualification.toLowerCase().includes(q) ||
        vet.village.toLowerCase().includes(q) ||
        vet.mandal.toLowerCase().includes(q) ||
        vet.district.toLowerCase().includes(q)
      );
    });

    if (userCoords) {
      withDist.sort((a, b) => (a.distKm ?? 9999) - (b.distKm ?? 9999));
    }
    return withDist;
  }, [searchText, activeFilter, userCoords]);

  const openBookModal = (vet: VetProfile) => {
    setBookingVet(vet);
    setBookingSuccess(null);
    setBookingError('');
    setFarmerName('');
    setMobile('');
    setVillage('');
    setBirdsCount('');
    setDescription('');
    setPhotoPreview(null);
    setPreferredMode(vet.homeVisit ? 'Home Visit' : 'Call');
    setDateChoice('Today');
    setSlot('Morning');
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitBooking = (e: FormEvent) => {
    e.preventDefault();
    if (!bookingVet) return;
    if (!farmerName.trim()) {
      setBookingError(te ? 'రైతు పేరు నమోదు చేయండి.' : 'Enter farmer name.');
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setBookingError(
        te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.' : 'Enter valid 10-digit mobile number.'
      );
      return;
    }
    if (!village.trim()) {
      setBookingError(te ? 'మీ ఊరి పేరు నమోదు చేయండి.' : 'Enter village name.');
      return;
    }
    if (birdsCount.trim() && (Number.isNaN(Number(birdsCount)) || Number(birdsCount) <= 0)) {
      setBookingError(
        te ? 'కోళ్ల సంఖ్య కనీసం 1 ఇవ్వండి.' : 'Enter valid bird count (min 1).'
      );
      return;
    }

    const bookingId = `KM${Math.floor(10000 + Math.random() * 90000)}`;
    const newBooking: VetBooking = {
      id: bookingId,
      vetId: bookingVet.id,
      vetName: bookingVet.name,
      vetPhoneDigits: bookingVet.phoneDigits,
      farmerName: farmerName.trim(),
      mobile: cleanMobile,
      village: village.trim(),
      birdsCount: birdsCount.trim() ? Math.floor(Number(birdsCount)) : 1,
      birdType,
      problem,
      description: description.trim(),
      preferredMode,
      dateLabel: dateChoice,
      slot,
      status: 'Pending',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setBookings((prev) => [newBooking, ...prev]);
    setBookingError('');
    setBookingSuccess(newBooking);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    setBookings((prev) =>
      prev.map((b) => (b.id === cancelTarget.id ? { ...b, status: 'Cancelled' } : b))
    );
    setCancelTarget(null);
    showToast(te ? 'బుకింగ్ రద్దు చేయబడింది' : 'Booking cancelled');
  };

  const handleSubmitRegistration = (e: FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regQual.trim() || !regNumber.trim()) {
      setRegError(
        te
          ? 'పేరు, విద్యార్హత & రిజిస్ట్రేషన్ నంబర్ నమోదు చేయండి.'
          : 'Fill name, qualification & registration number.'
      );
      return;
    }
    const cleanMobile = regMobile.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setRegError(
        te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.' : 'Enter valid 10-digit mobile number.'
      );
      return;
    }
    const reg: VetRegistration = {
      id: `VREG${Date.now()}`,
      name: regName.trim(),
      qualification: regQual.trim(),
      regNumber: regNumber.trim(),
      mobile: cleanMobile,
      village: regVillage.trim(),
      homeVisit: regHomeVisit,
      fee: regFee.trim(),
      status: 'Pending Approval',
      submittedAt: new Date().toISOString().slice(0, 10),
    };
    if (!persistHealthKey('svfarms_vet_registration', reg)) return;
    setSavedReg(reg);
    setRegError('');
    showToast(
      te ? 'నమోదు సమర్పించబడింది (ఆమోదం పెండింగ్)' : 'Registration submitted (Pending Approval)'
    );
  };

  const formatDateChoice = (d: string) => {
    if (!te) return d;
    if (d === 'Today') return 'ఈరోజు';
    if (d === 'Tomorrow') return 'రేపు';
    return d;
  };

  const buildBookingWhatsAppUrl = (b: VetBooking) => {
    const modeLabel = te ? MODE_TE[b.preferredMode] : b.preferredMode;
    const slotLabel = te ? SLOT_TE[b.slot] : b.slot;
    const dateLabel = formatDateChoice(b.dateLabel);
    const birdLabel = formatBirdTypeDisplay(b.birdType, te);
    const problemLabel = formatProblemDisplay(b.problem, te);
    const lines = te
      ? [
          `KodiMitra - పశువైద్యుల బుకింగ్ (${b.id})`,
          `డాక్టర్: ${b.vetName}`,
          `రైతు: ${b.farmerName} (${b.mobile})`,
          `గ్రామం: ${b.village}`,
          `కోళ్లు: ${b.birdsCount} (${birdLabel})`,
          `సమస్య: ${problemLabel}`,
          b.description ? `వివరాలు: ${b.description}` : '',
          `విధానం: ${modeLabel} | ${dateLabel} - ${slotLabel}`,
        ].filter(Boolean)
      : [
          `KodiMitra - Vet Booking (${b.id})`,
          `Doctor: ${b.vetName}`,
          `Farmer: ${b.farmerName} (${b.mobile})`,
          `Village: ${b.village}`,
          `Birds: ${b.birdsCount} (${birdLabel})`,
          `Problem: ${problemLabel}`,
          b.description ? `Details: ${b.description}` : '',
          `Preferred: ${modeLabel} | ${dateLabel} - ${slotLabel}`,
        ].filter(Boolean);
    return `https://wa.me/91${b.vetPhoneDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const statusBadgeClass = (status: BookingStatus) => {
    if (status === 'Confirmed') return 'bg-[#16A34A] text-white';
    if (status === 'Completed') return 'bg-[#64748B] text-white';
    if (status === 'Cancelled') return 'bg-[#DC2626] text-white';
    return 'bg-[#F97316] text-white';
  };

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 overflow-x-hidden rounded-[22px] bg-[#FFFDF0] pb-6 pt-1">
      {/* Top Row: Back & Title */}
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
            {te ? 'పశువైద్యుల సహాయం' : 'Vet Connect'}
          </h1>
          <p className="truncate text-[11.5px] font-semibold text-[#4B5C50]">
            {te ? 'సమీప వైద్యులు & అపాయింట్‌మెంట్' : 'Nearby vets & appointments'}
          </p>
        </div>
      </div>

      {/* Section 1: Emergency Card (Red/Orange Gradient) */}
      <section className="rounded-[20px] bg-gradient-to-r from-[#DC2626] to-[#F97316] p-4 text-white shadow-md">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-[16px] font-extrabold leading-tight">
              {te
                ? 'అత్యవసరమా? కోళ్లు హఠాత్తుగా చనిపోతున్నాయా?'
                : 'Emergency? Birds dying suddenly?'}
            </h2>
            <p className="mt-1.5 text-[11.5px] font-semibold leading-snug text-white/95">
              {te
                ? 'అనారోగ్య కోళ్లను వేరు చేయండి, గుడ్డు లేదా మాంసం అమ్మకండి, వెంటనే వైద్యుడిని పిలవండి.'
                : 'Separate sick birds, do not sell egg/meat, call Vet immediately.'}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <a
            href={`tel:${firstAvailableVet.phoneDigits}`}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 text-[11.5px] font-extrabold text-[#DC2626] shadow-xs active:scale-95"
          >
            <PhoneCall className="h-4 w-4" />
            <span>{te ? 'వైద్యుడికి కాల్' : 'Call Nearest Vet'}</span>
          </a>
          <a
            href={`https://wa.me/91${firstAvailableVet.phoneDigits}?text=${encodeURIComponent(
              te
                ? 'అత్యవసరం! నా కోళ్లకు వెంటనే పశువైద్య సహాయం కావాలి (KodiMitra).'
                : 'Emergency! My chickens need urgent vet help (KodiMitra).'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#0B4D2E] px-2.5 text-[11.5px] font-extrabold text-white shadow-xs active:scale-95"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{te ? 'WhatsApp వైద్యుడు' : 'WhatsApp Vet'}</span>
          </a>
        </div>
      </section>

      {/* Switch Tabs: Find Vet | My Bookings */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#0B4D2E]/12 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('vets')}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold transition-colors ${
            activeTab === 'vets'
              ? 'bg-[#0B4D2E] text-white'
              : 'text-[#0B4D2E]'
          }`}
        >
          {te ? 'వైద్యులు' : 'Find Vet'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('bookings')}
          className={`min-h-[42px] rounded-xl text-xs font-extrabold transition-colors ${
            activeTab === 'bookings'
              ? 'bg-[#0B4D2E] text-white'
              : 'text-[#0B4D2E]'
          }`}
        >
          {te ? `నా బుకింగులు (${bookings.length})` : `My Bookings (${bookings.length})`}
        </button>
      </div>

      {activeTab === 'vets' ? (
        <>
          {/* Section 2: Search + Near Me + Filter Chips */}
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/55" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={te ? 'పేరు, ఊరు వెతకండి' : 'Search vet name or village'}
                  className="min-h-[44px] w-full rounded-2xl border border-[#0B4D2E]/15 bg-white pl-9 pr-3 text-xs font-bold text-[#0B4D2E] shadow-xs focus:border-[#F97316] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleNearMe}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-2xl bg-[#0B4D2E] px-3 text-[11px] font-extrabold text-white shadow-xs active:scale-95"
              >
                <Crosshair className="h-4 w-4" />
                <span>{te ? 'నా దగ్గర' : 'Near Me'}</span>
              </button>
            </div>

            {locationMsg && (
              <p className="px-1 text-[10.5px] font-bold text-[#0B4D2E]">{locationMsg}</p>
            )}

            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {FILTER_CHIPS.map((chip) => {
                const active = activeFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setActiveFilter(chip.key)}
                    className={`flex shrink-0 items-center justify-center rounded-2xl border px-3.5 py-2 text-center transition-colors ${
                      active
                        ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                        : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
                    }`}
                  >
                    <span className="text-[11.5px] font-extrabold leading-tight">
                      {te ? chip.te : chip.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Vet List Cards */}
          <div className="space-y-3">
            {filteredVets.length === 0 ? (
              <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center">
                <Stethoscope className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
                <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
                  {te ? 'వైద్యులు కనుగొనబడలేదు' : 'No matching vets found'}
                </p>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {te
                    ? 'సెర్చ్ లేదా ఫిల్టర్ మార్చి ప్రయత్నించండి.'
                    : 'Try changing the search or filter.'}
                </p>
              </div>
            ) : (
              filteredVets.map(({ vet, distKm }) => (
                <article
                  key={vet.id}
                  className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.06)] space-y-2.5"
                >
                  {/* Top Info Row */}
                  <div className="flex items-start gap-3">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-sm font-extrabold text-white">
                      {vet.initials}
                      {vet.verified && (
                        <BadgeCheck className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-white text-[#16A34A]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                            vet.typeTag === 'Govt'
                              ? 'bg-[#0B4D2E]/12 text-[#0B4D2E]'
                              : 'bg-[#FFF7ED] text-[#C2410C] border border-[#F97316]/30'
                          }`}
                        >
                          {te ? VET_TYPE_TE[vet.typeTag] : vet.typeTag}
                        </span>
                        {vet.homeVisit && (
                          <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[9.5px] font-extrabold text-[#16A34A]">
                            {te ? 'ఇంటికి వస్తారు' : 'Home Visit'}
                          </span>
                        )}
                        {vet.onlineConsult && (
                          <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[9.5px] font-extrabold text-[#1D4ED8]">
                            {te ? 'ఆన్‌లైన్' : 'Online'}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 text-[14.5px] font-extrabold leading-tight text-[#0B4D2E]">
                        {vet.name}
                      </h3>
                      <p className="text-[11px] font-bold text-[#F97316]">
                        {vet.qualification}
                      </p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="space-y-1 text-[11px] font-semibold text-[#4B5C50]">
                    <p className="flex flex-wrap items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                      <span>
                        {vet.village}, {vet.mandal}, {vet.district}
                      </span>
                      {distKm !== null && (
                        <span className="font-extrabold text-[#0B4D2E]">
                          • {distKm} {te ? 'కి.మీ' : 'km'}
                        </span>
                      )}
                    </p>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#0B4D2E]" />
                        {vet.timing}
                      </span>
                      <span className="inline-flex items-center gap-1 font-extrabold">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            vet.availableNow ? 'bg-[#16A34A]' : 'bg-[#94A3B8]'
                          }`}
                        />
                        {vet.availableNow
                          ? te
                            ? 'అందుబాటులో ఉన్నారు'
                            : 'Available Now'
                          : te
                            ? 'మూసివేయబడింది'
                            : 'Closed'}
                      </span>
                    </p>
                    <p>
                      {te ? 'భాషలు' : 'Languages'}: {formatLanguagesDisplay(vet.languages, te)}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <p className="font-extrabold text-[#0B4D2E]">
                        {vet.infoOnly
                          ? te
                            ? 'సమాచారం మాత్రమే (ఫీజు లేదు)'
                            : 'Info Only (No consult fee)'
                          : te
                            ? `సంప్రదింపు ₹${vet.consultFee}${
                                vet.homeVisitFee !== null
                                  ? ` · ఇంటికి ₹${vet.homeVisitFee}`
                                  : ' · ఇంటికి రారు'
                              }`
                            : `Consult ₹${vet.consultFee}${
                                vet.homeVisitFee !== null
                                  ? ` · Home Visit ₹${vet.homeVisitFee}`
                                  : ' · Home Visit: No'
                              }`}
                      </p>
                      <span className="inline-flex items-center gap-0.5 font-extrabold text-[#0B4D2E]">
                        <Star className="h-3.5 w-3.5 text-[#F97316]" fill="#F97316" />
                        {vet.rating} ({vet.reviews})
                      </span>
                    </div>
                  </div>

                  {/* Sample Tag */}
                  <div className="rounded-xl bg-[#FFFDF0] px-2.5 py-1 text-[9.5px] font-bold text-[#4B5C50] border border-[#0B4D2E]/10">
                    {te
                      ? `నమూనా - అడ్మిన్ అసలు జాబితాను అప్‌డేట్ చేస్తారు · ఫోన్: ${vet.phoneDisplay} (నమూనా)`
                      : `Sample - Admin will update real Vet list · Phone: ${vet.phoneDisplay} (dummy)`}
                  </div>

                  {/* Action Buttons Row */}
                  <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                    <a
                      href={`tel:${vet.phoneDigits}`}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#16A34A] text-[10.5px] font-extrabold text-white active:scale-95"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>{te ? 'కాల్' : 'Call'}</span>
                    </a>
                    <a
                      href={`https://wa.me/91${vet.phoneDigits}?text=${encodeURIComponent(
                        te
                          ? `నమస్కారం ${vet.name}, నాకు కోళ్ల వైద్య సహాయం కావాలి (KodiMitra).`
                          : `Namaskaram ${vet.name}, I need poultry vet help (KodiMitra).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[10.5px] font-extrabold text-white active:scale-95"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WA</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => openBookModal(vet)}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#F97316] text-[10.5px] font-extrabold text-white active:scale-95"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{te ? 'బుక్' : 'Book'}</span>
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${vet.lat},${vet.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={te ? 'దారి చూపు' : 'Directions'}
                      className="flex min-h-[38px] items-center justify-center rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] text-[#0B4D2E] active:scale-95"
                    >
                      <Navigation className="h-4 w-4" />
                    </a>
                  </div>
                </article>
              ))
            )}
          </div>
        </>
      ) : (
        /* Section 5: My Bookings */
        <div className="space-y-2.5">
          {bookings.length === 0 ? (
            <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
              <Calendar className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
              <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'ఇంకా బుకింగులు లేవు' : 'No bookings yet'}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#4B5C50]">
                {te
                  ? 'వైద్యుడిని ఎంచుకుని బుక్ చేయండి.'
                  : 'Select a vet and book an appointment.'}
              </p>
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-[18px] border border-[#0B4D2E]/10 bg-white p-3.5 shadow-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-[#F97316]">
                      ID: {b.id}
                    </p>
                    <p className="truncate text-[14px] font-extrabold text-[#0B4D2E]">
                      {b.vetName}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusBadgeClass(
                      b.status
                    )}`}
                  >
                    {te ? STATUS_TE[b.status] : b.status}
                  </span>
                </div>
                <p className="text-[11.5px] font-bold text-[#0B4D2E]">
                  {formatProblemDisplay(b.problem, te)} · {b.birdsCount}{' '}
                  {te ? 'కోళ్లు' : 'birds'} ({te ? MODE_TE[b.preferredMode] : b.preferredMode})
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {formatDateChoice(b.dateLabel)} · {te ? SLOT_TE[b.slot] : b.slot} · {b.village}
                </p>
                {b.status === 'Pending' && (
                  <div className="flex justify-end gap-2 pt-1">
                    <a
                      href={buildBookingWhatsAppUrl(b)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[#16A34A] px-3 py-1.5 text-[10.5px] font-extrabold text-white"
                    >
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-1.5 text-[10.5px] font-extrabold text-[#DC2626]"
                    >
                      {te ? 'బుకింగ్ రద్దు' : 'Cancel Booking'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Bottom Admin Note Card - Vet Registration */}
      <section className="rounded-[20px] border border-[#0B4D2E]/15 bg-white p-4 text-center shadow-xs">
        <p className="text-[12.5px] font-extrabold text-[#0B4D2E]">
          {te
            ? 'మీరు పశువైద్యుడా? KodiMitra లో నమోదు చేసుకోండి'
            : 'Are you a Vet Doctor? Register with KodiMitra'}
        </p>
        <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
          {te
            ? 'అడ్మిన్ ధృవీకరణ తర్వాత మీ పేరు జాబితాలో కనిపిస్తుంది.'
            : 'Admin will verify your profile before listing.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setRegError('');
            setShowRegModal(true);
          }}
          className="mt-2.5 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[#0B4D2E] bg-[#FFFDF0] px-4 text-xs font-extrabold text-[#0B4D2E] active:scale-95"
        >
          <UserPlus className="h-4 w-4 text-[#F97316]" />
          <span>{te ? 'పశువైద్యుడిగా నమోదు' : 'Register as Vet'}</span>
        </button>
        {savedReg && (
          <p className="mt-2 text-[10.5px] font-bold text-[#F97316]">
            {te
              ? `సమర్పించబడింది: ${savedReg.name} — ఆమోదం పెండింగ్‌లో ఉంది`
              : `Submitted: ${savedReg.name} — Pending Approval`}
          </p>
        )}
      </section>

      {/* Book Appointment Modal */}
      {bookingVet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setBookingVet(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {bookingSuccess ? (
              <div className="space-y-3 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#16A34A]" />
                <h2 className="text-[20px] font-extrabold text-[#0B4D2E]">
                  {te ? 'బుకింగ్ అయింది!' : 'Booking Sent!'}
                </h2>
                <p className="inline-block rounded-full bg-[#FFF7ED] px-4 py-1 text-sm font-extrabold text-[#F97316] border border-[#F97316]/30">
                  {te ? 'బుకింగ్ ID' : 'Booking ID'}: {bookingSuccess.id}
                </p>
                <div className="rounded-2xl bg-[#FFFDF0] p-3 text-left text-[11.5px] font-bold text-[#0B4D2E] space-y-1 border border-[#0B4D2E]/10">
                  <p>
                    {te ? 'వైద్యుడు' : 'Vet'}: {bookingSuccess.vetName}
                  </p>
                  <p>
                    {te ? 'రైతు' : 'Farmer'}: {bookingSuccess.farmerName} ({bookingSuccess.mobile})
                  </p>
                  <p>
                    {te ? 'సమస్య' : 'Problem'}: {formatProblemDisplay(bookingSuccess.problem, te)} ·{' '}
                    {bookingSuccess.birdsCount} {te ? 'కోళ్లు' : 'birds'}
                  </p>
                  <p>
                    {te ? MODE_TE[bookingSuccess.preferredMode] : bookingSuccess.preferredMode} ·{' '}
                    {formatDateChoice(bookingSuccess.dateLabel)} (
                    {te ? SLOT_TE[bookingSuccess.slot] : bookingSuccess.slot})
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <a
                    href={buildBookingWhatsAppUrl(bookingSuccess)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-xs font-extrabold text-white"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{te ? 'వివరాలు WhatsApp‌లో పంపండి' : 'Send Details on WhatsApp'}</span>
                  </a>
                  <a
                    href={`tel:${bookingSuccess.vetPhoneDigits}`}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B4D2E] text-xs font-extrabold text-white"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{te ? 'వైద్యుడికి కాల్' : 'Call Vet'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingVet(null);
                      setBookingSuccess(null);
                      setActiveTab('bookings');
                    }}
                    className="min-h-[42px] w-full rounded-2xl border border-[#0B4D2E]/20 bg-[#FFFDF0] text-xs font-extrabold text-[#0B4D2E]"
                  >
                    {te ? 'పూర్తైంది' : 'Done'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-[#0B4D2E]/10 pb-2.5">
                  <div>
                    <p className="text-[10.5px] font-extrabold uppercase text-[#F97316]">
                      {te ? 'అపాయింట్‌మెంట్ బుకింగ్' : 'Book Appointment'}
                    </p>
                    <h2 className="text-[17px] font-extrabold leading-tight text-[#0B4D2E]">
                      {bookingVet.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookingVet(null)}
                    aria-label={te ? 'మూసివేయి' : 'Close'}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmitBooking} className="mt-3 space-y-2.5">
                  <input
                    type="text"
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder={te ? 'రైతు పేరు *' : 'Farmer Name *'}
                    className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder={te ? '10 అంకెల మొబైల్ నంబర్ *' : '10-digit Mobile *'}
                    className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      placeholder={te ? 'ఊరు *' : 'Village *'}
                      className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                    />
                    <input
                      type="number"
                      min="1"
                      inputMode="numeric"
                      value={birdsCount}
                      onChange={(e) => setBirdsCount(e.target.value)}
                      placeholder={te ? 'కోళ్ల సంఖ్య' : 'No. of Birds'}
                      className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={birdType}
                      onChange={(e) => setBirdType(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                    >
                      {BIRD_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {te ? opt.te : opt.en}
                        </option>
                      ))}
                    </select>
                    <select
                      value={problem}
                      onChange={(e) => setProblem(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                    >
                      {PROBLEM_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {te ? p.te : p.value}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={te ? 'సమస్య వివరాలు రాయండి' : 'Describe the problem'}
                    className="w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 py-2 text-xs font-semibold text-[#0B4D2E]"
                  />

                  {/* Photo Upload Preview Only (Not uploaded to server) */}
                  <div className="flex items-center gap-2">
                    <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[#0B4D2E]/35 bg-[#FFFDF0] px-3 text-[11px] font-extrabold text-[#0B4D2E]">
                      <Camera className="h-4 w-4 text-[#F97316]" />
                      <span>
                        {te ? 'అనారోగ్య కోడి ఫోటో (ప్రివ్యూ మాత్రమే)' : 'Sick Bird Photo (Preview Only)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="hidden"
                      />
                    </label>
                    {photoPreview && (
                      <div className="relative h-10 w-10 overflow-hidden rounded-lg border border-[#0B4D2E]/20">
                        <img
                          src={photoPreview}
                          alt={te ? 'ఫోటో ప్రివ్యూ' : 'Preview'}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview(null)}
                          className="absolute right-0 top-0 bg-black/60 p-0.5 text-white"
                          aria-label={te ? 'ఫోటో తీసివేయి' : 'Remove photo'}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Preferred Mode */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Call', 'WhatsApp', 'Home Visit', 'Hospital Visit'] as PreferredMode[]).map(
                      (mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPreferredMode(mode)}
                          className={`rounded-xl border py-2 text-[11px] font-extrabold ${
                            preferredMode === mode
                              ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                              : 'border-[#0B4D2E]/15 bg-[#FFFDF0] text-[#0B4D2E]'
                          }`}
                        >
                          {te ? MODE_TE[mode] : mode}
                        </button>
                      )
                    )}
                  </div>

                  {/* Date + Time Slot */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid grid-cols-2 gap-1">
                      {(['Today', 'Tomorrow'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDateChoice(d)}
                          className={`rounded-xl border py-2 text-[10.5px] font-extrabold ${
                            dateChoice === d
                              ? 'border-[#F97316] bg-[#FFF7ED] text-[#C2410C]'
                              : 'border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
                          }`}
                        >
                          {formatDateChoice(d)}
                        </button>
                      ))}
                    </div>
                    <select
                      value={slot}
                      onChange={(e) => setSlot(e.target.value as TimeSlot)}
                      className="min-h-[38px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2 text-xs font-bold text-[#0B4D2E]"
                    >
                      <option value="Morning">{te ? SLOT_TE.Morning : 'Morning'}</option>
                      <option value="Afternoon">{te ? SLOT_TE.Afternoon : 'Afternoon'}</option>
                      <option value="Evening">{te ? SLOT_TE.Evening : 'Evening'}</option>
                    </select>
                  </div>

                  {bookingError && (
                    <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11px] font-extrabold text-[#B91C1C]">
                      {bookingError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-md"
                  >
                    {te ? 'బుకింగ్ పంపు' : 'Send Booking'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Cancel Booking Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCancelTarget(null)}
        >
          <div
            className="w-full max-w-[330px] rounded-[24px] bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-extrabold text-[#0B4D2E]">
              {te ? `బుకింగ్ ${cancelTarget.id} రద్దు చేయాలా?` : `Cancel Booking ${cancelTarget.id}?`}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#4B5C50]">
              {te ? 'ఈ చర్యను వెనక్కి తీసుకోలేరు.' : 'This booking will be marked cancelled.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#0B4D2E]/20 text-xs font-extrabold text-[#0B4D2E]"
              >
                {te ? 'కాదు' : 'No'}
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="min-h-[42px] rounded-xl bg-[#DC2626] text-xs font-extrabold text-white"
              >
                {te ? 'అవును, రద్దు చేయి' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vet Registration Modal */}
      {showRegModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-4"
          onClick={() => setShowRegModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[400px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#0B4D2E]">
                {te ? 'పశువైద్యుల నమోదు' : 'Vet Registration'}
              </h2>
              <button
                type="button"
                onClick={() => setShowRegModal(false)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF0] text-[#0B4D2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? 'ప్రధాన జాబితాలో చూపే ముందు అడ్మిన్ ధృవీకరిస్తారు (ఆమోదం పెండింగ్).'
                : 'Admin will verify before showing in main list (Pending Approval).'}
            </p>

            <form onSubmit={handleSubmitRegistration} className="mt-3 space-y-2.5">
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder={te ? 'డాక్టర్ పేరు *' : 'Doctor Name *'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
              <input
                type="text"
                value={regQual}
                onChange={(e) => setRegQual(e.target.value)}
                placeholder={te ? 'విద్యార్హత (BVSc / MVSc / పారా వెట్) *' : 'Qualification (BVSc / MVSc / Para Vet) *'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
              <input
                type="text"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder={te ? 'కౌన్సిల్ రిజిస్ట్రేషన్ నంబర్ *' : 'Council Registration Number *'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={regMobile}
                onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, ''))}
                placeholder={te ? '10 అంకెల మొబైల్ *' : '10-digit Mobile *'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
              <input
                type="text"
                value={regVillage}
                onChange={(e) => setRegVillage(e.target.value)}
                placeholder={te ? 'గ్రామం / పట్టణం' : 'Village / Town'}
                className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={regHomeVisit}
                  onChange={(e) => setRegHomeVisit(e.target.value as 'Yes' | 'No')}
                  className="min-h-[42px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
                >
                  <option value="Yes">{te ? 'ఇంటికి రావడం: అవును' : 'Home Visit: Yes'}</option>
                  <option value="No">{te ? 'ఇంటికి రావడం: కాదు' : 'Home Visit: No'}</option>
                </select>
                <input
                  type="number"
                  inputMode="numeric"
                  value={regFee}
                  onChange={(e) => setRegFee(e.target.value)}
                  placeholder={te ? 'సంప్రదింపు ఫీజు ₹' : 'Consult Fee ₹'}
                  className="min-h-[42px] rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                />
              </div>
              {regError && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11px] font-extrabold text-[#B91C1C]">
                  {regError}
                </p>
              )}
              <button
                type="submit"
                className="min-h-[46px] w-full rounded-2xl bg-[#F97316] text-xs font-extrabold text-white"
              >
                {te ? 'నమోదు పంపు' : 'Submit Registration'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
