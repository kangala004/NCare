import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  buildPartnerTelUrl,
  buildPartnerWhatsAppUrl,
  calcDistanceKm,
  formatRegionName,
  getDistrictDisplayName,
  getDistrictsForState,
  getMandalDisplayName,
  getMandalsForDistrict,
  getPartnerTypeLabel,
  getStateDisplayName,
  getVillageDisplayName,
  getVillagesForMandal,
  isPartnerOpenNow,
  PARTNER_STATES,
} from '../../data/partnerLocations';
import type { Language, PartnerRecord, PartnerType, ShopOrderRecord } from '../../types';
import { requestCurrentGps } from '../../utils/gps';
import { subscribeApprovedPartners } from '../../utils/partnersSync';
import { formatShortDate, getTodayISO } from '../../utils/storage';

type ShopFilter = 'all' | 'feed' | 'medicine' | 'equipment';
type PartnerCategoryFilter = 'all' | PartnerType;

// Keep Farm Supply Catalog & Commission Tracker logic preserved in code,
// hidden from the Partner Shop user screen.
const SHOW_CATALOG_SECTION = false;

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
  onOpenPartnerRegister?: () => void;
  onSelectPartner?: (partner: PartnerRecord, distanceKm: number | null) => void;
  onOpenMyPartnerProfile?: () => void;
  initialPartnerCategory?: PartnerCategoryFilter;
}

