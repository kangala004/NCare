import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Crown,
  Layers,
  Loader2,
  Lock,
  Megaphone,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { FarmerProfile, Language } from '../../types';
import { saveUserPlan, subscribeUserPlan } from '../../utils/userStoreSync';
import {
  DEFAULT_UPGRADE_CONFIG,
  recordPlanPayment,
  subscribeUpgradeConfig,
  type UpgradeFeatureConfig,
} from '../../utils/adminRevenueSync';

const KODIMITRA_LOGO =
  '/assets/aistudio/kodimitra_emblem_notext.png';

const PAYMENT_BACKEND_URL = 'https://kodimitra-payment.mr-kangala004.workers.dev';
const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

export const USER_PLAN_STORAGE_KEY = 'kodimitra_user_plan_v1';
export const USER_TYPE_STORAGE_KEY = 'kodimitra_user_type_v1';
const FEATURED_PRICE = 99;
const DEFAULT_TRIAL_DAYS = 90;

export type RazorpayPlanId =
  | 'owner_monthly'
  | 'owner_yearly'
  | 'vet_monthly'
  | 'vet_yearly'
  | 'shop_village'
  | 'shop_town'
  | 'shop_district';
export type RazorpayFeaturedId = '' | 'featured_7' | 'featured_15';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpayHandlerResponse) => void | Promise<void>;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: () => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

function getRazorpayPlanId(
  userType: UserRoleType,
  shopTier: ShopTier,
  plan: PlanChoice
): RazorpayPlanId {
  if (userType === 'vet') {
    return plan === 'yearly' ? 'vet_yearly' : 'vet_monthly';
  }
  if (userType === 'shop') {
    if (shopTier === 'district') return 'shop_district';
    if (shopTier === 'town') return 'shop_town';
    return 'shop_village';
  }
  return plan === 'yearly' ? 'owner_yearly' : 'owner_monthly';
}

function ensureRazorpayLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof window.Razorpay === 'function') return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      existing.addEventListener('load', () => done(typeof window.Razorpay === 'function'), { once: true });
      existing.addEventListener('error', () => done(false), { once: true });
      window.setTimeout(() => done(typeof window.Razorpay === 'function'), 4500);
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export type UserRoleType = 'owner' | 'vet' | 'shop' | 'buyer';
export type ShopTier = 'village' | 'town' | 'district';
export type PlanChoice = 'monthly' | 'yearly';

export interface SavedUserPlan {
  planKey: 'free-trial' | 'monthly' | 'yearly';
  planLabel: string;
  startDateISO: string;
  expiryDateISO: string;
  totalDays: number;
  activatedByAdmin?: boolean;
  userType?: UserRoleType;
  shopTier?: ShopTier;
  paymentId?: string;
  orderId?: string;
  amountPaid?: number;
  featuredAdded?: boolean;
}

export interface PlanSnapshot {
  planKey: 'free-trial' | 'monthly' | 'yearly';
  daysLeft: number;
  totalDays: number;
  progressPct: number;
  expiryDateISO: string;
  expired: boolean;
  activatedByAdmin: boolean;
}

interface PricingTable {
  monthly: number;
  yearly: number;
  save: number;
  perMonthYearly: number;
}



