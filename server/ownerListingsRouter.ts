import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';

type OwnerListingStatus = 'pending' | 'approved' | 'rejected';
type OwnerAvailableTime = 'morning' | 'evening' | 'full-day';
type OwnerPlanType = 'trial' | 'paid';

const VALID_REJECT_REASONS = new Set([
  'Wrong Mobile Number',
  'Wrong Location',
  'Photo Clear Ledu',
  'Wrong Price',
  'Fake Listing',
  'Other',
]);

const VALID_AVAILABLE_TIMES = new Set<OwnerAvailableTime>(['morning', 'evening', 'full-day']);

export interface StoredOwnerListing {
  id: string;
  ownerKey: string;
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
  status: OwnerListingStatus;
  blocked: boolean;
  planType: OwnerPlanType;
  submittedAt: string;
  updatedAt?: string;
  approvedAt?: string;
  trialStartDate?: string;
  trialExpiryDate?: string;
  rejectReason?: string;
  rejectNote?: string;
  reApprovalRequired?: boolean;
}

interface PersistedDb {
  version: number;
  adminPinHash?: string; // format: saltHex:scryptHashHex
  listings: StoredOwnerListing[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'owner_listings.json');
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const revokedTokens = new Set<string>();
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureSafeDbPath(): string {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
  return DB_FILE;
}

function readDb(): PersistedDb {
  const filePath = ensureSafeDbPath();
  if (!fs.existsSync(filePath)) {
    return { version: 1, listings: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedDb>;
    return {
      version: 1,
      adminPinHash: typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : undefined,
      listings: Array.isArray(parsed.listings) ? parsed.listings : [],
    };
  } catch {
    return { version: 1, listings: [] };
  }
}

function writeDb(db: PersistedDb): void {
  const filePath = ensureSafeDbPath();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function getTodayDateISO(): string {
  const now = new Date();
  // India Standard Time (UTC+5:30) friendly date
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return getTodayDateISO();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function cleanText(raw: unknown, max: number): string {
  return String(raw ?? '').trim().slice(0, max);
}

function cleanIndianMobile(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(-10);
}

function isValidIndianMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile);
}

function cleanNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isSafePhotoUrl(url: string): boolean {
  if (!url || url.length > 450_000) return false;
  if (url.startsWith('data:image/jpeg;base64,') || url.startsWith('data:image/png;base64,') || url.startsWith('data:image/webp;base64,')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizePhotos(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p) => String(p ?? '').trim())
    .filter(isSafePhotoUrl)
    .slice(0, 5);
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPin(pin: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(pin, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function verifyEnvPin(input: string, envPin: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPin).digest();
  return crypto.timingSafeEqual(a, b);
}

function signAdminToken(): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'sv-admin', exp, nonce })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  if (!token || revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'sv-admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authorization required. / అడ్మిన్ లాగిన్ అవసరం.' });
    return;
  }
  next();
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < 8;
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const existing = failedAttempts.get(ip);
  if (!existing || existing.resetAt <= now) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return;
  }
  existing.count += 1;
}

function clearFailures(ip: string): void {
  failedAttempts.delete(ip);
}

function toPublicListing(item: StoredOwnerListing) {
  // Never expose ownerKey on public Buy Near Me endpoint
  const { ownerKey: _omitted, ...safe } = item;
  return safe;
}

function computeStats(listings: StoredOwnerListing[]) {
  const today = getTodayDateISO();
  return {
    pending: listings.filter((l) => l.status === 'pending').length,
    approved: listings.filter((l) => l.status === 'approved' && !l.blocked).length,
    rejected: listings.filter((l) => l.status === 'rejected').length,
    blocked: listings.filter((l) => l.blocked).length,
    activeTrial: listings.filter(
      (l) =>
        l.status === 'approved' &&
        !l.blocked &&
        l.planType === 'trial' &&
        Boolean(l.trialExpiryDate && l.trialExpiryDate >= today)
    ).length,
    paidOwners: listings.filter((l) => l.status === 'approved' && l.planType === 'paid').length,
    total: listings.length,
  };
}

