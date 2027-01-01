import { useEffect, useMemo, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  CheckCircle2,
  IndianRupee,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Wallet,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type { Language } from '../../types';
import {
  adminUpdatePlanRefundStatus,
  DEFAULT_UPGRADE_CONFIG,
  saveUpgradeConfig,
  subscribeAllPlanPaymentsForAdmin,
  subscribeUpgradeConfig,
  type ManagedPlanId,
  type PlanPaymentRecord,
  type UpgradeFeatureConfig,
} from '../../utils/adminRevenueSync';
import {
  adminMarkRefundDone,
  formatCaseStatusLabel,
  getEffectiveCaseStatus,
  subscribeAllDoctorBookingsForAdmin,
  type DoctorBookingCase,
} from '../../utils/doctorBookingSync';

interface AdminRevenueTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

const PLAN_META: Array<{ id: ManagedPlanId; labelEn: string; labelTe: string }> = [
  { id: 'owner_monthly', labelEn: 'Owner Monthly', labelTe: 'ఓనర్ నెలవారీ' },
  { id: 'owner_yearly', labelEn: 'Owner Yearly', labelTe: 'ఓనర్ వార్షిక' },
  { id: 'vet_monthly', labelEn: 'Vet Doctor Monthly', labelTe: 'డాక్టర్ నెలవారీ' },
  { id: 'vet_yearly', labelEn: 'Vet Doctor Yearly', labelTe: 'డాక్టర్ వార్షిక' },
  { id: 'shop_village', labelEn: 'Shop Village', labelTe: 'షాప్ గ్రామం' },
  { id: 'shop_town', labelEn: 'Shop Town', labelTe: 'షాప్ పట్టణం' },
  { id: 'shop_district', labelEn: 'Shop District', labelTe: 'షాప్ జిల్లా' },
];

export function AdminRevenueTab({ language }: AdminRevenueTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [subTab, setSubTab] = useState<'revenue' | 'refunds' | 'upgrades'>('revenue');

  const [doctorBookings, setDoctorBookings] = useState<DoctorBookingCase[]>([]);
  const [planPayments, setPlanPayments] = useState<PlanPaymentRecord[]>([]);
  const [config, setConfig] = useState<UpgradeFeatureConfig>(DEFAULT_UPGRADE_CONFIG);
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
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
      setDoctorBookings([]);
      setPlanPayments([]);
      return;
    }
    setLoading(true);
    const unsubDoc = subscribeAllDoctorBookingsForAdmin((list) => {
      setDoctorBookings(list);
      setLoading(false);
    });
    const unsubPlans = subscribeAllPlanPaymentsForAdmin(
      (list) => {
        setPlanPayments(list);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te ? 'ఆదాయం వివరాలు లోడ్ కాలేదు.' : 'Could not load revenue details.'
        );
      }
    );
    const unsubCfg = subscribeUpgradeConfig((cfg) => {
      setConfig(cfg);
    });
    return () => {
      unsubDoc();
      unsubPlans();
      unsubCfg();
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
      setAuthError(
        err instanceof Error ? err.message : te ? 'లాగిన్ రద్దు అయింది.' : 'Sign-in cancelled.'
      );
    }
  };

  const summary = useMemo(() => {
    let doctorGross = 0;
    let doctorCommission = 0;
    let doctorPendingPayout = 0;
    let doctorRefundPendingAmt = 0;
    let doctorRefundPendingCnt = 0;
    let doctorRefundedAmt = 0;

    for (const b of doctorBookings) {
      const eff = getEffectiveCaseStatus(b);
      if (eff === 'Refund Pending') {
        doctorRefundPendingAmt += b.feeRs || 0;
        doctorRefundPendingCnt += 1;
      } else if (eff === 'Refunded') {
        doctorRefundedAmt += b.feeRs || 0;
      } else {
        doctorGross += b.feeRs || 0;
        doctorCommission += b.commissionRs || 0;
        if (b.payoutStatus === 'Payout Pending') {
          doctorPendingPayout += b.doctorAmountRs || 0;
        }
      }
    }

    let planGross = 0;
    let planCount = 0;
    let planRefundPendingAmt = 0;
    let planRefundPendingCnt = 0;
    let planRefundedAmt = 0;

    for (const p of planPayments) {
      if (p.refundStatus === 'Refund Pending') {
        planRefundPendingAmt += p.amountRs || 0;
        planRefundPendingCnt += 1;
      } else if (p.refundStatus === 'Refunded') {
        planRefundedAmt += p.amountRs || 0;
      } else {
        planGross += p.amountRs || 0;
        planCount += 1;
      }
    }

    const netRevenue = doctorCommission + planGross;
    const totalToRefund = doctorRefundPendingAmt + planRefundPendingAmt;
    const totalRefunded = doctorRefundedAmt + planRefundedAmt;

    return {
      doctorGross,
      doctorCommission,
      doctorPendingPayout,
      doctorRefundPendingAmt,
      doctorRefundPendingCnt,
      doctorRefundedAmt,
      planGross,
      planCount,
      planRefundPendingAmt,
      planRefundPendingCnt,
      planRefundedAmt,
      netRevenue,
      totalToRefund,
      totalRefunded,
    };
  }, [doctorBookings, planPayments]);

  const combinedTransactions = useMemo(() => {
    const docItems = doctorBookings.map((b) => ({
      id: `doc-${b.id}`,
      type: 'doctor' as const,
      date: b.createdAtDate,
      ms: b.createdAtMs || 0,
      title: b.doctorName,
      customer: `${b.farmerName}${b.farmerMobile ? ` (${b.farmerMobile})` : ''}`,
      amountRs: b.feeRs,
      ourShareRs: b.commissionRs,
      paymentId: b.paymentId,
      statusLabel: formatCaseStatusLabel(getEffectiveCaseStatus(b), te),
      isRefund:
        getEffectiveCaseStatus(b) === 'Refund Pending' ||
        getEffectiveCaseStatus(b) === 'Refunded',
    }));

    const planItems = planPayments.map((p) => ({
      id: `plan-${p.paymentId}`,
      type: 'plan' as const,
      date: p.createdAtDate,
      ms: p.createdAtMs || 0,
      title: p.planLabel,
      customer: `${p.userName}${p.userMobile ? ` (${p.userMobile})` : ''}`,
      amountRs: p.amountRs,
      ourShareRs: p.amountRs,
      paymentId: p.paymentId,
      statusLabel:
        p.refundStatus === 'Refund Pending'
          ? te ? 'రీఫండ్ పెండింగ్' : 'Refund Pending'
          : p.refundStatus === 'Refunded'
            ? te ? 'రీఫండ్ పూర్తయింది' : 'Refunded'
            : te ? 'చెల్లింపు పూర్తయింది' : 'Paid',
      isRefund: p.refundStatus === 'Refund Pending' || p.refundStatus === 'Refunded',
    }));

    return [...docItems, ...planItems].sort((a, b) => b.ms - a.ms);
  }, [doctorBookings, planPayments, te]);

  if (!isFirebaseAdmin || !fbUser) {
    return (
      <div className="mx-auto mt-4 max-w-[380px] rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#0B4D2E]" />
        <h2 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
          {te ? 'ఆదాయం & కంట్రోల్ లాగిన్' : 'Revenue & Controls Sign-In'}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'ఆదాయం, రీఫండ్ వివరాలు మరియు అప్‌గ్రేడ్ సెట్టింగ్స్ చూడటానికి అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి.'
            : 'Sign in with the verified admin account to view revenue, refunds, and control upgrade features.'}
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

  const doctorRefundCases = doctorBookings.filter((b) => {
    const eff = getEffectiveCaseStatus(b);
    return eff === 'Refund Pending' || eff === 'Refunded';
  });

  const handleDoctorRefundDone = async (b: DoctorBookingCase) => {
    setBusyId(b.id);
    try {
      await adminMarkRefundDone(fbUser.uid, b);
      showToast(te ? 'డాక్టర్ రీఫండ్ పూర్తయింది.' : 'Doctor refund marked Done.');
    } catch {
      showToast(te ? 'రీఫండ్ అప్‌డేట్ విఫలమైంది.' : 'Could not update refund.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePlanRefundAction = async (
    p: PlanPaymentRecord,
    next: 'Refund Pending' | 'Refunded'
  ) => {
    setBusyId(p.paymentId);
    try {
      await adminUpdatePlanRefundStatus(p.paymentId, next);
      showToast(
        next === 'Refunded'
          ? te ? 'ప్లాన్ రీఫండ్ పూర్తయింది.' : 'Plan refund marked Done.'
          : te ? 'రీఫండ్ పెండింగ్‌గా మార్చబడింది.' : 'Marked as Refund Pending.'
      );
    } catch {
      showToast(te ? 'అప్‌డేట్ విఫలమైంది.' : 'Could not update plan refund.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await saveUpgradeConfig(fbUser.uid, config);
      showToast(te ? 'అప్‌గ్రేడ్ సెట్టింగ్స్ సేవ్ అయ్యాయి.' : 'Upgrade settings saved.');
    } catch {
      showToast(te ? 'సేవ్ చేయడం విఫలమైంది.' : 'Could not save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('revenue')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
            subTab === 'revenue' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          <span>{te ? 'ఆదాయం' : 'Revenue'}</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('refunds')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
            subTab === 'refunds' ? 'bg-[#DC2626] text-white' : 'text-[#4B5C50]'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>
            {te
              ? `రీఫండ్ (${summary.doctorRefundPendingCnt + summary.planRefundPendingCnt})`
              : `Refunds (${summary.doctorRefundPendingCnt + summary.planRefundPendingCnt})`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('upgrades')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
            subTab === 'upgrades' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>{te ? 'అప్‌గ్రేడ్' : 'Upgrades'}</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
          <Loader2 className="mx-auto mb-1.5 h-5 w-5 animate-spin text-[#F97316]" />
          <span>{te ? 'లోడ్ అవుతోంది...' : 'Loading...'}</span>
        </div>
      ) : subTab === 'revenue' ? (
        <div className="space-y-3">
          {/* Hero Net Revenue Card */}
          <div className="rounded-3xl bg-[#0B4D2E] p-4 text-[#FFFDF0] shadow-md">
            <p className="text-[11px] font-bold text-[#FFFDF0]/80">
              {te ? 'మొత్తం నికర ఆదాయం (KodiMitra)' : 'Net KodiMitra Revenue'}
            </p>
            <p className="mt-1 inline-flex items-center text-[30px] font-extrabold leading-none tabular-nums">
              <IndianRupee className="h-6 w-6" />
              {summary.netRevenue}
            </p>
            <p className="mt-1.5 text-[10.5px] font-semibold text-[#FFFDF0]/80">
              {te
                ? 'డాక్టర్ 10% కమిషన్ + అప్‌గ్రేడ్ ప్లాన్ చెల్లింపులు'
                : 'Doctor 10% Commission + Upgrade Plan Payments'}
            </p>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'డాక్టర్ కమిషన్ (10%)' : 'Doctor Commission (10%)'}
              </p>
              <p className="mt-1 inline-flex items-center text-[18px] font-extrabold text-[#F97316] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.doctorCommission}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#6B7280]">
                {te
                  ? `మొత్తం ఫీజులు: ₹${summary.doctorGross}`
                  : `Gross fees: ₹${summary.doctorGross}`}
              </p>
            </div>

            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'అప్‌గ్రేడ్ ప్లాన్లు' : 'Upgrade Plans'}
              </p>
              <p className="mt-1 inline-flex items-center text-[18px] font-extrabold text-[#0B4D2E] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.planGross}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#6B7280]">
                {te ? `${summary.planCount} చెల్లింపులు` : `${summary.planCount} paid plans`}
              </p>
            </div>

            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'డాక్టర్లకు ఇవ్వాల్సింది' : 'Doctor Payout Pending'}
              </p>
              <p className="mt-1 inline-flex items-center text-[18px] font-extrabold text-[#0B4D2E] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.doctorPendingPayout}
              </p>
            </div>

            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#B91C1C]">
                {te ? 'రీఫండ్ చేయాల్సింది' : 'Refund Pending Total'}
              </p>
              <p className="mt-1 inline-flex items-center text-[18px] font-extrabold text-[#DC2626] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.totalToRefund}
              </p>
            </div>
          </div>

          {/* All Transactions */}
          <div className="space-y-2">
            <h3 className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te
                ? `అన్ని చెల్లింపుల వివరాలు (${combinedTransactions.length})`
                : `All Transactions (${combinedTransactions.length})`}
            </h3>
            {combinedTransactions.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-5 text-center text-xs font-bold text-[#4B5C50]">
                {te ? 'ఇంకా చెల్లింపులు నమోదు కాలేదు.' : 'No payments recorded yet.'}
              </div>
            ) : (
              combinedTransactions.map((tx) => (
                <article
                  key={tx.id}
                  className="space-y-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                          tx.type === 'doctor'
                            ? 'bg-[#DCFCE7] text-[#0B4D2E]'
                            : 'bg-[#FFF3E0] text-[#C2410C]'
                        }`}
                      >
                        {tx.type === 'doctor'
                          ? te ? 'డాక్టర్ బుకింగ్' : 'Doctor Booking'
                          : te ? 'అప్‌గ్రేడ్ ప్లాన్' : 'Upgrade Plan'}
                      </span>
                      <h4 className="mt-0.5 truncate text-[13px] font-extrabold text-[#0B4D2E]">
                        {tx.title}
                      </h4>
                      <p className="truncate text-[10.5px] font-semibold text-[#4B5C50]">
                        {tx.customer} · {tx.date}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[14px] font-extrabold text-[#0B4D2E] tabular-nums">
                        ₹{tx.amountRs}
                      </p>
                      <p className="text-[10px] font-bold text-[#F97316] tabular-nums">
                        {te ? `మనకు: ₹${tx.ourShareRs}` : `Net: ₹${tx.ourShareRs}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#F2E9D2] pt-1.5 text-[10px] font-semibold">
                    <span className="truncate text-[#6B7280]">ID: {tx.paymentId}</span>
                    <span
                      className={`shrink-0 font-extrabold ${
                        tx.isRefund ? 'text-[#DC2626]' : 'text-[#16A34A]'
                      }`}
                    >
                      {tx.statusLabel}
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      ) : subTab === 'refunds' ? (
        <div className="space-y-3">
          {/* Refund Summary */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#B91C1C]">
                {te ? 'రీఫండ్ చేయాల్సింది' : 'To Refund'}
              </p>
              <p className="mt-1 inline-flex items-center text-[20px] font-extrabold text-[#DC2626] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.totalToRefund}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
              <p className="text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'పూర్తయిన రీఫండ్లు' : 'Already Refunded'}
              </p>
              <p className="mt-1 inline-flex items-center text-[20px] font-extrabold text-[#0B4D2E] tabular-nums">
                <IndianRupee className="h-4 w-4" />
                {summary.totalRefunded}
              </p>
            </div>
          </div>

          {/* Doctor Refund Cases */}
          <div className="space-y-2">
            <h3 className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te
                ? `డాక్టర్ బుకింగ్ రీఫండ్లు (${doctorRefundCases.length})`
                : `Doctor Booking Refunds (${doctorRefundCases.length})`}
            </h3>
            {doctorRefundCases.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-4 text-center text-xs font-bold text-[#4B5C50]">
                {te ? 'డాక్టర్ రీఫండ్ కేసులు లేవు.' : 'No doctor refund cases.'}
              </div>
            ) : (
              doctorRefundCases.map((b) => {
                const eff = getEffectiveCaseStatus(b);
                return (
                  <article
                    key={b.id}
                    className="space-y-1.5 rounded-2xl border border-[#FCA5A5]/60 bg-white p-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-extrabold text-[#DC2626]">
                          #{b.bookingCode} · {formatCaseStatusLabel(eff, te)}
                        </p>
                        <h4 className="text-[13px] font-extrabold text-[#0B4D2E]">
                          {b.farmerName} ({b.farmerMobile})
                        </h4>
                        <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                          {te ? 'డాక్టర్:' : 'Doctor:'} {b.doctorName}
                        </p>
                      </div>
                      <p className="text-[15px] font-extrabold text-[#DC2626] tabular-nums">
                        ₹{b.feeRs}
                      </p>
                    </div>
                    <p className="break-all text-[10px] font-semibold text-[#6B7280]">
                      Payment ID: {b.paymentId}
                    </p>
                    {eff === 'Refund Pending' ? (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => void handleDoctorRefundDone(b)}
                        className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{te ? 'రీఫండ్ పూర్తయిందిగా మార్చండి' : 'Mark Refund Done'}</span>
                      </button>
                    ) : (
                      <p className="text-[10.5px] font-bold text-[#16A34A]">
                        {te ? 'రీఫండ్ పూర్తయింది' : 'Refunded'}
                        {b.refundDate ? ` · ${b.refundDate}` : ''}
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Upgrade Plan Refund Management */}
          <div className="space-y-2">
            <h3 className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te
                ? `అప్‌గ్రేడ్ ప్లాన్ చెల్లింపులు (${planPayments.length})`
                : `Upgrade Plan Payments (${planPayments.length})`}
            </h3>
            {planPayments.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-4 text-center text-xs font-bold text-[#4B5C50]">
                {te ? 'ప్లాన్ చెల్లింపులు ఇంకా లేవు.' : 'No plan payments recorded yet.'}
              </div>
            ) : (
              planPayments.map((p) => (
                <article
                  key={p.paymentId}
                  className="space-y-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-extrabold text-[#F97316]">
                        {p.planLabel} · {p.createdAtDate}
                      </p>
                      <h4 className="text-[13px] font-extrabold text-[#0B4D2E]">
                        {p.userName} {p.userMobile ? `(${p.userMobile})` : ''}
                      </h4>
                    </div>
                    <p className="text-[14px] font-extrabold text-[#0B4D2E] tabular-nums">
                      ₹{p.amountRs}
                    </p>
                  </div>
                  <p className="break-all text-[10px] font-semibold text-[#6B7280]">
                    Payment ID: {p.paymentId}
                  </p>
                  {p.refundStatus === 'none' ? (
                    <button
                      type="button"
                      disabled={busyId === p.paymentId}
                      onClick={() => void handlePlanRefundAction(p, 'Refund Pending')}
                      className="min-h-[34px] w-full rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11px] font-extrabold text-[#B91C1C] disabled:opacity-50"
                    >
                      {te ? 'రీఫండ్ పెండింగ్‌గా మార్చండి' : 'Mark Refund Pending'}
                    </button>
                  ) : p.refundStatus === 'Refund Pending' ? (
                    <button
                      type="button"
                      disabled={busyId === p.paymentId}
                      onClick={() => void handlePlanRefundAction(p, 'Refunded')}
                      className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{te ? 'రీఫండ్ పూర్తయిందిగా మార్చండి' : 'Mark Refund Done'}</span>
                    </button>
                  ) : (
                    <p className="text-[10.5px] font-bold text-[#16A34A]">
                      {te ? 'రీఫండ్ పూర్తయింది' : 'Refunded'}
                      {p.refundDate ? ` · ${p.refundDate}` : ''}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Upgrades Feature Controls */
        <div className="space-y-3">
          <div className="space-y-3 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs">
            <h3 className="text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'అప్‌గ్రేడ్ ఫీచర్స్ కంట్రోల్' : 'Upgrade Features Control'}
            </h3>

            {/* Master Switch */}
            <label className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] px-3 py-2.5">
              <div>
                <p className="text-[12px] font-extrabold text-[#0B4D2E]">
                  {te ? 'అప్‌గ్రేడ్ చెల్లింపులు ఆన్' : 'Upgrade Payments Enabled'}
                </p>
                <p className="text-[10px] font-semibold text-[#4B5C50]">
                  {te
                    ? 'ఆఫ్ చేస్తే కొత్త ప్లాన్ పేమెంట్లు ఆగిపోతాయి.'
                    : 'Turn off to pause all new plan payments.'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.upgradesEnabled}
                onChange={(e) => setConfig((c) => ({ ...c, upgradesEnabled: e.target.checked }))}
                className="h-5 w-5 accent-[#0B4D2E]"
              />
            </label>

            {/* Trial Days & Featured Add-on */}
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] font-bold text-[#0B4D2E]">
                  {te ? 'ఉచిత ట్రయల్ రోజులు' : 'Free Trial Days'}
                </span>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={config.trialDays}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, trialDays: Math.max(0, Math.min(365, Number(e.target.value) || 0)) }))
                  }
                  className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-extrabold text-[#0B4D2E]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] font-bold text-[#0B4D2E]">
                  {te ? 'ఫీచర్డ్ యాడ్ ధర (₹)' : 'Featured Ad Price (₹)'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={config.featuredPriceRs}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      featuredPriceRs: Math.max(1, Math.round(Number(e.target.value) || 99)),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-extrabold text-[#0B4D2E]"
                />
              </label>
            </div>

            <label className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] px-3 py-2">
              <span className="text-[12px] font-extrabold text-[#0B4D2E]">
                {te ? 'ఫీచర్డ్ ప్రకటన యాడ్-ఆన్ చూపించు' : 'Show Featured Ad Add-on'}
              </span>
              <input
                type="checkbox"
                checked={config.featuredEnabled}
                onChange={(e) => setConfig((c) => ({ ...c, featuredEnabled: e.target.checked }))}
                className="h-5 w-5 accent-[#F97316]"
              />
            </label>

            {/* Offer Banner Text */}
            <label className="block space-y-1">
              <span className="text-[10.5px] font-bold text-[#0B4D2E]">
                {te ? 'ఆఫర్ / నోటీస్ సందేశం (తెలుగు)' : 'Offer / Notice Banner (Telugu)'}
              </span>
              <input
                type="text"
                maxLength={180}
                value={config.bannerNoteTe}
                onChange={(e) => setConfig((c) => ({ ...c, bannerNoteTe: e.target.value }))}
                placeholder={te ? 'ఉదా: ఈ నెల ప్రత్యేక తగ్గింపు!' : 'Optional Telugu message'}
                className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-semibold text-[#0B4D2E]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[10.5px] font-bold text-[#0B4D2E]">
                {te ? 'ఆఫర్ / నోటీస్ సందేశం (English)' : 'Offer / Notice Banner (English)'}
              </span>
              <input
                type="text"
                maxLength={180}
                value={config.bannerNoteEn}
                onChange={(e) => setConfig((c) => ({ ...c, bannerNoteEn: e.target.value }))}
                placeholder={te ? 'ఐచ్ఛిక ఇంగ్లీష్ సందేశం' : 'Optional English banner message'}
                className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 text-xs font-semibold text-[#0B4D2E]"
              />
            </label>
          </div>

          {/* Per-Plan Toggles & Prices */}
          <div className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs">
            <h4 className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రతి ప్లాన్ ఆన్/ఆఫ్ & ధరలు' : 'Plan Availability & Prices'}
            </h4>
            <p className="text-[10.5px] font-semibold text-[#6B7280]">
              {te
                ? 'ఆన్/ఆఫ్, ట్రయల్ రోజులు, బ్యానర్ వెంటనే అమలు అవుతాయి. ధర మార్చితే Cloudflare Worker లో కూడా అదే ధర అప్‌డేట్ చేయాలి.'
                : 'ON/OFF, trial days, and banner apply immediately. If you change a price, also update it in the Cloudflare Worker.'}
            </p>
            <div className="space-y-2 pt-1">
              {PLAN_META.map((meta) => {
                const entry = config.plans[meta.id];
                return (
                  <div
                    key={meta.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E8D4] bg-[#FFFDF0] px-2.5 py-2"
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={entry.enabled}
                        onChange={(e) =>
                          setConfig((c) => ({
                            ...c,
                            plans: {
                              ...c.plans,
                              [meta.id]: { ...c.plans[meta.id], enabled: e.target.checked },
                            },
                          }))
                        }
                        className="h-4.5 w-4.5 shrink-0 accent-[#0B4D2E]"
                      />
                      <span className="truncate text-[11.5px] font-extrabold text-[#0B4D2E]">
                        {te ? meta.labelTe : meta.labelEn}
                      </span>
                    </label>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-[11px] font-bold text-[#4B5C50]">₹</span>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={entry.priceRs}
                        onChange={(e) =>
                          setConfig((c) => ({
                            ...c,
                            plans: {
                              ...c.plans,
                              [meta.id]: {
                                ...c.plans[meta.id],
                                priceRs: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              },
                            },
                          }))
                        }
                        className="h-8 w-[74px] rounded-lg border border-[#EAE0C8] bg-white px-2 text-right text-xs font-extrabold text-[#0B4D2E]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveConfig()}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-xs font-extrabold text-white shadow-xs disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {savingConfig
                  ? te ? 'సేవ్ అవుతోంది...' : 'Saving...'
                  : te ? 'సెట్టింగ్స్ సేవ్ చేయండి' : 'Save Changes'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
