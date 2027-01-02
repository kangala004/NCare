import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ReceiptText,
  XCircle,
} from 'lucide-react';
import type { DealReceiptRecord, Language } from '../../types';
import {
  confirmDealReceipt,
  formatPaymentMethodLabel,
  formatReceiptStatusLabel,
  getEffectiveReceiptStatus,
  rejectDealReceipt,
  subscribeMyDealReceipts,
} from '../../utils/dealReceiptSync';
import { broadcastAdSoldOutToChats } from '../../utils/listingChatSync';
import { DealReceiptViewModal } from './DealReceiptViewModal';

interface MyDealReceiptsScreenProps {
  uid?: string;
  language: Language;
  onBack: () => void;
  onOpenLogin: () => void;
  onAdMarkedSold?: (adId: string) => void;
}

export function MyDealReceiptsScreen({
  uid,
  language,
  onBack,
  onOpenLogin,
  onAdMarkedSold,
}: MyDealReceiptsScreenProps) {
  const te = language === 'te';
  const [tab, setTab] = useState<'buying' | 'selling'>('buying');
  const [buying, setBuying] = useState<DealReceiptRecord[]>([]);
  const [selling, setSelling] = useState<DealReceiptRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(uid));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<DealReceiptRecord | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!uid) {
      setBuying([]);
      setSelling([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeMyDealReceipts(uid, (data) => {
      setBuying(data.buying);
      setSelling(data.selling);
      setLoading(false);
    });
    return () => unsub();
  }, [uid]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const handleConfirm = async (record: DealReceiptRecord) => {
    if (!uid) return;
    setBusyId(record.id);
    try {
      const rNo = await confirmDealReceipt(uid, record);
      void broadcastAdSoldOutToChats(uid, record.adId).catch(() => {});
      onAdMarkedSold?.(record.adId);
      showToast(
        te
          ? `ఒప్పందం నిర్ధారించబడింది! రసీదు నంబర్: ${rNo}`
          : `Deal confirmed! Receipt number: ${rNo}`
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'EXPIRED') {
        showToast(
          te
            ? 'ఈ అభ్యర్థన గడువు (3 రోజులు) ముగిసింది.'
            : 'This request has expired (3 days limit).'
        );
      } else if (code === 'AD_ALREADY_HAS_RECEIPT') {
        showToast(
          te
            ? 'ఈ ప్రకటనకు ఇప్పటికే నిర్ధారించిన రసీదు ఉంది.'
            : 'This ad already has a confirmed receipt.'
        );
      } else {
        showToast(
          te
            ? 'నిర్ధారణ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.'
            : 'Could not confirm deal. Please try again.'
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (record: DealReceiptRecord) => {
    if (!uid) return;
    setBusyId(record.id);
    try {
      await rejectDealReceipt(uid, record);
      showToast(
        te
          ? 'రసీదు అభ్యర్థన తిరస్కరించబడింది.'
          : 'Receipt request rejected.'
      );
    } catch {
      showToast(
        te ? 'తిరస్కరించడం విఫలమైంది.' : 'Could not reject request.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const activeList = tab === 'buying' ? buying : selling;
  const pendingSellCount = selling.filter(
    (r) => getEffectiveReceiptStatus(r) === 'requested'
  ).length;

  return (
    <div className="min-h-screen bg-[#FFFDF0] pb-28">
      <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-[#EAE0C8] bg-[#FFFDF0]/95 px-3.5 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="truncate text-[18px] font-extrabold text-[#0B4D2E]">
          {te ? 'నా ఒప్పంద రసీదులు' : 'My Deal Receipts'}
        </h1>
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {!uid ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
            <ReceiptText className="mx-auto h-9 w-9 text-[#0B4D2E]" />
            <p className="mt-2 text-[14px] font-extrabold text-[#0B4D2E]">
              {te
                ? 'మీ ఒప్పంద రసీదులు చూడటానికి లాగిన్ చేయండి'
                : 'Login to view your Deal Receipts'}
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="mt-3 min-h-[44px] rounded-xl bg-[#F97316] px-5 text-[13.5px] font-extrabold text-white"
            >
              {te ? 'లాగిన్ చేయండి' : 'Login'}
            </button>
          </div>
        ) : (
          <>
            {/* Tabs: Buying / Selling */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setTab('buying')}
                className={`min-h-[40px] rounded-xl text-[13px] font-extrabold transition-colors ${
                  tab === 'buying'
                    ? 'bg-[#0B4D2E] text-white shadow-xs'
                    : 'text-[#4B5C50]'
                }`}
              >
                {te ? `కొనుగోలు (${buying.length})` : `Buying (${buying.length})`}
              </button>
              <button
                type="button"
                onClick={() => setTab('selling')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-[13px] font-extrabold transition-colors ${
                  tab === 'selling'
                    ? 'bg-[#F97316] text-white shadow-xs'
                    : 'text-[#4B5C50]'
                }`}
              >
                <span>
                  {te ? `అమ్మకం (${selling.length})` : `Selling (${selling.length})`}
                </span>
                {pendingSellCount > 0 && (
                  <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#0B4D2E] px-1 text-[10px] font-extrabold text-white">
                    {pendingSellCount}
                  </span>
                )}
              </button>
            </div>

            {toast && (
              <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0]">
                {toast}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center rounded-2xl bg-white py-10 shadow-xs">
                <Loader2 className="h-5 w-5 animate-spin text-[#0B4D2E]" />
              </div>
            ) : activeList.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
                <ReceiptText className="mx-auto h-8 w-8 text-[#9CA3AF]" />
                <p className="mt-2 text-[13px] font-bold text-[#4B5C50]">
                  {tab === 'buying'
                    ? te
                      ? 'ఇంకా కొనుగోలు రసీదులు లేవు.'
                      : 'No buying deal receipts yet.'
                    : te
                      ? 'ఇంకా అమ్మకం రసీదులు లేవు.'
                      : 'No selling deal receipts yet.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeList.map((rec) => {
                  const status = getEffectiveReceiptStatus(rec);
                  const busy = busyId === rec.id;
                  const canRespond = tab === 'selling' && status === 'requested';
                  return (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(rec)}
                        className="flex w-full items-start gap-3 text-left"
                      >
                        <img
                          src={rec.adPhoto}
                          alt={te ? rec.adTitleTe : rec.adTitleEn || rec.adTitleTe}
                          className="h-16 w-16 shrink-0 rounded-xl object-cover bg-[#F4EFE0]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-1 text-[13.5px] font-extrabold text-[#0B4D2E]">
                              {te ? rec.adTitleTe : rec.adTitleEn || rec.adTitleTe}
                            </p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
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
                          <p className="mt-0.5 text-[14px] font-extrabold text-[#F97316] tabular-nums">
                            ₹{rec.agreedPrice.toLocaleString('en-IN')}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                            {rec.receiptNumber ? `${rec.receiptNumber} · ` : ''}
                            {rec.confirmedAtDate || rec.handoverDate}
                          </p>
                        </div>
                      </button>

                      {canRespond && (
                        <div className="space-y-2 border-t border-[#EAE0C8] pt-2.5 text-[11.5px] font-semibold text-[#374151]">
                          <p>
                            <span className="font-extrabold text-[#0B4D2E]">
                              {te ? 'కొనుగోలుదారు:' : 'Buyer:'}
                            </span>{' '}
                            {rec.buyerName}
                            {rec.buyerMobile ? ` · ${rec.buyerMobile}` : ''}
                          </p>
                          <p>
                            {te ? 'పరిమాణం:' : 'Qty:'} {rec.quantity} ·{' '}
                            {formatPaymentMethodLabel(rec.paymentMethod, te)} ·{' '}
                            {rec.handoverDate}
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleConfirm(rec)}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[12px] font-extrabold text-white disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{te ? 'ఒప్పందం నిర్ధారించు' : 'Confirm Deal'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleReject(rec)}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[12px] font-extrabold text-[#B91C1C] disabled:opacity-60"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{te ? 'తిరస్కరించు' : 'Reject'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {tab === 'buying' && status === 'rejected' && (
                        <p className="rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#991B1B]">
                          {te
                            ? 'విక్రేత రసీదు అభ్యర్థనను తిరస్కరించారు.'
                            : 'Seller rejected the receipt request.'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {selectedReceipt && (
        <DealReceiptViewModal
          receipt={selectedReceipt}
          language={language}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