function validateListingFields(body: Record<string, unknown>): {
  error?: string;
  fields?: Omit<
    StoredOwnerListing,
    'id' | 'ownerKey' | 'status' | 'blocked' | 'planType' | 'submittedAt' | 'updatedAt' | 'approvedAt' | 'trialStartDate' | 'trialExpiryDate' | 'rejectReason' | 'rejectNote' | 'reApprovalRequired'
  >;
} {
  const ownerName = cleanText(body.ownerName, 60);
  const mobile = cleanIndianMobile(body.mobile);
  const whatsapp = cleanIndianMobile(body.whatsapp || body.mobile);
  const farmName = cleanText(body.farmName, 80);
  const village = cleanText(body.village, 60);
  const town = cleanText(body.town, 60);
  const district = cleanText(body.district, 60);
  const rawPin = (body.locationPin && typeof body.locationPin === 'object' ? body.locationPin : {}) as Record<string, unknown>;
  const lat = Number(rawPin.lat);
  const lng = Number(rawPin.lng);
  const photos = sanitizePhotos(body.photos);

  const liveChickenPricePerKg = Math.round(cleanNum(body.liveChickenPricePerKg, 0, 50000, 0));
  const eggPricePerPiece = Math.round(cleanNum(body.eggPricePerPiece, 0, 500, 0));
  const eggPricePerDozen = Math.round(cleanNum(body.eggPricePerDozen, 0, 5000, 0));
  const chicksAvailable = Boolean(body.chicksAvailable);
  const chicksPrice = chicksAvailable ? Math.round(cleanNum(body.chicksPrice, 0, 10000, 0)) : 0;
  const totalBirds = Math.round(cleanNum(body.totalBirds, 1, 100000, 0));
  const availableTimeRaw = cleanText(body.availableTime, 20) as OwnerAvailableTime;
  const availableTime: OwnerAvailableTime = VALID_AVAILABLE_TIMES.has(availableTimeRaw)
    ? availableTimeRaw
    : 'full-day';

  if (ownerName.length < 2) {
    return { error: 'Owner Name is required / ఓనర్ పేరు నమోదు చేయండి.' };
  }
  if (!isValidIndianMobile(mobile)) {
    return { error: 'Enter valid 10-digit Mobile Number / సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.' };
  }
  if (!isValidIndianMobile(whatsapp)) {
    return { error: 'Enter valid 10-digit WhatsApp Number / సరైన వాట్సాప్ నంబర్ నమోదు చేయండి.' };
  }
  if (farmName.length < 2) {
    return { error: 'Farm Name is required / ఫామ్ పేరు నమోదు చేయండి.' };
  }
  if (village.length < 2 || district.length < 2) {
    return { error: 'Village and District are required / ఊరు మరియు జిల్లా నమోదు చేయండి.' };
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: 'Please pin your farm location on the map / మ్యాప్‌లో లొకేషన్ పిన్ ఎంచుకోండి.' };
  }
  if (photos.length < 1) {
    return { error: 'Upload at least 1 farm photo (max 5) / కనీసం 1 ఫామ్ ఫోటో అప్‌లోడ్ చేయండి.' };
  }
  if (liveChickenPricePerKg <= 0 && eggPricePerPiece <= 0 && eggPricePerDozen <= 0) {
    return { error: 'Enter live chicken or egg price / కోడి లేదా గుడ్డు ధర నమోదు చేయండి.' };
  }
  if (totalBirds < 1) {
    return { error: 'Total birds available must be at least 1 / మొత్తం కోళ్ల సంఖ్య నమోదు చేయండి.' };
  }

  return {
    fields: {
      ownerName,
      mobile,
      whatsapp,
      farmName,
      village,
      town,
      district,
      locationPin: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) },
      photos,
      liveChickenPricePerKg,
      eggPricePerPiece,
      eggPricePerDozen,
      chicksAvailable,
      chicksPrice,
      totalBirds,
      availableTime,
    },
  };
}

function didRequireReApproval(prev: StoredOwnerListing, next: NonNullable<ReturnType<typeof validateListingFields>['fields']>): boolean {
  if (prev.mobile !== next.mobile) return true;
  if (prev.whatsapp !== next.whatsapp) return true;
  const latMoved = Math.abs(prev.locationPin.lat - next.locationPin.lat) > 0.0001;
  const lngMoved = Math.abs(prev.locationPin.lng - next.locationPin.lng) > 0.0001;
  if (latMoved || lngMoved) return true;
  if (prev.village.toLowerCase() !== next.village.toLowerCase()) return true;
  if (prev.town.toLowerCase() !== next.town.toLowerCase()) return true;
  if (prev.district.toLowerCase() !== next.district.toLowerCase()) return true;
  if (prev.photos.length !== next.photos.length) return true;
  for (let i = 0; i < prev.photos.length; i += 1) {
    if (prev.photos[i] !== next.photos[i]) return true;
  }
  return false;
}

