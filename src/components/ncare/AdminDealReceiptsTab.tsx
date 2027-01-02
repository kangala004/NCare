import { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  Loader2,
  ReceiptText,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type { DealReceiptRecord, Language } from '../../types';
import {
  adminCancelDealReceipt,
  formatReceiptStatusLabel,
  getEffectiveReceiptStatus,
  subscribeAllDealReceiptsForAdmin,
} from '../../utils/dealReceiptSync';

interface AdminDealReceiptsTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminDealReceiptsTab({ language }: AdminDealReceiptsTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [records, setRecords] = useState<DealReceiptRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [cancelTarget, setCancelTarget] = useState<DealReceiptRecord | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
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
    const unsub = subscribeAllDealReceiptsForAdmin(
      (list) => {
        setRecords(list);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te
            ? 'రసీదుల జాబితా లోడ్ చేయడంలో అనుమతి లోపం.'
            : 'Permission denied loading deal receipts.'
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

  const handleConfirmCancel = async () => {
    if (!fbUser || !cancelTarget) return;
    if (reasonInput.trim().length < 3) {
      showToast(te ? 'దయచేసి కారణం నమోదు చేయండి.' : 'Please enter a cancellation reason.');
      return;
    }
    setBusyId(cancelTarget.id);
    try {
      await adminCancelDealReceipt(fbUser.uid, cancelTarget, reasonInput);
      showToast(
        te ? 'రసీదు రద్దు చేయబడింది.' : 'Deal receipt cancelled.'
      );
      setCancelTarget(null);
      setReasonInput('');
    } catch {
      showToast(te ? 'రద్దు చేయడం విఫలమైంది.' : 'Could not cancel receipt.');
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

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0]">
          {toast}
        </div>
      )}

      {authError && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] font-bold text-[#991B1B]">
          {authError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl bg-white py-10 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B4D2E]" />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
          <ReceiptText className="mx-auto h-7 w-7 text-[#9CA3AF]" />
          <p className="mt-2 text-[12.5px] font-bold text-[#4B5C50]">
            {te ? 'ఇంకా ఒప్పంద రసీదులు లేవు.' : 'No deal receipts found yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {records.map((rec) => {
            const status = getEffectiveReceiptStatus(rec);
            return (
              <div
                key={rec.id}
                className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13.5px] font-extrabold text-[#0B4D2E] tabular-nums">
                      {rec.receiptNumber || rec.id.slice(0, 12)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#4B5C50]">
                      {rec.confirmedAtDate || rec.requestedAtDate}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      status === 'confirmed'
                        ? 'bg-[#ECFDF5] text-[#0B4D2E]'
                        : status === 'cancelled' || status === 'rejected'
                          ? 'bg-[#FEF2F2] text-[#B91C1C]'
                          : 'bg-[#FFF7ED] text-[#C2410C]'
                    }`}
                  >
                    {formatReceiptStatusLabel(status, te)}
                  </span>
                </div>

                <div className="space-y-0.5 text-[11.5px] font-semibold text-[#374151]">
                  <p>
                    <span className="font-extrabold text-[#0B4D2E]">
                      {te ? 'విక్రేత:' : 'Seller:'}
                    </span>{' '}
                    {rec.sellerName} ({rec.sellerMobile || '—'})
                  </p>
                  <p>
                    <span className="font-extrabold text-[#0B4D2E]">
                      {te ? 'కొనుగోలుదారు:' : 'Buyer:'}
                    </span>{' '}
                    {rec.buyerName} ({rec.buyerMobile || '—'})
                  </p>
                  <p className="text-[13px] font-extrabold text-[#F97316] tabular-nums">
                    ₹{rec.agreedPrice.toLocaleString('en-IN')} ·{' '}
                    <span className="text-[11.5px] text-[#4B5C50]">
                      {te ? 'పరిమాణం' : 'Qty'}: {rec.quantity}
                    </span>
                  </p>
                </div>

                {rec.status === 'cancelled' && rec.cancelReason && (
                  <p className="rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#991B1B]">
                    {te
                      ? `రద్దు కారణం: ${rec.cancelReason}`
                      : `Reason: ${rec.cancelReason}`}
                  </p>
                )}

                {status === 'confirmed' && (
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    onClick={() => {
                      setCancelTarget(rec);
                      setReasonInput('');
                    }}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11.5px] font-extrabold text-[#B91C1C] disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>{te ? 'రసీదు రద్దు చేయి' : 'Cancel Receipt'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[380px] space-y-3 rounded-3xl bg-[#FFFDF0] p-4 shadow-xl">
            <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'రసీదు రద్దు చేయండి' : 'Cancel Receipt'}
            </h3>
            <p className="text-[12px] font-semibold text-[#4B5C50]">
              {cancelTarget.receiptNumber || cancelTarget.id}
            </p>
            <textarea
              rows={3}
              maxLength={300}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={
                te
                  ? 'రద్దు కారణాన్ని టైప్ చేయండి...'
                  : 'Type reason for cancelling receipt...'
              }
              className="w-full rounded-xl border border-[#D7CCB0] bg-white p-2.5 text-[12.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setReasonInput('');
                }}
                className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-white text-[12px] font-extrabold text-[#4B5C50]"
              >
                {te ? 'వద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busyId === cancelTarget.id}
                onClick={() => void handleConfirmCancel()}
                className="min-h-[40px] rounded-xl bg-[#B91C1C] text-[12px] font-extrabold text-white disabled:opacity-60"
              >
                {te ? 'రద్దు చేయి' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
