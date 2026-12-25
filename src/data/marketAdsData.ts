import type { MarketAd, MarketAdCategory, MarketPriceUnit } from '../types';
import { addDaysISO, getTodayISO } from '../utils/storage';
import { ASSETS } from './ncareData';

export const MARKET_CATEGORIES: Array<{
  id: 'all' | MarketAdCategory;
  te: string;
  en: string;
  emoji: string;
}> = [
  { id: 'all', te: 'అన్నీ', en: 'All', emoji: '✨' },
  { id: 'nattu-kodi', te: 'నాటు కోడి', en: 'Nattu Kodi', emoji: '🐔' },
  { id: 'punju', te: 'పుంజు', en: 'Punju', emoji: '🐓' },
  { id: 'pillalu', te: 'పిల్లలు', en: 'Pillalu', emoji: '🐥' },
  { id: 'gudlu', te: 'గుడ్లు', en: 'Gudlu', emoji: '🥚' },
];

export const MARKET_BADGES = ['Free Range', 'Healthy', 'Organic', 'Vaccinated'];

export const PANDEM_KODI_VALUE = 'Pandem Kodi పందెం కోడి';

export const MARKET_BREED_OPTIONS: Array<{ value: string; te: string; en: string }> = [
  { value: 'Naatu Kodi నాటు కోడి', te: 'నాటు కోడి', en: 'Naatu Kodi' },
  { value: PANDEM_KODI_VALUE, te: 'పందెం కోడి', en: 'Pandem Kodi' },
  { value: 'Aseel అసీల్', te: 'అసీల్', en: 'Aseel' },
  { value: 'Kadaknath కడక్‌నాథ్', te: 'కడక్‌నాథ్', en: 'Kadaknath' },
  { value: 'Sonali సోనాలి', te: 'సోనాలి', en: 'Sonali' },
  { value: 'Other ఇతరం', te: 'ఇతరం', en: 'Other' },
];

export const PANDEM_TYPE_OPTIONS: Array<{ value: string; te: string; en: string }> = [
  { value: 'Dega దేగ', te: 'దేగ', en: 'Dega' },
  { value: 'Kaki కాకి', te: 'కాకి', en: 'Kaki' },
  { value: 'Nemali నెమలి', te: 'నెమలి', en: 'Nemali' },
  { value: 'Setu సేతు', te: 'సేతు', en: 'Setu' },
  { value: 'Parla పర్ల', te: 'పర్ల', en: 'Parla' },
  { value: 'Abras అబ్రాస్', te: 'అబ్రాస్', en: 'Abras' },
  { value: 'Kokkirayi కొక్కిరాయి', te: 'కొక్కిరాయి', en: 'Kokkirayi' },
  { value: 'Pingali పింగళి', te: 'పింగళి', en: 'Pingali' },
  { value: 'Pacha Kaki పచ్చ కాకి', te: 'పచ్చ కాకి', en: 'Pacha Kaki' },
  { value: 'Hamsa హంస', te: 'హంస', en: 'Hamsa' },
  { value: 'Kaki Dega కాకి దేగ', te: 'కాకి దేగ', en: 'Kaki Dega' },
  { value: 'Erra Dega ఎర్ర దేగ', te: 'ఎర్ర దేగ', en: 'Erra Dega' },
  { value: 'Nalla Kaki నల్ల కాకి', te: 'నల్ల కాకి', en: 'Nalla Kaki' },
  { value: 'Kaki Nemali కాకి నెమలి', te: 'కాకి నెమలి', en: 'Kaki Nemali' },
  { value: 'Tella Nemali తెల్ల నెమలి', te: 'తెల్ల నెమలి', en: 'Tella Nemali' },
  { value: 'Kodi Nemali కోడి నెమలి', te: 'కోడి నెమలి', en: 'Kodi Nemali' },
  { value: 'Gowda Nemali గౌడ నెమలి', te: 'గౌడ నెమలి', en: 'Gowda Nemali' },
  { value: 'Pacha Nemali పచ్చ నెమలి', te: 'పచ్చ నెమలి', en: 'Pacha Nemali' },
  { value: 'Rasangi రసంగి', te: 'రసంగి', en: 'Rasangi' },
  { value: 'Myla మైల', te: 'మైల', en: 'Myla' },
  { value: 'Poola పూల', te: 'పూల', en: 'Poola' },
  { value: 'Savala సవల', te: 'సవల', en: 'Savala' },
  { value: 'Other ఇతరం', te: 'ఇతరం', en: 'Other' },
];

export const MARKET_AGE_OPTIONS = [
  '1 Month',
  '2 Months',
  '3 Months',
  '6 Months',
  '9 Months',
  '1 Year',
  '1.5 Years',
  '2 Years',
  'Fresh Eggs',
];

