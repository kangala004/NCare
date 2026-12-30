import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type {
  EggBookingItemKey,
  EggBookingRecord,
  FarmerProfile,
  Language,
} from '../../types';
import { addDaysISO, getTodayISO } from '../../utils/storage';

interface EggsWhatsAppBookingProps {
  language: Language;
  defaultEggPrice: number;
  farmerProfile?: FarmerProfile;
  sellerWhatsAppNumber: string;
  bookings: EggBookingRecord[];
  onChangeSellerPhone: (phone: string) => void;
  onSaveBooking: (booking: EggBookingRecord) => void;
  onDeleteBooking: (id: string) => void;
}

const BOOKING_ITEMS: Array<{
  key: EggBookingItemKey;
  te: string;
  en: string;
  unitTe: string;
  unitEn: string;
  emoji: string;
  image: string;
  defaultQty: number;
  step: number;
}> = [
  {
    key: 'eggs',
    te: 'నాటు కోడి గుడ్లు',
    en: 'Naatu Kodi Eggs',
    unitTe: 'గుడ్డుకు',
    unitEn: 'per egg',
    emoji: '🥚',
    image: ASSETS.farmEggsHarvest,
    defaultQty: 30,
    step: 5,
  },
  {
    key: 'chicks',
    te: 'పిల్లలు',
    en: 'Chicks (Pillalu)',
    unitTe: 'పిల్లకు',
    unitEn: 'per chick',
    emoji: '🐥',
    image: ASSETS.breedChicks,
    defaultQty: 0,
    step: 5,
  },
  {
    key: 'rooster',
    te: 'కోడిపుంజు',
    en: 'Rooster (Kodipunju)',
    unitTe: 'ఒక్కటికి',
    unitEn: 'per bird',
    emoji: '🐓',
    image: ASSETS.rooster,
    defaultQty: 0,
    step: 1,
  },
  {
    key: 'hen',
    te: 'కోడిపెట్ట',
    en: 'Hen (Kodipetta)',
    unitTe: 'ఒక్కటికి',
    unitEn: 'per bird',
    emoji: '🐔',
    image: ASSETS.breedNaatuHen,
    defaultQty: 0,
    step: 1,
  },
];