export function PlansAndShopScreen({
  language,
  shopOrders,
  onBack,
  onAddShopOrder,
  onDeleteShopOrder,
  onOpenPartnerRegister,
  onSelectPartner,
  onOpenMyPartnerProfile,
  initialPartnerCategory = 'all',
}: PlansAndShopScreenProps) {
  const te = language === 'te';

  // Partner Shop Directory State (live Firestore — APPROVED & complete only)
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedMandal, setSelectedMandal] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [partnerCategory, setPartnerCategory] = useState<PartnerCategoryFilter>(initialPartnerCategory);
  const [nearMeCoords, setNearMeCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearMeBusy, setNearMeBusy] = useState(false);
  const [nearMeError, setNearMeError] = useState('');

  // Existing Catalog & Commission Tracker State (preserved 100%)
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all');
  const [orderNotice, setOrderNotice] = useState('');
  const [showSellerForm, setShowSellerForm] = useState(false);
  const [sellerShopName, setSellerShopName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [sellerCategory, setSellerCategory] = useState<'feed' | 'medicine' | 'equipment'>('feed');
  const [sellerSaved, setSellerSaved] = useState(false);

  useEffect(() => {
    setPartnersLoading(true);
    const unsub = subscribeApprovedPartners(
      (list) => {
        setPartners(list);
        setPartnersLoading(false);
      },
      () => {
        setPartnersLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const districtOptions = useMemo(() => {
    if (!selectedState) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (val: string) => {
      const clean = String(val || '').trim();
      if (!clean) return;
      const key = formatRegionName(clean).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };
    getDistrictsForState(selectedState).forEach(add);
    partners
      .filter((p) => p.state.toLowerCase() === selectedState.toLowerCase())
      .forEach((p) => add(p.district));
    return out;
  }, [selectedState, partners]);

  const mandalOptions = useMemo(() => {
    if (!selectedState || !selectedDistrict) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (val: string) => {
      const clean = String(val || '').trim();
      if (!clean) return;
      const key = formatRegionName(clean).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };
    getMandalsForDistrict(selectedState, selectedDistrict).forEach(add);
    partners
      .filter(
        (p) =>
          p.state.toLowerCase() === selectedState.toLowerCase() &&
          formatRegionName(p.district).toLowerCase() ===
            formatRegionName(selectedDistrict).toLowerCase()
      )
      .forEach((p) => add(p.mandal));
    return out;
  }, [selectedState, selectedDistrict, partners]);

  const villageOptions = useMemo(() => {
    if (!selectedState || !selectedDistrict || !selectedMandal) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (val: string) => {
      const clean = String(val || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };
    getVillagesForMandal(selectedState, selectedDistrict, selectedMandal).forEach(add);
    partners
      .filter(
        (p) =>
          p.state.toLowerCase() === selectedState.toLowerCase() &&
          formatRegionName(p.district).toLowerCase() ===
            formatRegionName(selectedDistrict).toLowerCase() &&
          formatRegionName(p.mandal).toLowerCase() ===
            formatRegionName(selectedMandal).toLowerCase()
      )
      .forEach((p) => add(p.village));
    return out;
  }, [selectedState, selectedDistrict, selectedMandal, partners]);

  const handleNearMe = () => {
    setNearMeError('');
    setNearMeBusy(true);
    requestCurrentGps(
      (coords) => {
        setNearMeCoords(coords);
        setNearMeBusy(false);
      },
      (msg) => {
        setNearMeError(msg);
        setNearMeBusy(false);
      },
      te,
      { highAccuracy: true }
    );
  };

  // STRICT VISIBILITY RULE: Only APPROVED and isComplete === true matched by location
  const filteredPartners = useMemo(() => {
    const list = partners
      .filter((p) => p.status === 'APPROVED' && p.isComplete === true)
      .filter((p) => (partnerCategory === 'all' ? true : p.partnerType === partnerCategory))
      .filter((p) => {
        if (selectedState && p.state.toLowerCase() !== selectedState.toLowerCase()) return false;
        if (
          selectedDistrict &&
          formatRegionName(p.district).toLowerCase() !== formatRegionName(selectedDistrict).toLowerCase()
        ) {
          return false;
        }
        if (
          selectedMandal &&
          formatRegionName(p.mandal).toLowerCase() !== formatRegionName(selectedMandal).toLowerCase()
        ) {
          return false;
        }
        if (
          selectedVillage &&
          p.village.toLowerCase() !== selectedVillage.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .map((partner) => {
        const distanceKm =
          nearMeCoords && partner.gpsLat && partner.gpsLng
            ? calcDistanceKm(nearMeCoords.lat, nearMeCoords.lng, partner.gpsLat, partner.gpsLng)
            : null;
        return { partner, distanceKm };
      });

    if (nearMeCoords) {
      list.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }
    return list;
  }, [partners, partnerCategory, selectedState, selectedDistrict, selectedMandal, selectedVillage, nearMeCoords]);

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

  const partnerChips: Array<{ id: PartnerCategoryFilter; label: string }> = [
    { id: 'all', label: te ? 'అన్నీ' : 'All' },
    { id: 'medical_store', label: getPartnerTypeLabel('medical_store', language) },
    { id: 'vet_doctor', label: getPartnerTypeLabel('vet_doctor', language) },
    { id: 'feed_shop', label: getPartnerTypeLabel('feed_shop', language) },
    { id: 'hatchery', label: getPartnerTypeLabel('hatchery', language) },
  ];

  return (
    <div className="space-y-4 pb-6">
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

        {onOpenMyPartnerProfile && (
          <button
            type="button"
            onClick={onOpenMyPartnerProfile}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#0B4D2E]/25 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs"
          >
            <Store className="h-3.5 w-3.5" />
            <span>{te ? 'నా భాగస్వామి ప్రొఫైల్' : 'My Partner Profile'}</span>
          </button>
        )}
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#0B4D2E]">
          {te ? 'పార్ట్‌నర్ షాప్' : 'Partner Shop'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'మీ సమీపంలో మెడికల్, వెట్, ఫీడ్ మరియు హ్యాచరీ'
            : 'Medical, Vet, Feed and Hatchery near you'}
        </p>
      </div>

      {/* Location Selector + Near Me */}
      <section className="space-y-2.5 rounded-[20px] border border-[#EAE0C8] bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B4D2E]">
            <MapPin className="h-4 w-4 text-[#F97316]" />
            <span>{te ? 'ప్రాంతం ఎంచుకోండి' : 'Select Location'}</span>
          </div>

          <button
            type="button"
            disabled={nearMeBusy}
            onClick={handleNearMe}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
              nearMeCoords
                ? 'bg-[#0B4D2E] text-white'
                : 'border border-[#0B4D2E]/25 bg-[#FFFDF0] text-[#0B4D2E]'
            }`}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>
              {nearMeBusy
                ? te ? 'వెతుకుతున్నాము...' : 'Locating...'
                : nearMeCoords
                  ? te ? 'సమీప ఫలితాలు' : 'Near Me On'
                  : te ? 'నా సమీపంలో' : 'Near Me'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedDistrict('');
              setSelectedMandal('');
              setSelectedVillage('');
            }}
            className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E]"
          >
            <option value="">{te ? 'అన్ని రాష్ట్రాలు' : 'All States'}</option>
            {PARTNER_STATES.map((st) => (
              <option key={st} value={st}>
                {getStateDisplayName(st, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedDistrict}
            disabled={!selectedState}
            onChange={(e) => {
              setSelectedDistrict(e.target.value);
              setSelectedMandal('');
              setSelectedVillage('');
            }}
            className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E] disabled:opacity-50"
          >
            <option value="">{te ? 'అన్ని జిల్లాలు' : 'All Districts'}</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {getDistrictDisplayName(d, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedMandal}
            disabled={!selectedDistrict}
            onChange={(e) => {
              setSelectedMandal(e.target.value);
              setSelectedVillage('');
            }}
            className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E] disabled:opacity-50"
          >
            <option value="">{te ? 'అన్ని మండలాలు' : 'All Mandals'}</option>
            {mandalOptions.map((m) => (
              <option key={m} value={m}>
                {getMandalDisplayName(m, language)}
              </option>
            ))}
          </select>

          <select
            value={selectedVillage}
            disabled={!selectedMandal}
            onChange={(e) => setSelectedVillage(e.target.value)}
            className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-2.5 text-xs font-bold text-[#0B4D2E] disabled:opacity-50"
          >
            <option value="">{te ? 'అన్ని గ్రామాలు' : 'All Villages'}</option>
            {villageOptions.map((v) => (
              <option key={v} value={v}>
                {getVillageDisplayName(v, language)}
              </option>
            ))}
          </select>
        </div>

        {nearMeError && (
          <p className="rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#B91C1C]">
            {nearMeError}
          </p>
        )}
      </section>

      {/* Category Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {partnerChips.map((chip) => {
          const active = partnerCategory === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setPartnerCategory(chip.id)}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                active
                  ? 'bg-[#0B4D2E] text-white shadow-xs'
                  : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Register as Partner Orange CTA */}
      {onOpenPartnerRegister && (
        <button
          type="button"
          onClick={onOpenPartnerRegister}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-4 text-sm font-extrabold text-white shadow-sm"
        >
          <UserPlus className="h-4.5 w-4.5" />
          <span>{te ? 'భాగస్వామిగా నమోదు చేసుకోండి' : 'Register as Partner'}</span>
        </button>
      )}

      {/* Approved Partners List */}
      <section className="space-y-3">
        {partnersLoading ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
            {te ? 'భాగస్వాములు లోడ్ అవుతున్నారు...' : 'Loading partners...'}
          </div>
        ) : filteredPartners.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
            <p className="text-sm font-extrabold text-[#0B4D2E]">
              {te
                ? 'ఈ ప్రాంతంలో ఇంకా భాగస్వాములు లేరు.'
                : 'No partner in this location yet.'}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'మీ ప్రాంతంలో మొదటి ధృవీకరించబడిన భాగస్వామి అవ్వండి.'
                : 'Be the first verified partner in your area.'}
            </p>
            {onOpenPartnerRegister && (
              <button
                type="button"
                onClick={onOpenPartnerRegister}
                className="mt-3 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-extrabold text-white"
              >
                <UserPlus className="h-4 w-4" />
                <span>{te ? 'భాగస్వామిగా నమోదు చేసుకోండి' : 'Register as Partner'}</span>
              </button>
            )}
          </div>
        ) : (
          filteredPartners.map(({ partner, distanceKm }) => {
            const openNow = isPartnerOpenNow(partner);
            const waMsg = te
              ? `నమస్కారం ${partner.shopName}, నేను KodiMitra యాప్ ద్వారా సంప్రదిస్తున్నాను.`
              : `Hello ${partner.shopName}, I found your listing on KodiMitra.`;
            const directionsUrl =
              typeof partner.gpsLat === 'number' &&
              typeof partner.gpsLng === 'number' &&
              (partner.gpsLat !== 0 || partner.gpsLng !== 0)
                ? buildGoogleMapsDirectionsUrl(partner.gpsLat, partner.gpsLng)
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    [
                      partner.shopName,
                      partner.village,
                      formatRegionName(partner.mandal),
                      formatRegionName(partner.district),
                      partner.state,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  )}`;

            return (
              <article
                key={partner.id}
                className="overflow-hidden rounded-[20px] border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => onSelectPartner?.(partner, distanceKm)}
                  className="flex w-full items-start gap-3 text-left"
                >
                  <img
                    src={partner.shopPhoto || partner.profilePhoto}
                    alt={partner.shopName}
                    className="h-20 w-20 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#0B4D2E] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        {getPartnerTypeLabel(partner.partnerType, language)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          openNow
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {openNow
                          ? te ? 'ఇప్పుడు తెరిచి ఉంది' : 'Open Now'
                          : te ? 'మూసి ఉంది' : 'Closed'}
                      </span>
                      {typeof partner.ratingAvg === 'number' && partner.ratingAvg > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF7ED] px-1.5 py-0.5 text-[10px] font-extrabold text-[#F97316]">
                          <Star className="h-3 w-3 fill-[#F97316]" />
                          <span>{partner.ratingAvg.toFixed(1)}</span>
                        </span>
                      )}
                    </div>

                    <h3 className="truncate text-[15px] font-extrabold text-[#0B4D2E]">
                      {partner.shopName}
                    </h3>

                    <p className="flex items-center gap-1 truncate text-[11.5px] font-semibold text-[#4B5C50]">
                      <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                      <span>
                        {getVillageDisplayName(partner.village, language)},{' '}
                        {getMandalDisplayName(partner.mandal, language)},{' '}
                        {getDistrictDisplayName(partner.district, language)}
                      </span>
                    </p>

                    <div className="flex items-center gap-2 text-[11px] font-bold text-[#0B4D2E]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>
                          {partner.openingTime} - {partner.closingTime}
                        </span>
                      </span>
                      {typeof distanceKm === 'number' && (
                        <span className="font-extrabold text-[#F97316]">
                          {distanceKm} {te ? 'కి.మీ' : 'km'}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#F2E9D2] pt-2.5">
                  <a
                    href={buildPartnerTelUrl(partner.mobile)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] px-2 text-[11.5px] font-extrabold text-white"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span>{te ? 'కాల్' : 'Call'}</span>
                  </a>
                  <a
                    href={buildPartnerWhatsAppUrl(partner.whatsapp, waMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-2 text-[11.5px] font-extrabold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{te ? 'వాట్సాప్' : 'WhatsApp'}</span>
                  </a>
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#0B4D2E]/25 bg-[#FFFDF0] px-2 text-[11.5px] font-extrabold text-[#0B4D2E]"
                  >
                    <Navigation className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                    <span>{te ? 'దిశలు' : 'Directions'}</span>
                  </a>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Preserved Existing Farm Supply Catalog & Commission Tracker (hidden from normal user view) */}
      {SHOW_CATALOG_SECTION && (
      <div className="border-t border-[#EAE0C8] pt-4">
        <div className="mb-3 flex items-center gap-2">
          <ShoppingBag className="h-4.5 w-4.5 text-[#0B4D2E]" />
          <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
            {te ? 'వ్యవసాయ సామగ్రి షాప్' : 'Farm Supply Catalog'}
          </h2>
        </div>

        <div className="space-y-3.5">
          {/* Partner Commission Tracker Card */}
          <section className="rounded-[22px] bg-[#0B4D2E] p-4 text-white shadow-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#FFE082]">
                {te ? 'పార్ట్‌నర్ కమిషన్ ఆదాయం' : 'Partner Commission Tracker'}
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
                { id: 'feed', te: 'దాణా', en: 'Feed' },
                { id: 'medicine', te: 'మందులు', en: 'Meds' },
                { id: 'equipment', te: 'ఇతర', en: 'Gear' },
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
                  ? te ? 'నమోదు అయింది!' : 'Request Saved!'
                  : te ? 'అభ్యర్థన పంపండి' : 'Submit Seller Request'}
              </button>
            </form>
          )}

          {/* Recorded Commission Orders History */}
          {shopOrders.length > 0 && (
            <section className="ncare-card p-4">
              <h2 className="mb-2 text-sm font-extrabold text-[#0B4D2E]">
                {te ? 'నమోదైన ఆర్డర్లు మరియు కమిషన్లు' : 'Inquiry & Commission Log'}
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
                        aria-label={te ? 'ఆర్డర్ తొలగించు' : 'Delete order'}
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
      )}
    </div>
  );
}