export const MARKET_WEIGHT_OPTIONS = [
  '55 g/egg',
  '100 g',
  '250 g',
  '500 g',
  '1 kg',
  '1.2 kg',
  '1.5 kg',
  '2 kg',
  '2.5 kg',
  '3 kg+',
];

export const MARKET_PRESET_PHOTOS = [
  ASSETS.rooster,
  ASSETS.breedNaatuHen,
  ASSETS.breedAseel,
  ASSETS.breedKadaknath,
  ASSETS.breedSonali,
  ASSETS.breedChicks,
  ASSETS.farmEggsHarvest,
  ASSETS.hero,
];

export function getCategoryLabel(category: MarketAdCategory): { te: string; en: string; emoji: string } {
  const found = MARKET_CATEGORIES.find((c) => c.id === category);
  return found ? { te: found.te, en: found.en, emoji: found.emoji } : { te: 'నాటు కోడి', en: 'Nattu Kodi', emoji: '🐔' };
}

export function formatPriceUnit(unit: MarketPriceUnit): { te: string; en: string } {
  return unit === 'kg'
    ? { te: 'కిలోకు', en: 'per kg' }
    : { te: 'ఒక్కటికి', en: 'per piece' };
}

export function cleanPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function buildTelUrl(phone: string): string {
  return `tel:+91${cleanPhoneDigits(phone)}`;
}

export function buildWhatsAppUrl(ad: MarketAd): string {
  const digits = cleanPhoneDigits(ad.ownerPhone);
  const typeInfo = ad.pandemType ? ` - ${ad.pandemType}` : '';
  const text = encodeURIComponent(
    `నమస్కారం ${ad.ownerName} గారు, SV Farms మార్కెట్‌లో మీ "${ad.titleTe}${typeInfo}" (₹${ad.price} ${ad.priceUnit === 'kg' ? 'per kg' : 'per piece'}) ప్రకటన చూశాను. ఇంకా అందుబాటులో ఉన్నాయా?`
  );
  return `https://wa.me/91${digits}?text=${text}`;
}

export function buildDirectionsUrl(ad: MarketAd): string {
  const coords = resolveAdCoords(ad);
  if (coords) {
    return `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`;
  }
  const query = encodeURIComponent(`${ad.village}, ${ad.mandal}, Telangana`);
  return `https://www.google.com/maps/dir/?api=1&destination=${query}`;
}

export const MARKET_LOCATION_PRESETS: Array<{
  name: string;
  te: string;
  lat: number;
  lng: number;
}> = [
  { name: 'Kothagudem', te: 'కొత్తగూడెం', lat: 17.5513, lng: 80.6194 },
  { name: 'Paloncha', te: 'పాల్వంచ', lat: 17.5965, lng: 80.7068 },
  { name: 'Chunchupalli', te: 'చుంచుపల్లి', lat: 17.5295, lng: 80.6481 },
  { name: 'Sujathanagar', te: 'సుజాతనగర్', lat: 17.5082, lng: 80.5863 },
  { name: 'Laxmidevipalli', te: 'లక్ష్మీదేవిపల్లి', lat: 17.5812, lng: 80.6088 },
  { name: 'Bhadrachalam', te: 'భద్రాచలం', lat: 17.6688, lng: 80.8936 },
  { name: 'Khammam', te: 'ఖమ్మం', lat: 17.2473, lng: 80.1514 },
  { name: 'Warangal', te: 'వరంగల్', lat: 17.9689, lng: 79.5941 },
];

export function calcDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.max(1, Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))));
}

export function resolveAdCoords(ad: MarketAd): { lat: number; lng: number } | undefined {
  if (ad.gpsCoords) return ad.gpsCoords;
  const v = ad.village.trim().toLowerCase();
  const m = ad.mandal.trim().toLowerCase();
  const matched = MARKET_LOCATION_PRESETS.find(
    (p) => p.name.toLowerCase() === v || p.te === ad.village.trim() || p.name.toLowerCase() === m
  );
  return matched ? { lat: matched.lat, lng: matched.lng } : undefined;
}

