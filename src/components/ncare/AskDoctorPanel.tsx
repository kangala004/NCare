import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MapPin,
  PhoneCall,
  ShieldAlert,
  Star,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import type { Batch, ConsultationCase, ConsultationMessage, Language } from '../../types';
import {
  completeAndRateBooking,
  compressCaseImage,
  createPaidDoctorBooking,
  formatCaseStatusLabel,
  formatReplyTimeLabel,
  getEffectiveCaseStatus,
  hasEmergencySymptoms,
  isCaseOverdueForRefund,
  markBookingRefundPending,
  markNotificationRead,
  payDoctorFeeWithRazorpay,
  subscribeApprovedDoctors,
  subscribeDoctorRatings,
  subscribeFarmerDoctorBookings,
  subscribeMyNotifications,
  type AppNotificationItem,
  type DoctorBookingCase,
  type VetDoctorProfile,
} from '../../utils/doctorBookingSync';
import { DoctorMyCasesPanel } from './DoctorMyCasesPanel';
import { DoctorRegistrationModal } from './DoctorRegistrationModal';

interface AskDoctorPanelProps {
  language: Language;
  batches: Batch[];
  consultations: ConsultationCase[];
  nearbyVets?: Array<{
    id: string;
    name: string;
    address: string;
    phone?: string;
    distanceKm: number;
  }>;
  currentUid?: string;
  farmerName?: string;
  farmerMobile?: string;
  farmerArea?: string;
  initialSubTab?: 'book' | 'consultations' | 'doctor';
  onRequireLogin?: () => void;
  onCreateConsultation?: (record: ConsultationCase, initialMessage: ConsultationMessage) => void;
  onDeleteConsultation?: (id: string) => void;
}