function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayISO();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDaysFromToday(targetISO: string): number {
  const now = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${targetISO}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatExpiryDate(iso: string, lang: Language): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function getSavedUserType(): UserRoleType {
  if (typeof window === 'undefined') return 'owner';
  const candidates = [
    USER_TYPE_STORAGE_KEY,
    'kodimitra_user_type',
    'svfarms_user_type',
    'userType',
  ];
  for (const key of candidates) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const val = raw.replace(/['"]/g, '').trim().toLowerCase();
      if (val === 'vet' || val === 'doctor' || val === 'vet-doctor') return 'vet';
      if (val === 'shop' || val === 'store' || val === 'feed-shop') return 'shop';
      if (val === 'buyer') return 'buyer';
      if (val === 'owner' || val === 'farmer') return 'owner';
    } catch {
      // ignore storage errors
    }
  }
  try {
    const rawPlan =
      window.localStorage.getItem(USER_PLAN_STORAGE_KEY) ||
      window.localStorage.getItem('svfarms_user_plan_v1');
    if (rawPlan) {
      const parsed = JSON.parse(rawPlan) as Partial<SavedUserPlan>;
      if (
        parsed.userType === 'owner' ||
        parsed.userType === 'vet' ||
        parsed.userType === 'shop' ||
        parsed.userType === 'buyer'
      ) {
        return parsed.userType;
      }
    }
  } catch {
    // ignore
  }
  return 'owner';
}

function getSavedShopTier(): ShopTier {
  if (typeof window === 'undefined') return 'village';
  try {
    const rawPlan =
      window.localStorage.getItem(USER_PLAN_STORAGE_KEY) ||
      window.localStorage.getItem('svfarms_user_plan_v1');
    if (rawPlan) {
      const parsed = JSON.parse(rawPlan) as Partial<SavedUserPlan>;
      if (
        parsed.shopTier === 'village' ||
        parsed.shopTier === 'town' ||
        parsed.shopTier === 'district'
      ) {
        return parsed.shopTier;
      }
    }
    const rawTier = (window.localStorage.getItem('kodimitra_shop_tier') || '')
      .replace(/['"]/g, '')
      .trim()
      .toLowerCase();
    if (rawTier === 'town' || rawTier === 'district' || rawTier === 'village') {
      return rawTier;
    }
  } catch {
    // ignore
  }
  return 'village';
}

export function getPlanStorageKey(uid?: string): string {
  return uid ? `${USER_PLAN_STORAGE_KEY}_${uid}` : USER_PLAN_STORAGE_KEY;
}

export function getLocalPlanSnapshot(uid?: string): PlanSnapshot {
  const today = getTodayISO();
  let saved: Partial<SavedUserPlan> | null = null;
  const scopedKey = getPlanStorageKey(uid);

  if (typeof window !== 'undefined') {
    const keys = uid
      ? [scopedKey]
      : [USER_PLAN_STORAGE_KEY, 'svfarms_user_plan_v1', 'kodimitra_plan'];
    for (const k of keys) {
      try {
        const raw = window.localStorage.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<SavedUserPlan>;
        if (parsed && typeof parsed === 'object') {
          saved = parsed;
          break;
        }
      } catch {
        // ignore invalid JSON
      }
    }

    if (!saved) {
      // Seed real trial start date once in localStorage so days left count down authentically
      const defaultExpiry = addDaysISO(today, DEFAULT_TRIAL_DAYS);
      const initial: SavedUserPlan = {
        planKey: 'free-trial',
        planLabel: 'Free Trial',
        startDateISO: today,
        expiryDateISO: defaultExpiry,
        totalDays: DEFAULT_TRIAL_DAYS,
        activatedByAdmin: false,
      };
      try {
        window.localStorage.setItem(scopedKey, JSON.stringify(initial));
      } catch {
        // ignore storage quota
      }
      saved = initial;
    }
  }

  const planKey: 'free-trial' | 'monthly' | 'yearly' =
    saved?.planKey === 'monthly' || saved?.planKey === 'yearly'
      ? saved.planKey
      : 'free-trial';
  const totalDays = Math.max(1, Number(saved?.totalDays) || (planKey === 'yearly' ? 365 : planKey === 'monthly' ? 30 : DEFAULT_TRIAL_DAYS));
  const expiryDateISO =
    typeof saved?.expiryDateISO === 'string' && saved.expiryDateISO
      ? saved.expiryDateISO
      : addDaysISO(today, totalDays);
  const rawDaysLeft = diffDaysFromToday(expiryDateISO);
  const daysLeft = Math.max(0, rawDaysLeft);
  const expired = rawDaysLeft <= 0;
  const elapsedPct = Math.min(100, Math.max(0, ((totalDays - daysLeft) / totalDays) * 100));

  return {
    planKey,
    daysLeft,
    totalDays,
    progressPct: expired ? 100 : elapsedPct,
    expiryDateISO,
    expired,
    activatedByAdmin: Boolean(saved?.activatedByAdmin),
  };
}

export function getPricingForUser(userType: UserRoleType, shopTier: ShopTier): PricingTable {
  if (userType === 'vet') {
    const monthly = 499;
    const yearly = 4999;
    return {
      monthly,
      yearly,
      save: monthly * 12 - yearly,
      perMonthYearly: Math.round(yearly / 12),
    };
  }
  if (userType === 'shop') {
    const monthly = shopTier === 'district' ? 999 : shopTier === 'town' ? 499 : 299;
    const yearly = monthly * 10; // Yearly = 10 months price
    return {
      monthly,
      yearly,
      save: monthly * 12 - yearly,
      perMonthYearly: Math.round(yearly / 12),
    };
  }
  // Default Owner pricing
  const monthly = 299;
  const yearly = 2999;
  return {
    monthly,
    yearly,
    save: monthly * 12 - yearly,
    perMonthYearly: Math.round(yearly / 12),
  };
}


interface UpgradePlanScreenProps {
  language: Language;
  farmerProfile?: FarmerProfile;
  userType?: UserRoleType;
  userId?: string;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onPlanActivated?: (plan: SavedUserPlan) => void;
  onBack: () => void;
}

export function UpgradePlanScreen({
  language,
  farmerProfile,
  userType: userTypeProp,
  userId,
  isGuest = false,
  onRequireLogin,
  onPlanActivated,
  onBack,
}: UpgradePlanScreenProps) {
  const te = language === 'te';

  const resolvedUserType = useMemo<UserRoleType>(
    () => userTypeProp || getSavedUserType(),
    [userTypeProp]
  );
  const [shopTier, setShopTier] = useState<ShopTier>(() => getSavedShopTier());
  const [planSnapshot, setPlanSnapshot] = useState<PlanSnapshot>(() =>
    getLocalPlanSnapshot(userId)
  );

  useEffect(() => {
    setPlanSnapshot(getLocalPlanSnapshot(userId));
    if (!userId || isGuest) return;
    const unsub = subscribeUserPlan(userId, (cloudPlan) => {
      if (!cloudPlan) return;
      try {
        window.localStorage.setItem(
          getPlanStorageKey(userId),
          JSON.stringify(cloudPlan)
        );
      } catch {
        // ignore storage quota errors
      }
      setPlanSnapshot(getLocalPlanSnapshot(userId));
    });
    return () => unsub();
  }, [userId, isGuest]);

  const [selectedPlan, setSelectedPlan] = useState<PlanChoice | null>(null);
  const [featuredAdded, setFeaturedAdded] = useState(false);
  const [upgradeCfg, setUpgradeCfg] = useState<UpgradeFeatureConfig>(DEFAULT_UPGRADE_CONFIG);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsub = subscribeUpgradeConfig((cfg) => {
      setUpgradeCfg(cfg);
      if (!cfg.featuredEnabled) {
        setFeaturedAdded(false);
      }
    });
    return () => unsub();
  }, []);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const payingRef = useRef(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState<{
    planName: string;
    paymentId: string;
    startDateISO: string;
    expiryDateISO: string;
    amountPaid: number;
  } | null>(null);

  const pricing = useMemo<PricingTable>(() => {
    const base = getPricingForUser(resolvedUserType, shopTier);
    const monthlyId = getRazorpayPlanId(resolvedUserType, shopTier, 'monthly');
    const yearlyId = getRazorpayPlanId(resolvedUserType, shopTier, 'yearly');
    const monthly = upgradeCfg.plans[monthlyId]?.priceRs || base.monthly;
    const yearly =
      resolvedUserType === 'shop'
        ? monthly * 10
        : upgradeCfg.plans[yearlyId]?.priceRs || base.yearly;
    return {
      monthly,
      yearly,
      save: Math.max(0, monthly * 12 - yearly),
      perMonthYearly: Math.round(yearly / 12),
    };
  }, [resolvedUserType, shopTier, upgradeCfg.plans]);

  const selectedPlanPrice =
    selectedPlan === 'yearly'
      ? pricing.yearly
      : selectedPlan === 'monthly'
        ? pricing.monthly
        : 0;
  const effectiveFeaturedPrice = upgradeCfg.featuredPriceRs || FEATURED_PRICE;
  const addonPrice = upgradeCfg.featuredEnabled && featuredAdded ? effectiveFeaturedPrice : 0;
  const totalAmount = selectedPlanPrice + addonPrice;

  const userTypeLabel = useMemo(() => {
    if (resolvedUserType === 'vet') return te ? 'పశువైద్యుడు' : 'Vet Doctor';
    if (resolvedUserType === 'shop') {
      const tierLabel =
        shopTier === 'district'
          ? te
            ? 'జిల్లా'
            : 'District'
          : shopTier === 'town'
            ? te
              ? 'పట్టణం'
              : 'Town'
            : te
              ? 'గ్రామం'
              : 'Village';
      return te ? `దుకాణం (${tierLabel})` : `Shop (${tierLabel})`;
    }
    if (resolvedUserType === 'buyer') return te ? 'కొనుగోలుదారు' : 'Buyer';
    return te ? 'ఫామ్ యజమాని' : 'Owner';
  }, [resolvedUserType, shopTier, te]);

  const currentPlanTitle = planSnapshot.expired
    ? te
      ? 'ప్లాన్ గడువు ముగిసింది'
      : 'Plan Expired'
    : planSnapshot.planKey === 'yearly'
      ? te
        ? 'వార్షిక ప్లాన్'
        : 'Yearly'
      : planSnapshot.planKey === 'monthly'
        ? te
          ? 'నెలవారీ ప్లాన్'
          : 'Monthly'
        : te
          ? 'ఉచిత ట్రయల్'
          : 'Free Trial';

  const currentPlanSubtitle = planSnapshot.expired
    ? te
      ? 'మీ సేవలను కొనసాగించడానికి ప్లాన్‌ను అప్‌గ్రేడ్ చేయండి'
      : 'Upgrade now to continue full KodiMitra access'
    : planSnapshot.planKey === 'free-trial'
      ? te
        ? 'KodiMitra ప్రాథమిక యాక్సెస్‌ను వినియోగిస్తున్నారు'
        : 'Enjoying basic access to KodiMitra'
      : te
        ? 'మీ ప్రీమియం ప్లాన్ ప్రస్తుతం యాక్టివ్‌గా ఉంది'
        : 'Your active plan is running smoothly';

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const remainingRatio = Math.min(
    1,
    Math.max(0, planSnapshot.daysLeft / Math.max(1, planSnapshot.totalDays))
  );
  const ringDashOffset = ringCircumference * (1 - remainingRatio);

  const handleSelectPlan = (plan: PlanChoice) => {
    setSelectedPlan((prev) => (prev === plan ? null : plan));
    setErrorMsg('');
  };

  const handleUpgradeNow = () => {
    if (!upgradeCfg.upgradesEnabled) {
      setErrorMsg(
        te
          ? 'అప్‌గ్రేడ్ చెల్లింపులు తాత్కాలికంగా నిలిపివేయబడ్డాయి.'
          : 'Upgrade payments are temporarily paused.'
      );
      return;
    }
    if (isGuest && onRequireLogin) {
      onRequireLogin();
      return;
    }
    if (!selectedPlan) {
      setErrorMsg(te ? 'దయచేసి ఒక ప్లాన్ ఎంచుకోండి' : 'Please select a plan');
      return;
    }
    const chosenId = getRazorpayPlanId(resolvedUserType, shopTier, selectedPlan);
    if (upgradeCfg.plans[chosenId] && !upgradeCfg.plans[chosenId].enabled) {
      setErrorMsg(
        te
          ? 'ఈ ప్లాన్ ప్రస్తుతం అందుబాటులో లేదు.'
          : 'This plan is currently unavailable.'
      );
      return;
    }
    setErrorMsg('');
    setPaymentError('');
    setPaymentSuccess(null);
    setShowSummaryModal(true);
  };

  const selectedPlanName =
    selectedPlan === 'yearly'
      ? te
        ? 'వార్షిక ప్లాన్'
        : 'Yearly Plan'
      : selectedPlan === 'monthly'
        ? te
          ? 'నెలవారీ ప్లాన్'
          : 'Monthly Plan'
        : '';

  const featuredLabel = te ? 'ఫీచర్డ్ ప్రకటన (7 రోజులు)' : 'Featured Ad (7 days)';

  const handleCloseSummaryModal = () => {
    if (isPaying) return;
    setShowSummaryModal(false);
    setPaymentError('');
    setPaymentSuccess(null);
  };

  const handlePayNow = async () => {
    if (isGuest && onRequireLogin) {
      onRequireLogin();
      return;
    }
    if (!selectedPlan || payingRef.current || isPaying) return;

    payingRef.current = true;
    setIsPaying(true);
    setPaymentError('');

    const planId = getRazorpayPlanId(resolvedUserType, shopTier, selectedPlan);
    const featuredId: RazorpayFeaturedId = featuredAdded ? 'featured_7' : '';
    const cleanName = (farmerProfile?.name || 'Farmer').trim();
    const cleanMobile = String(farmerProfile?.mobile || '').replace(/\D/g, '').slice(-10);

    try {
      const scriptReady = await ensureRazorpayLoaded();
      if (!scriptReady || typeof window.Razorpay !== 'function') {
        setPaymentError(
          te
            ? 'చెల్లింపు సర్వర్ అందుబాటులో లేదు, మళ్లీ ప్రయత్నించండి.'
            : 'Payment server not reachable, try again.'
        );
        payingRef.current = false;
        setIsPaying(false);
        return;
      }

      let orderJson: {
        ok?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        error?: string;
        detail?: string;
      };

      try {
        const orderRes = await fetch(`${PAYMENT_BACKEND_URL}/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan: planId,
            featured: featuredId,
            name: cleanName,
            mobile: cleanMobile,
          }),
        });
        const rawText = await orderRes.text();
        try {
          orderJson = JSON.parse(rawText) as typeof orderJson;
        } catch {
          throw new Error('NON_JSON_RESPONSE');
        }
        if (!orderRes.ok || !orderJson.ok) {
          const serverMsg = [orderJson.error, orderJson.detail].filter(Boolean).join(': ');
          setPaymentError(
            serverMsg ||
              (te
                ? 'చెల్లింపు ఆర్డర్ సృష్టించడం విఫలమైంది, మళ్లీ ప్రయత్నించండి.'
                : 'Unable to create payment order, try again.')
          );
          payingRef.current = false;
          setIsPaying(false);
          return;
        }
      } catch {
        setPaymentError(
          te
            ? 'చెల్లింపు సర్వర్ అందుబాటులో లేదు, మళ్లీ ప్రయత్నించండి.'
            : 'Payment server not reachable, try again.'
        );
        payingRef.current = false;
        setIsPaying(false);
        return;
      }

      if (
        !orderJson.keyId ||
        !orderJson.orderId ||
        typeof orderJson.amount !== 'number' ||
        orderJson.amount <= 0
      ) {
        setPaymentError(
          te
            ? 'చెల్లింపు ఆర్డర్ వివరాలు తప్పుగా ఉన్నాయి, మళ్లీ ప్రయత్నించండి.'
            : 'Invalid payment order response, try again.'
        );
        payingRef.current = false;
        setIsPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderJson.keyId,
        amount: Math.round(orderJson.amount * 100),
        currency: orderJson.currency || 'INR',
        name: 'KodiMitra',
        description: featuredAdded ? `${selectedPlanName} + ${featuredLabel}` : selectedPlanName,
        order_id: orderJson.orderId,
        theme: { color: '#0B4D2E' },
        prefill: {
          name: cleanName,
          contact: cleanMobile,
        },
        modal: {
          ondismiss: () => {
            setPaymentError(te ? 'చెల్లింపు రద్దు చేయబడింది.' : 'Payment cancelled.');
            payingRef.current = false;
            setIsPaying(false);
          },
        },
        handler: async (response: RazorpayHandlerResponse) => {
          try {
            const verifyRes = await fetch(`${PAYMENT_BACKEND_URL}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            if (!verifyRes.ok) {
              setPaymentError(
                te ? 'చెల్లింపు ధృవీకరణ విఫలమైంది.' : 'Payment verification failed.'
              );
              payingRef.current = false;
              setIsPaying(false);
              return;
            }
            const verifyData = (await verifyRes.json()) as { ok?: boolean };
            if (verifyData?.ok === true) {
              const startDateISO = getTodayISO();
              const totalDays = selectedPlan === 'yearly' ? 365 : 30;
              const expiryDateISO = addDaysISO(startDateISO, totalDays);
              const savedPlan: SavedUserPlan = {
                planKey: selectedPlan,
                planLabel: selectedPlanName,
                startDateISO,
                expiryDateISO,
                totalDays,
                activatedByAdmin: false,
                userType: resolvedUserType,
                shopTier: resolvedUserType === 'shop' ? shopTier : undefined,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                amountPaid: totalAmount,
                featuredAdded,
              };
              try {
                window.localStorage.setItem(
                  getPlanStorageKey(userId),
                  JSON.stringify(savedPlan)
                );
              } catch {
                // ignore storage quota errors
              }
              if (userId) {
                void saveUserPlan(userId, savedPlan).catch((err) => {
                  console.error('[Cloud Plan Save Error]', err);
                });
                void recordPlanPayment(userId, {
                  paymentId: response.razorpay_payment_id,
                  orderId: response.razorpay_order_id,
                  userName: cleanName,
                  userMobile: cleanMobile,
                  userType: resolvedUserType,
                  planId,
                  planLabel: selectedPlanName,
                  amountRs: totalAmount,
                  featuredAdded,
                }).catch((err) => {
                  console.error('[Plan Payment Log Error]', err);
                });
              }
              onPlanActivated?.(savedPlan);
              setPlanSnapshot(getLocalPlanSnapshot(userId));
              setPaymentError('');
              setPaymentSuccess({
                planName: selectedPlanName,
                paymentId: response.razorpay_payment_id,
                startDateISO,
                expiryDateISO,
                amountPaid: totalAmount,
              });
            } else {
              setPaymentError(
                te ? 'చెల్లింపు ధృవీకరణ విఫలమైంది.' : 'Payment verification failed.'
              );
            }
          } catch {
            setPaymentError(
              te
                ? 'చెల్లింపు సర్వర్ అందుబాటులో లేదు, మళ్లీ ప్రయత్నించండి.'
                : 'Payment server not reachable, try again.'
            );
          } finally {
            payingRef.current = false;
            setIsPaying(false);
          }
        },
      });

      rzp.on('payment.failed', () => {
        setPaymentError(
          te ? 'చెల్లింపు ధృవీకరణ విఫలమైంది.' : 'Payment verification failed.'
        );
        payingRef.current = false;
        setIsPaying(false);
      });

      rzp.open();
    } catch {
      setPaymentError(
        te
          ? 'చెల్లింపు సర్వర్ అందుబాటులో లేదు, మళ్లీ ప్రయత్నించండి.'
          : 'Payment server not reachable, try again.'
      );
      payingRef.current = false;
      setIsPaying(false);
    }
  };

  // Buyer screen: Buyer access is always free
  if (resolvedUserType === 'buyer') {
    return (
      <div className="flex min-h-screen flex-col bg-[#FFFDF0] px-4 pb-8 pt-4">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label={te ? 'వెనుకకు' : 'Back'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E] shadow-xs active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.3} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="text-[22px] font-extrabold leading-tight text-[#0B4D2E]">
              {te ? 'ప్లాన్ వివరాలు' : 'Upgrade Plan'}
            </h1>
          </div>
          <img
            src={KODIMITRA_LOGO}
            alt="KodiMitra"
            className="h-11 w-11 shrink-0 object-contain"
          />
        </header>

        <div className="mt-10 rounded-[24px] border border-[#16A34A]/30 bg-white p-6 text-center shadow-[0_6px_24px_rgba(11,77,46,0.08)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
            <CheckCircle2 className="h-9 w-9" strokeWidth={2.2} />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-[#0B4D2E]">
            {te ? 'కొనుగోలుదారులకు పూర్తిగా ఉచితం' : 'Buyer Access is Free'}
          </h2>
          <p className="mt-2 text-sm font-medium leading-relaxed text-[#4B5C50]">
            {te
              ? 'మీరు KodiMitra లో ఎటువంటి ప్లాన్ లేకుండానే కోళ్లు, గుడ్లు మరియు ఫామ్ ప్రకటనలను ఉచితంగా చూడవచ్చు మరియు విక్రేతలను సంప్రదించవచ్చు.'
              : 'You can browse listings, call sellers, and send WhatsApp messages on KodiMitra completely free with no upgrade required.'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            {te ? 'ప్రొఫైల్‌కు తిరిగి వెళ్ళండి' : 'Back to Profile'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#FFFDF0]">
      {/* Subtle decorative warm corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F97316]/10 blur-3xl"
      />

      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#FFFDF0]/95 px-3.5 pb-2.5 pt-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E] shadow-xs active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.3} />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate text-[23px] font-extrabold leading-tight tracking-tight text-[#0B4D2E]">
            {te ? 'ప్లాన్ అప్‌గ్రేడ్' : 'Upgrade Plan'}
          </h1>
          <p className="truncate text-[11.5px] font-semibold text-[#4B5C50]">
            {te ? 'మీ ఫామ్ వ్యాపారాన్ని వేగంగా పెంచండి' : 'Grow your farm reach faster'}
          </p>
        </div>

        <img
          src={KODIMITRA_LOGO}
          alt="KodiMitra"
          className="h-12 w-12 shrink-0 object-contain"
        />
      </header>

      {/* Scrollable Body with bottom space reserved for fixed Upgrade Now bar */}
      <div className="flex-1 space-y-4 px-3.5 pb-[146px] pt-2">
        {/* Current Plan Card */}
        <section className="relative overflow-hidden rounded-[22px] border border-[#E6DEC8] bg-white p-4 shadow-[0_6px_22px_rgba(11,77,46,0.08)]">
          {/* Subtle decorative left accent stripe */}
          <span
            aria-hidden="true"
            className={`absolute left-0 top-5 h-16 w-1.5 rounded-r-full ${
              planSnapshot.expired ? 'bg-[#DC2626]' : 'bg-[#0B4D2E]'
            }`}
          />

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
                  planSnapshot.expired
                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                    : 'bg-[#DCFCE7] text-[#15803D]'
                }`}
              >
                <Crown className="h-3 w-3" strokeWidth={2.5} />
                {te ? 'ప్రస్తుత ప్లాన్' : 'CURRENT PLAN'}
              </span>

              <h2 className="mt-2 truncate text-[26px] font-extrabold leading-none tracking-tight text-[#0B4D2E]">
                {currentPlanTitle}
              </h2>
              <p className="mt-1.5 text-[12px] font-medium leading-snug text-[#4B5C50]">
                {currentPlanSubtitle}
              </p>

              {/* Progress bar */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFEAD8]">
                <div
                  className={`h-full rounded-full transition-all ${
                    planSnapshot.expired
                      ? 'bg-[#DC2626]'
                      : planSnapshot.daysLeft <= 7
                        ? 'bg-[#F97316]'
                        : 'bg-[#16A34A]'
                  }`}
                  style={{
                    width: `${Math.max(4, 100 - Math.min(100, planSnapshot.progressPct))}%`,
                  }}
                />
              </div>

              {/* Expiry date */}
              <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#4B5C50]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
                <span className="truncate">
                  {te ? 'గడువు తేదీ: ' : 'Expires on '}
                  <strong className="font-extrabold text-[#0B4D2E]">
                    {formatExpiryDate(planSnapshot.expiryDateISO, language)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Days Left Circular Ring */}
            <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 92 92"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke="#E8EEDC"
                  strokeWidth="8"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    planSnapshot.expired
                      ? '#DC2626'
                      : planSnapshot.daysLeft <= 7
                        ? '#F97316'
                        : '#22C55E'
                  }
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                <span className="text-[24px] font-extrabold tabular-nums text-[#0B4D2E]">
                  {planSnapshot.daysLeft}
                </span>
                <span className="mt-1 text-[10px] font-bold text-[#4B5C50]">
                  {te ? 'రోజులు' : 'days left'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Choose Your Plan Header */}
        <section>
          <div className="flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-[18px] font-extrabold tracking-tight text-[#0B4D2E]">
              {te ? 'మీ ప్లాన్ ఎంచుకోండి' : 'Choose Your Plan'}
            </h2>
            <span className="shrink-0 text-[11px] font-bold text-[#F97316]">
              {te ? 'ఎక్కువ ఆదా, ఎక్కువ అమ్మకాలు' : 'Save more, sell more'}
            </span>
          </div>

          {!upgradeCfg.upgradesEnabled && (
            <div className="mt-2.5 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-center text-[11.5px] font-extrabold text-[#B91C1C]">
              {te
                ? 'అప్‌గ్రేడ్ చెల్లింపులు ప్రస్తుతం తాత్కాలికంగా ఆపివేయబడ్డాయి.'
                : 'Upgrade payments are temporarily paused by Admin.'}
            </div>
          )}

          {(te ? upgradeCfg.bannerNoteTe : upgradeCfg.bannerNoteEn) && (
            <div className="mt-2.5 rounded-2xl border border-[#F97316]/40 bg-[#FFF7ED] px-3.5 py-2 text-center text-[11.5px] font-extrabold text-[#9A3412]">
              {te ? upgradeCfg.bannerNoteTe : upgradeCfg.bannerNoteEn}
            </div>
          )}

          {/* Shop Tier Selector (shown only for Shop users) */}
          {resolvedUserType === 'shop' && (
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1.5 shadow-xs">
              {(
                [
                  { id: 'village' as ShopTier, en: 'Village', te: 'గ్రామం', price: upgradeCfg.plans.shop_village?.priceRs || 299 },
                  { id: 'town' as ShopTier, en: 'Town', te: 'పట్టణం', price: upgradeCfg.plans.shop_town?.priceRs || 499 },
                  { id: 'district' as ShopTier, en: 'District', te: 'జిల్లా', price: upgradeCfg.plans.shop_district?.priceRs || 999 },
                ] as const
              ).map((tier) => {
                const active = shopTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setShopTier(tier.id);
                      try {
                        window.localStorage.setItem('kodimitra_shop_tier', tier.id);
                      } catch {
                        // ignore
                      }
                    }}
                    className={`rounded-xl px-2 py-2 text-center transition-all ${
                      active
                        ? 'bg-[#0B4D2E] text-white shadow-xs'
                        : 'bg-[#FFFDF0] text-[#0B4D2E]'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold leading-tight">
                      {te ? tier.te : tier.en}
                    </p>
                    <p
                      className={`mt-0.5 text-[10px] font-bold tabular-nums ${
                        active ? 'text-[#FDE68A]' : 'text-[#4B5C50]'
                      }`}
                    >
                      {formatINR(tier.price)}
                      {te ? '/నెల' : '/mo'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Plan Cards Grid (Monthly & Yearly side-by-side) */}
          <div className="mt-3 grid grid-cols-2 items-stretch gap-2.5 pt-2">
            {/* Monthly Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectPlan('monthly')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectPlan('monthly');
                }
              }}
              className={`relative flex cursor-pointer flex-col rounded-[20px] bg-white p-3 transition-all ${
                selectedPlan === 'monthly'
                  ? 'border-2 border-[#F97316] shadow-[0_6px_20px_rgba(249,115,22,0.18)]'
                  : 'border border-[#E6DEC8] shadow-[0_3px_12px_rgba(11,77,46,0.06)]'
              }`}
            >
              {selectedPlan === 'monthly' && (
                <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#F97316] text-white shadow-xs">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              )}

              <div>
                <span className="inline-block rounded-md border border-[#0B4D2E]/35 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#0B4D2E]">
                  {te ? 'నెలవారీ' : 'MONTHLY'}
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline gap-0.5 tabular-nums">
                <span className="text-[26px] font-extrabold leading-none text-[#0B4D2E]">
                  {formatINR(pricing.monthly)}
                </span>
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {te ? '/నెల' : '/month'}
                </span>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#E5DFCD]" />

              <ul className="flex-1 space-y-2 text-[11px] font-semibold text-[#1F2937]">
                {(te
                  ? ['అపరిమిత ప్రకటనలు', 'కొనుగోలుదారుల కాల్స్', 'WhatsApp సంప్రదింపు', 'సాధారణ లిస్టింగ్']
                  : ['Unlimited ads', 'Buyer calls', 'WhatsApp contact', 'Standard listing']
                ).map((item) => (
                  <li key={item} className="flex items-start gap-1.5 leading-tight">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPlan('monthly');
                }}
                className={`mt-3 min-h-[38px] w-full rounded-xl text-[11.5px] font-extrabold transition-colors ${
                  selectedPlan === 'monthly'
                    ? 'bg-[#F97316] text-white shadow-xs'
                    : 'border border-[#F97316] bg-white text-[#F97316]'
                }`}
              >
                {selectedPlan === 'monthly'
                  ? te
                    ? 'ఎంచుకున్నారు'
                    : 'Selected'
                  : te
                    ? 'నెలవారీ ఎంచుకోండి'
                    : 'Select Monthly'}
              </button>
            </div>

            {/* Yearly Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectPlan('yearly')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectPlan('yearly');
                }
              }}
              className={`relative flex cursor-pointer flex-col rounded-[20px] bg-white p-3 transition-all ${
                selectedPlan === 'yearly'
                  ? 'border-2 border-[#F97316] shadow-[0_6px_22px_rgba(249,115,22,0.24)]'
                  : 'border-2 border-[#F97316]/65 shadow-[0_4px_16px_rgba(249,115,22,0.12)]'
              }`}
            >
              {/* BEST VALUE ribbon badge */}
              <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#EA580C] px-2.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow-sm">
                <span className="inline-flex items-center gap-0.5">
                  <Star className="h-2.5 w-2.5 fill-white" />
                  {te ? 'ఉత్తమ విలువ' : 'BEST VALUE'}
                  <Star className="h-2.5 w-2.5 fill-white" />
                </span>
              </div>

              {selectedPlan === 'yearly' && (
                <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#F97316] text-white shadow-xs">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              )}

              <div className="mt-1">
                <span className="inline-block rounded-md bg-[#FFEDD5] px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#EA580C]">
                  {te ? 'వార్షిక' : 'YEARLY'}
                </span>
              </div>

              <div className="mt-2 flex items-baseline gap-0.5 tabular-nums">
                <span className="text-[25px] font-extrabold leading-none text-[#0B4D2E]">
                  {formatINR(pricing.yearly)}
                </span>
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {te ? '/సంవత్సరం' : '/year'}
                </span>
              </div>

              <div className="mt-1.5 inline-flex self-start rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[9.5px] font-extrabold leading-tight text-[#15803D] tabular-nums">
                {te
                  ? `ఆదా ${formatINR(pricing.save)} • నెలకు ${formatINR(pricing.perMonthYearly)}`
                  : `Save ${formatINR(pricing.save)} • Just ${formatINR(pricing.perMonthYearly)}/mo`}
              </div>

              <ul className="mt-2.5 flex-1 space-y-2 text-[11px] font-semibold text-[#1F2937]">
                {(te
                  ? ['అపరిమిత ప్రకటనలు', 'కొనుగోలుదారుల కాల్స్', 'WhatsApp సంప్రదింపు', 'ప్రాధాన్యత మద్దతు']
                  : ['Unlimited ads', 'Buyer calls', 'WhatsApp contact', 'Priority support']
                ).map((item) => (
                  <li key={item} className="flex items-start gap-1.5 leading-tight">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPlan('yearly');
                }}
                className={`mt-3 min-h-[38px] w-full rounded-xl text-[11.5px] font-extrabold text-white shadow-xs transition-colors ${
                  selectedPlan === 'yearly' ? 'bg-[#EA580C]' : 'bg-[#F97316]'
                }`}
              >
                {selectedPlan === 'yearly'
                  ? te
                    ? 'ఎంచుకున్నారు'
                    : 'Selected'
                  : te
                    ? 'వార్షిక ఎంచుకోండి'
                    : 'Select Yearly'}
              </button>
            </div>
          </div>
        </section>

        {/* Featured Ad Add-on Card */}
        {upgradeCfg.featuredEnabled && (
        <section
          className={`flex items-center gap-3 rounded-[20px] border bg-white p-3 transition-all shadow-[0_4px_14px_rgba(11,77,46,0.06)] ${
            featuredAdded ? 'border-[#16A34A] ring-1 ring-[#16A34A]/30' : 'border-[#E6DEC8]'
          }`}
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white shadow-sm">
            <Megaphone className="h-7 w-7" strokeWidth={2.2} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-[#FFEDD5] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-[#EA580C]">
                {te ? 'యాడ్-ఆన్' : 'ADD-ON'}
              </span>
              <h3 className="text-[14.5px] font-extrabold leading-none text-[#0B4D2E]">
                {te ? 'ఫీచర్డ్ ప్రకటన' : 'Featured Ad'}
              </h3>
            </div>
            <p className="mt-1 text-[10.5px] font-medium text-[#4B5C50]">
              {te
                ? '7 రోజుల పాటు టాప్ లిస్టింగ్ స్థానం'
                : 'Get top listing placement for 7 days'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-semibold text-[#1F2937]">
              {(te
                ? ['టాప్ లిస్టింగ్', 'ఎక్కువ కొనుగోలుదారులు', '7 రోజుల చెల్లుబాటు']
                : ['Top listing', 'More buyers', '7 days validity']
              ).map((pt) => (
                <span key={pt} className="inline-flex items-center gap-1">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <Check className="h-2 w-2" strokeWidth={3.5} />
                  </span>
                  {pt}
                </span>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end justify-center gap-1.5">
            <div className="text-right leading-none tabular-nums">
              <p className="text-[18px] font-extrabold text-[#0B4D2E]">
                {formatINR(effectiveFeaturedPrice)}
              </p>
              <p className="mt-0.5 text-[9.5px] font-semibold text-[#6B7280]">
                {te ? '/ 7 రోజులు' : '/ 7 days'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFeaturedAdded((prev) => !prev)}
              className={`inline-flex min-h-[30px] min-w-[66px] items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition-colors ${
                featuredAdded
                  ? 'bg-[#16A34A] text-white'
                  : 'border border-[#F97316] bg-white text-[#F97316]'
              }`}
            >
              {featuredAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  {te ? 'చేరింది' : 'Added'}
                </>
              ) : (
                <span>{te ? '+ చేర్చు' : '+ Add'}</span>
              )}
            </button>
          </div>
        </section>
        )}

        {/* What you get with Premium Card (2x2 Grid) */}
        <section className="rounded-[20px] border border-[#E6DEC8] bg-white p-3.5 shadow-[0_3px_12px_rgba(11,77,46,0.05)]">
          <div className="flex items-center gap-2 border-b border-[#EFECE4] pb-2.5">
            <ShieldCheck className="h-4.5 w-4.5 text-[#0B4D2E]" strokeWidth={2.3} />
            <h3 className="text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రీమియంతో మీకు లభించేవి' : 'What you get with Premium'}
            </h3>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-x-2.5 gap-y-3">
            {[
              {
                icon: Layers,
                title: te ? 'అపరిమిత ప్రకటనలు' : 'Unlimited Ads',
                desc: te ? 'మీకు కావలసినన్ని ప్రకటనలు వేయండి' : 'Post as many ads as you want',
              },
              {
                icon: Phone,
                title: te ? 'కొనుగోలుదారుల కాల్స్' : 'Buyer Calls',
                desc: te ? 'కొనుగోలుదారుల నుండి నేరుగా కాల్స్' : 'Get direct calls from buyers',
              },
              {
                icon: MessageCircle,
                title: te ? 'WhatsApp సంప్రదింపు' : 'WhatsApp Contact',
                desc: te ? 'కొనుగోలుదారులతో వెంటనే చాట్ చేయండి' : 'Chat instantly with buyers',
              },
              {
                icon: Star,
                title: te ? 'టాప్ లిస్టింగ్' : 'Top Listing',
                desc: te ? 'ఫీచర్డ్ ప్రకటనలు ముందుగా కనిపిస్తాయి' : 'Featured ads appear first',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="flex items-start gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-extrabold leading-tight text-[#0B4D2E]">
                      {feat.title}
                    </p>
                    <p className="mt-0.5 text-[9.5px] font-medium leading-tight text-[#4B5C50]">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Fixed Bottom Upgrade Now Bar (NO bottom navigation on this screen) */}
      <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EAE0C8] bg-[#FFFDF0]/95 px-3.5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-2.5 backdrop-blur-md shadow-[0_-6px_24px_rgba(11,77,46,0.08)]">
        {errorMsg && (
          <p className="mb-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-center text-[11.5px] font-bold text-[#B91C1C]">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          onClick={handleUpgradeNow}
          className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#EA580C] px-5 text-white shadow-[0_6px_18px_rgba(249,115,22,0.35)] active:scale-[0.99]"
        >
          <span className="flex-1 text-center text-[16px] font-extrabold tracking-tight">
            {te ? 'ఇప్పుడే అప్‌గ్రేడ్ చేయండి' : 'Upgrade Now'}
          </span>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20">
            <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
          </span>
        </button>

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-[#0B4D2E] tabular-nums">
          <span className="truncate">
            {selectedPlan
              ? `${selectedPlanName}${featuredAdded ? (te ? ' + ఫీచర్డ్' : ' + Featured') : ''}`
              : te
                ? 'ప్లాన్ ఇంకా ఎంచుకోలేదు'
                : 'No plan selected'}
          </span>
          <span className="shrink-0 font-extrabold text-[#EA580C]">
            {te ? 'మొత్తం: ' : 'Total: '}
            {formatINR(totalAmount)}
          </span>
        </div>

        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-[#4B5C50]">
          <Lock className="h-3 w-3 text-[#15803D]" strokeWidth={2.4} />
          <span>
            {te
              ? 'సురక్షిత చెల్లింపు • UPI • కార్డులు • నెట్ బ్యాంకింగ్'
              : 'Secure Payment • UPI • Cards • Net Banking'}
          </span>
        </p>
      </div>

      {/* Payment Summary / Payment Successful Modal */}
      {showSummaryModal && selectedPlan && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          onClick={handleCloseSummaryModal}
        >
          <div
            className="w-full max-w-[390px] rounded-[24px] border border-[#EAE0C8] bg-[#FFFDF0] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {paymentSuccess ? (
              <div className="space-y-3 py-2 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                  <CheckCircle2 className="h-9 w-9" strokeWidth={2.4} />
                </div>
                <h2 className="text-[20px] font-extrabold text-[#0B4D2E]">
                  {te ? 'చెల్లింపు విజయవంతమైంది' : 'Payment Successful'}
                </h2>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {te
                    ? 'మీ ప్లాన్ విజయవంతంగా యాక్టివేట్ చేయబడింది.'
                    : 'Your plan is now active.'}
                </p>

                <div className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 text-left text-[12.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? 'ప్లాన్' : 'Plan'}
                    </span>
                    <span className="font-extrabold text-[#0B4D2E]">
                      {paymentSuccess.planName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? 'చెల్లింపు సంఖ్య' : 'Payment ID'}
                    </span>
                    <span className="truncate font-extrabold text-[#0B4D2E] tabular-nums">
                      {paymentSuccess.paymentId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? 'ప్రారంభ తేదీ' : 'Start Date'}
                    </span>
                    <span className="font-extrabold text-[#0B4D2E]">
                      {formatExpiryDate(paymentSuccess.startDateISO, language)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? 'గడువు తేదీ' : 'Expiry Date'}
                    </span>
                    <span className="font-extrabold text-[#15803D]">
                      {formatExpiryDate(paymentSuccess.expiryDateISO, language)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-dashed border-[#E5DFCD] pt-2">
                    <span className="font-extrabold text-[#0B4D2E]">
                      {te ? 'చెల్లించిన మొత్తం' : 'Amount Paid'}
                    </span>
                    <span className="font-extrabold text-[#EA580C] tabular-nums">
                      {formatINR(paymentSuccess.amountPaid)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseSummaryModal}
                  className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#0B4D2E] text-[15px] font-extrabold text-white shadow-md active:scale-[0.98]"
                >
                  {te ? 'పూర్తయింది' : 'Done'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-[#EAE0C8] pb-2.5">
                  <h2 className="text-[17px] font-extrabold text-[#0B4D2E]">
                    {te ? 'చెల్లింపు సారాంశం' : 'Payment Summary'}
                  </h2>
                  <button
                    type="button"
                    disabled={isPaying}
                    onClick={handleCloseSummaryModal}
                    aria-label={te ? 'మూసివేయి' : 'Close'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#4B5C50] shadow-xs disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? 'వినియోగదారు రకం' : 'User Type'}
                    </span>
                    <span className="font-extrabold text-[#0B4D2E]">{userTypeLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">{selectedPlanName}</span>
                    <span className="font-extrabold text-[#0B4D2E] tabular-nums">
                      {formatINR(selectedPlanPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4B5C50]">
                      {featuredAdded
                        ? featuredLabel
                        : te
                          ? 'ఫీచర్డ్ ప్రకటన'
                          : 'Featured Ad'}
                    </span>
                    <span className="font-extrabold text-[#0B4D2E] tabular-nums">
                      {formatINR(addonPrice)}
                    </span>
                  </div>
                  <div className="border-t border-dashed border-[#E5DFCD] pt-2">
                    <div className="flex items-center justify-between gap-2 text-[15px]">
                      <span className="font-extrabold text-[#0B4D2E]">
                        {te ? 'మొత్తం మొత్తం' : 'Total Amount'}
                      </span>
                      <span className="font-extrabold text-[#EA580C] tabular-nums">
                        {formatINR(totalAmount)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-right text-[10.5px] font-semibold text-[#6B7280]">
                      {te ? 'పన్ను కలుపబడింది' : 'GST included'}
                    </p>
                  </div>
                </div>

                {paymentError && (
                  <p className="mt-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-center text-[12px] font-bold text-[#B91C1C]">
                    {paymentError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isPaying}
                  onClick={() => void handlePayNow()}
                  className="mt-3.5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-[15.5px] font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-70"
                >
                  {isPaying && <Loader2 className="h-4.5 w-4.5 animate-spin" />}
                  <span className="tabular-nums">
                    {isPaying
                      ? te
                        ? 'చెల్లింపు తెరుస్తున్నాము...'
                        : 'Processing...'
                      : te
                        ? `ఇప్పుడే చెల్లించండి ${formatINR(totalAmount)}`
                        : `Pay Now ${formatINR(totalAmount)}`}
                  </span>
                </button>

                <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#4B5C50]">
                  <Lock className="h-3 w-3 text-[#15803D]" strokeWidth={2.4} />
                  <span>
                    {te
                      ? 'రేజర్‌పే ద్వారా సురక్షిత చెల్లింపు'
                      : 'Secure Payment by Razorpay'}
                  </span>
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
