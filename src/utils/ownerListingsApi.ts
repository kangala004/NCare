import type {
  AdminDashboardStats,
  OwnerAvailableTime,
  OwnerListing,
  OwnerPlanType,
  OwnerRejectReason,
} from '../types';
import { readStorage, writeStorage } from './storage';

const OWNER_KEY_STORAGE = 'sv_farms_owner_device_key_v1';
const OWNER_LISTINGS_CACHE = 'sv_farms_owner_listings_mine_v1';
const APPROVED_LISTINGS_CACHE = 'sv_farms_owner_listings_public_v1';

export const REJECT_REASONS: Array<{ value: OwnerRejectReason; te: string }> = [
  { value: 'Wrong Mobile Number', te: 'తప్పు మొబైల్ నంబర్' },
  { value: 'Wrong Location', te: 'తప్పు లొకేషన్' },
  { value: 'Photo Clear Ledu', te: 'ఫోటో స్పష్టంగా లేదు' },
  { value: 'Wrong Price', te: 'తప్పు ధర' },
  { value: 'Fake Listing', te: 'నకిలీ ప్రకటన' },
  { value: 'Other', te: 'ఇతర కారణం' },
];

export const AVAILABLE_TIME_LABELS: Record<OwnerAvailableTime, { en: string; te: string }> = {
  morning: { en: 'Morning', te: 'ఉదయం' },
  evening: { en: 'Evening', te: 'సాయంత్రం' },
  'full-day': { en: 'Full Day', te: 'రోజంతా' },
};

export function buildOwnerWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '').slice(-10);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
}

export function getOrCreateOwnerKey(): string {
  const existing = readStorage<string>(OWNER_KEY_STORAGE, '');
  if (existing && /^[a-zA-Z0-9_-]{6,128}$/.test(existing)) {
    return existing;
  }
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  const key = `own-${randomPart}`;
  writeStorage(OWNER_KEY_STORAGE, key);
  return key;
}

export function getCachedApprovedListings(): OwnerListing[] {
  return readStorage<OwnerListing[]>(APPROVED_LISTINGS_CACHE, []);
}

export function getCachedMyListings(): OwnerListing[] {
  return readStorage<OwnerListing[]>(OWNER_LISTINGS_CACHE, []);
}

