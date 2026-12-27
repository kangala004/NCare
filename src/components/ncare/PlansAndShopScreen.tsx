import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import type { Language, ShopOrderRecord } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';

type TabId = 'plans' | 'shop';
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
  isPremium: boolean;
  scansUsedThisMonth?: number;
  shopOrders: ShopOrderRecord[];
  initialTab?: TabId;
  onBack: () => void;
  onTogglePremium: (next: boolean) => void;
  onAddShopOrder: (order: ShopOrderRecord) => void;
  onDeleteShopOrder: (id: string) => void;
}

export function PlansAndShopScreen({
  language,
  isPremium,
  scansUsedThisMonth = 0,
  shopOrders,
  initialTab = 'plans',
  onBack,
  onTogglePremium,
  onAddShopOrder,
  onDeleteShopOrder,
}: PlansAndShopScreenProps) {
  const te = language === 'te';
  const [tab, setTab] = useState<TabId>(initialTab);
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
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
            isPremium
              ? 'bg-[#FF7A00] text-white'
              : 'border border-[#14532D]/20 bg-white text-[#14532D]'
          }`}
        >
          <Crown className="h-3.5 w-3.5" />
          <span>{isPremium ? (te ? 'ప్రీమియం యాక్టివ్' : 'Premium') : te ? 'ఉచిత ప్లాన్' : 'Free Plan'}</span>
        </span>
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#14532D]">
          {te ? '⭐ ప్లాన్లు & షాప్' : '⭐ Plans & Agri Shop'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'Free / ₹99 నెలవారీ ప్రీమియం · దాణా & మందుల కమిషన్ షాప్'
            : 'Free vs ₹99/mo Premium · Partner commission shop'}
        </p>
      </div>

      {/* Main 2-Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#EFE7CE] p-1">
        <button
          type="button"
          onClick={() => setTab('plans')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
            tab === 'plans'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#14532D]'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>{te ? 'Free / ₹99 ప్లాన్' : 'Plans (₹99/mo)'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('shop')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
            tab === 'shop'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#14532D]'
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          <span>{te ? 'షాప్ & కమిషన్' : 'Partner Shop'}</span>
        </button>
      </div>

      {tab === 'plans' && (
        <div className="space-y-3.5">
          {/* FREE PLAN CARD */}
          <section
            className={`ncare-card p-4 ${
              !isPremium ? 'border-2 border-[#14532D]' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-extrabold text-[#14532D]">
                  {te ? 'ఉచిత ప్లాన్ (Free)' : 'Free Plan'}
                </p>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {te ? 'ప్రతి చిన్న రైతు కోసం ఎప్పుడూ ఉచితం' : 'Always free for every farmer'}
                </p>
              </div>
              <p className="text-2xl font-extrabold text-[#14532D] tabular-nums">
                ₹0
              </p>
            </div>

            <ul className="mt-3 space-y-2 text-sm font-bold text-[#1A1F1C]">
              {[
                te ? 'బ్యాచ్ నిర్వహణ (Batch & బరువు ట్రాకింగ్)' : 'Batch & weight tracking',
                te ? 'నెలకు 3 ఉచిత AI స్కాన్‌లు' : '3 Free AI scans per month',
                te ? 'గుడ్ల లెక్క (3 రకాలు & ఇంక్యుబేటర్)' : 'Egg records (3 types & incubator)',
                te ? 'వ్యాక్సిన్ రిమైండర్ (Vaccine Reminder)' : 'Vaccine reminders',
                te ? 'మరణాల రికార్డు & ఆదాయ-ఖర్చుల లెక్క' : 'Mortality & money ledger',
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            {!isPremium && (
              <div className="mt-3 space-y-1.5">
                <p className="rounded-xl bg-[#FFF8E1] py-1.5 text-center text-xs font-extrabold text-[#92400E] tabular-nums">
                  {te
                    ? `ఈ నెల AI స్కాన్‌లు: ${scansUsedThisMonth} / 3 ఉపయోగించారు`
                    : `AI scans this month: ${scansUsedThisMonth} / 3 used`}
                </p>
                <p className="rounded-xl bg-[#E8F5E9] py-2 text-center text-xs font-extrabold text-[#14532D]">
                  {te ? '✅ ప్రస్తుతం మీరు Free ప్లాన్‌లో ఉన్నారు' : '✅ Current Active Plan'}
                </p>
              </div>
            )}
          </section>

          {/* PREMIUM PLAN Rs.99/month CARD */}
          <section
            className={`relative overflow-hidden rounded-[22px] border-2 bg-[#FFF8EB] p-4 shadow-md ${
              isPremium ? 'border-[#FF7A00]' : 'border-[#FF7A00]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#FF7A00] px-2 py-0.5 text-[10px] font-extrabold text-white">
                  <Crown className="h-3 w-3" />
                  {te ? 'రైతు ఫేవరెట్' : 'MOST POPULAR'}
                </span>
                <p className="mt-1.5 text-lg font-extrabold text-[#14532D]">
                  {te ? 'SV Farms ప్రీమియం (Premium)' : 'SV Farms Premium'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold text-[#C2410C] tabular-nums">
                  ₹99
                </p>
                <p className="text-[11px] font-bold text-[#92400E]">
                  {te ? '/ నెల' : '/ month'}
                </p>
              </div>
            </div>

            <ul className="mt-3 space-y-2 text-sm font-bold text-[#1A1F1C]">
              {[
                te ? 'అన్నీ Free ఫీచర్లు included' : 'All Free plan features included',
                te ? 'Unlimited AI Scan (అపరిమిత ఫోటో వ్యాధి స్కాన్)' : 'Unlimited AI Scan',
                te ? 'తెలుగు Voice Entry (“ఈ రోజు 45 గుడ్లు”)' : 'Telugu Voice Entry',
                te ? 'Live Market ధరలు (రోజువారీ రేట్లు & బయ్యర్లు)' : 'Live Market Prices & Buyers',
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF7A00] text-white">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            {!isPremium && (
              <a
                href="upi://pay?pa=svfarms@upi&pn=SV%20Farms&am=99&cu=INR&tn=SV%20Farms%20Premium%20Monthly"
                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#14532D] bg-white text-sm font-extrabold text-[#14532D]"
              >
                <span>
                  {te ? 'UPI ద్వారా ₹99 చెల్లించండి (Placeholder)' : 'Pay ₹99/mo via UPI (Placeholder)'}
                </span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onTogglePremium(!isPremium)}
              className={`mt-2.5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-sm ${
                isPremium ? 'bg-[#14532D]' : 'bg-[#FF7A00]'
              }`}
            >
              {isPremium ? (
                <>
                  <Check className="h-5 w-5" />
                  <span>
                    {te ? 'ప్రీమియం యాక్టివ్ (Free కి మార్చండి)' : 'Premium Active (Switch to Free)'}
                  </span>
                </>
              ) : (
                <>
                  <Crown className="h-5 w-5" />
                  <span>
                    {te ? '₹99/నెల ప్రివ్యూ యాక్టివేట్ చేయండి' : 'Activate Premium Preview — ₹99/mo'}
                  </span>
                </>
              )}
            </button>

            <p className="mt-2 text-center text-[10.5px] font-semibold text-[#6B7280]">
              {te
                ? 'గమనిక: ఇది UPI ప్లేస్‌హోల్డర్ & ప్రివ్యూ టోగుల్ మాత్రమే. ఆటోమేటిక్ బిల్లింగ్ ఇంకా అనుసంధానించబడలేదు.'
                : 'Placeholder UPI link & preview toggle only — automated billing is not connected yet.'}
            </p>
          </section>
        </div>
      )}

      {tab === 'shop' && (
        <div className="space-y-3.5">
          {/* Partner Commission Tracker Card */}
          <section className="rounded-[22px] bg-[#14532D] p-4 text-white shadow-md">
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
                  {te ? 'SV Farms కమిషన్ (5–10%)' : 'SV Farms Commission'}
                </p>
                <p className="text-xl font-extrabold text-[#4ADE80] tabular-nums">
                  ₹{totalCommission.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </section>

          {orderNotice && (
            <div className="rounded-2xl border border-[#86EFAC] bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-extrabold text-[#14532D]">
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
                    ? 'bg-[#14532D] text-white shadow-xs'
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
                    <p className="shrink-0 text-base font-extrabold text-[#14532D] tabular-nums">
                      ₹{prod.price}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#DCFCE7] px-2 py-1 text-[10.5px] font-extrabold text-[#14532D] tabular-nums">
                      {te
                        ? `కమిషన్: ${prod.commissionPct}% (₹${commRs})`
                        : `Commission: ${prod.commissionPct}% (₹${commRs})`}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleOrderProduct(prod)}
                      className="min-h-[38px] rounded-xl bg-[#FF7A00] px-3 text-xs font-extrabold text-white shadow-xs"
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
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#14532D]/40 bg-white px-4 text-xs font-extrabold text-[#14532D]"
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
              <p className="text-sm font-extrabold text-[#14532D]">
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
                className="min-h-[46px] w-full rounded-xl bg-[#14532D] text-xs font-extrabold text-white"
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
              <h2 className="mb-2 text-sm font-extrabold text-[#14532D]">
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
      )}
    </div>
  );
}