export function createOwnerListingsRouter(): express.Router {
  const router = express.Router();

  // PUBLIC: Approved & unblocked farm listings ONLY (for Buy Near Me)
  router.get('/owner-listings', (_req, res) => {
    const db = readDb();
    const approved = db.listings
      .filter((l) => l.status === 'approved' && !l.blocked)
      .sort((a, b) => (b.approvedAt || b.submittedAt).localeCompare(a.approvedAt || a.submittedAt))
      .map(toPublicListing);
    res.json({ listings: approved });
  });

  // OWNER: View own listings (matches ownerKey or mobile)
  router.get('/owner-listings/mine', (req, res) => {
    const ownerKey = cleanText(req.query.ownerKey, 128);
    const mobile = cleanIndianMobile(req.query.mobile);
    if (!ownerKey && !isValidIndianMobile(mobile)) {
      res.json({ listings: [] });
      return;
    }
    const db = readDb();
    const mine = db.listings
      .filter((l) => {
        if (ownerKey && l.ownerKey === ownerKey) return true;
        if (isValidIndianMobile(mobile) && l.mobile === mobile) return true;
        return false;
      })
      .sort((a, b) => (b.updatedAt || b.submittedAt).localeCompare(a.updatedAt || a.submittedAt));
    res.json({ listings: mine });
  });

  // OWNER: Submit new listing -> ALWAYS status: 'pending'
  router.post('/owner-listings', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const ownerKey = cleanText(body.ownerKey, 128);
    if (!ownerKey || !/^[a-zA-Z0-9_-]{6,128}$/.test(ownerKey)) {
      res.status(400).json({ error: 'Invalid owner session key.' });
      return;
    }
    const { error, fields } = validateListingFields(body);
    if (error || !fields) {
      res.status(400).json({ error: error || 'Invalid listing data.' });
      return;
    }

    const db = readDb();
    const nowISO = new Date().toISOString();
    const listing: StoredOwnerListing = {
      id: `svf-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      ownerKey,
      ...fields,
      status: 'pending',
      blocked: false,
      planType: 'trial',
      submittedAt: nowISO,
      updatedAt: nowISO,
      rejectReason: '',
      rejectNote: '',
      reApprovalRequired: false,
    };

    db.listings.unshift(listing);
    writeDb(db);
    res.status(201).json({ listing });
  });

  // OWNER: Edit or Resubmit listing (Rule #6 enforced strictly on server!)
  router.put('/owner-listings/:id', (req, res) => {
    const id = cleanText(req.params.id, 128);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const ownerKey = cleanText(body.ownerKey, 128);
    const isResubmit = Boolean(body.resubmit);

    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found / లిస్టింగ్ దొరకలేదు.' });
      return;
    }

    const existing = db.listings[idx];
    const reqMobile = cleanIndianMobile(body.authMobile || body.mobile);
    const authorized =
      (ownerKey && existing.ownerKey === ownerKey) ||
      (isValidIndianMobile(reqMobile) && existing.mobile === reqMobile);

    if (!authorized) {
      res.status(403).json({ error: 'You can only edit your own listing.' });
      return;
    }

    const { error, fields } = validateListingFields(body);
    if (error || !fields) {
      res.status(400).json({ error: error || 'Invalid listing data.' });
      return;
    }

    const nowISO = new Date().toISOString();
    let nextStatus: OwnerListingStatus = existing.status;
    let reApprovalRequired = Boolean(existing.reApprovalRequired);
    let submittedAt = existing.submittedAt;
    let rejectReason = existing.rejectReason || '';
    let rejectNote = existing.rejectNote || '';

    if (existing.status === 'rejected' || isResubmit) {
      nextStatus = 'pending';
      reApprovalRequired = false;
      submittedAt = nowISO;
      rejectReason = '';
      rejectNote = '';
    } else if (existing.status === 'approved') {
      if (didRequireReApproval(existing, fields)) {
        nextStatus = 'pending';
        reApprovalRequired = true;
        submittedAt = nowISO;
      } else {
        // Only Price / Quantity / Available Time / Farm Name updated -> stays APPROVED!
        nextStatus = 'approved';
      }
    } else {
      nextStatus = 'pending';
    }

    const updated: StoredOwnerListing = {
      ...existing,
      ...fields,
      status: nextStatus,
      submittedAt,
      updatedAt: nowISO,
      rejectReason,
      rejectNote,
      reApprovalRequired,
    };

    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, movedToPending: existing.status === 'approved' && nextStatus === 'pending' });
  });

  // ADMIN: Check whether secret PIN is configured in .env or bootstrapped
  router.get('/admin/status', (_req, res) => {
    const envPin = (process.env.ADMIN_PIN || '').trim();
    const db = readDb();
    res.json({
      pinConfigured: envPin.length > 0,
      hasFallbackPin: Boolean(db.adminPinHash),
    });
  });

  // ADMIN: First-run PIN setup (ONLY allowed if ADMIN_PIN env var is unset AND no fallback hash exists yet)
  router.post('/admin/setup-pin', (req, res) => {
    const envPin = (process.env.ADMIN_PIN || '').trim();
    if (envPin.length > 0) {
      res.status(409).json({ error: 'ADMIN_PIN is already configured in environment.' });
      return;
    }
    const db = readDb();
    if (db.adminPinHash) {
      res.status(409).json({ error: 'Admin PIN is already claimed. Use PIN login.' });
      return;
    }
    const pin = String((req.body as Record<string, unknown>)?.pin ?? '').trim();
    if (pin.length < 4 || pin.length > 16) {
      res.status(400).json({ error: 'Choose a secret PIN between 4 and 16 characters.' });
      return;
    }
    db.adminPinHash = hashPin(pin);
    writeDb(db);
    const token = signAdminToken();
    res.status(201).json({ token });
  });

  // ADMIN: PIN Login
  router.post('/admin/login', (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many failed attempts. Wait 10 minutes.' });
      return;
    }

    const pin = String((req.body as Record<string, unknown>)?.pin ?? '').trim();
    if (!pin) {
      res.status(400).json({ error: 'Enter Admin PIN / అడ్మిన్ PIN నమోదు చేయండి.' });
      return;
    }

    const envPin = (process.env.ADMIN_PIN || '').trim();
    const db = readDb();

    let ok = false;
    if (envPin.length > 0) {
      // Configured .env ADMIN_PIN always overrides fallback hash
      ok = verifyEnvPin(pin, envPin);
    } else if (db.adminPinHash) {
      ok = verifyScryptPin(pin, db.adminPinHash);
    } else {
      res.status(400).json({ error: 'Admin PIN not configured yet.' });
      return;
    }

    if (!ok) {
      recordFailure(ip);
      res.status(401).json({ error: 'Incorrect Admin PIN / తప్పు అడ్మిన్ PIN.' });
      return;
    }

    clearFailures(ip);
    const token = signAdminToken();
    res.json({ token });
  });

  // ADMIN: Logout
  router.post('/admin/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });

  // ADMIN: Get ALL listings + Dashboard stats
  router.get('/admin/listings', requireAdmin, (_req, res) => {
    const db = readDb();
    const sorted = [...db.listings].sort((a, b) =>
      (b.submittedAt || '').localeCompare(a.submittedAt || '')
    );
    res.json({
      listings: sorted,
      stats: computeStats(sorted),
    });
  });

  // ADMIN: Approve listing (starts FREE 3 Months Trial from approve date!)
  router.post('/admin/listings/:id/approve', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    const existing = db.listings[idx];
    const nowISO = new Date().toISOString();
    const approveDateISO = getTodayDateISO();

    // Trial starts strictly from the first approval date (NOT submit date)
    const trialStartDate = existing.trialStartDate || approveDateISO;
    const trialExpiryDate = existing.trialExpiryDate || addDaysISO(approveDateISO, 90);

    const updated: StoredOwnerListing = {
      ...existing,
      status: 'approved',
      blocked: false,
      approvedAt: nowISO,
      trialStartDate,
      trialExpiryDate,
      rejectReason: '',
      rejectNote: '',
      reApprovalRequired: false,
      updatedAt: nowISO,
    };

    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });

  // ADMIN: Reject listing with required reason
  router.post('/admin/listings/:id/reject', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const reason = cleanText(body.reason, 60);
    const note = cleanText(body.note, 250);

    if (!VALID_REJECT_REASONS.has(reason)) {
      res.status(400).json({ error: 'Select a valid rejection reason.' });
      return;
    }

    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const updated: StoredOwnerListing = {
      ...db.listings[idx],
      status: 'rejected',
      rejectReason: reason,
      rejectNote: note,
      reApprovalRequired: false,
      updatedAt: new Date().toISOString(),
    };

    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });

  // ADMIN: Hide / Block or Unblock an owner listing
  router.post('/admin/listings/:id/block', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const blocked = Boolean((req.body as Record<string, unknown>)?.blocked);
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    const updated: StoredOwnerListing = {
      ...db.listings[idx],
      blocked,
      updatedAt: new Date().toISOString(),
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });

  // ADMIN: Toggle Trial / Paid status
  router.post('/admin/listings/:id/plan', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const planRaw = cleanText((req.body as Record<string, unknown>)?.planType, 16);
    const planType: OwnerPlanType = planRaw === 'paid' ? 'paid' : 'trial';
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    const updated: StoredOwnerListing = {
      ...db.listings[idx],
      planType,
      updatedAt: new Date().toISOString(),
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });

  // ADMIN: Delete listing
  router.delete('/admin/listings/:id', requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const db = readDb();
    const next = db.listings.filter((l) => l.id !== id);
    if (next.length === db.listings.length) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    db.listings = next;
    writeDb(db);
    res.json({ ok: true, stats: computeStats(db.listings) });
  });

  return router;
}
