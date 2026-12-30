import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import type { Language, ShopOrderRecord } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';

type ShopFilter = 'all' | 'feed' | 'medicine' | 'equipment';

interface CatalogProduct {
  id: string;
  nameTe: string;
  nameEn: string;
  category: 'feed' | 'medicine' | 'equipment';
  pack: string;
  price: number;
  commissionPct: number;
  sellerName: string;
  emoji: string;
}

const SHOP_CATALOG: CatalogProduct[] = [
  {
    id: 'prod-grower-feed',
    nameTe: 'నాటు కోళ్ల గ్రోవర్ దాణా',
    nameEn: 'Naatu Kodi Grower Feed',
    category: 'feed',
    pack: '25 kg బస్తా',
    price: 950,
    commissionPct: 5,
    sellerName: 'పార్ట్‌నర్ ఫీడ్ సప్లయర్',
    emoji: '🌾',
  },
  {
    id: 'prod-starter-feed',
    nameTe: 'కోడిపిల్లల స్టార్టర్ ఫీడ్',
    nameEn: 'Chick Starter Feed',
    category: 'feed',
    pack: '10 kg బస్తా',
    price: 450,
    commissionPct: 6,
    sellerName: 'పార్ట్‌నర్ ఫీడ్ సప్లయర్',
    emoji: '🌽',
  },
  {
    id: 'prod-calcium-tonic',
    nameTe: 'విటమిన్ & క్యాల్షియం టానిక్',
    nameEn: 'Vitamin & Calcium Tonic',
    category: 'medicine',
    pack: '500 ml బాటిల్',
    price: 320,
    commissionPct: 8,
    sellerName: 'వెట్ ఫార్మా పార్ట్‌నర్',
    emoji: '💊',
  },
  {
    id: 'prod-ors-electrolyte',
    nameTe: 'ఎలక్ట్రోలైట్ / ORS పౌడర్',
    nameEn: 'Electrolyte / Stress Powder',
    category: 'medicine',
    pack: '200 g ప్యాకెట్',
    price: 180,
    commissionPct: 10,
    sellerName: 'వెట్ ఫార్మా పార్ట్‌నర్',
    emoji: '🧪',
  },
  {
    id: 'prod-thermometer',
    nameTe: 'ఇంక్యుబేటర్ థర్మామీటర్',
    nameEn: 'Digital Incubator Meter',
    category: 'equipment',
    pack: '1 యూనిట్',
    price: 420,
    commissionPct: 7,
    sellerName: 'ఆగ్రో టూల్స్ స్టోర్',
    emoji: '🌡️',
  },
  {
    id: 'prod-feeder-set',
    nameTe: 'ఫీడర్ & డ్రింకర్ సెట్',
    nameEn: 'Feeder & Drinker Set',
    category: 'equipment',
    pack: '2 పీసుల సెట్',
    price: 360,
    commissionPct: 6,
    sellerName: 'ఆగ్రో టూల్స్ స్టోర్',
    emoji: '🥣',
  },
];

interface PlansAndShopScreenProps {
  language: Language;
  shopOrders: ShopOrderRecord[];
  onBack: () => void;
  onAddShopOrder: (order: ShopOrderRecord) => void;
  onDeleteShopOrder: (id: string) => void;
}

