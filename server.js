// server.ts
import "dotenv/config";
import express2 from "express";
import fs2 from "fs";
import path2 from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

// server/ownerListingsRouter.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import express from "express";
var VALID_REJECT_REASONS = /* @__PURE__ */ new Set([
  "Wrong Mobile Number",
  "Wrong Location",
  "Photo Clear Ledu",
  "Wrong Price",
  "Fake Listing",
  "Other"
]);
var VALID_AVAILABLE_TIMES = /* @__PURE__ */ new Set(["morning", "evening", "full-day"]);
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.resolve(DATA_DIR, "owner_listings.json");
var SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString("hex");
var TOKEN_TTL_MS = 12 * 60 * 60 * 1e3;
var revokedTokens = /* @__PURE__ */ new Set();
var failedAttempts = /* @__PURE__ */ new Map();
function ensureSafeDbPath() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Unsafe storage path");
  }
  return DB_FILE;
}
function readDb() {
  const filePath = ensureSafeDbPath();
  if (!fs.existsSync(filePath)) {
    return { version: 1, listings: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      adminPinHash: typeof parsed.adminPinHash === "string" ? parsed.adminPinHash : void 0,
      listings: Array.isArray(parsed.listings) ? parsed.listings : []
    };
  } catch {
    return { version: 1, listings: [] };
  }
}
function writeDb(db) {
  const filePath = ensureSafeDbPath();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}
