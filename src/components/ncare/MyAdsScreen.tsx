import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatPriceUnit, getCategoryLabel } from '../../data/marketAdsData';
import type { DealReceiptRecord, Language, MarketAd } from '../../types';
import {
  confirmDealReceipt,
  formatPaymentMethodLabel,
  getEffectiveReceiptStatus,
  rejectDealReceipt,
  subscribeMyDealReceipts,
} from '../../utils/dealReceiptSync';
import { broadcastAdSoldOutToChats } from '../../utils/listingChatSync';

interface MyAdsScreenProps {
  ads: MarketAd[];
  uid?: string;
  language: Language;
  onBack: () => void;
  onNewAd: () => void;
  onEditAd: (ad: MarketAd) => void;
  onSelectAd: (adId: string) => void;
  onToggleSold: (adId: string) => void;
  onMarkAdSold?: (adId: string) => void;
  onOpenDealReceipts?: () => void;
  onDeleteAd: (adId: string) => void;
}

export function MyAdsScreen({
  ads,
  uid,
  language,
  onBack,
  onNewAd,
  onEditAd,
  onSelectAd,
  onToggleSold,
  onMarkAdSold,
  onOpenDealReceipts,
  onDeleteAd,
}: MyAdsScreenProps) {
  const te = language === 'te';
  const [tab, setTab] = useState<'active' | 'sold'>('active');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingRequests, setPendingRequests] = useState<DealReceiptRecord[]>([]);
  const [receiptBusyId, setReceiptBusyId] = useState<string | null>(null);
  const [receiptToast, setReceiptToast] = useState('');

  useEffect(() => {
    if (!uid) {
      setPendingRequests([]);
      return;
    }
    const unsub = subscribeMyDealReceipts(uid, (data) => {
      setPendingRequests(
        data.selling.filter((r) => getEffectiveReceiptStatus(r) === 'requested')
      );
    });
    return () => unsub();
  }, [uid]);

  const handleConfirmReceipt = async (rec: DealReceiptRecord) => {
    if (!uid) return;
    setReceiptBusyId(rec.id);
    try {
      const rNo = await confirmDealReceipt(uid, rec);
      void broadcastAdSoldOutToChats(uid, rec.adId).catch(() => {});
      onMarkAdSold?.(rec.adId);
      setReceiptToast(
        te
          ? `ఒప్పందం నిర్ధారించబడింది! రసీదు: ${rNo}`
          : `Deal confirmed! Receipt: ${rNo}`
      );
    } catch {
      setReceiptToast(
        te ? 'నిర్ధారణ విఫలమైంది.' : 'Could not confirm deal.'
      );
    } finally {
      setReceiptBusyId(null);
      window.setTimeout(() => setReceiptToast(''), 3500);
    }
  };

  const handleRejectReceipt = async (rec: DealReceiptRecord) => {
    if (!uid) return;
    setReceiptBusyId(rec.id);
    try {
      await rejectDealReceipt(uid, rec);
      setReceiptToast(
        te ? 'రసీదు అభ్యర్థన తిరస్కరించబడింది.' : 'Receipt request rejected.'
      );
    } catch {
      setReceiptToast(
        te ? 'తిరస్కరణ విఫలమైంది.' : 'Could not reject request.'
      );
    } finally {
      setReceiptBusyId(null);
      window.setTimeout(() => setReceiptToast(''), 3000);
    }
  };

  const myAds = useMemo(() => ads.filter((a) => a.isMine), [ads]);
  const activeCount = useMemo(() => myAds.filter((a) => a.status === 'active').length, [myAds]);
  const soldCount = useMemo(() => myAds.filter((a) => a.status === 'sold').length, [myAds]);
  const visibleAds = useMemo(
    () => myAds.filter((a) => a.status === tab),
    [myAds, tab]
  );

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-36">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={te ? 'వెనుకకు' : 'Back'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#14532D]">
              {te ? 'నా ప్రకటనలు' : 'My Ads'}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewAd}
          aria-label="New Ad Post"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-sm"
        >
          <Plus className="h-5 w-5" strokeWidth={3} />
        </button>
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {receiptToast && (
          <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0]">
            {receiptToast}
          </div>
        )}

        {pendingRequests.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-[#FDBA74] bg-white p-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ReceiptText className="h-4 w-4 text-[#F97316]" />
                <p className="text-[13px] font-extrabold text-[#0B4D2E]">
                  {te
                    ? `కొత్త రసీదు అభ్యర్థనలు (${pendingRequests.length})`
                    : `Deal Receipt Requests (${pendingRequests.length})`}
                </p>
              </div>
              {onOpenDealReceipts && (
                <button
                  type="button"
                  onClick={onOpenDealReceipts}
                  className="text-[11px] font-extrabold text-[#F97316]"
                >
                  {te ? 'అన్నీ చూడండి' : 'View All'}
                </button>
              )}
            </div>
            {pendingRequests.map((rec) => {
              const busy = receiptBusyId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="space-y-1.5 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-2.5 text-[11.5px] font-semibold text-[#374151]"
                >
                  <p className="font-extrabold text-[#0B4D2E]">
                    {te ? rec.adTitleTe : rec.adTitleEn || rec.adTitleTe}
                  </p>
                  <p>
                    {te ? 'కొనుగోలుదారు:' : 'Buyer:'} {rec.buyerName}
                    {rec.buyerMobile ? ` · ${rec.buyerMobile}` : ''}
                  </p>
                  <p className="tabular-nums">
                    ₹{rec.agreedPrice.toLocaleString('en-IN')} · {te ? 'పరిమాణం' : 'Qty'}:{' '}
                    {rec.quantity} · {formatPaymentMethodLabel(rec.paymentMethod, te)} ·{' '}
                    {rec.handoverDate}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConfirmReceipt(rec)}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[11.5px] font-extrabold text-white disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{te ? 'ఒప్పందం నిర్ధారించు' : 'Confirm Deal'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRejectReceipt(rec)}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11.5px] font-extrabold text-[#B91C1C] disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{te ? 'తిరస్కరించు' : 'Reject'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Active / Sold Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`min-h-[42px] rounded-xl text-[13px] font-extrabold transition-colors ${
              tab === 'active'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'text-[#4B5C50]'
            }`}
          >
            {te ? `సక్రియం (${activeCount})` : `Active (${activeCount})`}
          </button>
          <button
            type="button"
            onClick={() => setTab('sold')}
            className={`min-h-[42px] rounded-xl text-[13px] font-extrabold transition-colors ${
              tab === 'sold'
                ? 'bg-[#FF7A00] text-white shadow-xs'
                : 'text-[#4B5C50]'
            }`}
          >
            {te ? `అమ్ముడైనవి (${soldCount})` : `Sold (${soldCount})`}
          </button>
        </div>

        {/* My Ads List */}
        {visibleAds.length === 0 ? (
          <div className="ncare-card p-6 text-center">
            <p className="text-3xl" aria-hidden="true">
              {tab === 'active' ? '📢' : '✅'}
            </p>
            <p className="mt-2 text-sm font-extrabold text-[#14532D]">
              {tab === 'active'
                ? te ? 'ఇంకా సక్రియ ప్రకటనలు లేవు' : 'No active listings yet'
                : te ? 'అమ్ముడైన ప్రకటనలు లేవు' : 'No sold listings yet'}
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {tab === 'active'
                ? te
                  ? 'మీ మొదటి నాటు కోడి లేదా గుడ్ల ప్రకటనను పోస్ట్ చేయండి.'
                  : 'Post your first native chicken or eggs ad below.'
                : te
                  ? 'అమ్ముడైందిగా మార్చిన ప్రకటనలు ఇక్కడ కనిపిస్తాయి.'
                  : 'Ads you mark as Sold will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleAds.map((ad) => {
              const cat = getCategoryLabel(ad.category);
              const unit = formatPriceUnit(ad.priceUnit);
              const isSold = ad.status === 'sold';
              const isConfirming = confirmDeleteId === ad.id;

              return (
                <article key={ad.id} className="ncare-card overflow-hidden p-3">
                  <button
                    type="button"
                    onClick={() => onSelectAd(ad.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    {/* Small Photo with SOLD overlay when sold */}
                    <div className="relative h-[86px] w-[86px] shrink-0 overflow-hidden rounded-2xl bg-[#F4EFE0]">
                      <img
                        src={ad.photos[0]}
                        alt={ad.titleTe}
                        className={`h-full w-full object-cover ${isSold ? 'grayscale-[40%] opacity-80' : ''}`}
                      />
                      {isSold && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <span className="-rotate-12 rounded-md border border-white bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-white shadow">
                            {te ? 'అమ్ముడైంది' : 'SOLD'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-[10.5px] font-bold text-[#4B5C50]">
                          {cat.emoji} {te ? cat.te : cat.en}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                            isSold
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#E8F5E9] text-[#14532D]'
                          }`}
                        >
                          {isSold ? (te ? 'అమ్ముడైంది' : 'Sold') : (te ? 'సక్రియం' : 'Active')}
                        </span>
                      </div>

                      <h2 className="mt-0.5 line-clamp-1 text-[15px] font-extrabold text-[#14532D]">
                        {te ? ad.titleTe : ad.titleEn || ad.titleTe}
                      </h2>

                      <p className="mt-0.5 text-[16px] font-extrabold text-[#FF7A00] tabular-nums">
                        ₹{ad.price.toLocaleString('en-IN')}{' '}
                        <span className="text-[10.5px] font-bold text-[#92400E]">
                          {te ? unit.te : unit.en}
                        </span>
                      </p>

                      <p className="mt-1 flex items-center gap-1 truncate text-[11px] font-semibold text-[#6B7280]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#FF7A00]" />
                        <span className="truncate">
                          {ad.village} · {ad.distanceKm} {te ? 'కి.మీ' : 'km'}
                        </span>
                      </p>
                    </div>
                  </button>

                  {/* Action Buttons: Edit | Mark as Sold | Delete */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#F0E8D4] pt-2.5">
                    <button
                      type="button"
                      onClick={() => onEditAd(ad)}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#14532D]/20 bg-[#FFFDF7] text-[11px] font-extrabold text-[#14532D]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{te ? 'మార్చు' : 'Edit'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSold(ad.id)}
                      className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-1 text-[10.5px] font-extrabold text-white ${
                        isSold ? 'bg-[#14532D]' : 'bg-[#FF7A00]'
                      }`}
                    >
                      {isSold ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                          <span>{te ? 'మళ్లీ యాక్టివ్' : 'Re-Activate'}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{te ? 'అమ్ముడైంది' : 'Mark as Sold'}</span>
                        </>
                      )}
                    </button>

                    {!isConfirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ad.id)}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11px] font-extrabold text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{te ? 'తొలగించు' : 'Delete'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteAd(ad.id);
                        }}
                        className="flex min-h-[38px] items-center justify-center rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white"
                      >
                        {te ? 'నిర్ధారించు' : 'Confirm'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Orange CTA */}
      <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 px-3.5">
        <button
          type="button"
          onClick={onNewAd}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-[14px] font-extrabold text-white shadow-[0_8px_22px_rgba(255,122,0,0.4)] active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" strokeWidth={3} />
          <span>{te ? 'కొత్త ప్రకటన పెట్టండి' : 'Post New Ad'}</span>
        </button>
      </div>
    </div>
  );
}
