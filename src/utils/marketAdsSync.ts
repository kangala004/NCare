import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  MarketAd,
  MarketAdCategory,
  MarketPriceUnit,
  MarketRateSubmission,
  SellerRating,
} from '../types';
import { getTodayISO } from './storage';

const VALID_CATEGORIES = new Set<MarketAdCategory>([
  'nattu-kodi',
  'punju',
  'pillalu',
  'gudlu',
  'breeding',
  'ducks',
  'quail',
  'goats',
  'sheep',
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
  return photos
    .map((p) => String(p || '').trim())
    .filter((p) => p.length > 0 && p.length <= 160000)
    .slice(0, 4);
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
    gender:
      data.gender === 'Male' || data.gender === 'Female' || data.gender === 'Mixed'
        ? data.gender
        : undefined,
    eggType:
      data.eggType === 'Table Eggs' || data.eggType === 'Hatching Eggs'
        ? data.eggType
        : undefined,
    ageInDays: typeof data.ageInDays === 'number' ? data.ageInDays : undefined,
    minOrder: typeof data.minOrder === 'number' ? data.minOrder : undefined,
    village: String(data.village || ''),
    mandal: String(data.mandal || ''),
    distanceKm: Number(data.distanceKm) || 0,
    gpsCoords: hasGps ? { lat: data.gpsLat, lng: data.gpsLng } : undefined,
    descriptionTe: String(data.descriptionTe || ''),
    descriptionEn: String(data.descriptionEn || ''),
    healthStatus:
      typeof data.healthStatus === 'string' && data.healthStatus.trim()
        ? data.healthStatus.trim()
        : undefined,
    photos: Array.isArray(data.photos) ? data.photos.map(String).slice(0, 4) : [],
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
    village: clampStr(ad.village, 80, ad.gpsCoords ? 'GPS Location' : 'Local Area'),
    mandal: clampStr(ad.mandal, 80, ad.village?.trim() || 'Local Area'),
    distanceKm: clampNum(ad.distanceKm, 0, 1000, 0),
    descriptionTe: clampStr(ad.descriptionTe, 600, ''),
    descriptionEn: clampStr(ad.descriptionEn, 600, ''),
    healthStatus: clampStr(ad.healthStatus, 200, ''),
    photos: sanitizePhotos(ad.photos),
    ownerName: clampStr(ad.ownerName, 60, 'Farmer'),
    ownerPhone: phone,
    ownerVillage: clampStr(
      ad.ownerVillage || ad.village,
      80,
      ad.gpsCoords ? 'GPS Location' : 'Local Area'
    ),
    status: ad.status === 'sold' ? 'sold' : 'active',
  };

  if (ad.gender) base.gender = ad.gender;
  if (ad.eggType) base.eggType = ad.eggType;
  if (typeof ad.ageInDays === 'number' && Number.isFinite(ad.ageInDays)) {
    base.ageInDays = Math.round(clampNum(ad.ageInDays, 0, 3650, 0));
  }
  if (typeof ad.minOrder === 'number' && Number.isFinite(ad.minOrder)) {
    base.minOrder = Math.round(clampNum(ad.minOrder, 1, 10000, 1));
  }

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

export async function submitMarketRate(
  rate: Omit<MarketRateSubmission, 'id' | 'ownerUid'>,
  user: User
): Promise<void> {
  const id = `rate_${user.uid}_${Date.now()}`;
  const path = `marketRates/${id}`;
  const payload: Record<string, unknown> = {
    ownerUid: user.uid,
    area: clampStr(rate.area, 80, 'Telangana / AP'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(rate.date) ? rate.date : getTodayISO(),
    createdAt: serverTimestamp(),
  };
  if (typeof rate.henPerKg === 'number' && rate.henPerKg > 0) {
    payload.henPerKg = Math.round(clampNum(rate.henPerKg, 1, 50000, 0));
  }
  if (typeof rate.roosterPerKg === 'number' && rate.roosterPerKg > 0) {
    payload.roosterPerKg = Math.round(clampNum(rate.roosterPerKg, 1, 50000, 0));
  }
  if (typeof rate.chickEach === 'number' && rate.chickEach > 0) {
    payload.chickEach = Math.round(clampNum(rate.chickEach, 1, 10000, 0));
  }
  if (typeof rate.eggEach === 'number' && rate.eggEach > 0) {
    payload.eggEach = Math.round(clampNum(rate.eggEach, 1, 500, 0));
  }
  if (typeof rate.breedingPerBird === 'number' && rate.breedingPerBird > 0) {
    payload.breedingPerBird = Math.round(clampNum(rate.breedingPerBird, 1, 100000, 0));
  }
  try {
    await setDoc(doc(db, 'marketRates', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeMarketRates(
  onRates: (items: MarketRateSubmission[]) => void
): () => void {
  const q = query(collection(db, 'marketRates'), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const list: MarketRateSubmission[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: String(data.ownerUid || ''),
          area: String(data.area || ''),
          date: String(data.date || getTodayISO()),
          henPerKg: typeof data.henPerKg === 'number' ? data.henPerKg : undefined,
          roosterPerKg: typeof data.roosterPerKg === 'number' ? data.roosterPerKg : undefined,
          chickEach: typeof data.chickEach === 'number' ? data.chickEach : undefined,
          eggEach: typeof data.eggEach === 'number' ? data.eggEach : undefined,
          breedingPerBird: typeof data.breedingPerBird === 'number' ? data.breedingPerBird : undefined,
        };
      });
      onRates(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'marketRates');
      } catch {
        // logged
      }
    }
  );
}

export async function submitSellerRating(
  sellerUid: string,
  rating: number,
  comment: string,
  user: User
): Promise<void> {
  if (!isValidFirestoreAdId(sellerUid) || sellerUid === user.uid) return;
  const id = `${sellerUid}_${user.uid}`;
  const path = `sellerRatings/${id}`;
  const safeRating = Math.round(clampNum(rating, 1, 5, 5));
  const payload: Record<string, unknown> = {
    sellerUid,
    raterUid: user.uid,
    rating: safeRating,
    comment: clampStr(comment, 200, ''),
    updatedAtDate: getTodayISO(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'sellerRatings', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeSellerRatings(
  onRatings: (items: SellerRating[]) => void
): () => void {
  const q = query(collection(db, 'sellerRatings'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: SellerRating[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          sellerUid: String(data.sellerUid || ''),
          raterUid: String(data.raterUid || ''),
          rating: Number(data.rating) || 0,
          comment: typeof data.comment === 'string' && data.comment ? data.comment : undefined,
          updatedAtDate: String(data.updatedAtDate || getTodayISO()),
        };
      });
      onRatings(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'sellerRatings');
      } catch {
        // logged
      }
    }
  );
}