function getTodayDateISO() {
  const now = /* @__PURE__ */ new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1e3;
  return new Date(istMs).toISOString().slice(0, 10);
}
function addDaysISO(dateISO, days) {
  const d = /* @__PURE__ */ new Date(`${dateISO}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return getTodayDateISO();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function cleanText(raw, max) {
  return String(raw ?? "").trim().slice(0, max);
}
function cleanIndianMobile(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits.slice(-10);
}
function isValidIndianMobile(mobile) {
  return /^[6-9]\d{9}$/.test(mobile);
}
function cleanNum(raw, min, max, fallback = 0) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function isSafePhotoUrl(url) {
  if (!url || url.length > 45e4) return false;
  if (url.startsWith("data:image/jpeg;base64,") || url.startsWith("data:image/png;base64,") || url.startsWith("data:image/webp;base64,")) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function sanitizePhotos(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => String(p ?? "").trim()).filter(isSafePhotoUrl).slice(0, 5);
}
function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}
function verifyScryptPin(pin, stored) {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = crypto.scryptSync(pin, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}
function verifyEnvPin(input, envPin) {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(envPin).digest();
  return crypto.timingSafeEqual(a, b);
}
function signAdminToken() {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = Buffer.from(JSON.stringify({ role: "sv-admin", exp, nonce })).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyAdminToken(token) {
  if (!token || revokedTokens.has(token)) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed.role === "sv-admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
function requireAdmin(req, res, next) {
  const authHeader = String(req.headers.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: "Admin authorization required. / \u0C05\u0C21\u0C4D\u0C2E\u0C3F\u0C28\u0C4D \u0C32\u0C3E\u0C17\u0C3F\u0C28\u0C4D \u0C05\u0C35\u0C38\u0C30\u0C02." });
    return;
  }
  next();
}
function checkRateLimit(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < 8;
}
function recordFailure(ip) {
  const now = Date.now();
  const existing = failedAttempts.get(ip);
  if (!existing || existing.resetAt <= now) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1e3 });
    return;
  }
  existing.count += 1;
}
function clearFailures(ip) {
  failedAttempts.delete(ip);
}
function toPublicListing(item) {
  const { ownerKey: _omitted, ...safe } = item;
  return safe;
}
function computeStats(listings) {
  const today = getTodayDateISO();
  return {
    pending: listings.filter((l) => l.status === "pending").length,
    approved: listings.filter((l) => l.status === "approved" && !l.blocked).length,
    rejected: listings.filter((l) => l.status === "rejected").length,
    blocked: listings.filter((l) => l.blocked).length,
    activeTrial: listings.filter(
      (l) => l.status === "approved" && !l.blocked && l.planType === "trial" && Boolean(l.trialExpiryDate && l.trialExpiryDate >= today)
    ).length,
    paidOwners: listings.filter((l) => l.status === "approved" && l.planType === "paid").length,
    total: listings.length
  };
}
function validateListingFields(body) {
  const ownerName = cleanText(body.ownerName, 60);
  const mobile = cleanIndianMobile(body.mobile);
  const whatsapp = cleanIndianMobile(body.whatsapp || body.mobile);
  const farmName = cleanText(body.farmName, 80);
  const village = cleanText(body.village, 60);
  const town = cleanText(body.town, 60);
  const district = cleanText(body.district, 60);
  const rawPin = body.locationPin && typeof body.locationPin === "object" ? body.locationPin : {};
  const lat = Number(rawPin.lat);
  const lng = Number(rawPin.lng);
  const photos = sanitizePhotos(body.photos);
  const liveChickenPricePerKg = Math.round(cleanNum(body.liveChickenPricePerKg, 0, 5e4, 0));
  const eggPricePerPiece = Math.round(cleanNum(body.eggPricePerPiece, 0, 500, 0));
  const eggPricePerDozen = Math.round(cleanNum(body.eggPricePerDozen, 0, 5e3, 0));
  const chicksAvailable = Boolean(body.chicksAvailable);
  const chicksPrice = chicksAvailable ? Math.round(cleanNum(body.chicksPrice, 0, 1e4, 0)) : 0;
  const totalBirds = Math.round(cleanNum(body.totalBirds, 1, 1e5, 0));
  const availableTimeRaw = cleanText(body.availableTime, 20);
  const availableTime = VALID_AVAILABLE_TIMES.has(availableTimeRaw) ? availableTimeRaw : "full-day";
  if (ownerName.length < 2) {
    return { error: "Owner Name is required / \u0C13\u0C28\u0C30\u0C4D \u0C2A\u0C47\u0C30\u0C41 \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (!isValidIndianMobile(mobile)) {
    return { error: "Enter valid 10-digit Mobile Number / \u0C38\u0C30\u0C48\u0C28 10 \u0C05\u0C02\u0C15\u0C46\u0C32 \u0C2E\u0C4A\u0C2C\u0C48\u0C32\u0C4D \u0C28\u0C02\u0C2C\u0C30\u0C4D \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (!isValidIndianMobile(whatsapp)) {
    return { error: "Enter valid 10-digit WhatsApp Number / \u0C38\u0C30\u0C48\u0C28 \u0C35\u0C3E\u0C1F\u0C4D\u0C38\u0C3E\u0C2A\u0C4D \u0C28\u0C02\u0C2C\u0C30\u0C4D \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (farmName.length < 2) {
    return { error: "Farm Name is required / \u0C2B\u0C3E\u0C2E\u0C4D \u0C2A\u0C47\u0C30\u0C41 \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (village.length < 2 || district.length < 2) {
    return { error: "Village and District are required / \u0C0A\u0C30\u0C41 \u0C2E\u0C30\u0C3F\u0C2F\u0C41 \u0C1C\u0C3F\u0C32\u0C4D\u0C32\u0C3E \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: "Please pin your farm location on the map / \u0C2E\u0C4D\u0C2F\u0C3E\u0C2A\u0C4D\u200C\u0C32\u0C4B \u0C32\u0C4A\u0C15\u0C47\u0C37\u0C28\u0C4D \u0C2A\u0C3F\u0C28\u0C4D \u0C0E\u0C02\u0C1A\u0C41\u0C15\u0C4B\u0C02\u0C21\u0C3F." };
  }
  if (photos.length < 1) {
    return { error: "Upload at least 1 farm photo (max 5) / \u0C15\u0C28\u0C40\u0C38\u0C02 1 \u0C2B\u0C3E\u0C2E\u0C4D \u0C2B\u0C4B\u0C1F\u0C4B \u0C05\u0C2A\u0C4D\u200C\u0C32\u0C4B\u0C21\u0C4D \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (liveChickenPricePerKg <= 0 && eggPricePerPiece <= 0 && eggPricePerDozen <= 0) {
    return { error: "Enter live chicken or egg price / \u0C15\u0C4B\u0C21\u0C3F \u0C32\u0C47\u0C26\u0C3E \u0C17\u0C41\u0C21\u0C4D\u0C21\u0C41 \u0C27\u0C30 \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
  }
  if (totalBirds < 1) {
    return { error: "Total birds available must be at least 1 / \u0C2E\u0C4A\u0C24\u0C4D\u0C24\u0C02 \u0C15\u0C4B\u0C33\u0C4D\u0C32 \u0C38\u0C02\u0C16\u0C4D\u0C2F \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." };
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
      availableTime
    }
  };
}
function didRequireReApproval(prev, next) {
  if (prev.mobile !== next.mobile) return true;
  if (prev.whatsapp !== next.whatsapp) return true;
  const latMoved = Math.abs(prev.locationPin.lat - next.locationPin.lat) > 1e-4;
  const lngMoved = Math.abs(prev.locationPin.lng - next.locationPin.lng) > 1e-4;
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
function createOwnerListingsRouter() {
  const router = express.Router();
  router.get("/owner-listings", (_req, res) => {
    const db = readDb();
    const approved = db.listings.filter((l) => l.status === "approved" && !l.blocked).sort((a, b) => (b.approvedAt || b.submittedAt).localeCompare(a.approvedAt || a.submittedAt)).map(toPublicListing);
    res.json({ listings: approved });
  });
  router.get("/owner-listings/mine", (req, res) => {
    const ownerKey = cleanText(req.query.ownerKey, 128);
    if (!ownerKey || !/^[a-zA-Z0-9_-]{6,128}$/.test(ownerKey)) {
      res.json({ listings: [] });
      return;
    }
    const db = readDb();
    const mine = db.listings.filter((l) => l.ownerKey === ownerKey).sort((a, b) => (b.updatedAt || b.submittedAt).localeCompare(a.updatedAt || a.submittedAt));
    res.json({ listings: mine });
  });
  router.post("/owner-listings", (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const ownerKey = cleanText(body.ownerKey, 128);
    if (!ownerKey || !/^[a-zA-Z0-9_-]{6,128}$/.test(ownerKey)) {
      res.status(400).json({ error: "Invalid owner session key." });
      return;
    }
    const { error, fields } = validateListingFields(body);
    if (error || !fields) {
      res.status(400).json({ error: error || "Invalid listing data." });
      return;
    }
    const db = readDb();
    const nowISO = (/* @__PURE__ */ new Date()).toISOString();
    const listing = {
      id: `svf-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
      ownerKey,
      ...fields,
      status: "pending",
      blocked: false,
      planType: "trial",
      submittedAt: nowISO,
      updatedAt: nowISO,
      rejectReason: "",
      rejectNote: "",
      reApprovalRequired: false
    };
    db.listings.unshift(listing);
    writeDb(db);
    res.status(201).json({ listing });
  });
  router.put("/owner-listings/:id", (req, res) => {
    const id = cleanText(req.params.id, 128);
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const ownerKey = cleanText(body.ownerKey, 128);
    const isResubmit = Boolean(body.resubmit);
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Listing not found / \u0C32\u0C3F\u0C38\u0C4D\u0C1F\u0C3F\u0C02\u0C17\u0C4D \u0C26\u0C4A\u0C30\u0C15\u0C32\u0C47\u0C26\u0C41." });
      return;
    }
    const existing = db.listings[idx];
    const authorized = Boolean(ownerKey && existing.ownerKey === ownerKey);
    if (!authorized) {
      res.status(403).json({ error: "You can only edit your own listing." });
      return;
    }
    const { error, fields } = validateListingFields(body);
    if (error || !fields) {
      res.status(400).json({ error: error || "Invalid listing data." });
      return;
    }
    const nowISO = (/* @__PURE__ */ new Date()).toISOString();
    let nextStatus = existing.status;
    let reApprovalRequired = Boolean(existing.reApprovalRequired);
    let submittedAt = existing.submittedAt;
    let rejectReason = existing.rejectReason || "";
    let rejectNote = existing.rejectNote || "";
    if (existing.status === "rejected" || isResubmit) {
      nextStatus = "pending";
      reApprovalRequired = false;
      submittedAt = nowISO;
      rejectReason = "";
      rejectNote = "";
    } else if (existing.status === "approved") {
      if (didRequireReApproval(existing, fields)) {
        nextStatus = "pending";
        reApprovalRequired = true;
        submittedAt = nowISO;
      } else {
        nextStatus = "approved";
      }
    } else {
      nextStatus = "pending";
    }
    const updated = {
      ...existing,
      ...fields,
      status: nextStatus,
      submittedAt,
      updatedAt: nowISO,
      rejectReason,
      rejectNote,
      reApprovalRequired
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, movedToPending: existing.status === "approved" && nextStatus === "pending" });
  });
  router.get("/admin/status", (_req, res) => {
    const envPin = (process.env.ADMIN_PIN || "").trim();
    const db = readDb();
    res.json({
      pinConfigured: envPin.length > 0,
      hasFallbackPin: Boolean(db.adminPinHash)
    });
  });
  router.post("/admin/setup-pin", (req, res) => {
    const envPin = (process.env.ADMIN_PIN || "").trim();
    if (envPin.length > 0) {
      res.status(409).json({ error: "ADMIN_PIN is already configured in environment." });
      return;
    }
    const db = readDb();
    if (db.adminPinHash) {
      res.status(409).json({ error: "Admin PIN is already claimed. Use PIN login." });
      return;
    }
    const pin = String(req.body?.pin ?? "").trim();
    if (pin.length < 4 || pin.length > 16) {
      res.status(400).json({ error: "Choose a secret PIN between 4 and 16 characters." });
      return;
    }
    db.adminPinHash = hashPin(pin);
    writeDb(db);
    const token = signAdminToken();
    res.status(201).json({ token });
  });
  router.post("/admin/login", (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: "Too many failed attempts. Wait 10 minutes." });
      return;
    }
    const pin = String(req.body?.pin ?? "").trim();
    if (!pin) {
      res.status(400).json({ error: "Enter Admin PIN / \u0C05\u0C21\u0C4D\u0C2E\u0C3F\u0C28\u0C4D PIN \u0C28\u0C2E\u0C4B\u0C26\u0C41 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." });
      return;
    }
    const envPin = (process.env.ADMIN_PIN || "").trim();
    const db = readDb();
    let ok = false;
    if (envPin.length > 0) {
      ok = verifyEnvPin(pin, envPin);
    } else if (db.adminPinHash) {
      ok = verifyScryptPin(pin, db.adminPinHash);
    } else {
      res.status(400).json({ error: "Admin PIN not configured yet." });
      return;
    }
    if (!ok) {
      recordFailure(ip);
      res.status(401).json({ error: "Incorrect Admin PIN / \u0C24\u0C2A\u0C4D\u0C2A\u0C41 \u0C05\u0C21\u0C4D\u0C2E\u0C3F\u0C28\u0C4D PIN." });
      return;
    }
    clearFailures(ip);
    const token = signAdminToken();
    res.json({ token });
  });
  router.post("/admin/logout", (req, res) => {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });
  router.get("/admin/listings", requireAdmin, (_req, res) => {
    const db = readDb();
    const sorted = [...db.listings].sort(
      (a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || "")
    );
    res.json({
      listings: sorted,
      stats: computeStats(sorted)
    });
  });
  router.post("/admin/listings/:id/approve", requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    const existing = db.listings[idx];
    const nowISO = (/* @__PURE__ */ new Date()).toISOString();
    const approveDateISO = getTodayDateISO();
    const trialStartDate = existing.trialStartDate || approveDateISO;
    const trialExpiryDate = existing.trialExpiryDate || addDaysISO(approveDateISO, 90);
    const updated = {
      ...existing,
      status: "approved",
      blocked: false,
      approvedAt: nowISO,
      trialStartDate,
      trialExpiryDate,
      rejectReason: "",
      rejectNote: "",
      reApprovalRequired: false,
      updatedAt: nowISO
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });
  router.post("/admin/listings/:id/reject", requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const reason = cleanText(body.reason, 60);
    const note = cleanText(body.note, 250);
    if (!VALID_REJECT_REASONS.has(reason)) {
      res.status(400).json({ error: "Select a valid rejection reason." });
      return;
    }
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    const updated = {
      ...db.listings[idx],
      status: "rejected",
      rejectReason: reason,
      rejectNote: note,
      reApprovalRequired: false,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });
  router.post("/admin/listings/:id/block", requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const blocked = Boolean(req.body?.blocked);
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    const updated = {
      ...db.listings[idx],
      blocked,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });
  router.post("/admin/listings/:id/plan", requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const planRaw = cleanText(req.body?.planType, 16);
    const planType = planRaw === "paid" ? "paid" : "trial";
    const db = readDb();
    const idx = db.listings.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    const updated = {
      ...db.listings[idx],
      planType,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.listings[idx] = updated;
    writeDb(db);
    res.json({ listing: updated, stats: computeStats(db.listings) });
  });
  router.delete("/admin/listings/:id", requireAdmin, (req, res) => {
    const id = cleanText(req.params.id, 128);
    const db = readDb();
    const next = db.listings.filter((l) => l.id !== id);
    if (next.length === db.listings.length) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    db.listings = next;
    writeDb(db);
    res.json({ ok: true, stats: computeStats(db.listings) });
  });
  return router;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var app = express2();
