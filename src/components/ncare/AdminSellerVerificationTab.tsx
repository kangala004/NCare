import { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type {
  Language,
  SellerVerificationRecord,
  SellerVerificationStatus,
} from '../../types';
import {
  adminApproveSellerVerification,
  adminRejectSellerVerification,
  adminRemoveSellerVerification,
  formatBreedLabel,
  formatStateLabel,
  subscribeAllSellerVerificationsForAdmin,
} from '../../utils/sellerVerificationSync';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

interface AdminSellerVerificationTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminSellerVerificationTab({
  language,
}: AdminSellerVerificationTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [statusFilter, setStatusFilter] = useState<SellerVerificationStatus>('pending');
  const [records, setRecords] = useState<SellerVerificationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SellerVerificationRecord | null>(null);
  const [removeTarget, setRemoveTarget] = useState<SellerVerificationRecord | null>(null);
  const [reasonInput, setReasonInput] = useState('');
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
      setRecords([]);
      return;
    }
    setLoading(true);
    const unsub = subscribeAllSellerVerificationsForAdmin(
      (list) => {
        setRecords(list);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te
            ? 'విక్రేత దరఖాస్తులు లోడ్ చేయడంలో అనుమతి లోపం.'
            : 'Permission denied loading seller verifications.'
        );
      }
    );
    return () => unsub();
  }, [isFirebaseAdmin, te]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleAdminSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError(
        te ? 'సైన్ ఇన్ విఫలమైంది. మళ్లీ ప్రయత్నించండి.' : 'Sign in failed. Please try again.'
      );
    }
  };

  const handleApprove = async (record: SellerVerificationRecord) => {
    if (!fbUser) return;
    setBusyId(record.uid);
    try {
      await adminApproveSellerVerification(fbUser.uid, record);
      showToast(
        te
          ? `${record.fullName} ధృవీకరించబడింది.`
          : `${record.fullName} approved as Verified Seller.`
      );
    } catch {
      showToast(te ? 'ఆమోదం విఫలమైంది.' : 'Approve failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!fbUser || !rejectTarget) return;
    if (reasonInput.trim().length < 3) {
      showToast(te ? 'దయచేసి కారణం నమోదు చేయండి.' : 'Please enter a rejection reason.');
      return;
    }
    setBusyId(rejectTarget.uid);
    try {
      await adminRejectSellerVerification(fbUser.uid, rejectTarget, reasonInput);
      showToast(
        te
          ? `${rejectTarget.fullName} దరఖాస్తు తిరస్కరించబడింది.`
          : `${rejectTarget.fullName} application rejected.`
      );
      setRejectTarget(null);
      setReasonInput('');
    } catch {
      showToast(te ? 'తిరస్కరణ విఫలమైంది.' : 'Reject failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!fbUser || !removeTarget) return;
    if (reasonInput.trim().length < 3) {
      showToast(te ? 'దయచేసి కారణం నమోదు చేయండి.' : 'Please enter a reason to remove.');
      return;
    }
    setBusyId(removeTarget.uid);
    try {
      await adminRemoveSellerVerification(fbUser.uid, removeTarget, reasonInput);
      showToast(
        te
          ? `${removeTarget.fullName} ధృవీకరణ తొలగించబడింది.`
          : `${removeTarget.fullName} verification removed.`
      );
      setRemoveTarget(null);
      setReasonInput('');
    } catch {
      showToast(te ? 'తొలగింపు విఫలమైంది.' : 'Remove failed.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isFirebaseAdmin) {
    return (
      <div className="rounded-2xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-9 w-9 text-[#0B4D2E]" />
        <p className="mt-2 text-[14px] font-extrabold text-[#0B4D2E]">
          {te ? 'నిర్వాహక ఖాతాతో సైన్ ఇన్ చేయండి' : 'Sign in with Admin Account'}
        </p>
        <p className="mt-1 text-[11.5px] font-semibold text-[#4B5C50]">
          {te
            ? 'విక్రేత ధృవీకరణ దరఖాస్తులను పరిశీలించడానికి నిర్వాహక ఖాతా అవసరం.'
            : 'Admin account is required to review seller verification applications.'}
        </p>
        {authError && (
          <p className="mt-2 text-[11.5px] font-bold text-[#B91C1C]">{authError}</p>
        )}
        <button
          type="button"
          onClick={() => void handleAdminSignIn()}
          className="mt-3 min-h-[42px] rounded-xl bg-[#F97316] px-4 text-[12.5px] font-extrabold text-white"
        >
          {te ? 'సైన్ ఇన్ చేయండి' : 'Sign In'}
        </button>
      </div>
    );
  }

  const counts: Record<SellerVerificationStatus, number> = {
    pending: records.filter((r) => r.status === 'pending').length,
    approved: records.filter((r) => r.status === 'approved').length,
    rejected: records.filter((r) => r.status === 'rejected').length,
    removed: records.filter((r) => r.status === 'removed').length,
  };

  const filtered = records.filter((r) => r.status === statusFilter);

  const filterTabs: Array<{ id: SellerVerificationStatus; labelEn: string; labelTe: string }> = [
    { id: 'pending', labelEn: 'Pending', labelTe: 'పెండింగ్' },
    { id: 'approved', labelEn: 'Verified', labelTe: 'ధృవీకరించినవి' },
    { id: 'rejected', labelEn: 'Rejected', labelTe: 'తిరస్కరించినవి' },
    { id: 'removed', labelEn: 'Removed', labelTe: 'తొలగించినవి' },
  ];

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0] shadow-xs">
          {toast}
        </div>
      )}

      {authError && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] font-bold text-[#991B1B]">
          {authError}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[34px] shrink-0 rounded-full border px-3 text-[11px] font-extrabold ${
                active
                  ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                  : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
              }`}
            >
              {te ? tab.labelTe : tab.labelEn} ({counts[tab.id]})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl bg-white py-10 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B4D2E]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
          <Clock className="mx-auto h-7 w-7 text-[#9CA3AF]" />
          <p className="mt-2 text-[12.5px] font-bold text-[#4B5C50]">
            {te ? 'ఈ విభాగంలో దరఖాస్తులు లేవు.' : 'No applications in this section.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((rec) => {
            const busy = busyId === rec.uid;
            return (
              <div
                key={rec.uid}
                className="space-y-2.5 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[14.5px] font-extrabold text-[#0B4D2E]">
                        {rec.fullName}
                      </p>
                      {rec.status === 'approved' && (
                        <VerifiedSellerBadge verified language={language} size="xs" />
                      )}
                    </div>
                    {rec.farmName && (
                      <p className="text-[11.5px] font-bold text-[#4B5C50]">
                        {rec.farmName}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#FFFDF0] px-2.5 py-0.5 text-[10px] font-bold text-[#4B5C50] border border-[#EAE0C8]">
                    {rec.appliedAtDate}
                  </span>
                </div>

                <div className="space-y-1 text-[11.5px] font-semibold text-[#374151]">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" />
                    <span className="tabular-nums">
                      {rec.mobile}
                      {rec.whatsapp && rec.whatsapp !== rec.mobile
                        ? ` · ${te ? 'వాట్సాప్' : 'WhatsApp'}: ${rec.whatsapp}`
                        : ''}
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                    <span>
                      {rec.village}, {rec.mandal}, {rec.district},{' '}
                      {formatStateLabel(rec.state, te)}
                    </span>
                  </p>
                  <p>
                    <span className="font-extrabold text-[#0B4D2E]">
                      {te ? 'అనుభవం:' : 'Experience:'}
                    </span>{' '}
                    {rec.yearsOfExperience}{' '}
                    {te ? 'సంవత్సరాలు' : 'years'}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {rec.mainBreeds.map((b) => (
                      <span
                        key={b}
                        className="rounded-full bg-[#FFFDF0] px-2 py-0.5 text-[10.5px] font-bold text-[#0B4D2E] border border-[#EAE0C8]"
                      >
                        {formatBreedLabel(b, te)}
                      </span>
                    ))}
                  </div>
                </div>

                {rec.status === 'approved' && rec.verifiedAtDate && (
                  <p className="rounded-xl bg-[#ECFDF5] px-2.5 py-1.5 text-[11px] font-bold text-[#0B4D2E]">
                    {te
                      ? `ధృవీకరించిన తేదీ: ${rec.verifiedAtDate}`
                      : `Verified on ${rec.verifiedAtDate}`}
                  </p>
                )}

                {rec.status === 'rejected' && rec.rejectionReason && (
                  <p className="rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#991B1B]">
                    {te
                      ? `తిరస్కరణ కారణం: ${rec.rejectionReason}`
                      : `Rejection reason: ${rec.rejectionReason}`}
                  </p>
                )}

                {rec.status === 'removed' && rec.removedReason && (
                  <p className="rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#991B1B]">
                    {te
                      ? `తొలగింపు కారణం: ${rec.removedReason}`
                      : `Removal reason: ${rec.removedReason}`}
                  </p>
                )}

                {rec.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApprove(rec)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[12px] font-extrabold text-white disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{te ? 'ఆమోదించు' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectTarget(rec);
                        setReasonInput('');
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[12px] font-extrabold text-[#B91C1C] disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{te ? 'తిరస్కరించు' : 'Reject'}</span>
                    </button>
                  </div>
                )}

                {rec.status === 'approved' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setRemoveTarget(rec);
                      setReasonInput('');
                    }}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11.5px] font-extrabold text-[#B91C1C] disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>{te ? 'ధృవీకరణ తొలగించు' : 'Remove Verification'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[380px] space-y-3 rounded-3xl bg-[#FFFDF0] p-4 shadow-xl">
            <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'తిరస్కరణ కారణం' : 'Reason for Rejection'}
            </h3>
            <p className="text-[12px] font-semibold text-[#4B5C50]">
              {rejectTarget.fullName}
            </p>
            <textarea
              rows={3}
              maxLength={300}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={
                te
                  ? 'దయచేసి స్పష్టమైన కారణాన్ని టైప్ చేయండి...'
                  : 'Type the reason for rejection...'
              }
              className="w-full rounded-xl border border-[#D7CCB0] bg-white p-2.5 text-[12.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setReasonInput('');
                }}
                className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-white text-[12px] font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.uid}
                onClick={() => void handleConfirmReject()}
                className="min-h-[40px] rounded-xl bg-[#B91C1C] text-[12px] font-extrabold text-white disabled:opacity-60"
              >
                {te ? 'తిరస్కరించు' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Verification Modal */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[380px] space-y-3 rounded-3xl bg-[#FFFDF0] p-4 shadow-xl">
            <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'ధృవీకరణ తొలగించు' : 'Remove Verification'}
            </h3>
            <p className="text-[12px] font-semibold text-[#4B5C50]">
              {removeTarget.fullName}
            </p>
            <textarea
              rows={3}
              maxLength={300}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={
                te
                  ? 'తొలగింపు కారణాన్ని టైప్ చేయండి...'
                  : 'Type reason for removing verification...'
              }
              className="w-full rounded-xl border border-[#D7CCB0] bg-white p-2.5 text-[12.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setRemoveTarget(null);
                  setReasonInput('');
                }}
                className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-white text-[12px] font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busyId === removeTarget.uid}
                onClick={() => void handleConfirmRemove()}
                className="min-h-[40px] rounded-xl bg-[#B91C1C] text-[12px] font-extrabold text-white disabled:opacity-60"
              >
                {te ? 'తొలగించు' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
