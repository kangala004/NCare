import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  LogOut,
  Mic,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  deleteMarketAdFromCloud,
  mapDocToMarketAd,
  saveMarketAdToCloud,
  toggleMarketAdSoldInCloud,
} from './utils/marketAdsSync';
import {
  fetchApprovedOwnerListings,
  getCachedApprovedListings,
} from './utils/ownerListingsApi';
import {
  formatTime12h,
  notifyDueSavedRemindersOnceToday,
} from './utils/vaccineReminders';
import { AdDetailsScreen } from './components/ncare/AdDetailsScreen';
import { AdPostScreen } from './components/ncare/AdPostScreen';
import { AdminApprovalScreen } from './components/ncare/AdminApprovalScreen';
import { AIDoctorHome } from './components/ncare/AIDoctorHome';
import { AIScanCameraScreen } from './components/ncare/AIScanCameraScreen';
import { AIScanResultScreen } from './components/ncare/AIScanResultScreen';
import { BatchDetailScreen } from './components/ncare/BatchDetailScreen';
import { BatchesScreen } from './components/ncare/BatchesScreen';
import { CommunityChatScreen } from './components/ncare/CommunityChatScreen';
import { EggRecordScreen } from './components/ncare/EggRecordScreen';
import { NCareFeedCalculator } from './components/ncare/FeedCalculatorScreen';
import { HomeDashboard } from './components/ncare/HomeDashboard';
import { MarketScreen } from './components/ncare/MarketScreen';
import { MoneyScreen } from './components/ncare/MoneyScreen';
import { MortalityRecordScreen } from './components/ncare/MortalityRecordScreen';
import { MyAdsScreen } from './components/ncare/MyAdsScreen';
import { OfflineDiseaseCheckScreen } from './components/ncare/OfflineDiseaseCheckScreen';
import { OwnerSellScreen } from './components/ncare/OwnerSellScreen';
import { PlansAndShopScreen } from './components/ncare/PlansAndShopScreen';
import { RoosterLogo } from './components/ncare/RoosterLogo';
import { SettingsScreen } from './components/ncare/SettingsScreen';
import { SplashLoginScreen } from './components/ncare/SplashLoginScreen';
import { TeluguVoiceModal } from './components/ncare/TeluguVoiceModal';
import { VaccinationScreen } from './components/ncare/VaccinationScreen';
import { VetLocatorScreen } from './components/ncare/VetLocatorScreen';
import { WeightTrackingScreen } from './components/ncare/WeightTrackingScreen';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { createInitialMarketAds } from './data/marketAdsData';
import {
  ASSETS,
  createInitialNCareStore,
  NAV_ICONS,
  NCARE_STORAGE_KEY,
  NCARE_VACCINE_PLAN,
} from './data/ncareData';
import type {
  AIScanResultData,
  Batch,
  EggBookingRecord,
  EggBreakdown,
  EggTypeKey,
  FarmerProfile,
  IncubatorRecord,
  MarketAd,
  MoneyEntry,
  NCareSettings,
  NCareStore,
  OwnerListing,
  ScanHistoryRecord,
  ScanType,
  ScreenId,
  ShopOrderRecord,
  VaccineReminder,
  UdharRecord,
} from './types';
import { addDaysISO, daysDiffFromToday, getTodayISO, readStorage, writeStorage } from './utils/storage';
import type { ParsedVoiceCommand } from './utils/teluguVoiceParser';

function loadStore(): NCareStore {
  const existing = readStorage<NCareStore | null>(NCARE_STORAGE_KEY, null);
  if (existing && Array.isArray(existing.batches)) {
    return existing.marketAds !== undefined
      ? existing
      : { ...existing, marketAds: createInitialMarketAds() };
  }
  const initial: NCareStore = {
    ...createInitialNCareStore(),
    marketAds: createInitialMarketAds(),
  };
  writeStorage(NCARE_STORAGE_KEY, initial);
  return initial;
}