app.use(express2.json({ limit: "8mb" }));
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var BIRD_FLU_KEYWORDS = [
  "sudden mass death",
  "mass death",
  "many chickens died",
  "swollen blue comb",
  "blue comb",
  "purple comb",
  "bird flu",
  "avian influenza",
  "\u0C06\u0C15\u0C38\u0C4D\u0C2E\u0C3F\u0C15\u0C02\u0C17\u0C3E \u0C1A\u0C3E\u0C32\u0C3E",
  "\u0C05\u0C28\u0C4D\u0C28\u0C3F \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F",
  "\u0C1A\u0C3E\u0C32\u0C3E \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F",
  "\u0C24\u0C32 \u0C28\u0C40\u0C32\u0C02\u0C17\u0C3E",
  "\u0C1C\u0C1F\u0C4D\u0C1F\u0C41 \u0C28\u0C40\u0C32\u0C02\u0C17\u0C3E",
  "\u0C28\u0C40\u0C32\u0C3F\u0C30\u0C02\u0C17\u0C41",
  "\u0C2C\u0C30\u0C4D\u0C21\u0C4D \u0C2B\u0C4D\u0C32\u0C42",
  "\u0C17\u0C41\u0C02\u0C2A\u0C41\u0C17\u0C3E \u0C1A\u0C28\u0C3F",
  "\u0C12\u0C15\u0C47\u0C38\u0C3E\u0C30\u0C3F \u0C1A\u0C28\u0C3F"
];
function hasBirdFluRedFlag(symptoms, description) {
  const combined = [...symptoms, description].join(" ").toLowerCase();
  return BIRD_FLU_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}
var RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Short, calm 1-2 sentence plain summary of what might be happening."
    },
    isBirdFluAlert: {
      type: "boolean",
      description: "True ONLY if symptoms strongly suggest avian influenza / bird flu (sudden mass deaths across flock, swollen blue/purple comb or wattles, sudden hemorrhage/neck twisting with high rapid mortality)."
    },
    birdFluAlertMessage: {
      type: "string",
      description: "Urgent red-alert message telling the farmer to stop moving birds, isolate flock, avoid touching dead birds barehanded, and contact the local Animal Husbandry Officer immediately. Empty string if isBirdFluAlert is false."
    },
    possibleConditions: {
      type: "array",
      description: "2 to 4 possible country chicken conditions such as Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, or Marek\u2019s disease.",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Condition name in Telugu with English name in parentheses (or English when requested)."
          },
          likelihood: {
            type: "string",
            description: "One of: high, medium, low."
          },
          reason: {
            type: "string",
            description: "Simple 1-sentence reason matching the selected symptoms or photo."
          }
        },
        required: ["name", "likelihood", "reason"]
      }
    },
    firstAidSteps: {
      type: "array",
      description: "4 to 6 simple, practical non-drug first-aid and farm management steps (isolation, clean water, warmth, disinfection, hygiene, electrolytes/ORS without any drug/antibiotic dose).",
      items: { type: "string" }
    },
    whenToSeeVet: {
      type: "array",
      description: "3 to 4 clear signs telling the farmer when to urgently consult a licensed veterinary doctor.",
      items: { type: "string" }
    },
    preventionTips: {
      type: "array",
      description: "2 to 3 simple preventive tips for the remaining healthy birds.",
      items: { type: "string" }
    }
  },
  required: [
    "summary",
    "isBirdFluAlert",
    "birdFluAlertMessage",
    "possibleConditions",
    "firstAidSteps",
    "whenToSeeVet",
    "preventionTips"
  ]
};
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/api", createOwnerListingsRouter());
var LIVE_MARKET_CACHE_TTL_MS = 30 * 60 * 1e3;
var liveMarketCache = /* @__PURE__ */ new Map();
function extractJsonObject(raw) {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return parsed && typeof parsed === "object" ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}
function normalizePriceNumber(val) {
  const n = typeof val === "number" ? val : Number(String(val ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}
function normalizeDelta(val) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, 16);
}
var LIVE_MARKET_SCHEMA = {
  type: "object",
  properties: {
    summaryTe: {
      type: "string",
      description: "1 short pure Telugu sentence noting these are regional indicative poultry market benchmarks."
    },
    summaryEn: {
      type: "string",
      description: "1 short pure English sentence noting these are regional indicative poultry market benchmarks."
    },
    markets: {
      type: "array",
      description: "List of 5 to 6 Telangana and Andhra Pradesh poultry market rows.",
      items: {
        type: "object",
        properties: {
          cityTe: { type: "string" },
          cityEn: { type: "string" },
          state: { type: "string", description: "Either TS or AP." },
          eggPer100: { type: "number" },
          eggTray12: { type: "number" },
          naatuKodiPerKg: { type: "number" },
          broilerPerKg: { type: "number" },
          feedPerKg: { type: "number" },
          eggDelta: { type: "string" },
          chickenDelta: { type: "string" },
          feedDelta: { type: "string" },
          trend: { type: "string", description: "Either up or down." }
        },
        required: [
          "cityTe",
          "cityEn",
          "state",
          "eggPer100",
          "eggTray12",
          "naatuKodiPerKg",
          "broilerPerKg",
          "feedPerKg",
          "eggDelta",
          "chickenDelta",
          "feedDelta",
          "trend"
        ]
      }
    }
  },
  required: ["summaryTe", "summaryEn", "markets"]
};
app.get("/api/live-market", async (req, res) => {
  try {
    const regionRaw = typeof req.query.region === "string" ? req.query.region.toLowerCase() : "all";
    const regionParam = regionRaw === "ts" || regionRaw === "ap" ? regionRaw : "all";
    const forceRefresh = req.query.force === "1" || req.query.force === "true";
    const cached = liveMarketCache.get(regionParam);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "Live market service key is not configured. Check Settings > Secrets."
      });
      return;
    }
    const regionLabel = regionParam === "ts" ? "Telangana (Hyderabad, Warangal, Karimnagar, Khammam, Nizamabad)" : regionParam === "ap" ? "Andhra Pradesh (Vijayawada, Guntur, Visakhapatnam, Kurnool, Nellore)" : "Telangana & Andhra Pradesh (Hyderabad, Warangal, Karimnagar, Vijayawada, Guntur, Visakhapatnam)";
    const prompt = `Provide typical indicative regional benchmark poultry market rates (in INR) for ${regionLabel}.
Include for each city:
- cityTe (pure Telugu city name) and cityEn (English city name)
- state ("TS" or "AP")
- eggPer100 (typical wholesale NECC rate per 100 eggs in INR, realistic range 500\u2013620)
- eggTray12 (typical pack of 12 eggs, around 70\u201395)
- naatuKodiPerKg (typical live native country chicken rate per kg in INR, range 290\u2013380)
- broilerPerKg (typical live broiler chicken rate per kg in INR, range 170\u2013240)
- feedPerKg (typical poultry feed rate per kg in INR, range 34\u201344)
- eggDelta, chickenDelta, feedDelta (short change string like "+\u20B95", "-\u20B93", or "\u2014")
- trend ("up" or "down")
Clearly state in summaryTe (pure Telugu only) and summaryEn (pure English only) that these are indicative regional benchmark rates, not live exchange quotes.`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15e3);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: "gemini-3.5-flash-lite",
          input: prompt,
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: LIVE_MARKET_SCHEMA
          },
          store: false
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }
    const rawText = interaction.output_text?.trim() || "";
    if (!rawText) {
      throw new Error("Empty response received from market service");
    }
    const parsed = extractJsonObject(rawText);
    if (!parsed) {
      throw new Error("Could not parse market JSON response");
    }
    const markets = Array.isArray(parsed.markets) ? parsed.markets.filter((m) => Boolean(m && typeof m === "object")).map((m) => {
      const eggPer100 = normalizePriceNumber(m.eggPer100);
      const rawTray = normalizePriceNumber(m.eggTray12);
      const eggTray12 = rawTray > 0 ? rawTray : eggPer100 > 0 ? Math.round(eggPer100 / 100 * 12) : 0;
      return {
        cityTe: typeof m.cityTe === "string" && m.cityTe.trim() ? m.cityTe.trim() : String(m.cityEn ?? "\u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D"),
        cityEn: typeof m.cityEn === "string" && m.cityEn.trim() ? m.cityEn.trim() : String(m.cityTe ?? "Market"),
        state: m.state === "AP" ? "AP" : "TS",
        eggPer100,
        eggTray12,
        naatuKodiPerKg: normalizePriceNumber(m.naatuKodiPerKg),
        broilerPerKg: normalizePriceNumber(m.broilerPerKg),
        feedPerKg: normalizePriceNumber(m.feedPerKg),
        eggDelta: normalizeDelta(m.eggDelta),
        chickenDelta: normalizeDelta(m.chickenDelta),
        feedDelta: normalizeDelta(m.feedDelta),
        trend: m.trend === "down" ? "down" : "up"
      };
    }).filter((m) => m.eggPer100 > 0 || m.naatuKodiPerKg > 0 || m.broilerPerKg > 0 || m.feedPerKg > 0) : [];
    if (markets.length === 0) {
      throw new Error("No market rate rows returned");
    }
    const payload = {
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      region: regionParam,
      isEstimate: true,
      summaryTe: typeof parsed.summaryTe === "string" ? parsed.summaryTe.trim() : "",
      summaryEn: typeof parsed.summaryEn === "string" ? parsed.summaryEn.trim() : "",
      markets,
      sources: []
    };
    liveMarketCache.set(regionParam, {
      expiresAt: Date.now() + LIVE_MARKET_CACHE_TTL_MS,
      payload
    });
    res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === "AbortError" || message.toLowerCase().includes("abort");
    console.error("Live market fetch error:", message);
    const isRateLimit = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
    const isAuthError = message.includes("401") || message.includes("403") || message.includes("API_KEY_INVALID");
    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort ? "\u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D \u0C27\u0C30\u0C32 \u0C32\u0C4B\u0C21\u0C4D \u0C38\u0C2E\u0C2F\u0C02 \u0C2E\u0C41\u0C17\u0C3F\u0C38\u0C3F\u0C02\u0C26\u0C3F. \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isRateLimit ? "\u0C2A\u0C4D\u0C30\u0C38\u0C4D\u0C24\u0C41\u0C24\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35 \u0C05\u0C2D\u0C4D\u0C2F\u0C30\u0C4D\u0C25\u0C28\u0C32\u0C41 \u0C35\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C15\u0C4A\u0C26\u0C4D\u0C26\u0C3F\u0C38\u0C47\u0C2A\u0C41 \u0C06\u0C17\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isAuthError ? "API \u0C15\u0C40 \u0C38\u0C2E\u0C38\u0C4D\u0C2F \u0C09\u0C02\u0C26\u0C3F. Settings > Secrets \u0C32\u0C4B API \u0C15\u0C40\u0C28\u0C3F \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "\u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D \u0C27\u0C30\u0C32\u0C41 \u0C2A\u0C4A\u0C02\u0C26\u0C32\u0C47\u0C15\u0C2A\u0C4B\u0C2F\u0C3E\u0C2E\u0C41. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C07\u0C02\u0C1F\u0C30\u0C4D\u0C28\u0C46\u0C1F\u0C4D \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      details: message
    });
  }
});
app.post("/api/symptom-check", async (req, res) => {
  try {
    const body = req.body ?? {};
    const symptoms = Array.isArray(body.symptoms) ? body.symptoms.filter((s) => typeof s === "string").slice(0, 20) : [];
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 2e3) : "";
    const language = body.language === "en" ? "en" : "te";
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const imageMimeType = typeof body.imageMimeType === "string" ? body.imageMimeType.trim() : "";
    if (symptoms.length === 0 && !description && !imageBase64) {
      res.status(400).json({
        error: language === "te" ? "\u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C15\u0C28\u0C40\u0C38\u0C02 \u0C12\u0C15 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C02 \u0C0E\u0C02\u0C1A\u0C41\u0C15\u0C4B\u0C02\u0C21\u0C3F \u0C32\u0C47\u0C26\u0C3E \u0C38\u0C2E\u0C38\u0C4D\u0C2F\u0C28\u0C41 \u0C30\u0C3E\u0C2F\u0C02\u0C21\u0C3F / \u0C2B\u0C4B\u0C1F\u0C4B \u0C2A\u0C46\u0C1F\u0C4D\u0C1F\u0C02\u0C21\u0C3F." : "Please select at least one symptom, describe the issue, or attach a photo."
      });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: language === "te" ? "AI \u0C38\u0C47\u0C35\u0C15\u0C41 \u0C15\u0C40 \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41. Settings > Secrets \u0C32\u0C4B GEMINI_API_KEY \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "AI service key is not configured. Please check GEMINI_API_KEY in Settings > Secrets."
      });
      return;
    }
    const allowedMimeTypes = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    const safeMimeType = imageMimeType === "image/jpg" ? "image/jpeg" : imageMimeType;
    const hasValidImage = Boolean(imageBase64 && allowedMimeTypes.has(safeMimeType));
    const systemInstruction = language === "te" ? `You are a poultry health assistant for country chicken farmers in India. Reply only in simple Telugu. Never prescribe drug doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (\u0C28\u0C3E\u0C1F\u0C41 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41) conditions: \u0C30\u0C3E\u0C23\u0C3F\u0C15\u0C46\u0C1F\u0C4D (Ranikhet / Newcastle), \u0C15\u0C4B\u0C21\u0C3F \u0C05\u0C2E\u0C4D\u0C2E\u0C35\u0C3E\u0C30\u0C41 (Fowl Pox), \u0C15\u0C3E\u0C15\u0C4D\u0C38\u0C3F\u0C21\u0C3F\u0C2F\u0C4B\u0C38\u0C3F\u0C38\u0C4D / \u0C30\u0C15\u0C4D\u0C24 \u0C35\u0C3F\u0C30\u0C47\u0C1A\u0C28\u0C3E\u0C32\u0C41 (Coccidiosis), \u0C38\u0C40\u0C06\u0C30\u0C4D\u200C\u0C21\u0C40 / \u0C36\u0C4D\u0C35\u0C3E\u0C38\u0C15\u0C4B\u0C36 \u0C07\u0C2C\u0C4D\u0C2C\u0C02\u0C26\u0C3F (CRD), \u0C17\u0C02\u0C2C\u0C4B\u0C30\u0C4B (Gumboro), \u0C2E\u0C3E\u0C30\u0C46\u0C15\u0C4D\u0C38\u0C4D (Marek's).
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean water, shade/warmth, dry clean litter, lime powder around shed, separating feeders/drinkers).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and very easy to read for rural farmers.` : `You are a poultry health assistant for country chicken farmers in India. Reply only in simple, clear English suitable for rural farmers. Never prescribe drug or antibiotic doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (Naatu Kollu) conditions: Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, Marek's disease.
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean drinking water, warmth/shade, clean dry bedding, biosecurity).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and easy to understand.`;
    const promptText = [
      `Selected symptoms: ${symptoms.length > 0 ? symptoms.join(", ") : "None selected"}`,
      `Farmer description: ${description || "Not provided"}`,
      hasValidImage ? "An image of the chicken, comb, feathers, or droppings is attached. Examine visual signs carefully without guessing wildly." : "No photo attached.",
      "Return structured JSON matching the requested schema."
    ].join("\n");
    const input = [];
    if (hasValidImage) {
      input.push({
        type: "image",
        mime_type: safeMimeType,
        data: imageBase64
      });
    }
    input.push({ type: "text", text: promptText });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35e3);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: "gemini-helium",
          input,
          system_instruction: systemInstruction,
          store: false,
          generation_config: {
            thinking_level: "low"
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: RESPONSE_SCHEMA
          }
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error("Empty response received from Gemini");
    }
    const parsed = JSON.parse(rawText);
    const localRedFlag = hasBirdFluRedFlag(symptoms, description);
    const isBirdFluAlert = Boolean(parsed.isBirdFluAlert || localRedFlag);
    const defaultAlertMsg = language === "te" ? "\u0C39\u0C46\u0C1A\u0C4D\u0C1A\u0C30\u0C3F\u0C15! \u0C08 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C3E\u0C32\u0C41 \u0C2C\u0C30\u0C4D\u0C21\u0C4D \u0C2B\u0C4D\u0C32\u0C42 (\u0C0F\u0C35\u0C3F\u0C2F\u0C28\u0C4D \u0C07\u0C28\u0C4D\u0C2B\u0C4D\u0C32\u0C41\u0C2F\u0C46\u0C02\u0C1C\u0C3E) \u0C15\u0C3E\u0C35\u0C1A\u0C4D\u0C1A\u0C28\u0C47 \u0C05\u0C28\u0C41\u0C2E\u0C3E\u0C28\u0C02 \u0C09\u0C02\u0C26\u0C3F. \u0C35\u0C46\u0C02\u0C1F\u0C28\u0C47 \u0C38\u0C4D\u0C25\u0C3E\u0C28\u0C3F\u0C15 \u0C2A\u0C36\u0C41\u0C38\u0C02\u0C35\u0C30\u0C4D\u0C27\u0C15 \u0C05\u0C27\u0C3F\u0C15\u0C3E\u0C30\u0C3F / \u0C35\u0C46\u0C1F\u0C30\u0C4D\u0C28\u0C30\u0C40 \u0C21\u0C3E\u0C15\u0C4D\u0C1F\u0C30\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F (\u0C39\u0C46\u0C32\u0C4D\u0C2A\u0C4D\u200C\u0C32\u0C48\u0C28\u0C4D: 1962). \u0C1A\u0C28\u0C3F\u0C2A\u0C4B\u0C2F\u0C3F\u0C28 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C1A\u0C47\u0C24\u0C41\u0C32\u0C24\u0C4B \u0C24\u0C3E\u0C15\u0C15\u0C02\u0C21\u0C3F \u0C2E\u0C30\u0C3F\u0C2F\u0C41 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C07\u0C24\u0C30 \u0C2A\u0C4D\u0C30\u0C3E\u0C02\u0C24\u0C3E\u0C32\u0C15\u0C41 \u0C2A\u0C02\u0C2A\u0C15\u0C02\u0C21\u0C3F." : "URGENT ALERT: These symptoms may indicate Bird Flu (Avian Influenza). Contact your local Animal Husbandry Officer / Veterinary Doctor immediately (Helpline: 1962). Do not touch dead birds barehanded and do not move or sell any birds.";
    res.json({
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      isBirdFluAlert,
      birdFluAlertMessage: isBirdFluAlert ? typeof parsed.birdFluAlertMessage === "string" && parsed.birdFluAlertMessage.trim() || defaultAlertMsg : "",
      possibleConditions: Array.isArray(parsed.possibleConditions) ? parsed.possibleConditions : [],
      firstAidSteps: Array.isArray(parsed.firstAidSteps) ? parsed.firstAidSteps : [],
      whenToSeeVet: Array.isArray(parsed.whenToSeeVet) ? parsed.whenToSeeVet : [],
      preventionTips: Array.isArray(parsed.preventionTips) ? parsed.preventionTips : [],
      disclaimer: "\u0C07\u0C26\u0C3F \u0C38\u0C42\u0C1A\u0C28 \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47. \u0C35\u0C46\u0C1F\u0C30\u0C4D\u0C28\u0C30\u0C40 \u0C21\u0C3E\u0C15\u0C4D\u0C1F\u0C30\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      disclaimerEn: "This is guidance only. Please consult a licensed veterinary doctor."
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === "AbortError" || message.toLowerCase().includes("abort");
    console.error("Symptom check error:", message);
    const isRateLimit = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
    const isAuthError = message.includes("401") || message.includes("403") || message.includes("API_KEY_INVALID");
    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort ? "\u0C35\u0C3F\u0C36\u0C4D\u0C32\u0C47\u0C37\u0C23\u0C15\u0C41 \u0C38\u0C2E\u0C2F\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35\u0C17\u0C3E \u0C2A\u0C21\u0C41\u0C24\u0C4B\u0C02\u0C26\u0C3F. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isRateLimit ? "\u0C2A\u0C4D\u0C30\u0C38\u0C4D\u0C24\u0C41\u0C24\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35 \u0C05\u0C2D\u0C4D\u0C2F\u0C30\u0C4D\u0C25\u0C28\u0C32\u0C41 \u0C35\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C15\u0C4A\u0C26\u0C4D\u0C26\u0C3F\u0C38\u0C47\u0C2A\u0C41 \u0C06\u0C17\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isAuthError ? "API \u0C15\u0C40 \u0C38\u0C2E\u0C38\u0C4D\u0C2F \u0C09\u0C02\u0C26\u0C3F. Settings > Secrets \u0C32\u0C4B API \u0C15\u0C40\u0C28\u0C3F \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "\u0C38\u0C2E\u0C3E\u0C1A\u0C3E\u0C30\u0C02 \u0C35\u0C3F\u0C36\u0C4D\u0C32\u0C47\u0C37\u0C3F\u0C02\u0C1A\u0C32\u0C47\u0C15\u0C2A\u0C4B\u0C2F\u0C3E\u0C2E\u0C41. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C07\u0C02\u0C1F\u0C30\u0C4D\u0C28\u0C46\u0C1F\u0C4D \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      details: message
    });
  }
});
var EMERGENCY_RED_FLAG_KEYWORDS = [
  "bloody dropping",
  "blood in stool",
  "bloody stool",
  "blood stool",
  "swollen eye",
  "eye swelling",
  "droopy head",
  "droopy neck",
  "drooping neck",
  "twisted neck",
  "torticollis",
  "sudden many death",
  "sudden death",
  "many deaths",
  "mass death",
  "many birds died",
  "gasping",
  "open mouth breathing",
  "struggling to breathe",
  "\u0C30\u0C15\u0C4D\u0C24\u0C02 \u0C30\u0C46\u0C1F\u0C4D\u0C1F",
  "\u0C30\u0C15\u0C4D\u0C24 \u0C35\u0C3F\u0C30\u0C47\u0C1A\u0C28",
  "\u0C30\u0C15\u0C4D\u0C24\u0C02",
  "\u0C15\u0C28\u0C4D\u0C28\u0C41 \u0C35\u0C3E\u0C2A\u0C41",
  "\u0C15\u0C02\u0C1F\u0C3F \u0C35\u0C3E\u0C2A\u0C41",
  "\u0C24\u0C32 \u0C35\u0C3E\u0C32\u0C3F",
  "\u0C2E\u0C46\u0C21 \u0C35\u0C3E\u0C32\u0C3F",
  "\u0C2E\u0C46\u0C21 \u0C24\u0C3F\u0C30\u0C17",
  "\u0C2E\u0C46\u0C21 \u0C35\u0C02\u0C15\u0C30",
  "\u0C06\u0C15\u0C38\u0C4D\u0C2E\u0C3F\u0C15\u0C02\u0C17\u0C3E \u0C1A\u0C3E\u0C32\u0C3E",
  "\u0C1A\u0C3E\u0C32\u0C3E \u0C2E\u0C30\u0C23\u0C3E\u0C32\u0C41",
  "\u0C1A\u0C3E\u0C32\u0C3E \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F",
  "\u0C12\u0C15\u0C4D\u0C15\u0C38\u0C3E\u0C30\u0C3F\u0C17\u0C3E \u0C1A\u0C28\u0C3F",
  "\u0C28\u0C4B\u0C30\u0C41 \u0C24\u0C46\u0C30\u0C3F\u0C1A\u0C3F \u0C36\u0C4D\u0C35\u0C3E\u0C38",
  "\u0C0A\u0C2A\u0C3F\u0C30\u0C3F \u0C06\u0C21",
  "\u0C06\u0C2F\u0C3E\u0C38\u0C02"
];
var AI_DOCTOR_DISCLAIMER_TE = "\u0C07\u0C26\u0C3F \u0C05\u0C02\u0C1A\u0C28\u0C3E \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47, \u0C28\u0C3F\u0C30\u0C4D\u0C27\u0C3E\u0C30\u0C23 \u0C15\u0C3E\u0C26\u0C41. \u0C38\u0C02\u0C26\u0C47\u0C39\u0C02 \u0C09\u0C02\u0C1F\u0C47 \u0C35\u0C46\u0C1F\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F \u0C32\u0C47\u0C26\u0C3E 1962 \u0C15\u0C41 \u0C15\u0C3E\u0C32\u0C4D \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F.";
var AI_DOCTOR_DISCLAIMER_EN = "This is an estimate only, not a confirmed diagnosis. If unsure, consult a vet or call 1962.";
var NO_CLEAR_SIGNS_TE = "\u0C08 \u0C2B\u0C4B\u0C1F\u0C4B\u0C32\u0C4B \u0C38\u0C4D\u0C2A\u0C37\u0C4D\u0C1F\u0C2E\u0C48\u0C28 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C3E\u0C32\u0C41 \u0C15\u0C28\u0C3F\u0C2A\u0C3F\u0C02\u0C1A\u0C32\u0C47\u0C26\u0C41";
var NO_CLEAR_SIGNS_EN = "No clear signs seen in this photo";
function hasEmergencyRedFlag(symptoms, notes) {
  const combined = [...symptoms, notes].join(" ").toLowerCase();
  if (!combined.trim()) return false;
  return EMERGENCY_RED_FLAG_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}
