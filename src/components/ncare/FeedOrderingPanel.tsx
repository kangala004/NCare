import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import type { FeedSupplier, Language, ShopOrderRecord } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';

interface FeedOrderingPanelProps {
  language: Language;
  defaultPricePerKg: number;
  shopOrders: ShopOrderRecord[];
  onPlaceFeedOrder: (order: ShopOrderRecord) => void;
  onDeleteShopOrder: (id: string) => void;
}

const DEFAULT_SUPPLIERS: FeedSupplier[] = [
  {
    id: 'sup-starter',
    name: 'Starter Crumbs (0–4 wks)',
    area: 'Telangana & AP Standard Rate',
    phone: '',
    feedTypes: ['Starter Crumbs', 'Chick Mash'],
    pricePerKg: 38,
    pricePerBag50Kg: 1900,
    note: 'High protein crumble for native chicks (add your dealer phone below).',
  },
  {
    id: 'sup-grower',
    name: 'Grower Mash (5–12 wks)',
    area: 'Telangana & AP Standard Rate',
    phone: '',
    feedTypes: ['Grower Mash', 'Maize Mix'],
    pricePerKg: 34,
    pricePerBag50Kg: 1700,
    note: 'Balanced energy & grains for growing naatu kodi.',
  },
  {
    id: 'sup-layer',
    name: 'Layer Feed (13+ wks)',
    area: 'Telangana & AP Standard Rate',
    phone: '',
    feedTypes: ['Layer Mash', 'Calcium Grit'],
    pricePerKg: 32,
    pricePerBag50Kg: 1600,
    note: 'Calcium-enriched feed for laying hens.',
  },
];

interface CartItem {
  supplier: FeedSupplier;
  unit: 'bag' | 'kg';
  qty: number;
}