export function createInitialMarketAds(): MarketAd[] {
  const today = getTodayISO();
  return [
    {
      id: 'ad-1',
      titleTe: 'నాటు కోడి (ఫ్రీ రేంజ్)',
      titleEn: 'Healthy Free Range Nattu Kodi',
      category: 'nattu-kodi',
      badge: 'Free Range',
      price: 800,
      priceUnit: 'piece',
      age: '1 Year',
      weight: '1.5 kg',
      quantity: 5,
      village: 'Paloncha',
      mandal: 'Kothagudem',
      distanceKm: 3,
      gpsCoords: { lat: 17.5965, lng: 80.7068 },
      descriptionTe:
        'ఇంటి పట్టున పెంచిన ఆరోగ్యకరమైన నాటు కోళ్లు. పూర్తిగా మొక్కజొన్న, వరి మరియు ఆకుకూరల మేతతో పెరిగాయి. టీకాలు పూర్తయ్యాయి.',
      descriptionEn:
        'Home-raised healthy free range country chickens fed on maize, paddy, and green leaves. All vaccinations completed.',
      photos: [ASSETS.rooster, ASSETS.breedNaatuHen, ASSETS.hero, ASSETS.farmEggsHarvest],
      ownerName: 'వెంకటేశ్వర్లు',
      ownerPhone: '9848012345',
      ownerVillage: 'Paloncha',
      ownerTotalAds: 3,
      status: 'active',
      isMine: true,
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'ad-2',
      titleTe: 'అసీల్ పుంజు',
      titleEn: 'Strong Aseel Rooster (Punju)',
      category: 'punju',
      badge: 'Healthy',
      price: 1450,
      priceUnit: 'piece',
      age: '1.5 Years',
      weight: '2.5 kg',
      quantity: 2,
      village: 'Kothagudem',
      mandal: 'Kothagudem',
      distanceKm: 2,
      gpsCoords: { lat: 17.5513, lng: 80.6194 },
      descriptionTe:
        'మంచి బలంగా ఉన్న అసీల్ పుంజులు. ఫామ్ బ్రీడింగ్ మరియు మాంసానికి చాలా మంచివి. వచ్చి స్వయంగా చూసి తీసుకెళ్లవచ్చు.',
      descriptionEn:
        'Strong and active Aseel roosters ideal for breeding or meat. Buyers welcome to inspect at farm.',
      photos: [ASSETS.breedAseel, ASSETS.rooster],
      ownerName: 'శ్రీనివాస్ రావు',
      ownerPhone: '9866123456',
      ownerVillage: 'Kothagudem',
      ownerTotalAds: 5,
      status: 'active',
      isMine: false,
      createdAt: addDaysISO(today, -2),
    },
    {
      id: 'ad-3',
      titleTe: 'నాటు కోడి పిల్లలు',
      titleEn: 'Vaccinated Country Chicks',
      category: 'pillalu',
      badge: 'Vaccinated',
      price: 110,
      priceUnit: 'piece',
      age: '1 Month',
      weight: '100 g',
      quantity: 25,
      village: 'Chunchupalli',
      mandal: 'Kothagudem',
      distanceKm: 5,
      gpsCoords: { lat: 17.5295, lng: 80.6481 },
      descriptionTe:
        'నెల వయసు ఉన్న నాటు కోడి పిల్లలు. మారెక్స్, F1 రాణికెట్ మరియు గంబోరో టీకాలు వేయబడినవి. కనీసం 5 పిల్లల ఆర్డర్.',
      descriptionEn:
        'One-month-old hardy native chicks with Marek’s, Ranikhet F1, and Gumboro vaccines done. Minimum 5 chicks.',
      photos: [ASSETS.breedChicks, ASSETS.chickCare],
      ownerName: 'వెంకటేశ్వర్లు',
      ownerPhone: '9848012345',
      ownerVillage: 'Chunchupalli',
      ownerTotalAds: 3,
      status: 'active',
      isMine: true,
      createdAt: addDaysISO(today, -3),
    },
    {
      id: 'ad-4',
      titleTe: 'తాజా నాటు కోడి గుడ్లు',
      titleEn: 'Fresh Organic Country Eggs',
      category: 'gudlu',
      badge: 'Organic',
      price: 12,
      priceUnit: 'piece',
      age: 'Fresh Eggs',
      weight: '55 g/egg',
      quantity: 60,
      village: 'Sujathanagar',
      mandal: 'Kothagudem',
      distanceKm: 4,
      gpsCoords: { lat: 17.5082, lng: 80.5863 },
      descriptionTe:
        'రోజూ సేకరించిన తాజా నాటు కోడి గుడ్లు. పొదుగు వేసుకోవడానికి మరియు తినడానికి ఉత్తమమైనవి. ట్రే (30 గుడ్లు) కూడా లభించును.',
      descriptionEn:
        'Daily collected fresh native country eggs suitable for both hatching and home consumption. Trays available.',
      photos: [ASSETS.farmEggsHarvest, ASSETS.breedNaatuHen],
      ownerName: 'లక్ష్మి దేవి',
      ownerPhone: '9440198765',
      ownerVillage: 'Sujathanagar',
      ownerTotalAds: 2,
      status: 'active',
      isMine: false,
      createdAt: addDaysISO(today, -1),
    },
    {
      id: 'ad-5',
      titleTe: 'కడక్‌నాథ్ నాటు కోడి',
      titleEn: 'Pure Kadaknath Chickens',
      category: 'nattu-kodi',
      badge: 'Organic',
      price: 650,
      priceUnit: 'kg',
      age: '9 Months',
      weight: '1.2 kg',
      quantity: 8,
      village: 'Laxmidevipalli',
      mandal: 'Kothagudem',
      distanceKm: 7,
      gpsCoords: { lat: 17.5812, lng: 80.6088 },
      descriptionTe:
        'నల్ల మాంసం కడక్‌నాథ్ నాటు కోళ్లు. అధిక ప్రోటీన్, ఆరోగ్యానికి ఎంతో మేలు. ఆర్డర్ మేరకు హోమ్ డెలివరీ సదుపాయం కలదు.',
      descriptionEn:
        'High-protein black-meat Kadaknath native birds raised naturally. Local pickup & nearby delivery available.',
      photos: [ASSETS.breedKadaknath, ASSETS.hero],
      ownerName: 'రమేష్ బాబు',
      ownerPhone: '9701456789',
      ownerVillage: 'Laxmidevipalli',
      ownerTotalAds: 4,
      status: 'active',
      isMine: false,
      createdAt: addDaysISO(today, -4),
    },
    {
      id: 'ad-6',
      titleTe: 'సోనాలి పుంజు (జత)',
      titleEn: 'Sonali Rooster Pair',
      category: 'punju',
      badge: 'Healthy',
      price: 950,
      priceUnit: 'piece',
      age: '1 Year',
      weight: '2 kg',
      quantity: 4,
      village: 'Kothagudem',
      mandal: 'Kothagudem',
      distanceKm: 1,
      gpsCoords: { lat: 17.5541, lng: 80.6252 },
      descriptionTe:
        'మంచి బరువు ఉన్న సోనాలి పుంజులు. అమ్ముడుపోయాయి.',
      descriptionEn:
        'Healthy full-weight Sonali roosters. Already sold out.',
      photos: [ASSETS.breedSonali, ASSETS.rooster],
      ownerName: 'వెంకటేశ్వర్లు',
      ownerPhone: '9848012345',
      ownerVillage: 'Kothagudem',
      ownerTotalAds: 3,
      status: 'sold',
      isMine: true,
      createdAt: addDaysISO(today, -8),
    },
    {
      id: 'ad-7',
      titleTe: 'నాటు కోడి పెట్టలు',
      titleEn: 'Laying Naatu Kodi Hens',
      category: 'nattu-kodi',
      badge: 'Free Range',
      price: 750,
      priceUnit: 'piece',
      age: '1 Year',
      weight: '1.5 kg',
      quantity: 6,
      village: 'Bhadrachalam',
      mandal: 'Bhadrachalam',
      distanceKm: 32,
      gpsCoords: { lat: 17.6688, lng: 80.8936 },
      descriptionTe:
        'రోజూ గుడ్లు పెడుతున్న ఆరోగ్యకరమైన నాటు కోడి పెట్టలు. భద్రాచలం పరిసరాల్లో నేరుగా డెలివరీ కలదు.',
      descriptionEn:
        'Healthy egg-laying country hens. Direct pickup or delivery around Bhadrachalam.',
      photos: [ASSETS.breedNaatuHen, ASSETS.farmEggsHarvest],
      ownerName: 'రామకృష్ణ',
      ownerPhone: '9849054321',
      ownerVillage: 'Bhadrachalam',
      ownerTotalAds: 2,
      status: 'active',
      isMine: false,
      createdAt: addDaysISO(today, -2),
    },
    {
      id: 'ad-8',
      titleTe: 'సోనాలి కోడి పిల్లలు',
      titleEn: 'Sonali Chicks Batch',
      category: 'pillalu',
      badge: 'Healthy',
      price: 65,
      priceUnit: 'piece',
      age: '1 Month',
      weight: '100 g',
      quantity: 40,
      village: 'Khammam',
      mandal: 'Khammam',
      distanceKm: 60,
      gpsCoords: { lat: 17.2473, lng: 80.1514 },
      descriptionTe:
        'వేగంగా పెరిగే సోనాలి కోడి పిల్లలు. టీకాలు పూర్తి. హోల్‌సేల్ ధరలో లభించును.',
      descriptionEn:
        'Fast-growing vaccinated Sonali chicks available in bulk at wholesale farmer rates.',
      photos: [ASSETS.chickCare, ASSETS.breedChicks],
      ownerName: 'నాగరాజు',
      ownerPhone: '9550123987',
      ownerVillage: 'Khammam',
      ownerTotalAds: 6,
      status: 'active',
      isMine: false,
      createdAt: addDaysISO(today, -1),
    },
  ];
}
