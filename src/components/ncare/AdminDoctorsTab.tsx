import { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type { Language } from '../../types';
import {
  adminMarkPayoutDone,
  adminMarkRefundDone,
  adminSetDoctorApproval,
  formatCaseStatusLabel,
  formatPayoutStatusLabel,
  formatReplyTimeLabel,
  getEffectiveCaseStatus,
  subscribeAllDoctorBookingsForAdmin,
  subscribeAllDoctorsForAdmin,
  type DoctorApprovalStatus,
  type DoctorBookingCase,
  type VetDoctorProfile,
} from '../../utils/doctorBookingSync';

interface AdminDoctorsTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminDoctorsTab({ language }: AdminDoctorsTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [subTab, setSubTab] = useState<'doctors' | 'bookings' | 'refunds'>('doctors');
  const [statusFilter, setStatusFilter] = useState<DoctorApprovalStatus>('PENDING_APPROVAL');
  const [doctors, setDoctors] = useState<VetDoctorProfile[]>([]);
  const [bookings, setBookings] = useState<DoctorBookingCase[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VetDoctorProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setFbUser(u));
    return () => unsub();
  }, []);

  const isFirebaseAdmin =
    Boolean(fbUser) &&
    fbUser?.emailVerified === true &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setDoctors([]);
      setBookings([]);
      return;
    }
    setLoading(true);
    const unsubDocs = subscribeAllDoctorsForAdmin(
      (list) => {
        setDoctors(list);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te ? 'డాక్టర్ వివరాలు లోడ్ చేయడంలో అనుమతి లోపం.' : 'Permission denied loading doctors.'
        );
      }
    );
    const unsubBookings = subscribeAllDoctorBookingsForAdmin((list) => {
      setBookings(list);
    });
    return () => {
      unsubDocs();
      unsubBookings();
    };
  }, [isFirebaseAdmin, te]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const handleAdminSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : te ? 'లాగిన్ రద్దు అయింది.' : 'Sign-in cancelled.');
    }
  };

  if (!isFirebaseAdmin || !fbUser) {
    return (
      <div className="mx-auto mt-4 max-w-[380px] rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#0B4D2E]" />
        <h2 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
          {te ? 'డాక్టర్ల అడ్మిన్ లాగిన్' : 'Doctors Admin Sign-In'}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'డాక్టర్లను ఆమోదించడానికి, కమిషన్ మరియు రీఫండ్లను నిర్వహించడానికి ధృవీకరించిన అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి.'
            : 'Sign in with the verified admin account to approve doctors, track commission, payouts, and refunds.'}
        </p>
        {authError && (
          <p className="mt-2 rounded-xl bg-[#FEF2F2] p-2 text-[11px] font-bold text-[#B91C1C]">
            {authError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleAdminSignIn()}
          className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
        >
          {te ? 'అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి' : 'Sign In as Admin'}
        </button>
      </div>
    );
  }

  const handleDoctorAction = async (
    docItem: VetDoctorProfile,
    status: DoctorApprovalStatus,
    reason = ''
  ) => {
    setBusyId(docItem.id);
    try {
      await adminSetDoctorApproval(fbUser.uid, docItem, status, reason);
      showToast(
        te ? `${docItem.name} స్థితి అప్‌డేట్ అయింది.` : `${docItem.name} updated.`
      );
      setRejectTarget(null);
      setRejectReason('');
    } catch {
      showToast(te ? 'చర్య విఫలమైంది.' : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePayoutDone = async (b: DoctorBookingCase) => {
    setBusyId(b.id);
    try {
      await adminMarkPayoutDone(fbUser.uid, b);
      showToast(te ? 'పేఅవుట్ పూర్తయిందిగా గుర్తించబడింది.' : 'Payout marked Done.');
    } catch {
      showToast(te ? 'పేఅవుట్ అప్‌డేట్ విఫలమైంది.' : 'Could not mark payout done.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefundDone = async (b: DoctorBookingCase) => {
    setBusyId(b.id);
    try {
      await adminMarkRefundDone(fbUser.uid, b);
      showToast(te ? 'రీఫండ్ పూర్తయిందిగా గుర్తించబడింది.' : 'Refund marked Done.');
    } catch {
      showToast(te ? 'రీఫండ్ అప్‌డేట్ విఫలమైంది.' : 'Could not mark refund done.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleDoctors = doctors.filter((d) => d.status === statusFilter);
  const refundCases = bookings.filter((b) => {
    const eff = getEffectiveCaseStatus(b);
    return eff === 'Refund Pending' || eff === 'Refunded';
  });
  const displayedBookings = subTab === 'refunds' ? refundCases : bookings;

  const docCounts: Record<DoctorApprovalStatus, number> = {
    PENDING_APPROVAL: doctors.filter((d) => d.status === 'PENDING_APPROVAL').length,
    APPROVED: doctors.filter((d) => d.status === 'APPROVED').length,
    REJECTED: doctors.filter((d) => d.status === 'REJECTED').length,
    SUSPENDED: doctors.filter((d) => d.status === 'SUSPENDED').length,
  };

  const bookingTotals = bookings.reduce(
    (acc, b) => {
      const eff = getEffectiveCaseStatus(b);
      if (eff === 'Refund Pending') {
        acc.refundPendingAmount += b.feeRs || 0;
        acc.refundPendingCount += 1;
      } else if (eff === 'Refunded') {
        acc.refundedAmount += b.feeRs || 0;
      } else {
        acc.totalFees += b.feeRs || 0;
        acc.totalCommission += b.commissionRs || 0;
        if (b.payoutStatus === 'Payout Pending') {
          acc.pendingPayout += b.doctorAmountRs || 0;
        }
      }
      return acc;
    },
    {
      totalFees: 0,
      totalCommission: 0,
      pendingPayout: 0,
      refundPendingAmount: 0,
      refundPendingCount: 0,
      refundedAmount: 0,
    }
  );

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('doctors')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'doctors' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te ? `డాక్టర్లు (${doctors.length})` : `Doctors (${doctors.length})`}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bookings')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'bookings' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te ? `బుకింగ్స్ (${bookings.length})` : `Bookings (${bookings.length})`}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('refunds')}
          className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
            subTab === 'refunds' ? 'bg-[#DC2626] text-white' : 'text-[#4B5C50]'
          }`}
        >
          {te ? `రీఫండ్స్ (${refundCases.length})` : `Refunds (${refundCases.length})`}
        </button>
      </div>

      {subTab === 'doctors' ? (
        <>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'PENDING_APPROVAL', label: te ? 'పెండింగ్' : 'Pending' },
                { id: 'APPROVED', label: te ? 'ఆమోదం' : 'Approved' },
                { id: 'REJECTED', label: te ? 'తిరస్కరణ' : 'Rejected' },
                { id: 'SUSPENDED', label: te ? 'నిలిపివేత' : 'Suspended' },
              ] as Array<{ id: DoctorApprovalStatus; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusFilter(t.id)}
                className={`rounded-xl px-1 py-2 text-center text-[10px] font-extrabold ${
                  statusFilter === t.id
                    ? 'bg-[#0B4D2E] text-white'
                    : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                }`}
              >
                <div>{t.label}</div>
                <div className="mt-0.5 text-sm tabular-nums">{docCounts[t.id]}</div>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
              <Loader2 className="mx-auto mb-1.5 h-5 w-5 animate-spin text-[#F97316]" />
              <span>{te ? 'లోడ్ అవుతోంది...' : 'Loading doctors...'}</span>
            </div>
          ) : visibleDoctors.length === 0 ? (
            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#4B5C50]">
              {te ? 'ఈ విభాగంలో డాక్టర్లు లేరు.' : 'No doctors in this tab.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleDoctors.map((d) => (
                <article
                  key={d.id}
                  className="space-y-2.5 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    {d.photo ? (
                      <img
                        src={d.photo}
                        alt={d.name}
                        className="h-14 w-14 shrink-0 rounded-xl border border-[#EAE0C8] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E]/10 text-[#0B4D2E]">
                        <Stethoscope className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h3 className="truncate text-[14.5px] font-extrabold text-[#0B4D2E]">
                        {d.name}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {d.qualification} · {te ? 'రిజి:' : 'Reg:'} {d.regNumber}
                      </p>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {d.experienceYears} {te ? 'సంవత్సరాల అనుభవం' : 'yrs exp'} · {d.languages}
                      </p>
                      <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-[#4B5C50]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                        <span>
                          {d.clinicName}, {d.village}, {d.mandal}, {d.district}
                        </span>
                      </p>
                      <p className="text-[11.5px] font-extrabold text-[#F97316]">
                        ₹{d.feeRs} · {formatReplyTimeLabel(d.replyTimeHours, te)} ·{' '}
                        {d.isOnline ? (te ? 'ఆన్‌లైన్' : 'Online') : te ? 'ఆఫ్‌లైన్' : 'Offline'}
                      </p>
                    </div>
                  </div>

                  {d.rejectionReason && d.status === 'REJECTED' && (
                    <p className="rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#B91C1C]">
                      {te ? 'కారణం: ' : 'Reason: '}
                      {d.rejectionReason}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0B4D2E]">
                    <a
                      href={`tel:${d.mobile}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{d.mobile}</span>
                    </a>
                    <span className="text-[#4B5C50]">
                      {te ? 'వాట్సాప్: ' : 'WhatsApp: '}
                      {d.whatsapp}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 border-t border-[#F2E9D2] pt-2">
                    <button
                      type="button"
                      disabled={busyId === d.id || d.status === 'APPROVED'}
                      onClick={() => void handleDoctorAction(d, 'APPROVED')}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[11px] font-extrabold text-white disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{te ? 'ఆమోదం' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => {
                        setRejectTarget(d);
                        setRejectReason('');
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{te ? 'తిరస్కరణ' : 'Reject'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id || d.status === 'SUSPENDED'}
                      onClick={() => void handleDoctorAction(d, 'SUSPENDED')}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#6B7280] text-[11px] font-extrabold text-white disabled:opacity-45"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>{te ? 'నిలిపివేత' : 'Suspend'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {subTab === 'bookings' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
                <p className="text-[10.5px] font-bold text-[#4B5C50]">
                  {te ? 'మొత్తం ఫీజులు' : 'Total Fees'}
                </p>
                <p className="mt-1 inline-flex items-center text-[18px] font-extrabold leading-none text-[#0B4D2E] tabular-nums">
                  <IndianRupee className="h-4 w-4" />
                  {bookingTotals.totalFees}
                </p>
              </div>
              <div className="rounded-2xl border border-[#F97316]/30 bg-[#FFF7ED] p-3 shadow-xs">
                <p className="text-[10.5px] font-bold text-[#9A3412]">
                  {te ? 'కమిషన్ (10%)' : 'Commission (10%)'}
                </p>
                <p className="mt-1 inline-flex items-center text-[18px] font-extrabold leading-none text-[#F97316] tabular-nums">
                  <IndianRupee className="h-4 w-4" />
                  {bookingTotals.totalCommission}
                </p>
              </div>
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
                <p className="text-[10.5px] font-bold text-[#4B5C50]">
                  {te ? 'పెండింగ్ పేఅవుట్' : 'Pending Payout'}
                </p>
                <p className="mt-1 inline-flex items-center text-[18px] font-extrabold leading-none text-[#0B4D2E] tabular-nums">
                  <IndianRupee className="h-4 w-4" />
                  {bookingTotals.pendingPayout}
                </p>
              </div>
              <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 shadow-xs">
                <p className="text-[10.5px] font-bold text-[#B91C1C]">
                  {te
                    ? `రీఫండ్ పెండింగ్ (${bookingTotals.refundPendingCount})`
                    : `Refund Pending (${bookingTotals.refundPendingCount})`}
                </p>
                <p className="mt-1 inline-flex items-center text-[18px] font-extrabold leading-none text-[#DC2626] tabular-nums">
                  <IndianRupee className="h-4 w-4" />
                  {bookingTotals.refundPendingAmount}
                </p>
              </div>
            </div>
          )}

          {displayedBookings.length === 0 ? (
            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#4B5C50]">
              {te ? 'ఈ విభాగంలో బుకింగ్స్ లేవు.' : 'No bookings in this tab.'}
            </div>
          ) : (
            displayedBookings.map((b) => {
              const effStatus = getEffectiveCaseStatus(b);
              const isRefundPending = effStatus === 'Refund Pending';
              const canMarkPayout =
                effStatus !== 'Refund Pending' &&
                effStatus !== 'Refunded' &&
                b.payoutStatus === 'Payout Pending';
              return (
                <article
                  key={b.id}
                  className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] font-extrabold text-[#F97316]">
                        #{b.bookingCode} · {b.createdAtDate}
                      </p>
                      <h4 className="text-[14px] font-extrabold text-[#0B4D2E]">
                        {b.doctorName}
                      </h4>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {te ? 'రైతు: ' : 'Farmer: '}
                        {b.farmerName} ({b.farmerMobile})
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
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

                  {/* Admin-only Fee / Commission 10% / Doctor Amount breakdown */}
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] p-2.5 text-center">
                    <div>
                      <p className="text-[9.5px] font-bold text-[#4B5C50]">
                        {te ? 'ఫీజు' : 'Fee'}
                      </p>
                      <p className="inline-flex items-center text-xs font-extrabold text-[#0B4D2E] tabular-nums">
                        <IndianRupee className="h-3 w-3" />
                        {b.feeRs}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-bold text-[#4B5C50]">
                        {te ? 'కమిషన్ (10%)' : 'Commission (10%)'}
                      </p>
                      <p className="inline-flex items-center text-xs font-extrabold text-[#F97316] tabular-nums">
                        <IndianRupee className="h-3 w-3" />
                        {b.commissionRs}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-bold text-[#4B5C50]">
                        {te ? 'డాక్టర్ మొత్తం' : 'Doctor Amount'}
                      </p>
                      <p className="inline-flex items-center text-xs font-extrabold text-[#0B4D2E] tabular-nums">
                        <IndianRupee className="h-3 w-3" />
                        {b.doctorAmountRs}
                      </p>
                    </div>
                  </div>

                  <p className="break-all text-[10.5px] font-semibold text-[#4B5C50]">
                    {te ? 'పేమెంట్ ఐడి: ' : 'Payment ID: '}
                    <span className="font-extrabold text-[#0B4D2E]">{b.paymentId}</span>
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2E9D2] pt-2">
                    <span className="text-[11px] font-extrabold text-[#0B4D2E]">
                      {formatPayoutStatusLabel(b.payoutStatus, te)}
                      {b.payoutDate ? ` · ${b.payoutDate}` : ''}
                      {b.refundDate ? ` · ${te ? 'రీఫండ్:' : 'Refund:'} ${b.refundDate}` : ''}
                    </span>

                    <div className="flex gap-1.5">
                      {canMarkPayout && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handlePayoutDone(b)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#0B4D2E] px-3 text-[11px] font-extrabold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{te ? 'పేఅవుట్ పూర్తయింది' : 'Payout Done'}</span>
                        </button>
                      )}
                      {isRefundPending && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleRefundDone(b)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#DC2626] px-3 text-[11px] font-extrabold text-white disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{te ? 'రీఫండ్ పూర్తయింది' : 'Refund Done'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-[360px] space-y-3 rounded-3xl bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-[#0B4D2E]">
              {te ? 'తిరస్కరణ కారణం' : 'Rejection Reason'}
            </h3>
            <p className="text-xs font-semibold text-[#4B5C50]">{rejectTarget.name}</p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={te ? 'తిరస్కరణ కారణం నమోదు చేయండి...' : 'Enter rejection reason...'}
              className="w-full rounded-xl border border-[#EAE0C8] bg-white p-3 text-xs font-semibold text-[#1A1F1C]"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-white text-xs font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || busyId === rejectTarget.id}
                onClick={() => void handleDoctorAction(rejectTarget, 'REJECTED', rejectReason.trim())}
                className="min-h-[42px] rounded-xl bg-[#DC2626] text-xs font-extrabold text-white disabled:opacity-50"
              >
                {te ? 'తిరస్కరించండి' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