export function PlansAndShopScreen({
  language,
  shopOrders,
  onBack,
  onAddShopOrder,
  onDeleteShopOrder,
}: PlansAndShopScreenProps) {
  const te = language === 'te';
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all');
  const [orderNotice, setOrderNotice] = useState('');
  const [showSellerForm, setShowSellerForm] = useState(false);
  const [sellerShopName, setSellerShopName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [sellerCategory, setSellerCategory] = useState<'feed' | 'medicine' | 'equipment'>('feed');
  const [sellerSaved, setSellerSaved] = useState(false);

  const visibleProducts =
    shopFilter === 'all'
      ? SHOP_CATALOG
      : SHOP_CATALOG.filter((p) => p.category === shopFilter);

  const totalSales = shopOrders.reduce((s, o) => s + o.amount, 0);
  const totalCommission = shopOrders.reduce((s, o) => s + o.commissionRs, 0);

  const handleOrderProduct = (prod: CatalogProduct) => {
    const commissionRs = Math.round((prod.price * prod.commissionPct) / 100);
    onAddShopOrder({
      id: `so-${Date.now()}`,
      date: getTodayISO(),
      productName: te ? prod.nameTe : prod.nameEn,
      category: prod.category,
      amount: prod.price,
      commissionPct: prod.commissionPct,
      commissionRs,
      sellerName: prod.sellerName,
    });
    setOrderNotice(
      te
        ? `✅ ${prod.nameTe} విచారణ నమోదైంది (+₹${commissionRs} కమిషన్)`
        : `✅ Inquiry saved for ${prod.nameEn} (+₹${commissionRs} commission)`
    );
    window.setTimeout(() => setOrderNotice(''), 2600);
  };

  const handleSellerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!sellerShopName.trim() || !sellerPhone.trim()) return;
    setSellerSaved(true);
    setSellerShopName('');
    setSellerPhone('');
    window.setTimeout(() => {
      setSellerSaved(false);
      setShowSellerForm(false);
    }, 2000);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B4D2E]/20 bg-white px-3 py-1 text-xs font-extrabold text-[#0B4D2E]">
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>{te ? 'పార్ట్‌నర్ షాప్' : 'Partner Shop'}</span>
        </span>
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#0B4D2E]">
          {te ? 'పార్ట్‌నర్ షాప్' : 'Partner Shop'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'దాణా, మందులు & కోళ్ల పరికరాల కమిషన్ షాప్'
            : 'Feed, medicines & poultry equipment'}
        </p>
      </div>

      <div className="space-y-3.5">
        {/* Partner Commission Tracker Card */}
        <section className="rounded-[22px] bg-[#0B4D2E] p-4 text-white shadow-md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#FFE082]">
              {te ? '💰 పార్ట్‌నర్ కమిషన్ ఆదాయం' : '💰 Partner Commission Tracker'}
            </p>
            <span className="rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-bold">
              {shopOrders.length} {te ? 'ఆర్డర్లు' : 'orders'}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10.5px] text-white/80">
                {te ? 'మొత్తం అమ్మకాల విలువ' : 'Total Sales Value'}
              </p>
              <p className="text-xl font-extrabold tabular-nums">
                ₹{totalSales.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10.5px] text-[#FFE082]">
                {te ? 'KodiMitra కమిషన్ (5–10%)' : 'KodiMitra Commission'}
              </p>
              <p className="text-xl font-extrabold text-[#4ADE80] tabular-nums">
                ₹{totalCommission.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </section>

        {orderNotice && (
          <div className="rounded-2xl border border-[#86EFAC] bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-extrabold text-[#0B4D2E]">
            {orderNotice}
          </div>
        )}

        {/* Category Filter Chips */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'all', te: 'అన్ని', en: 'All' },
              { id: 'feed', te: '🌾 దాణా', en: '🌾 Feed' },
              { id: 'medicine', te: '💊 మందులు', en: '💊 Meds' },
              { id: 'equipment', te: '🧰 ఇతర', en: '🧰 Gear' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setShopFilter(f.id)}
              className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
                shopFilter === f.id
                  ? 'bg-[#0B4D2E] text-white shadow-xs'
                  : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
              }`}
            >
              {te ? f.te : f.en}
            </button>
          ))}
        </div>

        {/* Partner Product Cards */}
        <div className="space-y-2.5">
          {visibleProducts.map((prod) => {
            const commRs = Math.round((prod.price * prod.commissionPct) / 100);
            return (
              <div key={prod.id} className="ncare-card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF8E1] text-2xl">
                      {prod.emoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-extrabold leading-snug text-[#1A1F1C]">
                        {te ? prod.nameTe : prod.nameEn}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {prod.pack} · {prod.sellerName}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-base font-extrabold text-[#0B4D2E] tabular-nums">
                    ₹{prod.price}
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-[#DCFCE7] px-2 py-1 text-[10.5px] font-extrabold text-[#0B4D2E] tabular-nums">
                    {te
                      ? `కమిషన్: ${prod.commissionPct}% (₹${commRs})`
                      : `Commission: ${prod.commissionPct}% (₹${commRs})`}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleOrderProduct(prod)}
                    className="min-h-[38px] rounded-xl bg-[#F97316] px-3 text-xs font-extrabold text-white shadow-xs"
                  >
                    {te ? 'ఆర్డర్ విచారణ' : 'Add Inquiry'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Partner Seller Onboarding */}
        <button
          type="button"
          onClick={() => setShowSellerForm((p) => !p)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#0B4D2E]/40 bg-white px-4 text-xs font-extrabold text-[#0B4D2E]"
        >
          <Store className="h-4 w-4" />
          <span>
            {te
              ? 'దాణా / మందుల షాప్ ఓనరా? మీ దుకాణం జోడించండి'
              : 'Are you a seller? Register your partner shop'}
          </span>
        </button>

        {showSellerForm && (
          <form onSubmit={handleSellerSubmit} className="ncare-card space-y-2.5 p-4">
            <p className="text-sm font-extrabold text-[#0B4D2E]">
              {te ? 'పార్ట్‌నర్ షాప్ నమోదు' : 'Partner Seller Request'}
            </p>
            <input
              type="text"
              required
              value={sellerShopName}
              onChange={(e) => setSellerShopName(e.target.value)}
              placeholder={te ? 'దుకాణం పేరు' : 'Shop name'}
              className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                required
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder={te ? 'ఫోన్ నంబర్' : 'Phone number'}
                className="min-h-[44px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold"
              />
              <select
                value={sellerCategory}
                onChange={(e) =>
                  setSellerCategory(e.target.value as 'feed' | 'medicine' | 'equipment')
                }
                className="min-h-[44px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2 text-xs font-bold"
              >
                <option value="feed">{te ? 'దాణా' : 'Feed'}</option>
                <option value="medicine">{te ? 'మందులు' : 'Medicines'}</option>
                <option value="equipment">{te ? 'పరికరాలు' : 'Equipment'}</option>
              </select>
            </div>
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
            >
              {sellerSaved
                ? te ? '✅ నమోదు అయింది!' : '✅ Request Saved!'
                : te ? 'అభ్యర్థన పంపండి' : 'Submit Seller Request'}
            </button>
          </form>
        )}

        {/* Recorded Commission Orders History */}
        {shopOrders.length > 0 && (
          <section className="ncare-card p-4">
            <h2 className="mb-2 text-sm font-extrabold text-[#0B4D2E]">
              {te ? '📝 నమోదైన ఆర్డర్లు & కమిషన్లు' : '📝 Inquiry & Commission Log'}
            </h2>
            <ul className="divide-y divide-[#F2E9D2]">
              {shopOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#1A1F1C]">
                      {order.productName}
                    </p>
                    <p className="text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                      {formatShortDate(order.date, language)} · ₹{order.amount} ({order.commissionPct}%)
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5 text-xs font-extrabold text-[#15803D] tabular-nums">
                      +₹{order.commissionRs}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteShopOrder(order.id)}
                      aria-label="Delete order"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE0C8] text-[#6B7280] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
