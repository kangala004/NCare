import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  doctorSubmitReply,
  formatCaseStatusLabel,
  formatPayoutStatusLabel,
  formatReplyTimeLabel,
  getEffectiveCaseStatus,
  markNotificationRead,
  subscribeDoctorAssignedCases,
  subscribeMyDoctorProfile,
  subscribeMyNotifications,
  toggleDoctorOnlineStatus,
  type AppNotificationItem,
  type DoctorBookingCase,
  type VetDoctorProfile,
} from '../../utils/doctorBookingSync';
import { DoctorRegistrationModal } from './DoctorRegistrationModal';

interface DoctorMyCasesPanelProps {
  language: Language;
  currentUid?: string;
  defaultMobile?: string;
  onRequireLogin?: () => void;
}

export function DoctorMyCasesPanel({
  language,
  currentUid,
  defaultMobile = '',
  onRequireLogin,
}: DoctorMyCasesPanelProps) {
  const te = language === 'te';
  const [doctorProfile, setDoctorProfile] = useState<VetDoctorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [cases, setCases] = useState<DoctorBookingCase[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [showRegModal, setShowRegModal] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [medicineDrafts, setMedicineDrafts] = useState<Record<string, string>>({});
  const [sendingCaseId, setSendingCaseId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!currentUid) {
      setDoctorProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    const unsubProfile = subscribeMyDoctorProfile(
      currentUid,
      (profile) => {
        setDoctorProfile(profile);
        setProfileLoading(false);
      },
      () => setProfileLoading(false)
    );
    const unsubCases = subscribeDoctorAssignedCases(currentUid, (list) => {
      setCases(list);
    });
    const unsubNotifs = subscribeMyNotifications(currentUid, (items) => {
      setNotifications(items);
    });
    return () => {
      unsubProfile();
      unsubCases();
      unsubNotifs();
    };
  }, [currentUid]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const stats = useMemo(() => {
    let totalEarnings = 0;
    let pendingPayout = 0;
    let completedCases = 0;
    cases.forEach((c) => {
      const eff = getEffectiveCaseStatus(c);
      if (eff !== 'Refund Pending' && eff !== 'Refunded') {
        totalEarnings += c.doctorAmountRs;
        if (c.payoutStatus === 'Payout Pending') {
          pendingPayout += c.doctorAmountRs;
        }
      }
      if (eff === 'Doctor Replied' || eff === 'Completed') {
        completedCases += 1;
      }
    });
    return { totalEarnings, pendingPayout, completedCases };
  }, [cases]);

  const unreadNotifs = notifications.filter((n) => !n.isRead);

  if (!currentUid) {
    return (
      <div className="rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <Stethoscope className="mx-auto h-10 w-10 text-[#0B4D2E]" />
        <h3 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
          {te ? 'డాక్టర్ లాగిన్' : 'Doctor Login'}
        </h3>
        <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'మీ కేసులు చూడటానికి లేదా డాక్టర్‌గా నమోదు చేసుకోవడానికి లాగిన్ చేయండి.'
            : 'Please log in to view your cases or register as a doctor.'}
        </p>
        <button
          type="button"
          onClick={() => onRequireLogin?.()}
          className="mt-4 min-h-[44px] w-full rounded-xl bg-[#F97316] text-sm font-extrabold text-white"
        >
          {te ? 'లాగిన్ చేయండి' : 'Log In'}
        </button>
      </div>
    );
  }

  if (profileLoading) {
    return (
      <div className="rounded-3xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
        <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#F97316]" />
        <span>{te ? 'డాక్టర్ వివరాలు లోడ్ అవుతున్నాయి...' : 'Loading doctor profile...'}</span>
      </div>
    );
  }

  if (!doctorProfile) {
    return (
      <div className="space-y-3">
        <div className="rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
          <Stethoscope className="mx-auto h-10 w-10 text-[#0B4D2E]" />
          <h3 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
            {te ? 'పశువైద్యుడిగా నమోదు చేసుకోండి' : 'Register as a Vet Doctor'}
          </h3>
          <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'నమోదు పూర్తయి అడ్మిన్ ఆమోదించిన తర్వాతే రైతులకు మీ ప్రొఫైల్ కనిపిస్తుంది.'
              : 'Your profile will appear to farmers only after Admin approval.'}
          </p>
          <button
            type="button"
            onClick={() => setShowRegModal(true)}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-[#F97316] text-sm font-extrabold text-white"
          >
            {te ? 'డాక్టర్‌గా నమోదు చేయండి' : 'Register as Doctor'}
          </button>
        </div>

        {showRegModal && (
          <DoctorRegistrationModal
            language={language}
            ownerUid={currentUid}
            defaultMobile={defaultMobile}
            onClose={() => setShowRegModal(false)}
            onSaved={() => {
              setShowRegModal(false);
              showToast(
                te
                  ? 'నమోదు పంపబడింది. అడ్మిన్ ఆమోదం కోసం వేచి ఉంది.'
                  : 'Registration submitted. Pending Admin approval.'
              );
            }}
          />
        )}
      </div>
    );
  }

  const handleToggleOnline = async () => {
    setTogglingStatus(true);
    try {
      await toggleDoctorOnlineStatus(doctorProfile.id, !doctorProfile.isOnline);
      showToast(
        !doctorProfile.isOnline
          ? te
            ? 'మీరు ఇప్పుడు ఆన్‌లైన్‌లో ఉన్నారు.'
            : 'You are now Online.'
          : te
            ? 'మీరు ఇప్పుడు ఆఫ్‌లైన్‌లో ఉన్నారు.'
            : 'You are now Offline.'
      );
    } catch {
      showToast(te ? 'స్థితిని మార్చలేకపోయాము.' : 'Could not update status.');
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleSendReply = async (booking: DoctorBookingCase) => {
    const replyText = (replyDrafts[booking.id] || '').trim();
    const medText = (medicineDrafts[booking.id] || '').trim();
    if (replyText.length < 3) {
      showToast(te ? 'దయచేసి సమాధానం రాయండి.' : 'Please enter your reply.');
      return;
    }
    setSendingCaseId(booking.id);
    try {
      await doctorSubmitReply({
        booking,
        doctorUid: currentUid,
        replyText,
        medicineSuggestion: medText,
      });
      setReplyDrafts((prev) => ({ ...prev, [booking.id]: '' }));
      setMedicineDrafts((prev) => ({ ...prev, [booking.id]: '' }));
      showToast(
        te ? 'సమాధానం రైతుకు పంపబడింది.' : 'Reply sent to the farmer.'
      );
    } catch {
      showToast(te ? 'సమాధానం పంపలేకపోయాము.' : 'Could not send reply.');
    } finally {
      setSendingCaseId(null);
    }
  };

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      {/* Doctor Profile Header & Online/Offline Toggle */}
      <section className="rounded-3xl border border-[#EAE0C8] bg-white p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            {doctorProfile.photo ? (
              <img
                src={doctorProfile.photo}
                alt={doctorProfile.name}
                className="h-14 w-14 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0B4D2E]/10 text-[#0B4D2E]">
                <Stethoscope className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-extrabold text-[#0B4D2E]">
                {doctorProfile.name}
              </h3>
              <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                {doctorProfile.qualification} · ₹{doctorProfile.feeRs}
              </p>
              <p className="text-[10.5px] font-bold text-[#F97316]">
                {formatReplyTimeLabel(doctorProfile.replyTimeHours, te)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRegModal(true)}
            aria-label={te ? 'సవరించు' : 'Edit'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] text-[#0B4D2E]"
          >
            <Edit3 className="h-4 w-4" />
          </button>
        </div>

        {/* Approval Status */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0E8D4] pt-2.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold">
            {doctorProfile.status === 'APPROVED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[#0B4D2E]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                {te ? 'ఆమోదించబడింది' : 'Approved'}
              </span>
            ) : doctorProfile.status === 'REJECTED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[#B91C1C]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {te ? 'తిరస్కరించబడింది' : 'Rejected'}
              </span>
            ) : doctorProfile.status === 'SUSPENDED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[#B91C1C]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {te ? 'నిలిపివేయబడింది' : 'Suspended'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF8E1] px-2.5 py-1 text-[#9A3412]">
                <Clock className="h-3.5 w-3.5" />
                {te ? 'అడ్మిన్ ఆమోదం పెండింగ్' : 'Pending Admin Approval'}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={togglingStatus}
            onClick={() => void handleToggleOnline()}
            className={`min-h-[34px] rounded-xl px-3 text-[11px] font-extrabold text-white ${
              doctorProfile.isOnline ? 'bg-[#0B4D2E]' : 'bg-[#6B7280]'
            }`}
          >
            {doctorProfile.isOnline
              ? te
                ? 'ఆన్‌లైన్ (ఆఫ్‌లైన్ చేయండి)'
                : 'Online (Switch Offline)'
              : te
                ? 'ఆఫ్‌లైన్ (ఆన్‌లైన్ చేయండి)'
                : 'Offline (Switch Online)'}
          </button>
        </div>

        {doctorProfile.rejectionReason && doctorProfile.status === 'REJECTED' && (
          <p className="mt-2 rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11px] font-bold text-[#B91C1C]">
            {te ? 'కారణం: ' : 'Reason: '}
            {doctorProfile.rejectionReason}
          </p>
        )}
      </section>

      {/* Doctor Earnings Dashboard (90% after 10% platform commission) */}
      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 text-center shadow-xs">
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'మొత్తం ఆదాయం' : 'Total Earnings'}
          </p>
          <p className="mt-1 inline-flex items-center text-[15px] font-extrabold text-[#0B4D2E] tabular-nums">
            <IndianRupee className="h-3.5 w-3.5" />
            {stats.totalEarnings}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 text-center shadow-xs">
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'పెండింగ్ పేఅవుట్' : 'Pending Payout'}
          </p>
          <p className="mt-1 inline-flex items-center text-[15px] font-extrabold text-[#F97316] tabular-nums">
            <IndianRupee className="h-3.5 w-3.5" />
            {stats.pendingPayout}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 text-center shadow-xs">
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'పూర్తైన కేసులు' : 'Completed Cases'}
          </p>
          <p className="mt-1 text-[15px] font-extrabold text-[#0B4D2E] tabular-nums">
            {stats.completedCases}
          </p>
        </div>
      </section>

      {/* Doctor Notifications */}
      {unreadNotifs.length > 0 && (
        <section className="rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#9A3412]">
            <Bell className="h-3.5 w-3.5" />
            <span>{te ? 'కొత్త నోటిఫికేషన్లు' : 'New Notifications'}</span>
          </p>
          {unreadNotifs.slice(0, 3).map((n) => (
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
                {te ? 'చదివాను' : 'Read'}
              </button>
            </div>
          ))}
        </section>
      )}

      {/* My Cases List */}
      <section className="space-y-2.5">
        <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
          {te ? 'నా కేసులు' : 'My Cases'}
        </h3>

        {cases.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-5 text-center text-xs font-bold text-[#4B5C50]">
            {te ? 'ఇంకా చెల్లించిన కేసులు లేవు.' : 'No paid cases received yet.'}
          </div>
        ) : (
          cases.map((c) => {
            const effStatus = getEffectiveCaseStatus(c);
            const canReply =
              effStatus === 'Payment Done' ||
              effStatus === 'Waiting for Doctor' ||
              effStatus === 'Doctor Replied';
            const isPaid = c.paymentStatus === 'paid' && Boolean(c.paymentId);
            return (
              <article
                key={c.id}
                className="space-y-2.5 rounded-3xl border border-[#EAE0C8] bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-extrabold text-[#F97316]">
                      #{c.bookingCode} · {c.createdAtDate}
                    </p>
                    <h4 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
                      {c.farmerName}
                    </h4>
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-[#4B5C50]">
                      <MapPin className="h-3 w-3 text-[#F97316]" />
                      <span>{c.farmerArea || (te ? 'ప్రాంతం నమోదు కాలేదు' : 'Area not specified')}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        effStatus === 'Refund Pending' || effStatus === 'Refunded'
                          ? 'bg-[#FEF2F2] text-[#B91C1C]'
                          : effStatus === 'Doctor Replied' || effStatus === 'Completed'
                            ? 'bg-[#DCFCE7] text-[#0B4D2E]'
                            : 'bg-[#FFF8E1] text-[#9A3412]'
                      }`}
                    >
                      {formatCaseStatusLabel(effStatus, te)}
                    </span>
                    <p className="mt-1 text-[10.5px] font-extrabold text-[#0B4D2E] tabular-nums">
                      {te ? 'మీ ఆదాయం: ' : 'Your Earning: '}₹{c.doctorAmountRs}
                    </p>
                    <p className="text-[9.5px] font-bold text-[#4B5C50]">
                      {formatPayoutStatusLabel(c.payoutStatus, te)}
                      {c.payoutDate ? ` (${c.payoutDate})` : ''}
                    </p>
                  </div>
                </div>

                {/* User mobile strictly visible ONLY after payment succeeds */}
                {isPaid && c.farmerMobile && (
                  <a
                    href={`tel:${c.farmerMobile}`}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 text-[11px] font-extrabold text-[#0B4D2E]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{c.farmerMobile}</span>
                  </a>
                )}

                {c.batchName && (
                  <p className="text-[11px] font-bold text-[#0B4D2E]">
                    {te ? 'బ్యాచ్: ' : 'Batch: '}
                    {c.batchName}
                  </p>
                )}

                <div className="rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] p-2.5">
                  <p className="text-[10.5px] font-extrabold text-[#4B5C50]">
                    {te ? 'లక్షణాలు' : 'Symptoms'}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#1A1F1C] whitespace-pre-wrap">
                    {c.symptoms}
                  </p>
                </div>

                {c.photos.length > 0 && (
                  <div className="flex gap-2">
                    {c.photos.map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        alt={te ? `కేసు ఫోటో ${i + 1}` : `Case photo ${i + 1}`}
                        className="h-20 w-20 rounded-xl border border-[#EAE0C8] object-cover"
                      />
                    ))}
                  </div>
                )}

                {c.doctorReply && (
                  <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-2.5 text-xs">
                    <p className="flex items-center gap-1 font-extrabold text-[#0B4D2E]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                      <span>{te ? 'పంపిన సమాధానం' : 'Sent Reply'}</span>
                    </p>
                    <p className="mt-1 font-semibold text-[#1A1F1C] whitespace-pre-wrap">
                      {c.doctorReply}
                    </p>
                    {c.medicineSuggestion && (
                      <p className="mt-1.5 text-[11px] font-bold text-[#0B4D2E]">
                        {te ? 'మందుల సూచన: ' : 'Medicine Suggestion: '}
                        {c.medicineSuggestion}
                      </p>
                    )}
                  </div>
                )}

                {canReply && (
                  <div className="space-y-2 border-t border-[#F0E8D4] pt-2.5">
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={replyDrafts[c.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      placeholder={
                        te
                          ? 'డాక్టర్ సమాధానం మరియు సలహా రాయండి...'
                          : 'Write your medical advice and reply...'
                      }
                      className="w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-2.5 text-xs font-semibold text-[#1A1F1C]"
                    />
                    <input
                      type="text"
                      maxLength={800}
                      value={medicineDrafts[c.id] ?? ''}
                      onChange={(e) =>
                        setMedicineDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      placeholder={
                        te ? 'మందుల సూచన (ఐచ్ఛికం)' : 'Medicine suggestion (optional)'
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-semibold text-[#1A1F1C]"
                    />
                    <button
                      type="button"
                      disabled={sendingCaseId === c.id}
                      onClick={() => void handleSendReply(c)}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-xs font-extrabold text-white disabled:opacity-60"
                    >
                      {sendingCaseId === c.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>{te ? 'సమాధానం పంపండి' : 'Send Reply'}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {showRegModal && (
        <DoctorRegistrationModal
          language={language}
          ownerUid={currentUid}
          existingProfile={doctorProfile}
          defaultMobile={defaultMobile}
          onClose={() => setShowRegModal(false)}
          onSaved={() => {
            setShowRegModal(false);
            showToast(te ? 'ప్రొఫైల్ అప్‌డేట్ అయింది.' : 'Profile updated.');
          }}
        />
      )}
    </div>
  );
}