function sanitizeScanText(text, isTe) {
  if (!text) return "";
  return text.replace(/\bdiagnosis\s+confirmed\b/gi, isTe ? "\u0C2A\u0C4D\u0C30\u0C3E\u0C25\u0C2E\u0C3F\u0C15 \u0C05\u0C02\u0C1A\u0C28\u0C3E \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47" : "Preliminary estimate only").replace(/\bconfirmed\s+diagnosis\b/gi, isTe ? "\u0C2A\u0C4D\u0C30\u0C3E\u0C25\u0C2E\u0C3F\u0C15 \u0C05\u0C02\u0C1A\u0C28\u0C3E \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47" : "Preliminary estimate only").replace(/\bappears?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN).replace(/\blooks?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN).replace(/\bbird\s+is\s+healthy\b/gi, NO_CLEAR_SIGNS_EN).replace(/\bhealthy\s+chicken\b/gi, NO_CLEAR_SIGNS_EN).replace(/^\s*healthy\s*$/gi, NO_CLEAR_SIGNS_EN).replace(/ఆరోగ్యంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE).replace(/ఆరోగ్యవంతంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE).replace(/నిర్ధారణ\s+అయింది/g, "\u0C05\u0C02\u0C1A\u0C28\u0C3E \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47").replace(/ఖచ్చితమైన\s+నిర్ధారణ/g, "\u0C2A\u0C4D\u0C30\u0C3E\u0C25\u0C2E\u0C3F\u0C15 \u0C05\u0C02\u0C1A\u0C28\u0C3E").trim();
}
var AI_SCAN_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: 'Short 1-2 sentence visual summary. If no clear signs are visible, write exactly "No clear signs seen in this photo" (English) or "\u0C08 \u0C2B\u0C4B\u0C1F\u0C4B\u0C32\u0C4B \u0C38\u0C4D\u0C2A\u0C37\u0C4D\u0C1F\u0C2E\u0C48\u0C28 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C3E\u0C32\u0C41 \u0C15\u0C28\u0C3F\u0C2A\u0C3F\u0C02\u0C1A\u0C32\u0C47\u0C26\u0C41" (Telugu). NEVER say "healthy" or "diagnosis confirmed".'
    },
    riskLevel: {
      type: "string",
      description: "One of: low, medium, high."
    },
    isEmergency: {
      type: "boolean",
      description: "True if bloody droppings, swollen eye, droopy head/neck, twisted neck, sudden many deaths, or gasping are visible or reported."
    },
    emergencyReason: {
      type: "string",
      description: "Short urgent reason if isEmergency is true; empty string otherwise."
    },
    possibleConditions: {
      type: "array",
      description: 'Up to 3 possible poultry conditions (never say "Healthy"). Ranked highest to lowest likelihood.',
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Simple poultry condition name (e.g., Coccidiosis, Ranikhet, CRD, Coryza, Fowl Pox, Gumboro, Worms)."
          },
          confidence: {
            type: "string",
            description: "Strictly one of: Low, Medium, High."
          },
          reason: {
            type: "string",
            description: "Short 1-sentence reason matching visual signs or farmer-reported symptoms."
          }
        },
        required: ["name", "confidence", "reason"]
      }
    },
    symptomsSeen: {
      type: "array",
      description: "Up to 3 short visible signs observed in the photo or reported symptoms.",
      items: { type: "string" }
    },
    whatToDoNow: {
      type: "array",
      description: "3 to 5 simple supportive care steps ONLY (isolation, clean water, electrolytes/ORS, dry bedding, shed hygiene). NEVER name antibiotics or give mg/ml drug doses.",
      items: { type: "string" }
    },
    whatNotToDo: {
      type: "array",
      description: "3 to 4 things NOT to do (do not give random antibiotics/dosages, do not mix or sell sick birds, do not touch dead birds barehanded, do not ignore worsening signs).",
      items: { type: "string" }
    },
    whenToCallVet: {
      type: "array",
      description: "2 to 4 clear red-flag reasons to call a licensed vet or 1962.",
      items: { type: "string" }
    },
    isolateBird: {
      type: "boolean",
      description: "True if the bird should be separated from the rest of the flock."
    }
  },
  required: [
    "summary",
    "riskLevel",
    "isEmergency",
    "emergencyReason",
    "possibleConditions",
    "symptomsSeen",
    "whatToDoNow",
    "whatNotToDo",
    "whenToCallVet",
    "isolateBird"
  ]
};
app.post("/api/ai-scan", async (req, res) => {
  try {
    const body = req.body ?? {};
    const scanTypeRaw = typeof body.scanType === "string" ? body.scanType : "chicken";
    const scanType = scanTypeRaw === "eye-nose" || scanTypeRaw === "droppings" ? scanTypeRaw : "chicken";
    const language = body.language === "en" ? "en" : "te";
    const isTe = language === "te";
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const imageMimeType = typeof body.imageMimeType === "string" ? body.imageMimeType.trim() : "image/jpeg";
    const batchName = typeof body.batchName === "string" ? body.batchName.trim().slice(0, 80) : "";
    const batchAgeDaysRaw = Number(body.batchAgeDays);
    const batchAgeDays = Number.isFinite(batchAgeDaysRaw) && batchAgeDaysRaw >= 0 && batchAgeDaysRaw <= 1500 ? Math.round(batchAgeDaysRaw) : null;
    const symptoms = Array.isArray(body.symptoms) ? body.symptoms.filter((s) => typeof s === "string").map((s) => s.trim().slice(0, 80)).filter(Boolean).slice(0, 20) : [];
    const symptomNotes = typeof body.symptomNotes === "string" ? body.symptomNotes.trim().slice(0, 600) : "";
    if (!imageBase64) {
      res.status(400).json({
        error: isTe ? "\u0C2B\u0C4B\u0C1F\u0C4B \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41." : "Please attach a photo first."
      });
      return;
    }
    if (imageBase64.length > 65e5) {
      res.status(400).json({
        error: isTe ? "\u0C2B\u0C4B\u0C1F\u0C4B \u0C2A\u0C30\u0C3F\u0C2E\u0C3E\u0C23\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35\u0C17\u0C3E \u0C09\u0C02\u0C26\u0C3F." : "Photo size is too large."
      });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: isTe ? "AI \u0C38\u0C4D\u0C15\u0C3E\u0C28\u0C4D \u0C38\u0C47\u0C35\u0C15\u0C41 API \u0C15\u0C40 \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41. Settings > Secrets \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "AI scan service key is not configured. Check Settings > Secrets."
      });
      return;
    }
    const allowedMimeTypes = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    const safeMimeType = imageMimeType === "image/jpg" ? "image/jpeg" : imageMimeType;
    if (!allowedMimeTypes.has(safeMimeType)) {
      res.status(400).json({
        error: isTe ? "\u0C1A\u0C46\u0C32\u0C4D\u0C32\u0C28\u0C3F \u0C2B\u0C4B\u0C1F\u0C4B \u0C2B\u0C3E\u0C30\u0C4D\u0C2E\u0C3E\u0C1F\u0C4D." : "Invalid photo format."
      });
      return;
    }
    const scanTypeMap = {
      chicken: "Full body chicken photo (Chicken Scan)",
      "eye-nose": "Close-up eye/nose/comb photo (Eye Scan)",
      droppings: "Chicken droppings photo (Droppings Scan)"
    };
    const langRule = isTe ? "Write ALL text fields in VERY SIMPLE Telugu suitable for rural poultry farmers in Telangana/Andhra Pradesh." : "Write ALL text fields in simple, plain English suitable for rural poultry farmers.";
    const systemInstruction = `You are a poultry health triage assistant for native country chicken (naatu kodi) farmers in Telangana and Andhra Pradesh, India.
${langRule}

STRICT SAFETY RULES:
1. NEVER say "healthy", "looks healthy", "appears healthy", "\u0C06\u0C30\u0C4B\u0C17\u0C4D\u0C2F\u0C02\u0C17\u0C3E \u0C09\u0C02\u0C26\u0C3F", "diagnosis confirmed", or "\u0C28\u0C3F\u0C30\u0C4D\u0C27\u0C3E\u0C30\u0C23 \u0C05\u0C2F\u0C3F\u0C02\u0C26\u0C3F".
   If no clear abnormalities are visible in the photo and no concerning symptoms are reported, write: "${isTe ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN}" and return an empty or Low-confidence possibleConditions array focused on general observation.
2. NEVER mention antibiotic brand names, exact drug names, mg/kg, ml/liter, or medicine dosages. Only suggest general supportive care (clean water, electrolytes/ORS, isolation, shade/warmth, dry litter, hygiene) and always refer to a licensed vet for any medicines.
3. Return TOP 3 possible conditions (max 3), each with confidence strictly "Low", "Medium", or "High".
4. Set isEmergency = true if ANY of these are visible or reported: bloody droppings, swollen eye, droopy head/neck, twisted neck, sudden many deaths, or gasping.
5. Keep every bullet short, clear, and actionable for low-literacy farmers.`;
    const promptLines = [
      `Scan category: ${scanTypeMap[scanType]}.`,
      batchName ? `Batch: ${batchName}${batchAgeDays !== null ? ` (approx. ${batchAgeDays} days old)` : ""}.` : "Batch: Not specified.",
      `Reported symptoms: ${symptoms.length > 0 ? symptoms.join(", ") : "None selected"}.`,
      `Additional farmer notes / voice input: ${symptomNotes || "None"}.`,
      "Examine the attached image carefully together with the reported symptoms and return structured JSON matching the schema."
    ];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35e3);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: "gemini-helium",
          input: [
            { type: "image", mime_type: safeMimeType, data: imageBase64 },
            { type: "text", text: promptLines.join("\n") }
          ],
          system_instruction: systemInstruction,
          store: false,
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: AI_SCAN_SCHEMA
          }
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }
    const rawText = interaction.output_text?.trim();
    if (!rawText) throw new Error("Empty AI scan response");
    const parsed = JSON.parse(rawText);
    const localEmergency = hasEmergencyRedFlag(symptoms, symptomNotes);
    const isEmergency = Boolean(parsed.isEmergency || localEmergency);
    const normalizeConfidence = (val) => {
      const s = String(val || "").toLowerCase();
      if (s === "high") return "High";
      if (s === "medium") return "Medium";
      return "Low";
    };
    const possibleConditions = Array.isArray(parsed.possibleConditions) ? parsed.possibleConditions.filter((c) => Boolean(c && typeof c === "object")).slice(0, 3).map((c) => ({
      name: sanitizeScanText(String(c.name ?? ""), isTe) || (isTe ? "\u0C2A\u0C30\u0C3F\u0C36\u0C40\u0C32\u0C28 \u0C05\u0C35\u0C38\u0C30\u0C02" : "Observation needed"),
      confidence: normalizeConfidence(c.confidence),
      reason: sanitizeScanText(String(c.reason ?? ""), isTe)
    })).filter((c) => c.name !== NO_CLEAR_SIGNS_TE && c.name !== NO_CLEAR_SIGNS_EN) : [];
    const cleanStringList = (val, max) => Array.isArray(val) ? val.filter((item) => typeof item === "string").map((item) => sanitizeScanText(item, isTe)).filter(Boolean).slice(0, max) : [];
    const rawSummary = typeof parsed.summary === "string" ? sanitizeScanText(parsed.summary, isTe) : "";
    const summary = rawSummary || (possibleConditions.length === 0 ? isTe ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN : possibleConditions[0].name);
    const whatToDoNow = cleanStringList(parsed.whatToDoNow, 5);
    const whatNotToDo = cleanStringList(parsed.whatNotToDo, 4);
    const whenToCallVet = cleanStringList(parsed.whenToCallVet, 4);
    const symptomsSeen = cleanStringList(parsed.symptomsSeen, 3);
    const defaultEmergencyReason = isTe ? "\u0C05\u0C24\u0C4D\u0C2F\u0C35\u0C38\u0C30 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C3E\u0C32\u0C41 \u0C15\u0C28\u0C3F\u0C2A\u0C3F\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C1C\u0C2C\u0C4D\u0C2C\u0C41 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C35\u0C46\u0C02\u0C1F\u0C28\u0C47 \u0C35\u0C47\u0C30\u0C41 \u0C1A\u0C47\u0C38\u0C3F \u0C35\u0C46\u0C1F\u0C4D \u0C32\u0C47\u0C26\u0C3E 1962 \u0C15\u0C41 \u0C15\u0C3E\u0C32\u0C4D \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "Emergency warning signs detected. Isolate sick birds immediately and call a vet or 1962.";
    const topConditionName = possibleConditions[0]?.name || (isTe ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN);
    const riskLevel = isEmergency ? "high" : parsed.riskLevel === "high" || parsed.riskLevel === "low" ? parsed.riskLevel : "medium";
    res.json({
      summary,
      isEmergency,
      emergencyReason: isEmergency ? typeof parsed.emergencyReason === "string" && sanitizeScanText(parsed.emergencyReason, isTe) || defaultEmergencyReason : "",
      possibleConditions,
      whatToDoNow: whatToDoNow.length > 0 ? whatToDoNow : isTe ? [
        "\u0C1C\u0C2C\u0C4D\u0C2C\u0C41 \u0C05\u0C28\u0C41\u0C2E\u0C3E\u0C28\u0C02 \u0C09\u0C28\u0C4D\u0C28 \u0C15\u0C4B\u0C21\u0C3F\u0C28\u0C3F \u0C35\u0C46\u0C02\u0C1F\u0C28\u0C47 \u0C35\u0C47\u0C30\u0C47 \u0C1A\u0C4B\u0C1F \u0C09\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
        "\u0C36\u0C41\u0C2D\u0C4D\u0C30\u0C2E\u0C48\u0C28 \u0C24\u0C3E\u0C17\u0C41\u0C28\u0C40\u0C30\u0C41 \u0C2E\u0C30\u0C3F\u0C2F\u0C41 \u0C0E\u0C32\u0C15\u0C4D\u0C1F\u0C4D\u0C30\u0C4B\u0C32\u0C48\u0C1F\u0C4D\u0C38\u0C4D / ORS \u0C05\u0C02\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
        "\u0C37\u0C46\u0C21\u0C4D \u0C36\u0C41\u0C2D\u0C4D\u0C30\u0C02\u0C17\u0C3E, \u0C2A\u0C4A\u0C21\u0C3F\u0C17\u0C3E \u0C09\u0C02\u0C1A\u0C3F \u0C2E\u0C02\u0C26\u0C41\u0C32 \u0C15\u0C4B\u0C38\u0C02 \u0C35\u0C46\u0C1F\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F."
      ] : [
        "Isolate the bird away from the flock immediately.",
        "Provide clean drinking water and oral electrolytes / ORS.",
        "Keep the shed dry and clean; consult a vet for any medicines."
      ],
      whatNotToDo: whatNotToDo.length > 0 ? whatNotToDo : isTe ? [
        "\u0C35\u0C46\u0C1F\u0C4D \u0C38\u0C32\u0C39\u0C3E \u0C32\u0C47\u0C15\u0C41\u0C02\u0C21\u0C3E \u0C2F\u0C3E\u0C02\u0C1F\u0C40\u0C2C\u0C2F\u0C3E\u0C1F\u0C3F\u0C15\u0C4D\u0C38\u0C4D \u0C32\u0C47\u0C26\u0C3E \u0C2E\u0C02\u0C26\u0C41\u0C32 \u0C2E\u0C4B\u0C24\u0C3E\u0C26\u0C41\u0C32\u0C41 \u0C07\u0C35\u0C4D\u0C35\u0C15\u0C02\u0C21\u0C3F.",
        "\u0C1C\u0C2C\u0C4D\u0C2C\u0C41 \u0C15\u0C4B\u0C21\u0C3F\u0C28\u0C3F \u0C07\u0C24\u0C30 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C24\u0C4B \u0C15\u0C32\u0C2A\u0C15\u0C02\u0C21\u0C3F \u0C32\u0C47\u0C26\u0C3E \u0C05\u0C2E\u0C4D\u0C2E\u0C15\u0C02\u0C21\u0C3F.",
        "\u0C1A\u0C28\u0C3F\u0C2A\u0C4B\u0C2F\u0C3F\u0C28 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C12\u0C1F\u0C4D\u0C1F\u0C3F \u0C1A\u0C47\u0C24\u0C41\u0C32\u0C24\u0C4B \u0C24\u0C3E\u0C15\u0C15\u0C02\u0C21\u0C3F."
      ] : [
        "Do not give antibiotics or unverified dosages without a vet.",
        "Do not mix sick birds with the healthy flock or sell them.",
        "Do not handle dead birds barehanded."
      ],
      whenToCallVet: whenToCallVet.length > 0 ? whenToCallVet : isTe ? [
        "\u0C30\u0C15\u0C4D\u0C24 \u0C35\u0C3F\u0C30\u0C47\u0C1A\u0C28\u0C3E\u0C32\u0C41, \u0C15\u0C28\u0C4D\u0C28\u0C41 \u0C35\u0C3E\u0C2A\u0C41, \u0C2E\u0C46\u0C21 \u0C24\u0C3F\u0C30\u0C17\u0C21\u0C02 \u0C32\u0C47\u0C26\u0C3E \u0C06\u0C2F\u0C3E\u0C38\u0C02 \u0C09\u0C02\u0C1F\u0C47 \u0C35\u0C46\u0C02\u0C1F\u0C28\u0C47 \u0C15\u0C3E\u0C32\u0C4D \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F.",
        "\u0C12\u0C15\u0C47\u0C38\u0C3E\u0C30\u0C3F \u0C1A\u0C3E\u0C32\u0C3E \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F\u0C2A\u0C4B\u0C24\u0C47 \u0C24\u0C15\u0C4D\u0C37\u0C23\u0C2E\u0C47 1962 \u0C15\u0C41 \u0C15\u0C3E\u0C32\u0C4D \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F.",
        "24 \u0C17\u0C02\u0C1F\u0C32\u0C4D\u0C32\u0C4B \u0C2E\u0C46\u0C30\u0C41\u0C17\u0C41\u0C2A\u0C21\u0C15\u0C2A\u0C4B\u0C24\u0C47 \u0C35\u0C46\u0C1F\u0C4D\u200C\u0C28\u0C41 \u0C1A\u0C42\u0C2A\u0C02\u0C21\u0C3F."
      ] : [
        "Call immediately for bloody droppings, swollen eye, twisted neck, or gasping.",
        "Call 1962 right away if multiple birds die suddenly.",
        "Consult a vet if there is no improvement within 24 hours."
      ],
      isolateBird: Boolean(parsed.isolateBird || isEmergency),
      disclaimerTe: AI_DOCTOR_DISCLAIMER_TE,
      disclaimerEn: AI_DOCTOR_DISCLAIMER_EN,
      // Backward-compatible summary fields for existing scan list items
      diseaseNameTe: isTe ? topConditionName : possibleConditions[0]?.name || NO_CLEAR_SIGNS_TE,
      diseaseNameEn: !isTe ? topConditionName : possibleConditions[0]?.name || NO_CLEAR_SIGNS_EN,
      riskLevel,
      symptomsSeen: symptomsSeen.length > 0 ? symptomsSeen : symptoms.slice(0, 3),
      immediateSteps: whatToDoNow,
      isDemo: false
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === "AbortError" || message.toLowerCase().includes("abort");
    console.error("AI scan error:", message);
    const isRateLimit = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
    const isAuthError = message.includes("401") || message.includes("403") || message.includes("API_KEY_INVALID");
    const isTe = req.body?.language !== "en";
    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort ? isTe ? "\u0C38\u0C4D\u0C15\u0C3E\u0C28\u0C4D \u0C38\u0C2E\u0C2F\u0C02 \u0C2E\u0C41\u0C17\u0C3F\u0C38\u0C3F\u0C02\u0C26\u0C3F. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : "AI scan timed out. Please try again." : isRateLimit ? isTe ? "\u0C2A\u0C4D\u0C30\u0C38\u0C4D\u0C24\u0C41\u0C24\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35 \u0C05\u0C2D\u0C4D\u0C2F\u0C30\u0C4D\u0C25\u0C28\u0C32\u0C41 \u0C35\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C15\u0C4A\u0C26\u0C4D\u0C26\u0C3F\u0C38\u0C47\u0C2A\u0C41 \u0C06\u0C17\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : "Too many requests right now. Please wait a moment and try again." : isAuthError ? isTe ? "API \u0C15\u0C40 \u0C38\u0C2E\u0C38\u0C4D\u0C2F \u0C09\u0C02\u0C26\u0C3F. Settings > Secrets \u0C32\u0C4B \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "API key issue. Please check Settings > Secrets." : isTe ? "\u0C38\u0C4D\u0C15\u0C3E\u0C28\u0C4D \u0C35\u0C3F\u0C36\u0C4D\u0C32\u0C47\u0C37\u0C23 \u0C2A\u0C42\u0C30\u0C4D\u0C24\u0C3F \u0C15\u0C3E\u0C32\u0C47\u0C26\u0C41. \u0C07\u0C02\u0C1F\u0C30\u0C4D\u0C28\u0C46\u0C1F\u0C4D \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : "Could not complete AI scan. Please check internet and try again."
    });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    const distPath = path2.resolve(__dirname, "dist");
    if (fs2.existsSync(distPath)) {
      app.use(express2.static(distPath));
      app.use("*", (_req, res) => {
        res.sendFile(path2.join(distPath, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Naatu Kolla Doctor running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
