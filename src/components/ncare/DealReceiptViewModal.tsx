import { useState } from 'react';
import { Download, Loader2, Share2, X } from 'lucide-react';
import type { DealReceiptRecord, Language } from '../../types';
import {
  downloadDealReceiptImage,
  shareDealReceiptToWhatsApp,
} from '../../utils/dealReceiptCanvas';
import {
  formatPaymentMethodLabel,
  formatReceiptStatusLabel,
  getEffectiveReceiptStatus,
} from '../../utils/dealReceiptSync';
import { RoosterLogo } from './RoosterLogo';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

interface DealReceiptViewModalProps {
  receipt: DealReceiptRecord;
  language: Language;
  onClose: () => void;
}

export function DealReceiptViewModal({
  receipt,
  language,
  onClose,
}: DealReceiptViewModalProps) {
  const te = language === 'te';
  const status = getEffectiveReceiptStatus(receipt);
  const [busyAction, setBusyAction] = useState<'none' | 'share' | 'download'>('none');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleDownload = async () => {
    setBusyAction('download');
    try {
      await downloadDealReceiptImage(receipt, language);
      showToast(te ? 'రసీదు డౌన్‌లోడ్ అయింది.' : 'Receipt downloaded.');
    } catch {
      showToast(
        te ? 'డౌన్‌లోడ్ విఫలమైంది.' : 'Could not download receipt.'
      );
    } finally {
      setBusyAction('none');
    }
  };

  const handleShare = async () => {
    setBusyAction('share');
    try {
      const mode = await shareDealReceiptToWhatsApp(receipt, language);
      if (mode === 'downloaded-and-text') {
        showToast(
          te
            ? 'రసీదు చిత్రం డౌన్‌లోడ్ అయింది. వాట్సాప్‌లో పంపవచ్చు.'
            : 'Receipt image downloaded. Ready to send on WhatsApp.'
        );
      }
    } catch {
      showToast(te ? 'షేర్ చేయడం రద్దయింది.' : 'Sharing cancelled.');
    } finally {
      setBusyAction('none');
    }
  };

  const sellerLocation = [
    receipt.sellerVillage,
    receipt.sellerMandal,
    receipt.sellerDistrict,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center">
      <div className="max-h-[94dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-[#FFFDF0] p-4 shadow-2xl sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
            {te ? 'ఒప్పంద రసీదు' : 'Deal Receipt'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={te ? 'మూసివేయి' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Receipt Card */}
        <div className="space-y-3 rounded-3xl border-2 border-[#0B4D2E] bg-white p-4 shadow-sm">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-[#EAE0C8] pb-3">
            <div className="flex items-center gap-2">
              <RoosterLogo size={38} />
              <div>
                <p className="text-[15px] font-extrabold leading-none">
                  <span className="text-[#0B4D2E]">Kodi</span>
                  <span className="text-[#F97316]">Mitra</span>
                </p>
                <p className="mt-1 text-[11px] font-bold text-[#0B4D2E]">
                  {te ? 'ఒప్పంద రసీదు' : 'Deal Receipt'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[9.5px] font-bold text-[#6B7280]">
                {te ? 'రసీదు నంబర్' : 'Receipt Number'}
              </p>
              <p className="text-[13px] font-extrabold text-[#0B4D2E] tabular-nums">
                {receipt.receiptNumber || '—'}
              </p>
              <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                {receipt.confirmedAtDate || receipt.requestedAtDate}
              </p>
            </div>
          </div>

          {/* Status Banner */}
          <div
            className={`rounded-xl px-3 py-2 text-center text-[12.5px] font-extrabold ${
              status === 'confirmed'
                ? 'bg-[#ECFDF5] text-[#0B4D2E]'
                : status === 'cancelled' || status === 'rejected'
                  ? 'bg-[#FEF2F2] text-[#B91C1C]'
                  : 'bg-[#FFF7ED] text-[#C2410C]'
            }`}
          >
            {formatReceiptStatusLabel(status, te)}
          </div>

          {status === 'cancelled' && receipt.cancelReason && (
            <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11.5px] font-bold text-[#991B1B]">
              {te
                ? `రద్దు కారణం: ${receipt.cancelReason}`
                : `Cancellation reason: ${receipt.cancelReason}`}
            </p>
          )}

          {/* Seller Details */}
          <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] p-3">
            <p className="text-[10px] font-extrabold text-[#F97316]">
              {te ? 'విక్రేత వివరాలు' : 'SELLER DETAILS'}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <p className="text-[14px] font-extrabold text-[#0B4D2E]">
                {receipt.sellerName}
              </p>
              <VerifiedSellerBadge
                verified={receipt.sellerVerified}
                language={language}
                size="xs"
              />
            </div>
            {sellerLocation && (
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#374151]">
                {sellerLocation}
              </p>
            )}
            <p className="text-[11.5px] font-semibold text-[#374151] tabular-nums">
              {te ? 'మొబైల్:' : 'Mobile:'} {receipt.sellerMobile || '—'}
            </p>
          </div>

          {/* Buyer Details */}
          <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] p-3">
            <p className="text-[10px] font-extrabold text-[#F97316]">
              {te ? 'కొనుగోలుదారు వివరాలు' : 'BUYER DETAILS'}
            </p>
            <p className="mt-1 text-[14px] font-extrabold text-[#0B4D2E]">
              {receipt.buyerName}
            </p>
            {receipt.buyerVillage && (
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#374151]">
                {receipt.buyerVillage}
              </p>
            )}
            <p className="text-[11.5px] font-semibold text-[#374151] tabular-nums">
              {te ? 'మొబైల్:' : 'Mobile:'} {receipt.buyerMobile || '—'}
            </p>
          </div>

          {/* Bird / Item Details */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE0C8] bg-white p-2.5">
            <img
              src={receipt.adPhoto}
              alt={te ? receipt.adTitleTe : receipt.adTitleEn || receipt.adTitleTe}
              className="h-18 w-18 shrink-0 rounded-xl object-cover bg-[#F4EFE0]"
            />
            <div className="min-w-0 flex-1 text-[11.5px] font-semibold text-[#374151]">
              <p className="line-clamp-2 text-[13.5px] font-extrabold text-[#0B4D2E]">
                {te ? receipt.adTitleTe : receipt.adTitleEn || receipt.adTitleTe}
              </p>
              {receipt.adBreed && (
                <p>
                  {te ? 'జాతి:' : 'Breed:'} {receipt.adBreed}
                </p>
              )}
              {receipt.adAge && (
                <p>
                  {te ? 'వయస్సు:' : 'Age:'} {receipt.adAge}
                </p>
              )}
              <p>
                {te ? 'పరిమాణం:' : 'Quantity:'} {receipt.quantity}
              </p>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="divide-y divide-[#EAE0C8] rounded-2xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 py-1 text-[12px]">
            <div className="flex items-center justify-between py-2">
              <span className="font-bold text-[#4B5C50]">
                {te ? 'అంగీకరించిన ధర' : 'Agreed Price'}
              </span>
              <span className="text-[16px] font-extrabold text-[#F97316] tabular-nums">
                ₹{receipt.agreedPrice.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-bold text-[#4B5C50]">
                {te ? 'చెల్లింపు విధానం' : 'Payment Method'}
              </span>
              <span className="font-extrabold text-[#0B4D2E]">
                {formatPaymentMethodLabel(receipt.paymentMethod, te)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-bold text-[#4B5C50]">
                {te ? 'అప్పగింత తేదీ' : 'Handover Date'}
              </span>
              <span className="font-extrabold text-[#0B4D2E] tabular-nums">
                {receipt.handoverDate}
              </span>
            </div>
            {receipt.note && (
              <div className="py-2">
                <p className="font-bold text-[#4B5C50]">
                  {te ? 'గమనిక:' : 'Note:'}
                </p>
                <p className="mt-0.5 text-[11.5px] font-semibold text-[#1A1F1C]">
                  {receipt.note}
                </p>
              </div>
            )}
          </div>

          {/* Legal Disclaimer */}
          <p className="text-center text-[10.5px] font-semibold leading-snug text-[#6B7280]">
            {te
              ? 'ఈ రసీదు కొనుగోలుదారు మరియు విక్రేత మధ్య జరిగిన ఒప్పందానికి రుజువు మాత్రమే. KodiMitra ఈ చెల్లింపును వసూలు చేయలేదు.'
              : 'This receipt is a record of the deal between buyer and seller. KodiMitra did not collect this payment.'}
          </p>
          <p className="text-center text-[10px] font-extrabold text-[#0B4D2E]">
            {te
              ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
              : 'Poultry, Goat & Sheep Farm Companion'}
          </p>
        </div>

        {toast && (
          <p className="mt-2 rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0]">
            {toast}
          </p>
        )}

        {/* Share & Download Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busyAction !== 'none'}
            onClick={() => void handleShare()}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#F97316] px-3 text-[13px] font-extrabold text-white shadow-sm disabled:opacity-60"
          >
            {busyAction === 'share' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            <span>{te ? 'రసీదు షేర్ చేయండి' : 'Share Receipt'}</span>
          </button>
          <button
            type="button"
            disabled={busyAction !== 'none'}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#0B4D2E] bg-white px-3 text-[13px] font-extrabold text-[#0B4D2E] disabled:opacity-60"
          >
            {busyAction === 'download' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{te ? 'డౌన్‌లోడ్ రసీదు' : 'Download Receipt'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
