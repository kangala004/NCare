import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { MARKET_PRESET_PHOTOS } from '../data/marketAdsData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { MarketAd, MarketAdCategory, MarketPriceUnit } from '../types';
import { getTodayISO } from './storage';

const VALID_CATEGORIES = new Set<MarketAdCategory>([
  'nattu-kodi',
  'punju',
  'pillalu',
  'gudlu',
]);

function clampStr(value: string | undefined, max: number, fallback = ''): string {
  const clean = String(value ?? '').trim();
  if (!clean) return fallback;
  return clean.slice(0, max);
}

function clampNum(value: number | undefined, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

export function isValidFirestoreAdId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function sanitizePhotos(photos: string[]): string[] {
  const kept = photos
    .map((p) => String(p || '').trim())
    .filter((p) => p.length > 0 && p.length <= 160000)
    .slice(0, 5);
  return kept.length > 0 ? kept : [MARKET_PRESET_PHOTOS[0]];
}

export function mapDocToMarketAd(
  adId: string,
  data: DocumentData,
  currentUid: string | null
): MarketAd {
  const category: MarketAdCategory = VALID_CATEGORIES.has(data.category as MarketAdCategory)
    ? (data.category as MarketAdCategory)
    : 'nattu-kodi';
  const priceUnit: MarketPriceUnit = data.priceUnit === 'kg' ? 'kg' : 'piece';
  const hasGps =
    typeof data.gpsLat === 'number' &&
    Number.isFinite(data.gpsLat) &&
    typeof data.gpsLng === 'number' &&
    Number.isFinite(data.gpsLng);

  const ownerUid = typeof data.ownerUid === 'string' ? data.ownerUid : undefined;

  return {
    id: adId,
    titleTe: String(data.titleTe || 'నాటు కోడి'),
    titleEn: String(data.titleEn || 'Nattu Kodi'),
    category,
    breed: typeof data.breed === 'string' && data.breed ? data.breed : undefined,
    pandemType:
      typeof data.pandemType === 'string' && data.pandemType ? data.pandemType : undefined,
    badge: String(data.badge || 'Free Range'),
    price: Number(data.price) || 0,
    priceUnit,
    age: String(data.age || '1 Year'),
    weight: String(data.weight || '1.5 kg'),
    quantity: Math.max(1, Number(data.quantity) || 1),
    village: String(data.village || 'Kothagudem'),
    mandal: String(data.mandal || 'Kothagudem'),
    distanceKm: Number(data.distanceKm) || 0,
    gpsCoords: hasGps ? { lat: data.gpsLat, lng: data.gpsLng } : undefined,
    descriptionTe: String(data.descriptionTe || ''),
    descriptionEn: String(data.descriptionEn || ''),
    photos:
      Array.isArray(data.photos) && data.photos.length > 0
        ? data.photos.map(String)
        : [MARKET_PRESET_PHOTOS[0]],
    ownerName: String(data.ownerName || 'Farmer'),
    ownerPhone: String(data.ownerPhone || ''),
    ownerVillage: String(data.ownerVillage || data.village || ''),
    ownerTotalAds: 1,
    status: data.status === 'sold' ? 'sold' : 'active',
    isMine: Boolean(currentUid && ownerUid === currentUid),
    ownerUid,
    isCloud: true,
    createdAt:
      typeof data.createdAtDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.createdAtDate)
        ? data.createdAtDate
        : getTodayISO(),
  };
}

export function buildMarketAdPayload(ad: MarketAd, ownerUid: string, isUpdate: boolean) {
  const phone = cleanIndianMobile(ad.ownerPhone);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw new Error('INVALID_PHONE');
  }

  const base: Record<string, unknown> = {
    titleTe: clampStr(ad.titleTe, 120, 'నాటు కోడి'),
    titleEn: clampStr(ad.titleEn, 120, 'Nattu Kodi'),
    category: VALID_CATEGORIES.has(ad.category) ? ad.category : 'nattu-kodi',
    breed: clampStr(ad.breed, 80, ''),
    pandemType: clampStr(ad.pandemType, 80, ''),
    badge: clampStr(ad.badge, 40, 'Free Range'),
    price: clampNum(ad.price, 0, 1000000, 0),
    priceUnit: ad.priceUnit === 'kg' ? 'kg' : 'piece',
    age: clampStr(ad.age, 40, '1 Year'),
    weight: clampStr(ad.weight, 40, '1.5 kg'),
    quantity: Math.round(clampNum(ad.quantity, 1, 10000, 1)),
    village: clampStr(ad.village, 80, 'Kothagudem'),
    mandal: clampStr(ad.mandal, 80, 'Kothagudem'),
    distanceKm: clampNum(ad.distanceKm, 0, 1000, 0),
    descriptionTe: clampStr(ad.descriptionTe, 600, ''),
    descriptionEn: clampStr(ad.descriptionEn, 600, ''),
    photos: sanitizePhotos(ad.photos),
    ownerName: clampStr(ad.ownerName, 60, 'Farmer'),
    ownerPhone: phone,
    ownerVillage: clampStr(ad.ownerVillage || ad.village, 80, 'Kothagudem'),
    status: ad.status === 'sold' ? 'sold' : 'active',
  };

  if (
    ad.gpsCoords &&
    Number.isFinite(ad.gpsCoords.lat) &&
    ad.gpsCoords.lat >= -90 &&
    ad.gpsCoords.lat <= 90 &&
    Number.isFinite(ad.gpsCoords.lng) &&
    ad.gpsCoords.lng >= -180 &&
    ad.gpsCoords.lng <= 180
  ) {
    base.gpsLat = ad.gpsCoords.lat;
    base.gpsLng = ad.gpsCoords.lng;
  }

  if (isUpdate) {
    base.updatedAt = serverTimestamp();
    return base;
  }

  return {
    ...base,
    ownerUid,
    createdAtDate: /^\d{4}-\d{2}-\d{2}$/.test(ad.createdAt) ? ad.createdAt : getTodayISO(),
    createdAt: serverTimestamp(),
  };
}

export async function saveMarketAdToCloud(
  ad: MarketAd,
  user: User,
  isUpdate: boolean
): Promise<void> {
  if (!isValidFirestoreAdId(ad.id)) return;
  const path = `marketAds/${ad.id}`;
  try {
    const payload = buildMarketAdPayload(ad, user.uid, isUpdate);
    if (isUpdate) {
      await updateDoc(doc(db, 'marketAds', ad.id), payload);
    } else {
      await setDoc(doc(db, 'marketAds', ad.id), payload);
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_PHONE') {
      throw err;
    }
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleMarketAdSoldInCloud(
  adId: string,
  nextStatus: 'active' | 'sold'
): Promise<void> {
  if (!isValidFirestoreAdId(adId)) return;
  const path = `marketAds/${adId}`;
  try {
    await updateDoc(doc(db, 'marketAds', adId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMarketAdFromCloud(adId: string): Promise<void> {
  if (!isValidFirestoreAdId(adId)) return;
  const path = `marketAds/${adId}`;
  try {
    await deleteDoc(doc(db, 'marketAds', adId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