export function FeedOrderingPanel({
  language,
  defaultPricePerKg,
  shopOrders,
  onPlaceFeedOrder,
  onDeleteShopOrder,
}: FeedOrderingPanelProps) {
  const te = language === 'te';
  const [suppliers, setSuppliers] = useState<FeedSupplier[]>(() =>
    DEFAULT_SUPPLIERS.map((s) =>
      s.id === 'sup-grower' && defaultPricePerKg > 0
        ? { ...s, pricePerKg: defaultPricePerKg, pricePerBag50Kg: defaultPricePerKg * 50 }
        : s
    )
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [dealerName, setDealerName] = useState('');
  const [dealerArea, setDealerArea] = useState('');
  const [dealerPhone, setDealerPhone] = useState('');
  const [dealerFeedTypes, setDealerFeedTypes] = useState('Starter, Grower, Layer');
  const [dealerPriceKg, setDealerPriceKg] = useState(String(defaultPricePerKg || 34));
  const [orderPhone, setOrderPhone] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [placedBanner, setPlacedBanner] = useState('');
  const [formErr, setFormErr] = useState('');

  const feedOrders = useMemo(
    () => shopOrders.filter((o) => o.category === 'feed'),
    [shopOrders]
  );

  const addToCart = (supplier: FeedSupplier, unit: 'bag' | 'kg') => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.supplier.id === supplier.id && i.unit === unit);
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { supplier, unit, qty: 1 }];
    });
    if (supplier.phone && !orderPhone) {
      setOrderPhone(supplier.phone);
    }
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const unitPrice =
          item.unit === 'bag' ? item.supplier.pricePerBag50Kg : item.supplier.pricePerKg;
        return sum + unitPrice * item.qty;
      }, 0),
    [cart]
  );

  const cleanOrderDigits = orderPhone.replace(/\D/g, '').slice(-10);

  const buildOrderMessage = () => {
    const lines = cart.map((item) => {
      const unitLabel = item.unit === 'bag' ? '50kg bag' : 'kg';
      const unitPrice =
        item.unit === 'bag' ? item.supplier.pricePerBag50Kg : item.supplier.pricePerKg;
      return `• ${item.supplier.name}: ${item.qty} ${unitLabel} × ₹${unitPrice} = ₹${(
        unitPrice * item.qty
      ).toLocaleString('en-IN')}`;
    });
    return [
      te ? 'నమస్కారం, KodiMitra దాణా ఆర్డర్:' : 'Namaskaram, Feed Order from KodiMitra:',
      ...lines,
      `${te ? 'మొత్తం' : 'Total'}: ₹${cartTotal.toLocaleString('en-IN')}`,
      orderNote.trim() ? `${te ? 'గమనిక' : 'Note'}: ${orderNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleAddSupplier = () => {
    const name = dealerName.trim();
    const area = dealerArea.trim();
    const phone = dealerPhone.replace(/\D/g, '').slice(-10);
    const priceKg = Number(dealerPriceKg) || 0;
    if (!name || priceKg <= 0) {
      setFormErr(
        te ? 'సప్లయర్ పేరు మరియు సరైన ధర (₹/kg) నమోదు చేయండి.' : 'Enter supplier name and valid price/kg.'
      );
      return;
    }
    const created: FeedSupplier = {
      id: `sup-custom-${Date.now()}`,
      name,
      area: area || (te ? 'స్థానిక డీలర్' : 'Local Dealer'),
      phone,
      feedTypes: dealerFeedTypes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      pricePerKg: priceKg,
      pricePerBag50Kg: Math.round(priceKg * 50),
      isCustom: true,
    };
    setSuppliers((prev) => [created, ...prev]);
    if (phone) setOrderPhone(phone);
    setDealerName('');
    setDealerArea('');
    setDealerPhone('');
    setFormErr('');
    setShowAddSupplier(false);
  };

  const handleConfirmRecordOrder = () => {
    if (cart.length === 0 || cartTotal <= 0) return;
    const summaryName = cart
      .map((i) => `${i.supplier.name} (${i.qty} ${i.unit === 'bag' ? 'bag' : 'kg'})`)
      .join(', ')
      .slice(0, 120);
    const sellerName = cart[0].supplier.name.slice(0, 60);
    const newOrder: ShopOrderRecord = {
      id: `feed-ord-${Date.now()}`,
      date: getTodayISO(),
      productName: summaryName,
      category: 'feed',
      amount: Math.round(cartTotal),
      commissionPct: 0,
      commissionRs: 0,
      sellerName,
    };
    onPlaceFeedOrder(newOrder);
    setCart([]);
    setOrderNote('');
    setPlacedBanner(
      te
        ? `₹${Math.round(cartTotal).toLocaleString('en-IN')} ఆర్డర్ నమోదైంది & లెక్కలో ఖర్చుగా జోడించబడింది.`
        : `Order of ₹${Math.round(cartTotal).toLocaleString('en-IN')} recorded & auto-added to Money expenses.`
    );
    window.setTimeout(() => setPlacedBanner(''), 4000);
  };

  return (
    <div className="space-y-4">
      {placedBanner && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-xs font-extrabold text-[#14532D]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
          <span>{placedBanner}</span>
        </div>
      )}

      {/* Suppliers Header + Add Local Supplier */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#14532D]">
            <Store className="h-4.5 w-4.5 text-[#16A34A]" />
            <span>{te ? 'దాణా సప్లయర్లు & ధరలు' : 'Feed Suppliers & Rates'}</span>
          </h2>
          <button
            type="button"
            onClick={() => setShowAddSupplier((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#14532D] px-2.5 text-[11px] font-extrabold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{te ? 'డీలర్ చేర్చు' : 'Add Dealer'}</span>
          </button>
        </div>

        {showAddSupplier && (
          <div className="ncare-card space-y-2.5 border-[#14532D]/25 p-3.5">
            <p className="text-xs font-extrabold text-[#14532D]">
              {te ? 'మీ స్థానిక దాణా డీలర్ వివరాలు' : 'Add Your Local Feed Dealer'}
            </p>
            <input
              type="text"
              value={dealerName}
              onChange={(e) => setDealerName(e.target.value)}
              placeholder={te ? 'షాప్ / సప్లయర్ పేరు' : 'Shop / Supplier name'}
              className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={dealerArea}
                onChange={(e) => setDealerArea(e.target.value)}
                placeholder={te ? 'ప్రాంతం / ఊరు' : 'Area / Town'}
                className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-semibold"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={dealerPhone}
                onChange={(e) => setDealerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder={te ? 'ఫోన్ నంబర్' : 'Phone number'}
                className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={dealerFeedTypes}
                onChange={(e) => setDealerFeedTypes(e.target.value)}
                placeholder={te ? 'దాణా రకాలు' : 'Feed types'}
                className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <input
                type="number"
                min={1}
                value={dealerPriceKg}
                onChange={(e) => setDealerPriceKg(e.target.value)}
                placeholder={te ? 'ధర ₹/kg' : 'Price ₹/kg'}
                className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums"
              />
            </div>
            {formErr && (
              <p className="text-[11px] font-bold text-[#DC2626]">{formErr}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAddSupplier}
                className="flex-1 min-h-[40px] rounded-xl bg-[#16A34A] text-xs font-extrabold text-white"
              >
                {te ? 'సప్లయర్ సేవ్ చేయి' : 'Save Supplier'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddSupplier(false)}
                className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-white px-4 text-xs font-bold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {suppliers.map((sup) => (
            <article key={sup.id} className="ncare-card space-y-2.5 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[14.5px] font-extrabold text-[#14532D]">{sup.name}</h3>
                  <p className="text-[11px] font-semibold text-[#4B5C50]">{sup.area}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-[#6B7280]">
                    {sup.feedTypes.join(' · ')}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-[#FFF8E1] px-2.5 py-1.5 text-right">
                  <p className="text-[13px] font-extrabold text-[#F97316] tabular-nums">
                    ₹{sup.pricePerBag50Kg.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[9.5px] font-bold text-[#4B5C50] tabular-nums">
                    {te ? '50kg బస్తా' : '50kg bag'} · ₹{sup.pricePerKg}/kg
                  </p>
                </div>
              </div>

              {sup.note && (
                <p className="text-[10.5px] font-medium text-[#6B7280]">{sup.note}</p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => addToCart(sup, 'bag')}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#14532D] px-2 text-[11px] font-extrabold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{te ? 'బస్తా (50kg)' : 'Add 50kg Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => addToCart(sup, 'kg')}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#14532D]/30 bg-[#F0FDF4] px-2 text-[11px] font-extrabold text-[#14532D]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{te ? 'కిలో (1kg)' : 'Add 1kg'}</span>
                </button>
              </div>
              {sup.phone && (
                <a
                  href={`tel:+91${sup.phone}`}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#14532D]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{sup.phone}</span>
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Cart & Order via WhatsApp / Call */}
      <section className="ncare-card space-y-3 border-[#F97316]/35 p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#14532D]">
            <ShoppingCart className="h-4.5 w-4.5 text-[#F97316]" />
            <span>{te ? 'ఆర్డర్ కార్ట్' : 'Feed Cart'}</span>
          </h2>
          <span className="rounded-lg bg-[#FFF3E0] px-2.5 py-0.5 text-xs font-extrabold text-[#C2410C] tabular-nums">
            ₹{Math.round(cartTotal).toLocaleString('en-IN')}
          </span>
        </div>

        {cart.length === 0 ? (
          <p className="text-xs font-semibold text-[#6B7280]">
            {te
              ? 'పై లిస్టు నుండి బస్తాలు లేదా కిలోలను కార్ట్‌లో జోడించండి.'
              : 'Tap "Add 50kg Bag" or "Add 1kg" above to build your order.'}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-[#F0E8D4]">
              {cart.map((item, idx) => {
                const unitPrice =
                  item.unit === 'bag' ? item.supplier.pricePerBag50Kg : item.supplier.pricePerKg;
                return (
                  <li key={`${item.supplier.id}-${item.unit}`} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#14532D]">
                        {item.supplier.name}
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                        {item.unit === 'bag' ? '50kg bag' : '1kg'} · ₹{unitPrice}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(idx, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE0C8] bg-[#FFFDF7]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(idx, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#14532D] text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-2 border-t border-[#F0E8D4] pt-2.5">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={orderPhone}
                onChange={(e) => setOrderPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder={te ? 'డీలర్ ఫోన్ నంబర్ (కాల్ / WhatsApp కోసం)' : 'Dealer phone (for Call / WhatsApp)'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums"
              />
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder={te ? 'డెలివరీ చిరునామా / గమనిక' : 'Delivery village / note'}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={
                    cleanOrderDigits.length === 10
                      ? `https://wa.me/91${cleanOrderDigits}?text=${encodeURIComponent(buildOrderMessage())}`
                      : `https://wa.me/?text=${encodeURIComponent(buildOrderMessage())}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] text-xs font-extrabold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{te ? 'WhatsApp ఆర్డర్' : 'Order WhatsApp'}</span>
                </a>
                {cleanOrderDigits.length === 10 ? (
                  <a
                    href={`tel:+91${cleanOrderDigits}`}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-xs font-extrabold text-white"
                  >
                    <Phone className="h-4 w-4" />
                    <span>{te ? 'కాల్ చేయండి' : 'Call Dealer'}</span>
                  </a>
                ) : (
                  <span className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] text-[10.5px] font-bold text-[#6B7280]">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{te ? 'నంబర్ ఇవ్వండి' : 'Enter Phone'}</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleConfirmRecordOrder}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-xs font-extrabold text-white shadow-xs"
              >
                <Truck className="h-4 w-4" />
                <span>
                  {te
                    ? `ఆర్డర్ సేవ్ & ₹${Math.round(cartTotal).toLocaleString('en-IN')} ఖర్చుగా లెక్కలో వేయి`
                    : `Save Order & Auto-Add ₹${Math.round(cartTotal).toLocaleString('en-IN')} Expense`}
                </span>
              </button>
            </div>
          </>
        )}
      </section>

      {/* Order History */}
      <section className="ncare-card p-4">
        <h2 className="text-[14.5px] font-extrabold text-[#14532D]">
          {te ? 'దాణా ఆర్డర్ చరిత్ర' : 'Order History'}
        </h2>
        {feedOrders.length === 0 ? (
          <p className="mt-2 text-xs font-semibold text-[#6B7280]">
            {te ? 'ఇంకా దాణా ఆర్డర్లు లేవు.' : 'No feed orders recorded yet.'}
          </p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#F0E8D4]">
            {feedOrders.map((ord) => (
              <li key={ord.id} className="flex items-start justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#14532D]">{ord.productName}</p>
                  <p className="text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                    {formatShortDate(ord.date, language)} · ₹{ord.amount.toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteShopOrder(ord.id)}
                  aria-label="Delete order"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
