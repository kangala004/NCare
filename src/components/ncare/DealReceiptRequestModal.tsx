import { useState } from 'react';
import { Loader2, ReceiptText, X } from 'lucide-react';
import type {
  DealReceiptPaymentMethod,
  FarmerProfile,
  Language,
  MarketAd,
} from '../../types';
import {
  formatPaymentMethodLabel,
  submitDealReceiptRequest,
} from '../../utils/dealReceiptSync';
import { getTodayISO } from '../../utils/storage';

interface DealReceiptRequestModalProps {
  ad: MarketAd;
  buyerUid: string;
  farmerProfile?: FarmerProfile;
  language: Language;
  onClose: () => void;
  onSubmitted: () => void;
}

const PAYMENT_METHODS: DealReceiptPaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer'];

export function DealReceiptRequestModal({
  ad,
  buyerUid,
  farmerProfile,
  language,
  onClose,
  onSubmitted,
}: DealReceiptRequestModalProps) {
  const te = language === 'te';
  const [agreedPrice, setAgreedPrice] = useState(String(ad.price > 0 ? ad.price : ''));
  const [quantity, setQuantity] = useState(String(Math.max(1, ad.quantity || 1)));
  const [handoverDate, setHandoverDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<DealReceiptPaymentMethod>('Cash');
  const [note, setNote] = useState('');
  const [buyerName, setBuyerName] = useState(farmerProfile?.name || '');
  const [buyerMobile, setBuyerMobile] = useState(farmerProfile?.mobile || '');
  const [buyerVillage, setBuyerVillage] = useState(farmerProfile?.village || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const priceNum = Number(agreedPrice);
    const qtyNum = Number(quantity);
    const cleanName = buyerName.trim();
    const cleanMobile = buyerMobile.replace(/\D/g, '');
    const cleanVillage = buyerVillage.trim();

    if (!cleanName) {
      setErrorMsg(te ? 'దయచేసి మీ పేరు నమోదు చేయండి.' : 'Please enter your name.');
      return;
    }
    if (cleanMobile && !/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg(
        te
          ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 1) {
      setErrorMsg(
        te
          ? 'దయచేసి అంగీకరించిన ధర నమోదు చేయండి.'
          : 'Please enter the agreed price.'
      );
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum < 1) {
      setErrorMsg(
        te ? 'దయచేసి సరైన పరిమాణం నమోదు చేయండి.' : 'Please enter a valid quantity.'
      );
      return;
    }
    if (!handoverDate || handoverDate.length !== 10) {
      setErrorMsg(
        te ? 'దయచేసి అప్పగింత తేదీని ఎంచుకోండి.' : 'Please select a handover date.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitDealReceiptRequest({
        ad,
        buyerUid,
        buyerName: cleanName,
        buyerMobile: cleanMobile,
        buyerVillage: cleanVillage,
        agreedPrice: Math.round(priceNum),
        quantity: Math.round(qtyNum),
        handoverDate,
        paymentMethod,
        note: note.trim() || undefined,
      });
      onSubmitted();
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'OWN_AD') {
        setErrorMsg(
          te
            ? 'మీ స్వంత ప్రకటనకు రసీదు అభ్యర్థించలేరు.'
            : 'You cannot request a receipt for your own ad.'
        );
      } else if (code === 'ALREADY_CONFIRMED') {
        setErrorMsg(
          te
            ? 'ఈ ప్రకటనకు ఇప్పటికే నిర్ధారించిన రసీదు ఉంది.'
            : 'This ad already has a confirmed receipt.'
        );
      } else if (code === 'AD_SOLD') {
        setErrorMsg(
          te ? 'ఈ ప్రకటన ఇప్పటికే అమ్ముడైంది.' : 'This ad is already sold.'
        );
      } else if (code === 'NO_SELLER_ACCOUNT') {
        setErrorMsg(
          te
            ? 'ఈ ప్రకటన ఆన్‌లైన్ విక్రేత ఖాతాకు అనుసంధానం కాలేదు.'
            : 'This listing is not linked to an online seller account.'
        );
      } else {
        setErrorMsg(
          te
            ? 'రసీదు అభ్యర్థన పంపడం విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.'
            : 'Failed to send receipt request. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-[#FFFDF0] p-4 shadow-2xl sm:rounded-3xl">
        <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 flex items-center justify-between border-b border-[#EAE0C8] bg-[#FFFDF0] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B4D2E] text-white">
              <ReceiptText className="h-4 w-4" />
            </span>
            <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
              {te ? 'ఒప్పంద రసీదు అభ్యర్థన' : 'Request Deal Receipt'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={te ? 'మూసివేయి' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 pb-4">
          {/* Auto-filled ad preview */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE0C8] bg-white p-2.5 shadow-xs">
            <img
              src={ad.photos[0]}
              alt={te ? ad.titleTe : ad.titleEn || ad.titleTe}
              className="h-16 w-16 shrink-0 rounded-xl object-cover bg-[#F4EFE0]"
            />
            <div className="min-w-0">
              <p className="line-clamp-2 text-[13.5px] font-extrabold text-[#0B4D2E]">
                {te ? ad.titleTe : ad.titleEn || ad.titleTe}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                {ad.ownerName} · {ad.village}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'అంగీకరించిన ధర (₹) *' : 'Agreed Price (₹) *'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={agreedPrice}
                  onChange={(e) => setAgreedPrice(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[14px] font-extrabold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'పరిమాణం *' : 'Quantity *'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[14px] font-extrabold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'అప్పగింత తేదీ *' : 'Handover Date *'}
              </label>
              <input
                type="date"
                required
                value={handoverDate}
                onChange={(e) => setHandoverDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'చెల్లింపు విధానం *' : 'Payment Method *'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {PAYMENT_METHODS.map((method) => {
                  const selected = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-extrabold transition-colors ${
                        selected
                          ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                          : 'border-[#D7CCB0] bg-[#FFFDF0] text-[#0B4D2E]'
                      }`}
                    >
                      {formatPaymentMethodLabel(method, te)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'మీ పేరు *' : 'Your Name *'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder={te ? 'మీ పేరు' : 'Buyer name'}
                  className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'మీ మొబైల్' : 'Your Mobile'}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={buyerMobile}
                  onChange={(e) => setBuyerMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={te ? '10 అంకెలు' : '10 digits'}
                  className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13px] font-semibold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'మీ గ్రామం' : 'Your Village'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={buyerVillage}
                onChange={(e) => setBuyerVillage(e.target.value)}
                placeholder={te ? 'గ్రామం పేరు' : 'Village'}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'గమనిక (ఐచ్ఛికం)' : 'Note (optional)'}
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  te ? 'అదనపు ఒప్పంద వివరాలు...' : 'Any extra deal note...'
                }
                className="w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 py-2 text-[12.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
              />
            </div>
          </div>

          <p className="rounded-xl border border-[#EAE0C8] bg-white px-3 py-2 text-[11px] font-semibold leading-snug text-[#4B5C50]">
            {te
              ? 'ఈ యాప్‌లో ఎలాంటి చెల్లింపు జరగదు. విక్రేత నిర్ధారించిన తర్వాతే అధికారిక రసీదు రూపొందించబడుతుంది.'
              : 'No payment is collected in the app. The receipt is generated only after the seller confirms.'}
          </p>

          {errorMsg && (
            <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] font-bold text-[#991B1B]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-4 text-[14.5px] font-extrabold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4.5 w-4.5 animate-spin" />}
            <span>{te ? 'రసీదు అభ్యర్థన పంపండి' : 'Send Receipt Request'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