export default function App() {
  const [store, setStore] = useState<NCareStore>(loadStore);
  const [authStage, setAuthStage] = useState<'splash' | 'login' | 'app'>('splash');
  const [screen, setScreen] = useState<ScreenId>('home');
  const [showAlerts, setShowAlerts] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [voiceToast, setVoiceToast] = useState('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAds, setCloudAds] = useState<MarketAd[]>([]);
  const [cloudSigningIn, setCloudSigningIn] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    store.batches[0]?.id || ''
  );
  const [vaccineBatchId, setVaccineBatchId] = useState<string>(
    store.batches[0]?.id || ''
  );
  const [scanType, setScanType] = useState<ScanType>('chicken');
  const [selectedAdId, setSelectedAdId] = useState<string>('');
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adDetailBackScreen, setAdDetailBackScreen] = useState<'market' | 'my-ads'>('market');
  const [pendingScan, setPendingScan] = useState<{
    photoDataUrl: string;
    result: AIScanResultData;
    alreadySaved: boolean;
  } | null>(null);

  const [approvedFarms, setApprovedFarms] = useState<OwnerListing[]>(() =>
    getCachedApprovedListings()
  );

  const refreshApprovedFarms = useCallback(async () => {
    const list = await fetchApprovedOwnerListings();
    setApprovedFarms(list);
  }, []);

  useEffect(() => {
    void refreshApprovedFarms();
  }, [refreshApprovedFarms]);

  useEffect(() => {
    notifyDueSavedRemindersOnceToday(
      store.vaccineReminders || [],
      store.batches,
      store.settings.language === 'te'
    );
  }, [store.vaccineReminders, store.batches, store.settings.language]);

  const language = store.settings.language;
  const te = language === 'te';

  useEffect(() => {
    writeStorage(NCARE_STORAGE_KEY, store);
    document.documentElement.lang = language;
  }, [store, language]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
      if (!u) {
        setCloudAds([]);
      }
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified) {
      setCloudAds([]);
      return;
    }

    const q = query(
      collection(db, 'marketAds'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const mapped = snap.docs.map((d) => mapDocToMarketAd(d.id, d.data(), cloudUser.uid));
        setCloudAds(mapped);
        setCloudError('');
      },
      (err) => {
        setCloudError(te ? 'లైవ్ మార్కెట్ లోడ్ కాలేదు.' : 'Could not load live market ads.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'marketAds');
        } catch {
          // structured error already logged
        }
      }
    );

    return unsub;
  }, [cloudUser, te]);

  const handleCloudSignIn = async () => {
    setCloudSigningIn(true);
    setCloudError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setVoiceToast(te ? 'లైవ్ మార్కెట్ సింక్ ఆన్!' : 'Live Market Sync enabled!');
      window.setTimeout(() => setVoiceToast(''), 2800);
    } catch (err) {
      const code = String((err as { code?: string })?.code || '');
      if (code === 'auth/popup-closed-by-user') {
        setCloudError(te ? 'లాగిన్ విండో మూసివేయబడింది.' : 'Sign-in closed.');
      } else {
        setCloudError(te ? 'Google లాగిన్ కాలేదు.' : 'Google sign-in failed.');
      }
    } finally {
      setCloudSigningIn(false);
    }
  };

  const navigate = (next: ScreenId) => {
    setShowAlerts(false);
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSplashDone = useCallback(() => {
    setAuthStage(store.farmerProfile?.mobile ? 'app' : 'login');
  }, [store.farmerProfile?.mobile]);

  const handleLoginComplete = (profile: FarmerProfile) => {
    setStore((prev) => ({ ...prev, farmerProfile: profile }));
    setAuthStage('app');
    setVoiceToast(te ? `స్వాగతం, ${profile.name}!` : `Welcome, ${profile.name}!`);
    window.setTimeout(() => setVoiceToast(''), 3000);
  };

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    setShowAlerts(false);
    setShowVoice(false);
    setStore((prev) => ({ ...prev, farmerProfile: undefined }));
    signOut(auth).catch(() => {});
    setAuthStage('login');
  };

  const toggleLanguage = () => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        language: prev.settings.language === 'te' ? 'en' : 'te',
      },
    }));
  };

  const handleToggleTask = (task: 'feedDone' | 'waterDone' | 'eggsDone') => {
    const today = getTodayISO();
    setStore((prev) => {
      const current =
        prev.dailyTasks.date === today
          ? prev.dailyTasks
          : { date: today, feedDone: false, waterDone: false, eggsDone: false };
      return {
        ...prev,
        dailyTasks: { ...current, [task]: !current[task] },
      };
    });
  };

  const handleAddBatch = (batch: Batch) => {
    setStore((prev) => ({ ...prev, batches: [batch, ...prev.batches] }));
  };

  const handleLogDeath = (
    batchId: string,
    count: number,
    reason: string,
    date?: string
  ) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => {
        if (b.id !== batchId) return b;
        const safeCount = Math.min(b.aliveCount, Math.max(1, count));
        if (safeCount <= 0) return b;
        return {
          ...b,
          aliveCount: Math.max(0, b.aliveCount - safeCount),
          deathLogs: [
            { id: `d-${Date.now()}`, date: date || getTodayISO(), count: safeCount, reason },
            ...b.deathLogs,
          ],
        };
      }),
    }));
  };

  const handleDeleteDeathLog = (batchId: string, logId: string) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => {
        if (b.id !== batchId) return b;
        const removed = b.deathLogs.find((d) => d.id === logId);
        if (!removed) return b;
        return {
          ...b,
          aliveCount: Math.min(b.initialCount, b.aliveCount + removed.count),
          deathLogs: b.deathLogs.filter((d) => d.id !== logId),
        };
      }),
    }));
  };

  const handleLogWeight = (
    batchId: string,
    avgGrams: number,
    week?: number,
    date?: string
  ) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => {
        if (b.id !== batchId) return b;
        const nextWeek =
          week && week > 0
            ? week
            : b.weightLogs.length > 0
              ? Math.max(...b.weightLogs.map((w) => w.week)) + 1
              : 1;
        return {
          ...b,
          weightLogs: [
            ...b.weightLogs,
            {
              id: `w-${Date.now()}`,
              week: nextWeek,
              date: date || getTodayISO(),
              avgGrams,
            },
          ],
        };
      }),
    }));
  };

  const handleDeleteWeightLog = (batchId: string, logId: string) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id !== batchId
          ? b
          : { ...b, weightLogs: b.weightLogs.filter((w) => w.id !== logId) }
      ),
    }));
  };

  const handleExecuteVoiceCommand = (cmd: ParsedVoiceCommand) => {
    if (cmd.kind === 'eggs') {
      handleSaveEggs(cmd.date, cmd.count, cmd.eggType);
    } else if (cmd.kind === 'death') {
      handleLogDeath(cmd.batchId, cmd.count, cmd.reason, cmd.date);
    } else if (cmd.kind === 'weight') {
      handleLogWeight(cmd.batchId, cmd.avgGrams, undefined, cmd.date);
    } else if (cmd.kind === 'money') {
      handleAddMoney({
        id: `m-${Date.now()}`,
        date: cmd.date,
        type: cmd.entryType,
        category: cmd.category,
        amount: cmd.amount,
        note: cmd.note,
      });
    }
    setVoiceToast(te ? cmd.summaryTe : cmd.summaryEn);
    window.setTimeout(() => setVoiceToast(''), 3200);
  };

  const handleDeleteBatch = (batchId: string) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.filter((b) => b.id !== batchId),
    }));
    navigate('batches');
  };

  const handleToggleVaccine = (batchId: string, day: number) => {
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => {
        if (b.id !== batchId) return b;
        const done = b.completedVaccines.includes(day);
        return {
          ...b,
          completedVaccines: done
            ? b.completedVaccines.filter((d) => d !== day)
            : [...b.completedVaccines, day].sort((a, z) => a - z),
        };
      }),
    }));
  };

  const handleSaveEggBreakdown = (dateISO: string, breakdown: EggBreakdown) => {
    const clean: EggBreakdown = {
      naatu: Math.max(0, Math.round(breakdown.naatu || 0)),
      kadaknath: Math.max(0, Math.round(breakdown.kadaknath || 0)),
      other: Math.max(0, Math.round(breakdown.other || 0)),
    };
    const total = clean.naatu + clean.kadaknath + clean.other;
    setStore((prev) => ({
      ...prev,
      eggRecords: { ...prev.eggRecords, [dateISO]: total },
      eggBreakdowns: { ...(prev.eggBreakdowns || {}), [dateISO]: clean },
      dailyTasks:
        dateISO === getTodayISO()
          ? { ...prev.dailyTasks, date: dateISO, eggsDone: total > 0 }
          : prev.dailyTasks,
    }));
  };

  const handleSaveEggs = (dateISO: string, count: number, eggType?: EggTypeKey) => {
    setStore((prev) => {
      const safe = Math.max(0, Math.round(count || 0));
      const existing = prev.eggBreakdowns?.[dateISO] || {
        naatu: prev.eggRecords[dateISO] || 0,
        kadaknath: 0,
        other: 0,
      };
      const updatedBreakdown: EggBreakdown = eggType
        ? { ...existing, [eggType]: safe }
        : { ...existing, naatu: safe };
      const total = eggType
        ? updatedBreakdown.naatu + updatedBreakdown.kadaknath + updatedBreakdown.other
        : safe;

      return {
        ...prev,
        eggRecords: { ...prev.eggRecords, [dateISO]: total },
        eggBreakdowns: {
          ...(prev.eggBreakdowns || {}),
          [dateISO]: eggType
            ? updatedBreakdown
            : { naatu: safe, kadaknath: 0, other: 0 },
        },
        dailyTasks:
          dateISO === getTodayISO()
            ? { ...prev.dailyTasks, date: dateISO, eggsDone: total > 0 }
            : prev.dailyTasks,
      };
    });
  };

  const handleAddIncubator = (record: IncubatorRecord) => {
    setStore((prev) => ({
      ...prev,
      incubatorRecords: [record, ...(prev.incubatorRecords || [])],
    }));
  };

  const handleUpdateIncubatorHatched = (id: string, hatchedCount: number) => {
    setStore((prev) => ({
      ...prev,
      incubatorRecords: (prev.incubatorRecords || []).map((r) => {
        if (r.id !== id) return r;
        const clamped = Math.min(r.eggsPlaced, Math.max(0, Math.round(hatchedCount)));
        return {
          ...r,
          hatchedCount: clamped,
          notHatchedCount: Math.max(0, r.eggsPlaced - clamped),
        };
      }),
    }));
  };

  const handleDeleteIncubator = (id: string) => {
    setStore((prev) => ({
      ...prev,
      incubatorRecords: (prev.incubatorRecords || []).filter((r) => r.id !== id),
    }));
  };

  const handleSaveEggBooking = (booking: EggBookingRecord) => {
    setStore((prev) => ({
      ...prev,
      eggBookings: [booking, ...(prev.eggBookings || [])].slice(0, 25),
    }));
    setVoiceToast(
      te ? 'WhatsApp బుకింగ్ సేవ్ అయింది!' : 'WhatsApp booking saved!'
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleDeleteEggBooking = (id: string) => {
    setStore((prev) => ({
      ...prev,
      eggBookings: (prev.eggBookings || []).filter((b) => b.id !== id),
    }));
  };

  const handleChangeBookingWhatsApp = (phone: string) => {
    setStore((prev) => ({ ...prev, bookingWhatsAppNumber: phone }));
  };

  const handleTogglePremium = (next: boolean) => {
    setStore((prev) => ({ ...prev, isPremium: next }));
  };

  const handleAddShopOrder = (order: ShopOrderRecord) => {
    setStore((prev) => ({
      ...prev,
      shopOrders: [order, ...(prev.shopOrders || [])],
    }));
  };

  const handleDeleteShopOrder = (id: string) => {
    setStore((prev) => ({
      ...prev,
      shopOrders: (prev.shopOrders || []).filter((o) => o.id !== id),
    }));
  };

  const handleSaveMarketAd = (ad: MarketAd) => {
    const isEdit = Boolean(editingAdId);
    const prevCloudMatch = cloudAds.find((a) => a.id === ad.id);
    const canSync = Boolean(cloudUser && cloudUser.emailVerified);
    const enrichedAd: MarketAd = canSync
      ? { ...ad, ownerUid: cloudUser!.uid, isCloud: true, isMine: true }
      : ad;

    setStore((prev) => {
      const current = prev.marketAds || [];
      const exists = current.some((a) => a.id === enrichedAd.id);
      const next = exists
        ? current.map((a) => (a.id === enrichedAd.id ? enrichedAd : a))
        : [enrichedAd, ...current];
      const mineCount = next.filter((a) => a.isMine).length;
      return {
        ...prev,
        marketAds: next.map((a) => (a.isMine ? { ...a, ownerTotalAds: mineCount } : a)),
      };
    });

    if (canSync && cloudUser) {
      void saveMarketAdToCloud(enrichedAd, cloudUser, Boolean(prevCloudMatch))
        .then(() => {
          setVoiceToast(
            isEdit
              ? te ? 'లైవ్ ప్రకటన అప్‌డేట్ అయింది!' : 'Live ad updated!'
              : te ? 'లైవ్ ప్రకటన ప్రచురించబడింది!' : 'Live ad published!'
          );
          window.setTimeout(() => setVoiceToast(''), 2800);
        })
        .catch((err) => {
          if (err instanceof Error && err.message === 'INVALID_PHONE') {
            setVoiceToast(te ? 'ఫోన్‌లో సేవ్ అయింది (లైవ్‌కు సరైన నంబర్ ఇవ్వండి)' : 'Saved locally (valid 10-digit phone needed for live)');
          } else {
            setVoiceToast(te ? 'ఫోన్‌లో సేవ్ అయింది (లైవ్ సింక్ కాలేదు)' : 'Saved locally (cloud sync failed)');
          }
          window.setTimeout(() => setVoiceToast(''), 3200);
        });
    } else {
      setVoiceToast(
        isEdit
          ? te ? 'ప్రకటన మార్చబడింది!' : 'Ad updated!'
          : te ? 'కొత్త ప్రకటన సేవ్ అయింది!' : 'Ad saved locally!'
      );
      window.setTimeout(() => setVoiceToast(''), 2800);
    }

    setEditingAdId(null);
    navigate('my-ads');
  };

  const handleToggleAdSold = (adId: string) => {
    const cloudMatch = cloudAds.find((a) => a.id === adId);
    const localMatch = (store.marketAds || []).find((a) => a.id === adId);
    const target = cloudMatch || localMatch;
    const nextStatus: 'active' | 'sold' = target?.status === 'sold' ? 'active' : 'sold';

    setStore((prev) => ({
      ...prev,
      marketAds: (prev.marketAds || []).map((a) =>
        a.id === adId ? { ...a, status: nextStatus } : a
      ),
    }));

    if (cloudUser && cloudUser.emailVerified && cloudMatch && cloudMatch.ownerUid === cloudUser.uid) {
      void toggleMarketAdSoldInCloud(adId, nextStatus).catch(() => {
        setVoiceToast(te ? 'లైవ్ అప్‌డేట్ కాలేదు.' : 'Live status update failed.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
    }
  };

  const handleDeleteMarketAd = (adId: string) => {
    const cloudMatch = cloudAds.find((a) => a.id === adId);

    setStore((prev) => ({
      ...prev,
      marketAds: (prev.marketAds || []).filter((a) => a.id !== adId),
    }));

    if (cloudUser && cloudUser.emailVerified && cloudMatch && cloudMatch.ownerUid === cloudUser.uid) {
      void deleteMarketAdFromCloud(adId).catch(() => {
        setVoiceToast(te ? 'లైవ్ డిలీట్ కాలేదు.' : 'Live delete failed.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
    }

    setVoiceToast(te ? 'ప్రకటన తొలగించబడింది.' : 'Ad deleted.');
    window.setTimeout(() => setVoiceToast(''), 2500);
  };

  const handleAddMoney = (entry: MoneyEntry) => {
    setStore((prev) => ({
      ...prev,
      moneyEntries: [entry, ...prev.moneyEntries],
    }));
  };

  const handleDeleteMoney = (id: string) => {
    setStore((prev) => ({
      ...prev,
      moneyEntries: prev.moneyEntries.filter((e) => e.id !== id),
    }));
  };

  const handleAddUdhar = (record: UdharRecord) => {
    setStore((prev) => ({
      ...prev,
      udharRecords: [record, ...(prev.udharRecords || [])],
    }));
    setVoiceToast(te ? 'ఉధార్ రికార్డు సేవ్ అయింది!' : 'Udhar record saved!');
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleCollectUdhar = (id: string, amount: number, addToIncome: boolean) => {
    const today = getTodayISO();
    setStore((prev) => {
      const target = (prev.udharRecords || []).find((u) => u.id === id);
      if (!target) return prev;
      const remaining = Math.max(0, target.totalAmount - target.paidAmount);
      const safeAmt = Math.min(remaining, Math.max(0, Math.round(amount)));
      if (safeAmt <= 0) return prev;

      const updatedUdhar = (prev.udharRecords || []).map((u) =>
        u.id === id
          ? {
              ...u,
              paidAmount: u.paidAmount + safeAmt,
              payments: [
                ...(u.payments || []),
                { id: `pay-${Date.now()}`, date: today, amount: safeAmt },
              ],
            }
          : u
      );

      const nextMoney = addToIncome
        ? [
            {
              id: `m-ud-${Date.now()}`,
              date: today,
              type: 'income' as const,
              category: 'other' as const,
              amount: safeAmt,
              note: te
                ? `ఉధార్ వసూలు: ${target.customerName}`
                : `Udhar received: ${target.customerName}`,
            },
            ...prev.moneyEntries,
          ]
        : prev.moneyEntries;

      return {
        ...prev,
        udharRecords: updatedUdhar,
        moneyEntries: nextMoney,
      };
    });
    setVoiceToast(
      te
        ? `₹${Math.round(amount).toLocaleString('en-IN')} వసూలు సేవ్ అయింది!`
        : `₹${Math.round(amount).toLocaleString('en-IN')} collection saved!`
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleDeleteUdhar = (id: string) => {
    setStore((prev) => ({
      ...prev,
      udharRecords: (prev.udharRecords || []).filter((u) => u.id !== id),
    }));
  };

  const handleAddFeedStock = (
    kg: number,
    costRs: number,
    addExpense: boolean,
    note: string
  ) => {
    const today = getTodayISO();
    const safeKg = Math.max(0.5, Number(kg) || 0);
    setStore((prev) => {
      const alive = prev.batches.reduce((s, b) => s + b.aliveCount, 0);
      const defaultDaily = Math.max(1, Number(((alive || 50) * 0.095).toFixed(1)));
      const cur = prev.feedStock;
      const nextStock = {
        currentKg: Number(((cur?.currentKg || 0) + safeKg).toFixed(1)),
        dailyUseKg: cur?.dailyUseKg || defaultDaily,
        lowStockAlertDays: cur?.lowStockAlertDays || 5,
        lastUpdatedDate: today,
        logs: [
          { id: `fs-${Date.now()}`, date: today, type: 'add' as const, kg: safeKg, note },
          ...(cur?.logs || []),
        ].slice(0, 30),
      };
      const nextMoney =
        addExpense && costRs > 0
          ? [
              {
                id: `m-fs-${Date.now()}`,
                date: today,
                type: 'expense' as const,
                category: 'feed' as const,
                amount: Math.round(costRs),
                note: note || (te ? `దాణా +${safeKg} kg` : `Feed +${safeKg} kg`),
              },
              ...prev.moneyEntries,
            ]
          : prev.moneyEntries;
      return { ...prev, feedStock: nextStock, moneyEntries: nextMoney };
    });
    setVoiceToast(te ? `+${safeKg} kg దాణా స్టాక్ సేవ్ అయింది!` : `+${safeKg} kg feed added!`);
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleUseFeedStock = (kg: number, note: string) => {
    const today = getTodayISO();
    const safeKg = Math.max(0.5, Number(kg) || 0);
    setStore((prev) => {
      const alive = prev.batches.reduce((s, b) => s + b.aliveCount, 0);
      const defaultDaily = Math.max(1, Number(((alive || 50) * 0.095).toFixed(1)));
      const cur = prev.feedStock;
      const nextKg = Math.max(0, Number(((cur?.currentKg || 0) - safeKg).toFixed(1)));
      return {
        ...prev,
        feedStock: {
          currentKg: nextKg,
          dailyUseKg: cur?.dailyUseKg || defaultDaily,
          lowStockAlertDays: cur?.lowStockAlertDays || 5,
          lastUpdatedDate: today,
          logs: [
            { id: `fs-${Date.now()}`, date: today, type: 'use' as const, kg: safeKg, note },
            ...(cur?.logs || []),
          ].slice(0, 30),
        },
      };
    });
    setVoiceToast(te ? `-${safeKg} kg దాణా తగ్గించబడింది!` : `-${safeKg} kg feed deducted!`);
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleUpdateFeedStockSettings = (dailyUseKg: number, lowStockAlertDays: number) => {
    const today = getTodayISO();
    setStore((prev) => {
      const cur = prev.feedStock;
      return {
        ...prev,
        feedStock: {
          currentKg: cur?.currentKg || 0,
          dailyUseKg: Math.max(0.5, Number(dailyUseKg.toFixed(1))),
          lowStockAlertDays: Math.max(1, Math.round(lowStockAlertDays)),
          lastUpdatedDate: today,
          logs: cur?.logs || [],
        },
      };
    });
  };

  const handleToggleSaveAd = (adId: string) => {
    const current = store.savedAdIds || [];
    const exists = current.includes(adId);
    setStore((prev) => {
      const prevIds = prev.savedAdIds || [];
      return {
        ...prev,
        savedAdIds: prevIds.includes(adId)
          ? prevIds.filter((id) => id !== adId)
          : [adId, ...prevIds],
      };
    });
    setVoiceToast(
      exists
        ? te ? 'సేవ్ చేసిన జాబితా నుండి తీసివేయబడింది' : 'Removed from Saved'
        : te ? 'ప్రకటన సేవ్ చేయబడింది ❤️' : 'Saved to Favorites ❤️'
    );
    window.setTimeout(() => setVoiceToast(''), 2000);
  };

  const handleReportAd = (adId: string) => {
    setStore((prev) => {
      const current = prev.reportedAdIds || [];
      if (current.includes(adId)) return prev;
      return { ...prev, reportedAdIds: [...current, adId] };
    });
    setVoiceToast(
      te ? 'రిపోర్ట్ నమోదు అయింది. జాగ్రత్తగా వ్యవహరించండి.' : 'Report noted. Please trade safely.'
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleSaveScanToHistory = () => {
    if (!pendingScan) return;
    const record: ScanHistoryRecord = {
      id: `scan-${Date.now()}`,
      date: getTodayISO(),
      scanType,
      photoDataUrl: pendingScan.photoDataUrl,
      result: pendingScan.result,
    };
    setStore((prev) => ({
      ...prev,
      scanHistory: [record, ...prev.scanHistory].slice(0, 20),
    }));
    setPendingScan((prev) => (prev ? { ...prev, alreadySaved: true } : null));
  };

  const handleUpdateSettings = (settings: NCareSettings) => {
    setStore((prev) => ({ ...prev, settings }));
  };

  const handleResetSample = () => {
    const sample = createInitialNCareStore();
    setStore({ ...sample, marketAds: createInitialMarketAds(), settings: store.settings });
    navigate('home');
  };

  const handleClearAll = () => {
    setStore({
      batches: [],
      eggRecords: {},
      marketAds: [],
      moneyEntries: [],
      scanHistory: [],
      dailyTasks: { date: getTodayISO(), feedDone: false, waterDone: false, eggsDone: false },
      settings: store.settings,
    });
  };

  const handleSaveVaccineReminder = (reminder: VaccineReminder) => {
    setStore((prev) => {
      const existing = prev.vaccineReminders || [];
      const idx = existing.findIndex((r) => r.id === reminder.id);
      const next =
        idx >= 0
          ? existing.map((r) => (r.id === reminder.id ? reminder : r))
          : [reminder, ...existing];
      return { ...prev, vaccineReminders: next };
    });
  };

  const handleRemoveVaccineReminder = (reminderId: string) => {
    setStore((prev) => ({
      ...prev,
      vaccineReminders: (prev.vaccineReminders || []).filter((r) => r.id !== reminderId),
    }));
  };

  // Compute upcoming vaccine alerts for the Bell popover
  const dueAlerts = store.batches.flatMap((b) =>
    NCARE_VACCINE_PLAN.filter((v) => !b.completedVaccines.includes(v.day))
      .map((v) => {
        const rem = (store.vaccineReminders || []).find(
          (r) => r.id === `${b.id}:${v.day}` && r.enabled
        );
        return {
          batchId: b.id,
          batchName: b.name,
          vaccineName: te ? v.nameTe : v.nameEn,
          diff: daysDiffFromToday(addDaysISO(b.startDate, v.day - 1)),
          remindTime: rem?.remindTime,
        };
      })
      .filter((a) => a.diff <= 7)
  );

  const activeBatch =
    store.batches.find((b) => b.id === selectedBatchId) || store.batches[0];
  const totalAliveBirds = store.batches.reduce((s, b) => s + b.aliveCount, 0);

  const isHomeActive = screen === 'home' || screen === 'feed' || screen === 'settings';
  const isBatchActive =
    screen === 'batches' ||
    screen === 'batch-detail' ||
    screen === 'vaccines' ||
    screen === 'mortality' ||
    screen === 'weight';
  const isAIActive =
    screen === 'ai-doctor' ||
    screen === 'ai-scan-camera' ||
    screen === 'ai-scan-result' ||
    screen === 'offline-check' ||
    screen === 'vet-locator';
  const isMarketFlow =
    screen === 'market' ||
    screen === 'ad-detail' ||
    screen === 'my-ads' ||
    screen === 'ad-post' ||
    screen === 'owner-sell' ||
    screen === 'admin-approval';
  const hasCustomHeader = screen === 'settings' || isMarketFlow || screen === 'community-chat';
  const isMarketActive = isMarketFlow;
  const isMoneyActive = screen === 'money';
  const marketAds = useMemo(() => {
    const localAds = store.marketAds || [];
    const seen = new Set<string>();
    const combined: MarketAd[] = [];
    for (const cAd of cloudAds) {
      seen.add(cAd.id);
      combined.push(cAd);
    }
    for (const lAd of localAds) {
      if (!seen.has(lAd.id)) {
        seen.add(lAd.id);
        combined.push(lAd);
      }
    }
    const mineCount = combined.filter((a) => a.isMine).length;
    const ownerCounts = new Map<string, number>();
    combined.forEach((a) => {
      if (a.ownerUid) {
        ownerCounts.set(a.ownerUid, (ownerCounts.get(a.ownerUid) || 0) + 1);
      }
    });
    return combined.map((a) => ({
      ...a,
      ownerTotalAds: a.ownerUid
        ? ownerCounts.get(a.ownerUid) || 1
        : a.isMine
          ? Math.max(1, mineCount)
          : a.ownerTotalAds,
    }));
  }, [cloudAds, store.marketAds]);

  const activeAd = marketAds.find((a) => a.id === selectedAdId) || marketAds[0];
  const editingAd = editingAdId
    ? marketAds.find((a) => a.id === editingAdId) || null
    : null;

  if (authStage === 'splash') {
    return (
      <SplashLoginScreen
        mode="splash"
        language={language}
        initialProfile={store.farmerProfile}
        onToggleLanguage={toggleLanguage}
        onSplashDone={handleSplashDone}
        onComplete={handleLoginComplete}
        onSkip={() => setAuthStage('app')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#EBE6D5] sm:py-4">
      {/* Play Store Mobile Phone Width Shell */}
      <div className="relative mx-auto min-h-screen w-full max-w-[430px] bg-[#FFFBF0] shadow-[0_10px_40px_rgba(20,83,45,0.18)] sm:min-h-[calc(100vh-2rem)] sm:overflow-hidden sm:rounded-[30px] sm:border sm:border-[#DDD5BC]">
        {/* Global Real Naatu Kodi PNG Watermark on every screen */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-y-0 left-1/2 z-[25] flex w-full max-w-[430px] -translate-x-1/2 items-center justify-center overflow-hidden select-none sm:top-4 sm:bottom-4 sm:rounded-[30px]"
        >
          <img
            src={ASSETS.watermark}
            alt=""
            draggable={false}
            className="w-[190px] max-w-[48%] object-contain opacity-[0.085] mix-blend-multiply"
          />
        </div>

        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        {/* Login (Name, Mobile Number, OTP) */}
        {authStage === 'login' ? (
          <SplashLoginScreen
            mode="login"
            language={language}
            initialProfile={store.farmerProfile}
            onToggleLanguage={toggleLanguage}
            onSplashDone={handleSplashDone}
            onComplete={handleLoginComplete}
            onSkip={() => setAuthStage('app')}
          />
        ) : (
        <>
        {/* Top Header hidden on Screen 12, Market flow & Community Chat which render their own custom headers */}
        {!hasCustomHeader && (
        <header className="sticky top-0 z-30 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3 py-2 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex min-w-0 items-center gap-2 text-left"
            >
              <RoosterLogo size={32} />
              <div className="min-w-0">
                <p className="text-[17px] font-extrabold leading-none tracking-tight">
                  <span className="text-[#14532D]">SV </span>
                  <span className="text-[#FF7A00]">Farms</span>
                </p>
                <p className="truncate text-[9.5px] font-bold text-[#14532D]">
                  Nattu Kodi Care / నాటుకోడి కేర్
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowVoice(true)}
                aria-label={te ? 'తెలుగు వాయిస్ ఎంట్రీ' : 'Telugu Voice Entry'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-xs"
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[30px] rounded-lg border border-[#14532D]/20 bg-white px-2 text-[10.5px] font-extrabold text-[#14532D]"
              >
                {te ? 'TE' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D]"
              >
                <Bell className="h-4 w-4" />
                {dueAlerts.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FF7A00] text-[8.5px] font-bold text-white">
                    {dueAlerts.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {showAlerts && (
            <div className="mt-2 rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-lg">
              <p className="text-xs font-bold text-[#14532D]">
                {te ? 'రాబోయే టీకా రిమైండర్లు' : 'Upcoming Vaccine Alerts'}
              </p>
              {dueAlerts.length === 0 ? (
                <p className="mt-1 text-xs text-[#4B5C50]">
                  {te ? 'ఈ వారం పెండింగ్ టీకాలు లేవు.' : 'No vaccines due this week.'}
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {dueAlerts.slice(0, 4).map((a, idx) => (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => {
                          setVaccineBatchId(a.batchId);
                          navigate('vaccines');
                        }}
                        className="flex w-full items-center justify-between rounded-xl bg-[#FFF8E1] px-2.5 py-2 text-left text-xs"
                      >
                        <span className="font-bold text-[#1A1F1C]">
                          {a.batchName} · {a.vaccineName}
                          {a.remindTime ? ` (🔔 ${formatTime12h(a.remindTime)})` : ''}
                        </span>
                        <span className="font-bold text-[#FF7A00]">
                          {a.diff < 0
                            ? te ? 'పెండింగ్' : 'Due'
                            : a.diff === 0
                              ? te ? 'ఈరోజు' : 'Today'
                              : `${a.diff}d`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </header>
        )}

        {/* Scrollable Screen Body */}
        <main className={hasCustomHeader ? '' : 'px-3.5 pb-24 pt-3'}>
          {!hasCustomHeader && (
            <>
              <OfflineBanner
                message={
                  te
                    ? 'ఆఫ్‌లైన్ మోడ్ — అన్ని రికార్డులు ఫోన్‌లో సేవ్ అవుతాయి.'
                    : 'Offline mode — Saved data works without internet.'
                }
              />

              <div className="mb-2 empty:hidden">
                <PWAInstallButton
                  installLabel={te ? 'SV Farms ఇన్‌స్టాల్' : 'Install SV Farms'}
                  iosTitle={te ? 'ఐఫోన్‌లో ఇన్‌స్టాల్ చేయండి' : 'Install on iPhone'}
                  iosSteps={
                    te
                      ? 'Safariలో Share నొక్కి Add to Home Screen ఎంచుకోండి.'
                      : 'Tap Share in Safari, then Add to Home Screen.'
                  }
                  closeLabel={te ? 'మూసివేయి' : 'Close'}
                />
              </div>
            </>
          )}

          {screen === 'home' && (
            <HomeDashboard
              store={store}
              language={language}
              onNavigate={navigate}
              onOpenVoice={() => setShowVoice(true)}
              onOpenLogin={() => setAuthStage('login')}
              onLogout={() => setShowLogoutConfirm(true)}
              onToggleTask={handleToggleTask}
            />
          )}

          {screen === 'batches' && (
            <BatchesScreen
              batches={store.batches}
              language={language}
              onAddBatch={handleAddBatch}
              onSelectBatch={(id) => {
                setSelectedBatchId(id);
                navigate('batch-detail');
              }}
            />
          )}

          {screen === 'batch-detail' && activeBatch && (
            <BatchDetailScreen
              batch={activeBatch}
              language={language}
              onBack={() => navigate('batches')}
              onOpenVaccines={(id) => {
                setVaccineBatchId(id);
                navigate('vaccines');
              }}
              onNavigate={navigate}
              onLogDeath={handleLogDeath}
              onDeleteDeathLog={handleDeleteDeathLog}
              onLogWeight={handleLogWeight}
              onDeleteBatch={handleDeleteBatch}
            />
          )}

          {screen === 'mortality' && (
            <MortalityRecordScreen
              batches={store.batches}
              language={language}
              initialBatchId={selectedBatchId}
              onBack={() => navigate('home')}
              onLogDeath={handleLogDeath}
              onDeleteDeathLog={handleDeleteDeathLog}
            />
          )}

          {screen === 'weight' && (
            <WeightTrackingScreen
              batches={store.batches}
              initialBatchId={selectedBatchId}
              language={language}
              onBack={() => navigate('home')}
              onOpenVoice={() => setShowVoice(true)}
              onLogWeight={handleLogWeight}
              onDeleteWeightLog={handleDeleteWeightLog}
            />
          )}

          {screen === 'vet-locator' && (
            <VetLocatorScreen
              language={language}
              onBack={() => navigate('home')}
            />
          )}

          {screen === 'plans-shop' && (
            <PlansAndShopScreen
              language={language}
              isPremium={Boolean(store.isPremium)}
              shopOrders={store.shopOrders || []}
              onBack={() => navigate('home')}
              onTogglePremium={handleTogglePremium}
              onAddShopOrder={handleAddShopOrder}
              onDeleteShopOrder={handleDeleteShopOrder}
            />
          )}

          {screen === 'vaccines' && (
            <VaccinationScreen
              batches={store.batches}
              initialBatchId={vaccineBatchId}
              language={language}
              farmerProfile={store.farmerProfile}
              reminders={store.vaccineReminders || []}
              onSaveReminder={handleSaveVaccineReminder}
              onRemoveReminder={handleRemoveVaccineReminder}
              onToggleVaccine={handleToggleVaccine}
            />
          )}

          {screen === 'feed' && (
            <NCareFeedCalculator
              defaultBirds={totalAliveBirds}
              defaultPricePerKg={store.settings.feedPricePerKg}
              feedStock={store.feedStock}
              language={language}
              onAddStock={handleAddFeedStock}
              onUseStock={handleUseFeedStock}
              onUpdateStockSettings={handleUpdateFeedStockSettings}
            />
          )}

          {screen === 'ai-doctor' && (
            <AIDoctorHome
              language={language}
              history={store.scanHistory}
              onStartScan={(type) => {
                setScanType(type);
                navigate('ai-scan-camera');
              }}
              onOpenOfflineCheck={() => navigate('offline-check')}
              onOpenHistoryItem={(item) => {
                setScanType(item.scanType);
                setPendingScan({
                  photoDataUrl: item.photoDataUrl,
                  result: item.result,
                  alreadySaved: true,
                });
                navigate('ai-scan-result');
              }}
              onDeleteHistoryItem={(id) =>
                setStore((prev) => ({
                  ...prev,
                  scanHistory: prev.scanHistory.filter((item) => item.id !== id),
                }))
              }
            />
          )}

          {screen === 'ai-scan-camera' && (
            <AIScanCameraScreen
              scanType={scanType}
              language={language}
              onBack={() => navigate('ai-doctor')}
              onOfflineCheck={() => navigate('offline-check')}
              onScanComplete={(photoDataUrl, result) => {
                setPendingScan({ photoDataUrl, result, alreadySaved: false });
                navigate('ai-scan-result');
              }}
            />
          )}

          {screen === 'ai-scan-result' && pendingScan && (
            <AIScanResultScreen
              photoDataUrl={pendingScan.photoDataUrl}
              result={pendingScan.result}
              alreadySaved={pendingScan.alreadySaved}
              language={language}
              onSave={handleSaveScanToHistory}
              onScanAgain={() => navigate('ai-scan-camera')}
            />
          )}

          {screen === 'offline-check' && (
            <OfflineDiseaseCheckScreen
              language={language}
              onBack={() => navigate('ai-doctor')}
            />
          )}

          {screen === 'eggs' && (
            <EggRecordScreen
              eggRecords={store.eggRecords}
              eggBreakdowns={store.eggBreakdowns || {}}
              incubatorRecords={store.incubatorRecords || []}
              eggPriceEach={store.settings.eggPriceEach}
              language={language}
              farmerProfile={store.farmerProfile}
              eggBookings={store.eggBookings || []}
              bookingWhatsAppNumber={store.bookingWhatsAppNumber || '9848012345'}
              onSaveEggBreakdown={handleSaveEggBreakdown}
              onAddIncubator={handleAddIncubator}
              onUpdateIncubatorHatched={handleUpdateIncubatorHatched}
              onDeleteIncubator={handleDeleteIncubator}
              onSaveEggBooking={handleSaveEggBooking}
              onDeleteEggBooking={handleDeleteEggBooking}
              onChangeBookingWhatsApp={handleChangeBookingWhatsApp}
              onOpenVoice={() => setShowVoice(true)}
            />
          )}

          {screen === 'money' && (
            <MoneyScreen
              store={store}
              entries={store.moneyEntries}
              udharRecords={store.udharRecords || []}
              language={language}
              onAddEntry={handleAddMoney}
              onDeleteEntry={handleDeleteMoney}
              onAddUdhar={handleAddUdhar}
              onCollectUdhar={handleCollectUdhar}
              onDeleteUdhar={handleDeleteUdhar}
            />
          )}

          {screen === 'market' && (
            <MarketScreen
              ads={marketAds}
              savedAdIds={store.savedAdIds || []}
              language={language}
              cloudSignedIn={Boolean(cloudUser && cloudUser.emailVerified)}
              cloudAdsCount={cloudAds.length}
              cloudSigningIn={cloudSigningIn}
              cloudError={cloudError}
              currentUid={cloudUser?.uid}
              farmerProfile={store.farmerProfile}
              onCloudSignIn={handleCloudSignIn}
              onToggleSaveAd={handleToggleSaveAd}
              onBack={() => navigate('home')}
              onSelectAd={(id) => {
                setSelectedAdId(id);
                setAdDetailBackScreen('market');
                navigate('ad-detail');
              }}
              onOpenMyAds={() => navigate('my-ads')}
              onOpenAdPost={() => {
                setEditingAdId(null);
                navigate('ad-post');
              }}
              approvedFarms={approvedFarms}
              onOpenOwnerSell={() => navigate('owner-sell')}
            />
          )}

          {screen === 'ad-detail' && activeAd && (
            <AdDetailsScreen
              ad={activeAd}
              isSaved={(store.savedAdIds || []).includes(activeAd.id)}
              isReported={(store.reportedAdIds || []).includes(activeAd.id)}
              language={language}
              onToggleSave={() => handleToggleSaveAd(activeAd.id)}
              onReport={() => handleReportAd(activeAd.id)}
              onBack={() => navigate(adDetailBackScreen)}
            />
          )}

          {screen === 'my-ads' && (
            <MyAdsScreen
              ads={marketAds}
              language={language}
              onBack={() => navigate('market')}
              onNewAd={() => {
                setEditingAdId(null);
                navigate('ad-post');
              }}
              onEditAd={(ad) => {
                setEditingAdId(ad.id);
                navigate('ad-post');
              }}
              onSelectAd={(id) => {
                setSelectedAdId(id);
                setAdDetailBackScreen('my-ads');
                navigate('ad-detail');
              }}
              onToggleSold={handleToggleAdSold}
              onDeleteAd={handleDeleteMarketAd}
            />
          )}

          {screen === 'ad-post' && (
            <AdPostScreen
              language={language}
              editingAd={editingAd}
              farmerProfile={store.farmerProfile}
              isCloudSignedIn={Boolean(cloudUser && cloudUser.emailVerified)}
              onBack={() => {
                setEditingAdId(null);
                navigate('market');
              }}
              onSaveAd={handleSaveMarketAd}
            />
          )}

          {screen === 'owner-sell' && (
            <OwnerSellScreen
              language={language}
              farmerProfile={store.farmerProfile}
              onBack={() => {
                void refreshApprovedFarms();
                navigate('market');
              }}
              onListingChanged={() => {
                void refreshApprovedFarms();
              }}
            />
          )}

          {screen === 'admin-approval' && (
            <AdminApprovalScreen
              language={language}
              onBack={() => {
                void refreshApprovedFarms();
                navigate('settings');
              }}
              onListingsMutated={() => {
                void refreshApprovedFarms();
              }}
            />
          )}

          {screen === 'community-chat' && (
            <CommunityChatScreen
              language={language}
              farmerProfile={store.farmerProfile}
              onBack={() => navigate('home')}
            />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              store={store}
              settings={store.settings}
              farmerProfile={store.farmerProfile}
              onChangeSettings={handleUpdateSettings}
              onRestoreStore={(next) => {
                setStore(next);
                setVoiceToast(te ? 'బ్యాకప్ రీస్టోర్ అయింది!' : 'Backup restored!');
                window.setTimeout(() => setVoiceToast(''), 2800);
              }}
              onNavigate={navigate}
              onResetSample={handleResetSample}
              onClearAll={handleClearAll}
              onOpenLogin={() => setAuthStage('login')}
              onReplaySplash={() => setAuthStage('splash')}
              onLogout={() => setShowLogoutConfirm(true)}
            />
          )}
        </main>

        {/* White 5-Tab Bottom Navigation with Orange Center AI Doctor Button (hidden on Screen 12 which uses exact 4-tab bar) */}
        {screen !== 'settings' && (
        <nav
          aria-label="Bottom Navigation"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EAE0C8] bg-white pb-safe shadow-[0_-4px_18px_rgba(20,83,45,0.08)] sm:sticky sm:bottom-0 sm:left-0 sm:translate-x-0"
        >
          <div className="grid h-[64px] grid-cols-5 items-center px-1">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 ${
                isHomeActive ? 'text-[#14532D]' : 'text-[#64746B]'
              }`}
            >
              <img
                src={NAV_ICONS.home}
                alt=""
                className={`h-6 w-6 object-contain transition-transform ${
                  isHomeActive ? 'scale-105 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[9.5px] ${isHomeActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'హోమ్' : 'Home'}
              </span>
              {isHomeActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#14532D]" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('batches')}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 ${
                isBatchActive ? 'text-[#14532D]' : 'text-[#64746B]'
              }`}
            >
              <img
                src={NAV_ICONS.batch}
                alt=""
                className={`h-6 w-6 object-contain transition-transform ${
                  isBatchActive ? 'scale-105 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[9.5px] ${isBatchActive ? 'font-extrabold' : 'font-bold'}`}>
                Batch
              </span>
              {isBatchActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#14532D]" />}
            </button>

            {/* Elevated Orange Center AI Doctor Button with real PNG icon */}
            <button
              type="button"
              onClick={() => navigate('ai-doctor')}
              className="flex flex-col items-center justify-center"
            >
              <div
                className={`-mt-5 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-[#FFF3E0] shadow-[0_5px_14px_rgba(255,122,0,0.38)] ring-2 ${
                  isAIActive ? 'ring-[#14532D]' : 'ring-[#FF7A00]/75'
                }`}
              >
                <img
                  src={NAV_ICONS.aiDoctor}
                  alt="AI Doctor"
                  className="h-9 w-9 object-contain"
                />
              </div>
              <span className={`mt-0.5 text-[9.5px] font-extrabold ${isAIActive ? 'text-[#FF7A00]' : 'text-[#1A1F1C]'}`}>
                AI Doctor
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('market')}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 ${
                isMarketActive ? 'text-[#14532D]' : 'text-[#64746B]'
              }`}
            >
              <img
                src={NAV_ICONS.market}
                alt=""
                className={`h-6 w-6 object-contain transition-transform ${
                  isMarketActive ? 'scale-105 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[9.5px] ${isMarketActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'మార్కెట్' : 'Market'}
              </span>
              {isMarketActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#14532D]" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('money')}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 ${
                isMoneyActive ? 'text-[#14532D]' : 'text-[#64746B]'
              }`}
            >
              <img
                src={NAV_ICONS.money}
                alt=""
                className={`h-6 w-6 object-contain transition-transform ${
                  isMoneyActive ? 'scale-105 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[9.5px] ${isMoneyActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'డబ్బు' : 'Money'}
              </span>
              {isMoneyActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#14532D]" />}
            </button>
          </div>
        </nav>
        )}

        {/* Voice Entry Modal */}
        {showVoice && (
          <TeluguVoiceModal
            batches={store.batches}
            language={language}
            onClose={() => setShowVoice(false)}
            onExecute={handleExecuteVoiceCommand}
          />
        )}

        {/* Logout Confirmation Modal */}
        {showLogoutConfirm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            onClick={() => setShowLogoutConfirm(false)}
          >
            <div
              className="w-full max-w-[340px] rounded-[24px] bg-[#FFFBF0] p-5 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
                <LogOut className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-[#14532D]">
                {te ? 'లాగ్ అవుట్ చేయాలా?' : 'Logout?'}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                {te
                  ? 'మీ బ్యాచ్‌లు, గుడ్లు మరియు డబ్బు రికార్డులన్నీ ఈ ఫోన్‌లో సురక్షితంగా ఉంటాయి.'
                  : 'Your batches, eggs, and money records stay safely saved on this device.'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="min-h-[46px] rounded-2xl border border-[#14532D]/20 bg-white text-sm font-extrabold text-[#14532D]"
                >
                  {te ? 'రద్దు' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#DC2626] text-sm font-extrabold text-white shadow-sm"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{te ? 'లాగ్ అవుట్' : 'Logout'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Voice Saved Toast */}
        {voiceToast && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#14532D] px-4 py-2 text-xs font-extrabold text-white shadow-lg">
            ✅ {voiceToast}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
