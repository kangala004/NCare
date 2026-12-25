import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { MARKET_CATEGORIES } from '../../data/marketAdsData';
import type { BuyRequest, FarmerProfile, Language, MarketAdCategory } from '../../types';
import {
  createBuyRequestInCloud,
  deleteBuyRequestFromCloud,
  mapDocToBuyRequest,
  markBuyRequestFulfilledInCloud,
  sanitizeIndianPhone,
} from '../../utils/buyRequestsSync';
import { formatShortDate } from '../../utils/storage';

interface BuyRequestsPanelProps {
  language: Language;
  cloudSignedIn: boolean;
  currentUid?: string;
  farmerProfile?: FarmerProfile;
  cloudSigningIn?: boolean;
  onCloudSignIn?: () => void;
}

const REQUEST_CATEGORIES = MARKET_CATEGORIES.filter(
  (c): c is typeof c & { id: MarketAdCategory } => c.id !== 'all'
);

export function BuyRequestsPanel({
  language,
  cloudSignedIn,
  currentUid,
  farmerProfile,
  cloudSigningIn = false,
  onCloudSignIn,
}: BuyRequestsPanelProps) {
  const te = language === 'te';
  const [requests, setRequests] = useState<BuyRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form fields
  const [category, setCategory] = useState<MarketAdCategory>('gudlu');
  const [quantity, setQuantity] = useState('50');
  const [budget, setBudget] = useState('');
  const [village, setVillage] = useState('');
  const [note, setNote] = useState('');
  const [buyerName, setBuyerName] = useState(farmerProfile?.name || '');
  const [buyerPhone, setBuyerPhone] = useState(farmerProfile?.mobile || '');

  useEffect(() => {
    if (!cloudSignedIn || !currentUid) {
      setRequests([]);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'buyRequests'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => mapDocToBuyRequest(d.id, d.data()));
        setRequests(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setErrorMsg(
          te
            ? 'కొనుగోలు అవసరాల జాబితా లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.'
            : 'Could not load buy requests. Please retry.'
        );
        handleFirestoreError(err, OperationType.LIST, 'buyRequests');
      }
    );
    return () => unsub();
  }, [cloudSignedIn, currentUid, te]);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2500);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUid) return;
    setErrorMsg('');

    const cleanName = buyerName.trim();
    const cleanPhone = sanitizeIndianPhone(buyerPhone);
    const cleanVillage = village.trim();
    const qtyNum = Math.round(Number(quantity) || 0);
    const budgetNum = Math.max(0, Math.round(Number(budget) || 0));

    if (!cleanName) {
      setErrorMsg(te ? 'మీ పేరు నమోదు చేయండి.' : 'Enter your name.');
      return;
    }
    if (!cleanPhone) {
      setErrorMsg(
        te
          ? 'సరైన 10 అంకెల మొబైల్ నంబర్ (6-9 తో ప్రారంభమయ్యేది) నమోదు చేయండి.'
          : 'Enter a valid 10-digit Indian mobile number.'
      );
      return;
    }
    if (!cleanVillage) {
      setErrorMsg(te ? 'మీ గ్రామం / పట్టణం పేరు నమోదు చేయండి.' : 'Enter village or town.');
      return;
    }
    if (qtyNum < 1) {
      setErrorMsg(te ? 'సరైన సంఖ్య నమోదు చేయండి.' : 'Enter a valid quantity.');
      return;
    }

    setSubmitting(true);
    try {
      await createBuyRequestInCloud({
        ownerUid: currentUid,
        ownerName: cleanName,
        ownerPhone: cleanPhone,
        category,
        quantity: qtyNum,
        budgetPerUnit: budgetNum,
        village: cleanVillage,
        note: note.trim(),
      });
      setQuantity('50');
      setBudget('');
      setNote('');
      setShowForm(false);
      showNotice(
        te
          ? 'మీ కొనుగోలు అవసరం లైవ్‌లో పోస్ట్ అయింది!'
          : 'Your buy request is now live!'
      );
    } catch {
      setErrorMsg(
        te
          ? 'పోస్ట్ చేయడం విఫలమైంది. ఇంటర్నెట్ చెక్ చేసి మళ్లీ ప్రయత్నించండి.'
          : 'Failed to post request. Check connection and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFulfill = async (req: BuyRequest) => {
    try {
      await markBuyRequestFulfilledInCloud(req);
      showNotice(te ? 'పూర్తి (Fulfilled) గా మార్చబడింది!' : 'Marked as fulfilled!');
    } catch {
      setErrorMsg(te ? 'అప్‌డేట్ విఫలమైంది.' : 'Update failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteBuyRequestFromCloud(id);
      setConfirmDeleteId(null);
      showNotice(te ? 'రిక్వెస్ట్ తొలగించబడింది.' : 'Request deleted.');
    } catch {
      setErrorMsg(te ? 'తొలగించడం విఫలమైంది.' : 'Delete failed.');
    }
  };

  const getCatMeta = (catId: MarketAdCategory) =>
    REQUEST_CATEGORIES.find((c) => c.id === catId) || REQUEST_CATEGORIES[0];

  if (!cloudSignedIn || !currentUid) {
    return (
      <div className="ncare-card space-y-3 p-5 text-center">
        <ShoppingBag className="mx-auto h-9 w-9 text-[#FF7A00]" />
        <h2 className="text-[16px] font-extrabold text-[#14532D]">
          {te ? 'కొనుగోలు అవసరం (Want to Buy)' : 'Want-to-Buy Requests'}
        </h2>
        <p className="text-[12px] font-semibold leading-relaxed text-[#4B5C50]">
          {te
            ? '“నాకు 50 నాటుకోడి గుడ్లు / 20 పిల్లలు కావాలి” అని అందరి రైతులకు కనిపించేలా లైవ్‌లో పోస్ట్ చేయడానికి Google లాగిన్ చేయండి.'
            : 'Sign in with Google to view live buyer requests or post what Nattu Kodi stock you need.'}
        </p>
        {onCloudSignIn && (
          <button
            type="button"
            disabled={cloudSigningIn}
            onClick={onCloudSignIn}
            className="min-h-[42px] w-full rounded-xl bg-[#14532D] px-4 text-[13px] font-extrabold text-white shadow-sm disabled:opacity-60"
          >
            {cloudSigningIn
              ? '...'
              : te ? 'Google లాగిన్ చేయండి' : 'Sign in with Google'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header Action Card */}
      <div className="ncare-card flex items-center justify-between gap-2.5 p-3">
        <div className="min-w-0">
          <p className="text-[13.5px] font-extrabold text-[#14532D]">
            {te ? 'రైతుల కొనుగోలు అవసరాలు' : 'Live Buyer Requests'}
          </p>
          <p className="text-[10.5px] font-semibold text-[#4B5C50]">
            {te
              ? 'మీ వద్ద స్టాక్ ఉంటే నేరుగా కాల్ / WhatsApp చేయండి'
              : 'Have stock? Call or WhatsApp the buyer directly'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setErrorMsg('');
          }}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-[#FF7A00] px-3 text-[11.5px] font-extrabold text-white shadow-xs"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showForm ? (te ? 'మూసివేయి' : 'Close') : te ? 'నాకు కావాలి' : 'Post Need'}</span>
        </button>
      </div>

      {toastMsg && (
        <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3 py-2 text-center text-[11.5px] font-extrabold text-[#14532D]">
          ✅ {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11.5px] font-semibold text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* Post Want-to-Buy Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-2.5 p-3.5">
          <h3 className="text-[14px] font-extrabold text-[#14532D]">
            {te ? 'మీ కొనుగోలు అవసరం పోస్ట్ చేయండి' : 'Post Your Requirement'}
          </h3>

          {/* Category Chips */}
          <div className="grid grid-cols-2 gap-1.5">
            {REQUEST_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[36px] rounded-xl border px-2 text-[11.5px] font-extrabold transition-colors ${
                    active
                      ? 'border-[#14532D] bg-[#14532D] text-white'
                      : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]'
                  }`}
                >
                  {cat.emoji} {te ? cat.te : cat.en}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'ఎన్ని కావాలి? *' : 'Quantity *'}
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'ఆశించిన ధర ₹ (0=బేరం)' : 'Budget ₹ (0=Open)'}
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="0"
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              />
            </div>
          </div>

          <input
            type="text"
            maxLength={80}
            required
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            placeholder={te ? 'మీ గ్రామం / పట్టణం *' : 'Village / Town *'}
            className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13px] font-semibold"
          />

          <input
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={te ? 'గమనిక (ఉదా: నాటుకోడి గుడ్లు, వెంటనే కావాలి)' : 'Note (e.g. Healthy chicks needed soon)'}
            className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[12.5px]"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={60}
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder={te ? 'మీ పేరు *' : 'Your Name *'}
              className="min-h-[40px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13px] font-semibold"
            />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={te ? 'ఫోన్ (10 అంకెలు) *' : 'Mobile (10 digit) *'}
              className="min-h-[40px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13px] font-bold tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-[#14532D] text-[13.5px] font-extrabold text-white shadow-xs disabled:opacity-60"
          >
            {submitting
              ? te ? 'పోస్ట్ అవుతోంది...' : 'Posting...'
              : te ? 'లైవ్‌లో పోస్ట్ చేయండి' : 'Post Live Requirement'}
          </button>
        </form>
      )}

      {/* Requests List */}
      {loading ? (
        <div className="ncare-card p-6 text-center text-[12.5px] font-bold text-[#4B5C50]">
          {te ? 'లోడ్ అవుతోంది...' : 'Loading live requests...'}
        </div>
      ) : requests.length === 0 ? (
        <div className="ncare-card p-6 text-center">
          <p className="text-2xl" aria-hidden="true">📋</p>
          <p className="mt-1.5 text-[13px] font-extrabold text-[#14532D]">
            {te ? 'ప్రస్తుతం కొనుగోలు అవసరాలు ఏవీ లేవు' : 'No live buy requests yet'}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
            {te
              ? 'పైన "+ నాకు కావాలి" నొక్కి మొదటి రిక్వెస్ట్ పెట్టండి.'
              : 'Tap "+ Post Need" above to share your requirement.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {requests.map((req) => {
            const cat = getCatMeta(req.category);
            const isMine = req.ownerUid === currentUid;
            const isFulfilled = req.status === 'fulfilled';
            const confirming = confirmDeleteId === req.id;

            const waText = te
              ? `నమస్కారం ${req.ownerName} గారు 🙏\nSV Farms లో మీ కొనుగోలు అవసరం చూశాను: *${req.quantity} ${cat.te}* (${req.village}).\nనా వద్ద స్టాక్ అందుబాటులో ఉంది. దయచేసి మాట్లాడదాం!`
              : `Namaskaram ${req.ownerName} garu 🙏\nI saw your requirement on SV Farms: *${req.quantity} ${cat.en}* (${req.village}).\nI have stock available. Let's connect!`;

            return (
              <article
                key={req.id}
                className={`ncare-card space-y-2 p-3.5 ${
                  isFulfilled ? 'border-[#BBF7D0] bg-[#F0FDF4] opacity-85' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#FFF3E0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#C2410C]">
                      {cat.emoji} {te ? cat.te : cat.en}
                    </span>
                    <span className="rounded-lg bg-[#14532D] px-2 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                      {te ? `కావాల్సినవి: ${req.quantity}` : `Need: ${req.quantity}`}
                    </span>
                    {isFulfilled && (
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#16A34A] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        <CheckCircle2 className="h-3 w-3" />
                        {te ? 'పూర్తి' : 'Fulfilled'}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-extrabold text-[#FF7A00] tabular-nums">
                    {req.budgetPerUnit > 0
                      ? `₹${req.budgetPerUnit.toLocaleString('en-IN')}`
                      : te ? 'ధర చెప్పండి' : 'Open'}
                  </span>
                </div>

                {req.note && (
                  <p className="text-[12.5px] font-semibold leading-snug text-[#1A1F1C]">
                    {req.note}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#4B5C50]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#FF7A00]" />
                    <span className="font-bold text-[#14532D]">{req.village}</span>
                    <span>· {req.ownerName}</span>
                  </span>
                  <span className="text-[10px] tabular-nums">
                    {formatShortDate(req.createdAtDate, language)}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1.5 border-t border-[#F2E9D2] pt-2">
                  {isMine ? (
                    <>
                      {!isFulfilled && (
                        <button
                          type="button"
                          onClick={() => void handleFulfill(req)}
                          className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#14532D] px-2.5 text-[11.5px] font-extrabold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{te ? 'దొరికింది (పూర్తి)' : 'Mark Fulfilled'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirming) {
                            void handleDelete(req.id);
                          } else {
                            setConfirmDeleteId(req.id);
                          }
                        }}
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-3 text-[11px] font-extrabold ${
                          confirming
                            ? 'bg-[#DC2626] text-white'
                            : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#B91C1C]'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{confirming ? (te ? 'తొలగించు?' : 'Delete?') : te ? 'తొలగించు' : 'Delete'}</span>
                      </button>
                    </>
                  ) : !isFulfilled ? (
                    <>
                      <a
                        href={`tel:+91${req.ownerPhone}`}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#14532D] px-2 text-[11.5px] font-extrabold text-white"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{te ? 'కాల్' : 'Call'}</span>
                      </a>
                      <a
                        href={`https://wa.me/91${req.ownerPhone}?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#16A34A] px-2 text-[11.5px] font-extrabold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