function cleanIndianPhone(val: string): string {
  const digits = val.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function EggsWhatsAppBooking({
  language,
  defaultEggPrice,
  farmerProfile,
  sellerWhatsAppNumber,
  bookings,
  onChangeSellerPhone,
  onSaveBooking,
  onDeleteBooking,
}: EggsWhatsAppBookingProps) {
  const te = language === 'te';
  const today = getTodayISO();

  const [quantities, setQuantities] = useState<Record<EggBookingItemKey, number>>({
    eggs: 30,
    chicks: 0,
    rooster: 0,
    hen: 0,
  });

  const [prices, setPrices] = useState<Record<EggBookingItemKey, number>>({
    eggs: defaultEggPrice > 0 ? Math.max(defaultEggPrice, 12) : 12,
    chicks: 110,
    rooster: 1200,
    hen: 750,
  });

  const [customerName, setCustomerName] = useState(farmerProfile?.name || '');
  const [customerPhone, setCustomerPhone] = useState(farmerProfile?.mobile || '');
  const [village, setVillage] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(addDaysISO(today, 1));
  const [note, setNote] = useState('');
  const [sellerPhoneInput, setSellerPhoneInput] = useState(
    sellerWhatsAppNumber || ''
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedLines = useMemo(
    () =>
      BOOKING_ITEMS.filter((item) => (quantities[item.key] || 0) > 0).map((item) => ({
        ...item,
        qty: quantities[item.key] || 0,
        rate: Math.max(0, prices[item.key] || 0),
        subtotal: (quantities[item.key] || 0) * Math.max(0, prices[item.key] || 0),
      })),
    [quantities, prices]
  );

  const totalCount = selectedLines.reduce((sum, l) => sum + l.qty, 0);
  const totalAmount = selectedLines.reduce((sum, l) => sum + l.subtotal, 0);
  const cleanSellerPhone = cleanIndianPhone(sellerPhoneInput);

  const bookingMessage = useMemo(() => {
    const header = te
      ? '🐔 *KodiMitra నాటుకోడి బుకింగ్ ఆర్డర్*'
      : '🐔 *KodiMitra Country Chicken Booking Order*';
    const itemLines =
      selectedLines.length > 0
        ? selectedLines
            .map(
              (l) =>
                `• ${l.emoji} ${te ? l.te : l.en}: ${l.qty} × ₹${l.rate} = ₹${l.subtotal.toLocaleString('en-IN')}`
            )
            .join('\n')
        : te
        ? '• (ఏవీ ఎంచుకోలేదు)'
        : '• (No items selected)';
    const details = te
      ? [
          `👤 పేరు: ${customerName.trim() || 'కస్టమర్'}`,
          customerPhone.trim() ? `📞 మొబైల్: +91 ${cleanIndianPhone(customerPhone)}` : '',
          village.trim() ? `📍 గ్రామం: ${village.trim()}` : '',
          deliveryDate ? `📅 డెలివరీ తేదీ: ${deliveryDate}` : '',
          note.trim() ? `📝 గమనిక: ${note.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `👤 Name: ${customerName.trim() || 'Customer'}`,
          customerPhone.trim() ? `📞 Mobile: +91 ${cleanIndianPhone(customerPhone)}` : '',
          village.trim() ? `📍 Village: ${village.trim()}` : '',
          deliveryDate ? `📅 Delivery Date: ${deliveryDate}` : '',
          note.trim() ? `📝 Note: ${note.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n');

    return te
      ? `${header}\n\n${itemLines}\n\n💰 *మొత్తం అంచనా: ₹${totalAmount.toLocaleString('en-IN')}*\n\n${details}\n\nదయచేసి లభ్యతను నిర్ధారించండి.`
      : `${header}\n\n${itemLines}\n\n💰 *Estimated Total: ₹${totalAmount.toLocaleString('en-IN')}*\n\n${details}\n\nPlease confirm availability.`;
  }, [selectedLines, customerName, customerPhone, village, deliveryDate, note, totalAmount, te]);

  const whatsappUrl =
    cleanSellerPhone.length === 10
      ? `https://wa.me/91${cleanSellerPhone}?text=${encodeURIComponent(bookingMessage)}`
      : '#';

  const adjustQty = (key: EggBookingItemKey, delta: number) => {
    setErrorMsg('');
    setQuantities((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(999, (prev[key] || 0) + delta)),
    }));
  };

  const setQtyDirect = (key: EggBookingItemKey, raw: string) => {
    setErrorMsg('');
    const num = Math.max(0, Math.min(999, Math.round(Number(raw) || 0)));
    setQuantities((prev) => ({ ...prev, [key]: num }));
  };

  const setPriceDirect = (key: EggBookingItemKey, raw: string) => {
    const num = Math.max(0, Math.min(50000, Math.round(Number(raw) || 0)));
    setPrices((prev) => ({ ...prev, [key]: num }));
  };

  const handleBookClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (selectedLines.length === 0) {
      e.preventDefault();
      setErrorMsg(
        te
          ? 'కనీసం ఒకటి ఎంచుకోండి (గుడ్లు, పిల్లలు, కోడిపుంజు లేదా కోడిపెట్ట).'
          : 'Select at least one item to book.'
      );
      return;
    }
    if (cleanSellerPhone.length !== 10) {
      e.preventDefault();
      setErrorMsg(
        te
          ? 'సరైన 10 అంకెల సెల్లర్ వాట్సాప్ నంబర్ నమోదు చేయండి.'
          : 'Enter a valid 10-digit WhatsApp seller number.'
      );
      return;
    }
    setErrorMsg('');
    onChangeSellerPhone(cleanSellerPhone);

    const record: EggBookingRecord = {
      id: `bk-${Date.now()}`,
      createdAt: today,
      deliveryDate: deliveryDate || today,
      customerName: customerName.trim() || (te ? 'కస్టమర్' : 'Customer'),
      customerPhone: cleanIndianPhone(customerPhone),
      village: village.trim(),
      note: note.trim() || undefined,
      items: { ...quantities },
      totalAmount,
      whatsappNumber: cleanSellerPhone,
    };
    onSaveBooking(record);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(bookingMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const buildHistoryWhatsAppUrl = (bk: EggBookingRecord) => {
    const lines = BOOKING_ITEMS.filter((item) => (bk.items[item.key] || 0) > 0)
      .map((item) => `• ${item.emoji} ${item.te}: ${bk.items[item.key]}`)
      .join('\n');
    const txt = `🐔 *KodiMitra బుకింగ్ రీ-కన్ఫర్మ్*\n${lines}\n💰 మొత్తం: ₹${bk.totalAmount.toLocaleString('en-IN')}\n👤 పేరు: ${bk.customerName}${bk.village ? `\n📍 గ్రామం: ${bk.village}` : ''}\n📅 తేదీ: ${bk.deliveryDate}`;
    return `https://wa.me/91${cleanIndianPhone(bk.whatsappNumber)}?text=${encodeURIComponent(txt)}`;
  };

  return (
    <div className="space-y-4">
      {/* Dark Green Header Summary Card */}
      <section className="rounded-[22px] bg-[#14532D] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#FFE082]">
              {te ? '💬 నేరుగా WhatsApp లో ఆర్డర్' : '💬 Direct WhatsApp Order'}
            </p>
            <h2 className="mt-1 text-[20px] font-extrabold leading-tight">
              {te
                ? 'నాటు కోడి గుడ్లు, పిల్లలు, కోడిపుంజు & కోడిపెట్ట బుకింగ్'
                : 'Naatu Kodi Eggs, Chicks, Rooster & Hen Booking'}
            </h2>
          </div>
          <span className="shrink-0 rounded-full bg-[#FF7A00] px-2.5 py-1 text-[10px] font-extrabold text-white">
            {te ? 'ఆన్‌లైన్' : 'WhatsApp'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-white/12 px-3 py-2">
            <p className="text-[10.5px] font-bold text-[#BBF7D0]">
              {te ? 'ఎంచుకున్న సంఖ్య' : 'Total Qty'}
            </p>
            <p className="text-xl font-extrabold text-white tabular-nums">
              {totalCount}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 px-3 py-2">
            <p className="text-[10.5px] font-bold text-[#FFE082]">
              {te ? 'అంచనా మొత్తం' : 'Estimated Total'}
            </p>
            <p className="text-xl font-extrabold text-[#FFE082] tabular-nums">
              ₹{totalAmount.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Selectable Booking Cards: Eggs, Chicks, Rooster, Hen */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? 'ఏవి బుక్ చేయాలి?' : 'Select Items to Book'}
          </h3>
          <span className="text-[11px] font-bold text-[#6B7280]">
            {te ? 'సంఖ్య & ధర మార్చుకోవచ్చు' : 'Adjust qty & rate'}
          </span>
        </div>

        {BOOKING_ITEMS.map((item) => {
          const qty = quantities[item.key] || 0;
          const rate = prices[item.key] || 0;
          const active = qty > 0;
          return (
            <article
              key={item.key}
              className={`ncare-card p-3 transition-all ${
                active ? 'border-2 border-[#14532D] bg-[#F0FDF4]' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.en}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-[15px] font-extrabold text-[#14532D]">
                    {item.emoji} {item.te}
                  </h4>
                  <p className="text-[10.5px] font-semibold text-[#6B7280]">
                    {item.en}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-[#FF7A00]">₹</span>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`${item.en} price`}
                      value={rate}
                      onChange={(e) => setPriceDirect(item.key, e.target.value)}
                      className="h-7 w-[70px] rounded-lg border border-[#EAE0C8] bg-white px-2 text-xs font-extrabold text-[#1A1F1C] tabular-nums focus:border-[#14532D] focus:outline-none"
                    />
                    <span className="text-[10px] font-bold text-[#4B5C50]">
                      / {te ? item.unitTe : item.unitEn}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#EAE0C8]/70 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustQty(item.key, -item.step)}
                    aria-label={`Decrease ${item.en}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE0C8] bg-white text-[#14532D]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`${item.en} quantity`}
                    value={qty}
                    onChange={(e) => setQtyDirect(item.key, e.target.value)}
                    className="h-9 w-[60px] rounded-xl border-2 border-[#EAE0C8] bg-white text-center text-sm font-extrabold text-[#14532D] tabular-nums focus:border-[#FF7A00] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => adjustQty(item.key, item.step)}
                    aria-label={`Increase ${item.en}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14532D] text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="text-right">
                  <p className="text-[10px] font-bold text-[#6B7280]">
                    {te ? 'మొత్తం' : 'Subtotal'}
                  </p>
                  <p className="text-[15px] font-extrabold text-[#FF7A00] tabular-nums">
                    ₹{(qty * rate).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Customer & Seller WhatsApp Details Form */}
      <section className="ncare-card space-y-2.5 p-4">
        <h3 className="text-[14.5px] font-extrabold text-[#14532D]">
          {te ? 'బుకింగ్ వివరాలు' : 'Booking Details'}
        </h3>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-extrabold text-[#14532D]">
              {te ? 'మీ పేరు' : 'Your Name'}
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={te ? 'ఉదా: రాజు' : 'e.g. Raju'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-extrabold text-[#14532D]">
              {te ? 'మొబైల్' : 'Mobile'}
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="98XXXXXXXX"
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-extrabold text-[#14532D]">
              {te ? 'గ్రామం / పట్టణం' : 'Village / Town'}
            </label>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={te ? 'ఉదా: కొత్తగూడెం' : 'e.g. Kothagudem'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-[#14532D]">
              <Calendar className="h-3 w-3 text-[#FF7A00]" />
              <span>{te ? 'తేదీ' : 'Delivery Date'}</span>
            </label>
            <input
              type="date"
              value={deliveryDate}
              min={today}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-xs font-bold text-[#14532D] focus:border-[#14532D] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-extrabold text-[#14532D]">
            {te ? 'గమనిక (ఐచ్ఛికం)' : 'Note (Optional)'}
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              te
                ? 'ఉదా: ఉదయం 8 గంటలకు పికప్ / హోమ్ డెలివరీ'
                : 'e.g. Morning pickup or tray packing'
            }
            className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C] focus:border-[#14532D] focus:outline-none"
          />
        </div>

        {/* Editable Seller WhatsApp Number */}
        <div className="rounded-xl border border-[#FF7A00]/35 bg-[#FFF8E1] p-2.5">
          <label
            htmlFor="seller-whatsapp-phone"
            className="mb-1 block text-[11px] font-extrabold text-[#14532D]"
          >
            {te
              ? 'సెల్లర్ WhatsApp నంబర్ (మార్చవచ్చు)'
              : 'Seller WhatsApp Number (editable)'}
          </label>
          <div className="flex items-center gap-2">
            <span className="inline-flex min-h-[40px] items-center rounded-xl bg-white px-2.5 text-xs font-extrabold text-[#14532D] border border-[#EAE0C8]">
              +91
            </span>
            <input
              id="seller-whatsapp-phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={sellerPhoneInput}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                setSellerPhoneInput(digits);
                if (digits.length === 10) onChangeSellerPhone(digits);
              }}
              placeholder="9XXXXXXXXX"
              className="min-h-[40px] flex-1 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-extrabold tabular-nums text-[#1A1F1C] focus:border-[#FF7A00] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {errorMsg && (
        <p className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-extrabold text-[#B91C1C]">
          {errorMsg}
        </p>
      )}

      {/* Primary WhatsApp Booking Button + Copy & Call */}
      <section className="space-y-2">
        <a
          href={whatsappUrl}
          target={selectedLines.length > 0 && cleanSellerPhone.length === 10 ? '_blank' : undefined}
          rel={selectedLines.length > 0 && cleanSellerPhone.length === 10 ? 'noopener noreferrer' : undefined}
          onClick={handleBookClick}
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] px-4 text-[15.5px] font-extrabold text-white shadow-[0_8px_20px_rgba(255,122,0,0.35)] transition-transform active:scale-[0.99]"
        >
          <MessageCircle className="h-5 w-5" />
          <span>
            {te
              ? `WhatsApp లో బుక్ చేయండి (₹${totalAmount.toLocaleString('en-IN')})`
              : `Book on WhatsApp (₹${totalAmount.toLocaleString('en-IN')})`}
          </span>
        </a>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white text-xs font-extrabold text-[#14532D] shadow-xs"
          >
            {copied ? <Check className="h-4 w-4 text-[#16A34A]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? (te ? 'కాపీ అయింది!' : 'Copied!') : te ? 'మెసేజ్ కాపీ' : 'Copy Order'}</span>
          </button>

          <a
            href={cleanSellerPhone.length === 10 ? `tel:+91${cleanSellerPhone}` : '#'}
            onClick={(e) => {
              if (cleanSellerPhone.length !== 10) e.preventDefault();
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-xs font-extrabold text-white shadow-xs"
          >
            <Phone className="h-4 w-4" />
            <span>{te ? 'ఫోన్ కాల్' : 'Call Seller'}</span>
          </a>
        </div>
      </section>

      {/* Saved Recent WhatsApp Bookings */}
      {bookings.length > 0 && (
        <section className="ncare-card space-y-2.5 p-4">
          <h3 className="text-[14px] font-extrabold text-[#14532D]">
            {te ? 'ఇటీవలి బుకింగ్స్' : 'Recent Bookings'} ({bookings.length})
          </h3>
          <div className="space-y-2">
            {bookings.slice(0, 6).map((bk) => (
              <div
                key={bk.id}
                className="rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#14532D]">
                      {bk.customerName}
                      {bk.village ? ` · ${bk.village}` : ''}
                    </p>
                    <p className="text-[10px] font-semibold text-[#6B7280]">
                      {te ? 'డెలివరీ' : 'Delivery'}: {bk.deliveryDate}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-[#FF7A00] tabular-nums">
                    ₹{bk.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap gap-1">
                  {BOOKING_ITEMS.filter((item) => (bk.items[item.key] || 0) > 0).map(
                    (item) => (
                      <span
                        key={item.key}
                        className="rounded-full bg-[#FFF8E1] px-2 py-0.5 text-[10px] font-bold text-[#14532D]"
                      >
                        {item.emoji} {item.te}: {bk.items[item.key]}
                      </span>
                    )
                  )}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <a
                    href={buildHistoryWhatsAppUrl(bk)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[32px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#14532D] px-2 text-[10.5px] font-extrabold text-white"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>{te ? 'మళ్లీ WhatsApp పంపండి' : 'Send Again'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteBooking(bk.id)}
                    aria-label="Delete booking"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