export function formatDateTimeLabel(iso: string | undefined, te: boolean): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(te ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string | undefined, te: boolean): string {
  if (!iso) return '-';
  const datePart = iso.slice(0, 10);
  const d = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(d.getTime())) return datePart;
  return d.toLocaleDateString(te ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getTrialDaysLeft(trialExpiryDate?: string): number | null {
  if (!trialExpiryDate) return null;
  const now = new Date();
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const exp = new Date(`${trialExpiryDate.slice(0, 10)}T00:00:00`).getTime();
  if (Number.isNaN(exp)) return null;
  return Math.max(0, Math.round((exp - todayMs) / (1000 * 60 * 60 * 24)));
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface OwnerListingFormInput {
  ownerName: string;
  mobile: string;
  whatsapp: string;
  farmName: string;
  village: string;
  town: string;
  district: string;
  locationPin: { lat: number; lng: number };
  photos: string[];
  liveChickenPricePerKg: number;
  eggPricePerPiece: number;
  eggPricePerDozen: number;
  chicksAvailable: boolean;
  chicksPrice: number;
  totalBirds: number;
  availableTime: OwnerAvailableTime;
}

export async function fetchApprovedOwnerListings(): Promise<OwnerListing[]> {
  try {
    const res = await fetch('/api/owner-listings');
    const data = await parseJson<{ listings: OwnerListing[] }>(res);
    const list = Array.isArray(data.listings) ? data.listings : [];
    writeStorage(APPROVED_LISTINGS_CACHE, list);
    return list;
  } catch {
    return getCachedApprovedListings();
  }
}

export async function fetchMyOwnerListings(mobile?: string): Promise<OwnerListing[]> {
  const ownerKey = getOrCreateOwnerKey();
  const qs = new URLSearchParams({ ownerKey });
  if (mobile && /^[6-9]\d{9}$/.test(mobile.replace(/\D/g, ''))) {
    qs.set('mobile', mobile.replace(/\D/g, ''));
  }
  try {
    const res = await fetch(`/api/owner-listings/mine?${qs.toString()}`);
    const data = await parseJson<{ listings: OwnerListing[] }>(res);
    const list = Array.isArray(data.listings) ? data.listings : [];
    writeStorage(OWNER_LISTINGS_CACHE, list);
    return list;
  } catch {
    return getCachedMyListings();
  }
}

export async function submitOwnerListing(input: OwnerListingFormInput): Promise<OwnerListing> {
  const ownerKey = getOrCreateOwnerKey();
  const res = await fetch('/api/owner-listings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, ownerKey }),
  });
  const data = await parseJson<{ listing: OwnerListing }>(res);
  const current = getCachedMyListings().filter((l) => l.id !== data.listing.id);
  writeStorage(OWNER_LISTINGS_CACHE, [data.listing, ...current]);
  return data.listing;
}

export async function updateOwnerListing(
  id: string,
  input: OwnerListingFormInput,
  options?: { resubmit?: boolean; authMobile?: string }
): Promise<{ listing: OwnerListing; movedToPending: boolean }> {
  const ownerKey = getOrCreateOwnerKey();
  const res = await fetch(`/api/owner-listings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
      ownerKey,
      resubmit: Boolean(options?.resubmit),
      authMobile: options?.authMobile || '',
    }),
  });
  const data = await parseJson<{ listing: OwnerListing; movedToPending: boolean }>(res);
  const current = getCachedMyListings().map((l) => (l.id === data.listing.id ? data.listing : l));
  writeStorage(OWNER_LISTINGS_CACHE, current);
  return data;
}

// ADMIN API (Bearer token stays strictly in React memory — NEVER stored in localStorage!)
export async function fetchAdminStatus(): Promise<{ pinConfigured: boolean; hasFallbackPin: boolean }> {
  const res = await fetch('/api/admin/status');
  return parseJson<{ pinConfigured: boolean; hasFallbackPin: boolean }>(res);
}

export async function setupAdminPin(pin: string): Promise<string> {
  const res = await fetch('/api/admin/setup-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const data = await parseJson<{ token: string }>(res);
  return data.token;
}

export async function loginAdmin(pin: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const data = await parseJson<{ token: string }>(res);
  return data.token;
}

export async function logoutAdmin(token: string): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore logout network errors
  }
}

export async function fetchAdminListings(
  token: string
): Promise<{ listings: OwnerListing[]; stats: AdminDashboardStats }> {
  const res = await fetch('/api/admin/listings', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson<{ listings: OwnerListing[]; stats: AdminDashboardStats }>(res);
}

export async function adminApproveListing(
  token: string,
  id: string
): Promise<{ listing: OwnerListing; stats: AdminDashboardStats }> {
  const res = await fetch(`/api/admin/listings/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson<{ listing: OwnerListing; stats: AdminDashboardStats }>(res);
}

export async function adminRejectListing(
  token: string,
  id: string,
  reason: OwnerRejectReason,
  note: string
): Promise<{ listing: OwnerListing; stats: AdminDashboardStats }> {
  const res = await fetch(`/api/admin/listings/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reason, note }),
  });
  return parseJson<{ listing: OwnerListing; stats: AdminDashboardStats }>(res);
}

export async function adminToggleBlockListing(
  token: string,
  id: string,
  blocked: boolean
): Promise<{ listing: OwnerListing; stats: AdminDashboardStats }> {
  const res = await fetch(`/api/admin/listings/${encodeURIComponent(id)}/block`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ blocked }),
  });
  return parseJson<{ listing: OwnerListing; stats: AdminDashboardStats }>(res);
}

export async function adminSetListingPlan(
  token: string,
  id: string,
  planType: OwnerPlanType
): Promise<{ listing: OwnerListing; stats: AdminDashboardStats }> {
  const res = await fetch(`/api/admin/listings/${encodeURIComponent(id)}/plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ planType }),
  });
  return parseJson<{ listing: OwnerListing; stats: AdminDashboardStats }>(res);
}

export async function adminDeleteListing(
  token: string,
  id: string
): Promise<{ ok: boolean; stats: AdminDashboardStats }> {
  const res = await fetch(`/api/admin/listings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson<{ ok: boolean; stats: AdminDashboardStats }>(res);
}