export function AskDoctorPanel({
  language,
  batches,
  currentUid,
  farmerName = '',
  farmerMobile = '',
  farmerArea = '',
  initialSubTab = 'book',
  onRequireLogin,
}: AskDoctorPanelProps) {
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [subTab, setSubTab] = useState<'book' | 'consultations' | 'doctor'>(initialSubTab);
  const [doctors, setDoctors] = useState<VetDoctorProfile[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [ratingsMap, setRatingsMap] = useState<Record<string, { avg: number; count: number }>>({});
  const [myBookings, setMyBookings] = useState<DoctorBookingCase[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [searchArea, setSearchArea] = useState('');

  // Case draft state
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [batchId, setBatchId] = useState<string>(batches[0]?.id || '');
  const [symptoms, setSymptoms] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [farmerContactDraft, setFarmerContactDraft] = useState(farmerMobile || '');
  const [farmerAreaDraft, setFarmerAreaDraft] = useState(farmerArea || '');
  const [formErr, setFormErr] = useState('');

  // Booking Summary & Payment state
  const [showSummary, setShowSummary] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentErr, setPaymentErr] = useState('');
  const [successBookingCode, setSuccessBookingCode] = useState<string>('');

  // Rating modal state
  const [ratingTarget, setRatingTarget] = useState<DoctorBookingCase | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingBusy, setRatingBusy] = useState(false);

  // Doctor registration modal shortcut
  const [showRegModal, setShowRegModal] = useState(false);
  const [toast, setToast] = useState('');

  // Keep synced when props change
  useEffect(() => {
    if (farmerMobile) setFarmerContactDraft(farmerMobile);
  }, [farmerMobile]);
  useEffect(() => {
    if (farmerArea) setFarmerAreaDraft(farmerArea);
  }, [farmerArea]);

  // Subscribe ONLY to real Admin-approved doctors from Firestore
  useEffect(() => {
    setDoctorsLoading(true);
    const unsubDocs = subscribeApprovedDoctors(
      (list) => {
        setDoctors(list);
        setDoctorsLoading(false);
      },
      () => {
        setDoctors([]);
        setDoctorsLoading(false);
      }
    );
    const unsubRatings = subscribeDoctorRatings((map) => setRatingsMap(map));
    return () => {
      unsubDocs();
      unsubRatings();
    };
  }, []);

  // Subscribe farmer bookings & notifications
  useEffect(() => {
    if (!currentUid) {
      setMyBookings([]);
      setNotifications([]);
      return;
    }
    const unsubBookings = subscribeFarmerDoctorBookings(currentUid, (list) => {
      setMyBookings(list);
      // Auto-transition overdue cases to Refund Pending in Firestore
      list.forEach((b) => {
        if (isCaseOverdueForRefund(b)) {
          void markBookingRefundPending(b.id).catch(() => {
            // Firestore rule guard ensures only truly overdue cases transition
          });
        }
      });
    });
    const unsubNotifs = subscribeMyNotifications(currentUid, (items) => {
      setNotifications(items);
    });
    return () => {
      unsubBookings();
      unsubNotifs();
    };
  }, [currentUid]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  const filteredDoctors = useMemo(() => {
    const q = searchArea.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.village.toLowerCase().includes(q) ||
        d.mandal.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.languages.toLowerCase().includes(q) ||
        d.qualification.toLowerCase().includes(q)
    );
  }, [doctors, searchArea]);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  const emergencyDetected = hasEmergencySymptoms(symptoms);
  const unreadNotifs = notifications.filter((n) => !n.isRead);

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = Math.max(0, 2 - photos.length);
    const loaded: string[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        loaded.push(await compressCaseImage(file, 480, 0.58));
      } catch {
        // skip invalid photo
      }
    }
    if (loaded.length > 0) {
      setPhotos((prev) => [...prev, ...loaded].slice(0, 2));
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleReviewFee = () => {
    setFormErr('');
    setPaymentErr('');

    // Guest users cannot book — send to Login screen first
    if (!currentUid) {
      onRequireLogin?.();
      return;
    }

    if (!selectedDoctor) {
      setFormErr(
        te ? 'దయచేసి ముందుగా ఆన్‌లైన్ డాక్టర్‌ను ఎంచుకోండి.' : 'Please select an online doctor first.'
      );
      return;
    }
    if (!selectedDoctor.isOnline) {
      setFormErr(
        te
          ? 'ఈ డాక్టర్ ప్రస్తుతం ఆఫ్‌లైన్‌లో ఉన్నారు. బుక్ చేయలేరు.'
          : 'This doctor is currently Offline and cannot be booked.'
      );
      return;
    }
    if (symptoms.trim().length < 5) {
      setFormErr(
        te ? 'దయచేసి లక్షణాలను స్పష్టంగా రాయండి.' : 'Please describe the symptoms briefly.'
      );
      return;
    }
    const cleanMob = (farmerContactDraft || farmerMobile || '').replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      setFormErr(
        te ? 'దయచేసి సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.' : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    setShowSummary(true);
  };

  const handlePayAndBook = async () => {
    if (!currentUid) {
      onRequireLogin?.();
      return;
    }
    if (!selectedDoctor || !selectedDoctor.isOnline || isPaying) return;

    setIsPaying(true);
    setPaymentErr('');
    const cleanMob = (farmerContactDraft || farmerMobile || '').replace(/\D/g, '').slice(-10);
    const chosenBatch = batches.find((b) => b.id === batchId);

    try {
      const payResult = await payDoctorFeeWithRazorpay({
        doctor: selectedDoctor,
        farmerName: farmerName || (te ? 'రైతు' : 'Farmer'),
        farmerMobile: cleanMob,
        te,
      });

      if (!payResult.ok) {
        if (payResult.reason === 'worker_unsupported') {
          setPaymentErr(
            te
              ? 'చెల్లింపు సర్వర్‌లో డాక్టర్ ఫీజు చెల్లింపు ఇంకా ఆన్ చేయబడలేదు. కేసు సృష్టించబడలేదు. మళ్లీ ప్రయత్నించండి.'
              : 'Payment failed, try again. Payment server needs doctor booking fee amount enabled.'
          );
        } else {
          setPaymentErr(
            te ? 'చెల్లింపు విఫలమైంది, మళ్లీ ప్రయత్నించండి.' : 'Payment failed, try again.'
          );
        }
        return;
      }

      // Payment succeeded — ONLY NOW create booking in Firestore & notify doctor
      const bookingId = await createPaidDoctorBooking({
        farmerUid: currentUid,
        farmerName: farmerName || 'Farmer',
        farmerArea: (farmerAreaDraft || farmerArea || '').trim(),
        farmerMobile: cleanMob,
        doctor: selectedDoctor,
        batchId: chosenBatch?.id,
        batchName: chosenBatch?.name,
        symptoms: symptoms.trim(),
        photos,
        paymentId: payResult.paymentId,
        orderId: payResult.orderId,
      });

      setSuccessBookingCode(bookingId.slice(-6).toUpperCase());
      setSymptoms('');
      setPhotos([]);
      setShowSummary(false);
      setPaymentErr('');
      setSubTab('consultations');
      showToast(
        te
          ? 'చెల్లింపు విజయవంతమైంది. కేసు డాక్టర్‌కు పంపబడింది.'
          : 'Payment successful. Case sent to doctor.'
      );
    } catch {
      setPaymentErr(
        te ? 'చెల్లింపు విఫలమైంది, మళ్లీ ప్రయత్నించండి.' : 'Payment failed, try again.'
      );
    } finally {
      setIsPaying(false);
    }
  };

  const handleSubmitRating = async () => {
    if (!ratingTarget || !currentUid || ratingBusy) return;
    setRatingBusy(true);
    try {
      await completeAndRateBooking({
        booking: ratingTarget,
        farmerUid: currentUid,
        stars: ratingStars,
        comment: ratingComment,
      });
      setRatingTarget(null);
      setRatingComment('');
      setRatingStars(5);
      showToast(te ? 'మీ రేటింగ్ సేవ్ చేయబడింది.' : 'Thank you for rating the doctor.');
    } catch {
      showToast(te ? 'రేటింగ్ సేవ్ చేయలేకపోయాము.' : 'Could not save rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  // Booking Summary View (NO commission shown to user — only Doctor Consultation Fee)
  if (showSummary && selectedDoctor) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          disabled={isPaying}
          onClick={() => {
            setShowSummary(false);
            setPaymentErr('');
          }}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-extrabold text-[#0B4D2E]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <section className="space-y-3 rounded-3xl border border-[#EAE0C8] bg-white p-4 shadow-xs">
          <h3 className="text-[16px] font-extrabold text-[#0B4D2E]">
            {te ? 'బుకింగ్ సారాంశం' : 'Booking Summary'}
          </h3>

          <div className="space-y-2 rounded-2xl border border-[#F0E8D4] bg-[#FFFDF0] p-3 text-xs font-semibold text-[#1A1F1C]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4B5C50]">{te ? 'డాక్టర్ పేరు' : 'Doctor Name'}</span>
              <span className="font-extrabold text-[#0B4D2E]">{selectedDoctor.name}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4B5C50]">{te ? 'కన్సల్టేషన్ ఫీజు' : 'Consultation Fee'}</span>
              <span className="inline-flex items-center font-extrabold text-[#0B4D2E] tabular-nums">
                <IndianRupee className="h-3 w-3" />
                {selectedDoctor.feeRs}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#EAE0C8] pt-2">
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'మొత్తం చెల్లించాల్సింది' : 'Total to Pay'}
              </span>
              <span className="inline-flex items-center text-[16px] font-extrabold text-[#F97316] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {selectedDoctor.feeRs}
              </span>
            </div>
            <p className="text-[10.5px] font-bold text-[#0B4D2E]">
              {te ? 'అదనపు ఛార్జీలు లేవు.' : 'No extra charges.'}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#4B5C50]">{te ? 'సమాధానం సమయం' : 'Reply Within'}</span>
              <span className="font-extrabold text-[#0B4D2E]">
                {formatReplyTimeLabel(selectedDoctor.replyTimeHours, te)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] p-2.5 text-[11px] font-semibold text-[#4B5C50]">
            <p>
              <strong>{te ? 'లక్షణాలు: ' : 'Symptoms: '}</strong>
              {symptoms.trim()}
            </p>
            <p className="mt-1">
              <strong>{te ? 'ఫోటోలు: ' : 'Photos: '}</strong>
              {photos.length}
            </p>
          </div>

          {paymentErr && (
            <div className="rounded-xl bg-[#FEF2F2] px-3 py-2.5 text-xs font-bold text-[#B91C1C]">
              {paymentErr}
            </div>
          )}

          <button
            type="button"
            disabled={isPaying}
            onClick={() => void handlePayAndBook()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-xs disabled:opacity-60"
          >
            {isPaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <IndianRupee className="h-4 w-4" />
            )}
            <span>
              {isPaying
                ? te
                  ? 'చెల్లింపు ప్రాసెస్ అవుతోంది...'
                  : 'Processing Payment...'
                : te
                  ? `చెల్లించి బుక్ చేయండి (₹${selectedDoctor.feeRs})`
                  : `Pay and Book (₹${selectedDoctor.feeRs})`}
            </span>
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      {/* Safety Notice: Clear distinction between AI suggestion and Real Doctor reply */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#EAE0C8] bg-white p-3 text-[11px] font-semibold text-[#4B5C50] shadow-xs">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0B4D2E]" />
        <p>
          {te
            ? 'AI డాక్టర్ సలహాలు ప్రాథమిక సమాచారం మాత్రమే. నిజమైన పశువైద్యుడి కేసుల్లో డాక్టర్ పేరుతో ప్రత్యక్ష సమాధానం మరియు మందుల సూచన అందుతుంది.'
            : 'AI Doctor suggestions are preliminary guidance only. Real doctor cases show the verified doctor name with direct reply and medicine advice.'}
        </p>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('book')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'book' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'డాక్టర్‌ను ఎంచుకోండి' : 'Choose Doctor'}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('consultations')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'consultations' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te
            ? `నా కేసులు${myBookings.length > 0 ? ` (${myBookings.length})` : ''}`
            : `My Consultations${myBookings.length > 0 ? ` (${myBookings.length})` : ''}`}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('doctor')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'doctor' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'డాక్టర్ విభాగం' : 'Doctor Portal'}
        </button>
      </div>

      {/* Unread User Notifications */}
      {subTab !== 'doctor' && unreadNotifs.length > 0 && (
        <section className="space-y-1.5 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#9A3412]">
            <Bell className="h-3.5 w-3.5" />
            <span>{te ? 'కొత్త నోటిఫికేషన్లు' : 'New Notifications'}</span>
          </p>
          {unreadNotifs.slice(0, 2).map((n) => (
            <div
              key={n.id}
              className="flex items-start justify-between gap-2 rounded-xl bg-white p-2 text-[11px]"
            >
              <div className="min-w-0">
                <p className="font-extrabold text-[#0B4D2E]">{te ? n.titleTe : n.titleEn}</p>
                <p className="font-semibold text-[#4B5C50]">{te ? n.bodyTe : n.bodyEn}</p>
              </div>
              <button
                type="button"
                onClick={() => void markNotificationRead(n.id)}
                className="shrink-0 rounded-lg bg-[#0B4D2E] px-2 py-1 text-[10px] font-bold text-white"
              >
                {te ? 'సరే' : 'Read'}
              </button>
            </div>
          ))}
        </section>
      )}

      {subTab === 'doctor' ? (
        <DoctorMyCasesPanel
          language={language}
          currentUid={currentUid}
          defaultMobile={farmerMobile}
          onRequireLogin={onRequireLogin}
        />
      ) : subTab === 'consultations' ? (
        <section className="space-y-2.5">
          {successBookingCode && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-xs font-extrabold text-[#0B4D2E]">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#16A34A]" />
              <span>
                {te
                  ? `కేసు #${successBookingCode} విజయవంతంగా బుక్ చేయబడింది.`
                  : `Case #${successBookingCode} booked successfully.`}
              </span>
            </div>
          )}

          {!currentUid ? (
            <div className="rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
              <p className="text-xs font-bold text-[#4B5C50]">
                {te
                  ? 'మీ కన్సల్టేషన్ కేసులు చూడటానికి లాగిన్ చేయండి.'
                  : 'Please log in to view your consultations.'}
              </p>
              <button
                type="button"
                onClick={() => onRequireLogin?.()}
                className="mt-3 min-h-[42px] rounded-xl bg-[#F97316] px-5 text-xs font-extrabold text-white"
              >
                {te ? 'లాగిన్ చేయండి' : 'Log In'}
              </button>
            </div>
          ) : myBookings.length === 0 ? (
            <div className="rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center text-xs font-bold text-[#4B5C50]">
              {te ? 'ఇంకా బుక్ చేసిన కేసులు లేవు.' : 'No consultations booked yet.'}
            </div>
          ) : (
            myBookings.map((b) => {
              const effStatus = getEffectiveCaseStatus(b);
              const isRefundPending = effStatus === 'Refund Pending';
              const canRate =
                (effStatus === 'Doctor Replied' || effStatus === 'Completed') &&
                !b.userRating;

              return (
                <article
                  key={b.id}
                  className="space-y-2.5 rounded-3xl border border-[#EAE0C8] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-extrabold text-[#F97316]">
                        #{b.bookingCode} · {b.createdAtDate}
                      </p>
                      <h4 className="truncate text-[15px] font-extrabold text-[#0B4D2E]">
                        {b.doctorName}
                      </h4>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {b.doctorQualification} · ₹{b.feeRs}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        effStatus === 'Refund Pending' || effStatus === 'Refunded'
                          ? 'bg-[#FEF2F2] text-[#B91C1C]'
                          : effStatus === 'Doctor Replied' || effStatus === 'Completed'
                            ? 'bg-[#DCFCE7] text-[#0B4D2E]'
                            : 'bg-[#FFF8E1] text-[#9A3412]'
                      }`}
                    >
                      {formatCaseStatusLabel(effStatus, te)}
                    </span>
                  </div>

                  {/* Refund Pending message */}
                  {isRefundPending && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-2.5 text-xs font-bold text-[#B91C1C]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>
                        {te
                          ? 'డాక్టర్ సమయానికి సమాధానం ఇవ్వలేదు. రీఫండ్ ప్రాసెస్ చేయబడుతుంది.'
                          : 'Doctor did not reply in time. Refund will be processed.'}
                      </p>
                    </div>
                  )}

                  {effStatus === 'Refunded' && (
                    <div className="rounded-xl bg-[#DCFCE7] p-2.5 text-xs font-bold text-[#0B4D2E]">
                      {te
                        ? `రీఫండ్ పూర్తయింది${b.refundDate ? ` (${b.refundDate})` : ''}.`
                        : `Refund completed${b.refundDate ? ` (${b.refundDate})` : ''}.`}
                    </div>
                  )}

                  <div className="rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] p-2.5 text-xs">
                    <p className="text-[10.5px] font-extrabold text-[#4B5C50]">
                      {te ? 'మీ లక్షణాలు' : 'Your Symptoms'}
                    </p>
                    <p className="mt-0.5 font-semibold text-[#1A1F1C] whitespace-pre-wrap">
                      {b.symptoms}
                    </p>
                  </div>

                  {b.photos.length > 0 && (
                    <div className="flex gap-2">
                      {b.photos.map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt={te ? `కేసు ఫోటో ${i + 1}` : `Case photo ${i + 1}`}
                          className="h-16 w-16 rounded-xl border border-[#EAE0C8] object-cover"
                        />
                      ))}
                    </div>
                  )}

                  {/* Real Doctor Reply clearly badged with Doctor Name */}
                  {b.doctorReply ? (
                    <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-xs space-y-1.5">
                      <p className="inline-flex items-center gap-1 rounded-full bg-[#0B4D2E] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        <BadgeCheck className="h-3 w-3" />
                        <span>
                          {te
                            ? `నిజమైన డాక్టర్ సమాధానం: ${b.doctorName}`
                            : `Real Doctor Reply: ${b.doctorName}`}
                        </span>
                      </p>
                      <p className="font-semibold text-[#1A1F1C] whitespace-pre-wrap">
                        {b.doctorReply}
                      </p>
                      {b.medicineSuggestion && (
                        <p className="rounded-lg bg-white px-2.5 py-1.5 font-bold text-[#0B4D2E]">
                          {te ? 'మందుల సూచన: ' : 'Medicine Suggestion: '}
                          {b.medicineSuggestion}
                        </p>
                      )}
                    </div>
                  ) : (
                    !isRefundPending &&
                    effStatus !== 'Refunded' && (
                      <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#4B5C50]">
                        <Clock className="h-3.5 w-3.5 text-[#F97316]" />
                        <span>
                          {te
                            ? `సమాధానం గడువు: ${formatReplyTimeLabel(b.replyTimeHours, te)}`
                            : `Expected reply within ${formatReplyTimeLabel(b.replyTimeHours, te)}`}
                        </span>
                      </p>
                    )
                  )}

                  {/* Rating display or Rate button */}
                  {b.userRating ? (
                    <div className="flex items-center gap-1 text-xs font-extrabold text-[#F97316]">
                      <Star className="h-4 w-4 fill-[#F97316]" />
                      <span>
                        {te ? `మీ రేటింగ్: ${b.userRating}/5` : `Your Rating: ${b.userRating}/5`}
                      </span>
                    </div>
                  ) : (
                    canRate && (
                      <button
                        type="button"
                        onClick={() => {
                          setRatingTarget(b);
                          setRatingStars(5);
                          setRatingComment('');
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0B4D2E] px-4 text-xs font-extrabold text-white"
                      >
                        <Star className="h-3.5 w-3.5" />
                        <span>
                          {te ? 'పూర్తి చేసి డాక్టర్‌కు రేటింగ్ ఇవ్వండి' : 'Complete & Rate Doctor'}
                        </span>
                      </button>
                    )
                  )}
                </article>
              );
            })
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {/* Search + Register as Doctor CTA */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={searchArea}
              onChange={(e) => setSearchArea(e.target.value)}
              placeholder={
                te ? 'ప్రాంతం / జిల్లా / డాక్టర్ పేరు వెతకండి' : 'Search doctor, village, or district'
              }
              className="min-h-[42px] flex-1 rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  onRequireLogin?.();
                  return;
                }
                setShowRegModal(true);
              }}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-[#0B4D2E]/25 bg-white px-3 text-[11px] font-extrabold text-[#0B4D2E]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#F97316]" />
              <span>{te ? 'డాక్టర్ నమోదు' : 'Register'}</span>
            </button>
          </div>

          {/* Choose a Doctor — ONLY Admin-Approved Real Doctors */}
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#0B4D2E]">
              <Stethoscope className="h-4.5 w-4.5 text-[#0B4D2E]" />
              <span>{te ? 'డాక్టర్‌ను ఎంచుకోండి' : 'Choose a Doctor'}</span>
            </h2>

            {doctorsLoading ? (
              <div className="rounded-3xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
                <Loader2 className="mx-auto mb-1.5 h-5 w-5 animate-spin text-[#F97316]" />
                <span>{te ? 'డాక్టర్లను లోడ్ చేస్తున్నాం...' : 'Loading doctors...'}</span>
              </div>
            ) : filteredDoctors.length === 0 ? (
              <div className="rounded-3xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
                <Stethoscope className="mx-auto h-9 w-9 text-[#0B4D2E]/40" />
                <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
                  {te
                    ? 'మీ ప్రాంతంలో ఇంకా డాక్టర్ అందుబాటులో లేరు.'
                    : 'No doctor available in your area yet.'}
                </p>
                <a
                  href="tel:1962"
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B4D2E] px-4 text-xs font-extrabold text-white"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{te ? '1962 ఉచిత హెల్ప్‌లైన్‌కు కాల్ చేయండి' : 'Call 1962 Free Helpline'}</span>
                </a>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredDoctors.map((docItem) => {
                  const selected = docItem.id === selectedDoctorId;
                  const ratingData = ratingsMap[docItem.id];
                  const avgRating = ratingData ? ratingData.avg : docItem.ratingAvg;
                  const ratingCount = ratingData ? ratingData.count : docItem.ratingCount;

                  return (
                    <button
                      key={docItem.id}
                      type="button"
                      disabled={!docItem.isOnline}
                      onClick={() => {
                        setSelectedDoctorId(docItem.id);
                        setFormErr('');
                        setShowSummary(false);
                      }}
                      className={`w-full rounded-3xl border bg-white p-3.5 text-left shadow-xs transition-colors ${
                        !docItem.isOnline
                          ? 'border-[#EAE0C8] opacity-65'
                          : selected
                            ? 'border-2 border-[#0B4D2E]'
                            : 'border-[#EAE0C8]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {docItem.photo ? (
                          <img
                            src={docItem.photo}
                            alt={docItem.name}
                            className="h-14 w-14 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0B4D2E]/10 text-[#0B4D2E]">
                            <Stethoscope className="h-6 w-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-[14.5px] font-extrabold text-[#0B4D2E]">
                              {docItem.name}
                            </p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                docItem.isOnline
                                  ? 'bg-[#DCFCE7] text-[#0B4D2E]'
                                  : 'bg-[#E5E7EB] text-[#4B5563]'
                              }`}
                            >
                              {docItem.isOnline
                                ? te
                                  ? 'ఆన్‌లైన్'
                                  : 'Online'
                                : te
                                  ? 'ఆఫ్‌లైన్'
                                  : 'Offline'}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-[#4B5C50]">
                            {docItem.qualification} · {docItem.experienceYears}{' '}
                            {te ? 'సంవత్సరాల అనుభవం' : 'yrs exp'}
                          </p>
                          <p className="text-[11px] font-semibold text-[#4B5C50]">
                            {te ? 'భాషలు: ' : 'Languages: '}
                            {docItem.languages}
                          </p>
                          <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-[#4B5C50]">
                            <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                            <span>
                              {docItem.village}, {docItem.mandal}, {docItem.district}
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center rounded-lg bg-[#FFF8E1] px-2 py-0.5 text-xs font-extrabold text-[#F97316] tabular-nums">
                                <IndianRupee className="h-3 w-3" />
                                {docItem.feeRs}
                              </span>
                              <span className="text-[10.5px] font-bold text-[#0B4D2E]">
                                {formatReplyTimeLabel(docItem.replyTimeHours, te)}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#0B4D2E]">
                              <Star className="h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                              {ratingCount > 0 ? `${avgRating} (${ratingCount})` : te ? 'కొత్తవారు' : 'New'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Send a Case form (shown when real doctors exist) */}
          {doctors.length > 0 && (
            <section className="space-y-3 rounded-3xl border border-[#EAE0C8] bg-white p-4 shadow-xs">
              <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
                {te ? 'కేసు పంపండి' : 'Send a Case'}
              </h3>

              {batches.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                    {te ? 'బ్యాచ్ ఎంచుకోండి' : 'Select Batch'}
                  </label>
                  <select
                    value={batchId}
                    onChange={(e) => setBatchId(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                  >
                    <option value="">{te ? 'బ్యాచ్ లేదు' : 'No specific batch'}</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={farmerContactDraft}
                  onChange={(e) => setFarmerContactDraft(e.target.value.replace(/\D/g, ''))}
                  placeholder={te ? 'మీ మొబైల్ నంబర్ *' : 'Your Mobile *'}
                  className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                />
                <input
                  type="text"
                  value={farmerAreaDraft}
                  onChange={(e) => setFarmerAreaDraft(e.target.value)}
                  placeholder={te ? 'మీ గ్రామం / జిల్లా' : 'Your Area'}
                  className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-bold text-[#0B4D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                  {te ? 'లక్షణాలు రాయండి *' : 'Describe Symptoms *'}
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder={
                    te
                      ? 'కోళ్ల లక్షణాలు, ఎన్ని రోజులుగా ఉన్నాయో రాయండి...'
                      : 'Describe symptoms and how many days...'
                  }
                  className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-3 text-xs font-semibold text-[#1A1F1C]"
                />
              </div>

              {/* Emergency symptom warning */}
              {emergencyDetected && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C]">
                  <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                  <div className="space-y-1.5">
                    <p>
                      {te
                        ? 'అత్యవసర లక్షణాలు కనిపిస్తున్నాయి. వెంటనే 1962 ఉచిత పశువైద్య హెల్ప్‌లైన్‌కు కాల్ చేయండి.'
                        : 'Emergency symptoms detected. Please call 1962 free veterinary helpline immediately.'}
                    </p>
                    <a
                      href="tel:1962"
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3 text-[11px] font-extrabold text-white"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>{te ? '1962 కు కాల్ చేయండి' : 'Call 1962 Now'}</span>
                    </a>
                  </div>
                </div>
              )}

              <div>
                <p className="mb-1.5 text-xs font-bold text-[#4B5C50]">
                  {te ? 'ఫోటోలు (గరిష్టం 2)' : 'Photos (up to 2)'}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotos}
                  className="hidden"
                />
                <div className="flex gap-2">
                  {photos.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative h-16 w-16 overflow-hidden rounded-xl border border-[#EAE0C8]"
                    >
                      <img src={src} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 2 && (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-[#F97316] bg-[#FFF8EB] text-[#F97316]"
                    >
                      <Camera className="h-4.5 w-4.5" />
                      <span className="text-[9.5px] font-extrabold">
                        {te ? 'జోడించు' : 'Add'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {formErr && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {formErr}
                </p>
              )}

              <button
                type="button"
                onClick={handleReviewFee}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-xs"
              >
                <IndianRupee className="h-4 w-4" />
                <span>
                  {selectedDoctor
                    ? te
                      ? `ఫీజు సమీక్షించి బుక్ చేయండి (₹${selectedDoctor.feeRs})`
                      : `Review Fee and Book (₹${selectedDoctor.feeRs})`
                    : te
                      ? 'ఫీజు సమీక్షించి బుక్ చేయండి'
                      : 'Review Fee and Book'}
                </span>
              </button>
            </section>
          )}
        </div>
      )}

      {/* Rating Modal */}
      {ratingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setRatingTarget(null)}
        >
          <div
            className="w-full max-w-[360px] space-y-3 rounded-3xl bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-[#0B4D2E]">
              {te ? 'డాక్టర్‌కు రేటింగ్ ఇవ్వండి' : 'Rate Doctor'}
            </h3>
            <p className="text-xs font-semibold text-[#4B5C50]">{ratingTarget.doctorName}</p>
            <div className="flex justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingStars(star)}
                  className="p-1"
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= ratingStars
                        ? 'fill-[#F97316] text-[#F97316]'
                        : 'text-[#D1D5DB]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              maxLength={300}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder={te ? 'మీ అభిప్రాయం (ఐచ్ఛికం)' : 'Comment (optional)'}
              className="w-full rounded-xl border border-[#EAE0C8] bg-white p-2.5 text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-white text-xs font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={ratingBusy}
                onClick={() => void handleSubmitRating()}
                className="min-h-[42px] rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white disabled:opacity-60"
              >
                {te ? 'సమర్పించండి' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRegModal && currentUid && (
        <DoctorRegistrationModal
          language={language}
          ownerUid={currentUid}
          defaultMobile={farmerMobile}
          onClose={() => setShowRegModal(false)}
          onSaved={() => {
            setShowRegModal(false);
            setSubTab('doctor');
            showToast(
              te
                ? 'నమోదు సమర్పించబడింది. అడ్మిన్ ఆమోదం కోసం వేచి ఉంది.'
                : 'Registration submitted. Pending Admin approval.'
            );
          }}
        />
      )}
    </div>
  );
}
