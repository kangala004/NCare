import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Home,
  Layers,
  LogOut,
  Mic,
  Stethoscope,
  Store,
  Volume2,
  Wallet,
} from 'lucide-react';
import { deleteUser, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  deleteMarketAdFromCloud,
  mapDocToMarketAd,
  saveMarketAdToCloud,
  submitMarketRate,
  submitSellerRating,
  subscribeMarketRates,
  subscribeSellerRatings,
  toggleMarketAdSoldInCloud,
} from './utils/marketAdsSync';
import { subscribeVerifiedSellers } from './utils/sellerVerificationSync';
import {
  broadcastAdSoldOutToChats,
  getOrCreateListingChat,
  subscribeMyListingChats,
} from './utils/listingChatSync';
import { ListingChatScreen } from './components/ncare/ListingChatScreen';
import { MyChatsScreen } from './components/ncare/MyChatsScreen';
import { MyDealReceiptsScreen } from './components/ncare/MyDealReceiptsScreen';
import {
  fetchApprovedOwnerListings,
  getCachedApprovedListings,
} from './utils/ownerListingsApi';
import {
  createEmptyNCareStore,
  deleteUserBatch,
  deleteUserMoneyEntry,
  deleteUserSubDoc,
  saveConsultationMessage,
  saveUserAppState,
  saveUserBatch,
  saveUserMoneyEntry,
  saveUserProfile,
  saveUserSubDoc,
  subscribeUserPlan,
  subscribeUserStore,
} from './utils/userStoreSync';
import {
  clearLocalHealthMirror,
  isVerifiedOrPhoneAuthUser,
  migrateLocalDataToFirestoreOnce,
  resetHealthSyncSession,
  subscribeHealthState,
} from './utils/healthSync';
import { DEFAULT_LANGUAGE, t } from './i18n/translations';
import {
  formatTime12h,
  makeReminderId,
  notifyDueSavedRemindersOnceToday,
} from './utils/vaccineReminders';
import {
  getEffectiveVaccineSchedule,
  getVaccineItemStatus,
} from './utils/vaccineSchedule';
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
import { FarmCareScreen, getOverdueEquipmentCount } from './components/ncare/FarmCareScreen';
import { NCareFeedCalculator } from './components/ncare/FeedCalculatorScreen';
import { getFeedStockSummary } from './components/ncare/FeedStockTrackerPanel';
import { HomeDashboard } from './components/ncare/HomeDashboard';
import { MarketScreen } from './components/ncare/MarketScreen';
import { MoneyScreen } from './components/ncare/MoneyScreen';
import { MortalityRecordScreen } from './components/ncare/MortalityRecordScreen';
import { MyAdsScreen } from './components/ncare/MyAdsScreen';
import { OfflineDiseaseCheckScreen } from './components/ncare/OfflineDiseaseCheckScreen';
import { OwnerSellScreen } from './components/ncare/OwnerSellScreen';
import { MyPartnerProfileScreen } from './components/ncare/MyPartnerProfileScreen';
import { PartnerDetailsScreen } from './components/ncare/PartnerDetailsScreen';
import { PartnerRegisterScreen } from './components/ncare/PartnerRegisterScreen';
import { PlansAndShopScreen } from './components/ncare/PlansAndShopScreen';
import {
  PoultryHealthModuleDetailScreen,
  PoultryHealthModulesScreen,
  type PoultryHealthModuleId,
} from './components/ncare/PoultryHealthModulesScreen';
import { FarmCompleteGuideScreen } from './components/ncare/FarmCompleteGuideScreen';
import { ReminderSettingsScreen } from './components/ncare/ReminderSettingsScreen';
import { RoosterLogo } from './components/ncare/RoosterLogo';
import { SettingsScreen } from './components/ncare/SettingsScreen';
import {
  dismissActiveAlertBanner,
  drainPendingSwActions,
  evaluateDueReminders,
  getTypeVoiceLabel,
  markReminderDoneGlobal,
  snoozeReminder30MinGlobal,
  subscribeActiveReminderAlert,
  syncRemindersToIndexedDB,
  type ReminderActiveAlert,
} from './utils/voiceReminderEngine';
import { SplashLoginScreen } from './components/ncare/SplashLoginScreen';
import { TeluguVoiceModal } from './components/ncare/TeluguVoiceModal';
import {
  getPlanStorageKey,
  UpgradePlanScreen,
} from './components/ncare/UpgradePlanScreen';
import { VaccinationScreen } from './components/ncare/VaccinationScreen';
import { VetLocatorScreen } from './components/ncare/VetLocatorScreen';
import { WeightTrackingScreen } from './components/ncare/WeightTrackingScreen';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import {
  ASSETS,
  getExpectedSaleDays,
} from './data/ncareData';
import type {
  AIScanResultData,
  Batch,
  BreedKey,
  ConsultationCase,
  ConsultationMessage,
  EggBookingRecord,
  EggBreakdown,
  EggTypeKey,
  FarmerProfile,
  IncubatorRecord,
  ListingChatThread,
  MarketAd,
  MarketRateSubmission,
  MoneyEntry,
  NCareSettings,
  NCareStore,
  OwnerListing,
  PartnerRecord,
  PartnerType,
  ScanHistoryRecord,
  ScanType,
  ScreenId,
  SellerRating,
  ShopOrderRecord,
  UdharRecord,
  VaccineLogEntry,
  VaccineReminder,
  VaccineScheduleItem,
  BiosecurityState,
  EquipmentItem,
  PredatorLossLog,
  VaccineStockItem,
  VerifiedSellerPublic,
} from './types';
import { getUrgentHomeHatchAlerts } from './utils/broodingAlerts';
import { getAllMortalityAlerts } from './utils/mortalityAlert';
import { addDaysISO, daysDiffFromToday, getTodayISO } from './utils/storage';
import type { MarketGroup } from './data/marketAdsData';
import type { ParsedVoiceCommand } from './utils/teluguVoiceParser';

function isSignedInFarmer(user: User | null): boolean {
  return isVerifiedOrPhoneAuthUser(user);
}

export default function App() {
  const [store, setStore] = useState<NCareStore>(() => {
    let savedLang: 'en' | 'te' = DEFAULT_LANGUAGE;
    try {
      const raw = window.localStorage.getItem('kodimitra_language');
      if (raw === 'en' || raw === 'te') savedLang = raw;
    } catch {
      // ignore storage errors
    }
    return createEmptyNCareStore(savedLang);
  });
  const storeRef = useRef<NCareStore>(store);
  storeRef.current = store;

  const [authStage, setAuthStage] = useState<'splash' | 'login' | 'app'>('splash');
  const [authReady, setAuthReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('home');
  const [upgradeBackScreen, setUpgradeBackScreen] = useState<ScreenId>('settings');
  const [showAlerts, setShowAlerts] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [voiceToast, setVoiceToast] = useState('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [adminGateAllowed, setAdminGateAllowed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('admin') === '1';
  });
  const isVerifiedAdmin = Boolean(
    cloudUser &&
      cloudUser.email?.toLowerCase() === 'mr.kangala004@gmail.com' &&
      cloudUser.emailVerified
  );
  const [cloudAds, setCloudAds] = useState<MarketAd[]>([]);
  const [marketRates, setMarketRates] = useState<MarketRateSubmission[]>([]);
  const [sellerRatings, setSellerRatings] = useState<SellerRating[]>([]);
  const [verifiedSellersMap, setVerifiedSellersMap] = useState<Record<string, VerifiedSellerPublic>>({});
  const [cloudError, setCloudError] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedHealthModuleId, setSelectedHealthModuleId] =
    useState<PoultryHealthModuleId>('health-dashboard');
  const [vaccineBatchId, setVaccineBatchId] = useState<string>('');
  const [scanType, setScanType] = useState<ScanType>('chicken');
  const [selectedAdId, setSelectedAdId] = useState<string>('');
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adDetailBackScreen, setAdDetailBackScreen] = useState<'market' | 'my-ads'>('market');
  const [marketInitQuery, setMarketInitQuery] = useState('');
  const [marketInitGroup, setMarketInitGroup] = useState<'all' | MarketGroup | 'verified'>('all');
  const [marketInitOpenFilters, setMarketInitOpenFilters] = useState(false);
  const [marketInitTab, setMarketInitTab] = useState<'sell' | 'buy'>('sell');
  const [marketLaunchKey, setMarketLaunchKey] = useState(0);
  const [partnerInitCategory, setPartnerInitCategory] = useState<'all' | PartnerType>('all');
  const [partnerLaunchKey, setPartnerLaunchKey] = useState(0);
  const [activeChatThread, setActiveChatThread] = useState<ListingChatThread | null>(null);
  const [activeChatId, setActiveChatId] = useState<string>('');
  const [unreadChatsCount, setUnreadChatsCount] = useState<number>(0);
  const [chatBackScreen, setChatBackScreen] = useState<ScreenId>('my-chats');
  const [selectedPartner, setSelectedPartner] = useState<{
    partner: PartnerRecord;
    distanceKm: number | null;
  } | null>(null);
  const [editingPartner, setEditingPartner] = useState<PartnerRecord | null>(null);
  const [partnerRegisterBackScreen, setPartnerRegisterBackScreen] = useState<ScreenId>('plans-shop');
  const [myPartnerBackScreen, setMyPartnerBackScreen] = useState<ScreenId>('settings');
  const [reminderSettingsBackScreen, setReminderSettingsBackScreen] =
    useState<ScreenId>('settings');
  const [activeReminderAlert, setActiveReminderAlert] = useState<ReminderActiveAlert | null>(null);
  const [pendingScan, setPendingScan] = useState<{
    photoDataUrl: string;
    result: AIScanResultData;
    alreadySaved: boolean;
    date?: string;
    batchId?: string;
    batchName?: string;
    symptoms?: string[];
    symptomNotes?: string;
  } | null>(null);
  const [remindersLoaded, setRemindersLoaded] = useState(false);
  const autoSavedReminderIdsRef = useRef<Set<string>>(new Set());
  const migratedUidsRef = useRef<Set<string>>(new Set());
  const [phReminderAlerts, setPhReminderAlerts] = useState<
    Array<{ id: string; titleEn: string; titleTe?: string; date: string; diff: number }>
  >([]);

  const refreshPhReminderAlerts = useCallback(() => {
    try {
      const raw = window.localStorage.getItem('svfarms_health_reminders');
      if (!raw) {
        setPhReminderAlerts([]);
        return;
      }
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) {
        setPhReminderAlerts([]);
        return;
      }
      const due = list
        .filter((r: { done?: boolean; date?: string }) => {
          if (!r || r.done || !r.date) return false;
          return daysDiffFromToday(String(r.date)) <= 0;
        })
        .map((r: { id: string; titleEn?: string; titleTe?: string; date: string }) => ({
          id: String(r.id),
          titleEn: String(r.titleEn || 'Health Reminder'),
          titleTe: r.titleTe ? String(r.titleTe) : undefined,
          date: String(r.date),
          diff: daysDiffFromToday(String(r.date)),
        }));
      setPhReminderAlerts(due);
    } catch {
      setPhReminderAlerts([]);
    }
  }, []);

  useEffect(() => {
    refreshPhReminderAlerts();
    const handler = () => refreshPhReminderAlerts();
    window.addEventListener('svfarms-reminders-updated', handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener('svfarms-reminders-updated', handler);
      window.removeEventListener('storage', handler);
    };
  }, [refreshPhReminderAlerts, screen]);

  // Global Voice & Text Reminder scheduler + Service Worker Done/Snooze handler
  useEffect(() => {
    const unsubscribe = subscribeActiveReminderAlert(setActiveReminderAlert);
    const activeLang = store.settings.language;

    // Handle action launched via URL query params when app was closed
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('reminderAction');
      const reminderId = params.get('reminderId');
      if (action && reminderId) {
        if (action === 'done') {
          markReminderDoneGlobal(reminderId);
        } else if (action === 'snooze30') {
          snoozeReminder30MinGlobal(reminderId);
        } else if (action === 'open') {
          setSelectedHealthModuleId('health-reminders');
          navigate('poultry-health-module');
        }
        params.delete('reminderAction');
        params.delete('reminderId');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore URL parse issues
    }

    // Handle action sent from Service Worker when app tab is open
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== 'REMINDER_ACTION') return;
      const reminderId = String(data.reminderId || '');
      if (data.action === 'done' && reminderId) {
        markReminderDoneGlobal(reminderId);
      } else if (data.action === 'snooze30' && reminderId) {
        snoozeReminder30MinGlobal(reminderId);
      } else if (data.action === 'open') {
        setSelectedHealthModuleId('health-reminders');
        navigate('poultry-health-module');
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    // Sync language & drain any Done/Snooze actions clicked while app was closed, then evaluate
    void (async () => {
      await drainPendingSwActions();
      await syncRemindersToIndexedDB(undefined, undefined, activeLang);
      evaluateDueReminders(activeLang);
    })();
    const intervalId = window.setInterval(() => {
      evaluateDueReminders(activeLang);
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void (async () => {
          await drainPendingSwActions();
          evaluateDueReminders(activeLang);
        })();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsubscribe();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [store.settings.language]);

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
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
      setAuthReady(true);
      if (!u) {
        setCloudAds([]);
        setRemindersLoaded(false);
        autoSavedReminderIdsRef.current.clear();
        resetHealthSyncSession();
      }
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const onAuthRequired = () => {
      setVoiceToast(
        te
          ? 'డేటా సేవ్ చేయడానికి Phone OTP తో లాగిన్ చేయండి.'
          : 'Please login with Phone OTP to save data.'
      );
      window.setTimeout(() => setVoiceToast(''), 3200);
    };
    window.addEventListener('svfarms-auth-required', onAuthRequired);
    return () => window.removeEventListener('svfarms-auth-required', onAuthRequired);
  }, [te]);

  // Wait for BOTH 2s splash timer AND Firebase Auth ready before routing
  useEffect(() => {
    if (authStage === 'splash' && splashDone && authReady) {
      let isGuest = false;
      try {
        isGuest =
          window.localStorage.getItem('kodimitra_guest_mode') === 'true' ||
          window.localStorage.getItem('guestMode') === 'true';
      } catch {
        isGuest = false;
      }
      const nextStage: 'app' | 'login' = cloudUser || isGuest ? 'app' : 'login';
      try {
        window.history.replaceState({ stage: nextStage }, '', window.location.href);
      } catch {
        // ignore history errors
      }
      setAuthStage(nextStage);
    }
  }, [authStage, splashDone, authReady, cloudUser]);

  // Subscribe to owner-only Firestore collections under users/{uid}/...
  useEffect(() => {
    if (!cloudUser || !isVerifiedOrPhoneAuthUser(cloudUser)) return;
    const uid = cloudUser.uid;
    let cancelled = false;

    // One-time migration of any existing localStorage data to Firestore on first login
    if (!migratedUidsRef.current.has(uid)) {
      migratedUidsRef.current.add(uid);
      void migrateLocalDataToFirestoreOnce(uid, cloudUser)
        .then((res) => {
          if (!cancelled && res.migrated) {
            setVoiceToast(
              storeRef.current.settings.language === 'te'
                ? 'మీ పాత లోకల్ డేటా ఖాతాకు సేవ్ చేయబడింది!'
                : 'Local farm data migrated to your account!'
            );
            window.setTimeout(() => setVoiceToast(''), 3500);
          }
        })
        .catch(() => {
          migratedUidsRef.current.delete(uid);
        });
    }

    const unsubHealth = subscribeHealthState(uid);
    const unsub = subscribeUserStore(uid, {
      onProfile: (data) => {
        if (!data) {
          if (cloudUser.phoneNumber || cloudUser.email) {
            const digits = cloudUser.phoneNumber
              ? cloudUser.phoneNumber.replace(/\D/g, '').slice(-10)
              : '';
            setStore((prev) => ({
              ...prev,
              farmerProfile: prev.farmerProfile || {
                name: cloudUser.displayName || 'Farmer',
                mobile: digits,
                email: cloudUser.email || undefined,
                village: '',
                verifiedAt: getTodayISO(),
              },
            }));
          }
          return;
        }
        setStore((prev) => ({
          ...prev,
          farmerProfile: {
            name: String(data.name || prev.farmerProfile?.name || cloudUser.displayName || 'Farmer'),
            mobile: String(
              data.mobile ||
                (cloudUser.phoneNumber ? cloudUser.phoneNumber.replace(/\D/g, '').slice(-10) : '')
            ),
            email: String(data.email || cloudUser.email || prev.farmerProfile?.email || ''),
            village: String(data.village || ''),
            verifiedAt: String(data.verifiedAt || getTodayISO()),
          },
          settings: {
            language: (() => {
              try {
                const saved = window.localStorage.getItem('kodimitra_language');
                if (saved === 'en' || saved === 'te') return saved;
              } catch {
                // ignore
              }
              return data.language === 'te' ? 'te' : 'en';
            })(),
            feedPricePerKg: Number(data.feedPricePerKg) || prev.settings.feedPricePerKg,
            eggPriceEach: Number(data.eggPriceEach) || prev.settings.eggPriceEach,
            layingHensCount: Number(data.layingHensCount) || prev.settings.layingHensCount || 0,
            farmName: String(data.farmName || ''),
            farmLocation: String(data.farmLocation || ''),
            morningRemindTime: String(data.morningRemindTime || '08:00'),
            eveningRemindTime: String(data.eveningRemindTime || '18:00'),
          },
          bookingWhatsAppNumber: String(data.bookingWhatsAppNumber || ''),
          isPremium: Boolean(data.isPremium),
        }));
      },
      onAppState: (data) => {
        if (!data) return;
        setStore((prev) => ({
          ...prev,
          dailyTasks: data.dailyTasks || prev.dailyTasks,
          eggRecords: data.eggRecords || {},
          eggBreakdowns: data.eggBreakdowns || {},
          feedStock: data.feedStock || prev.feedStock,
          savedAdIds: Array.isArray(data.savedAdIds) ? data.savedAdIds : [],
          reportedAdIds: Array.isArray(data.reportedAdIds) ? data.reportedAdIds : [],
          equipmentItems: Array.isArray(data.equipmentItems) ? data.equipmentItems : [],
          biosecurityChecklist: data.biosecurityChecklist || prev.biosecurityChecklist,
          predatorLogs: Array.isArray(data.predatorLogs) ? data.predatorLogs : [],
        }));
      },
      onBatches: (batches) => {
        setStore((prev) => ({ ...prev, batches }));
        if (batches.length > 0) {
          setSelectedBatchId((cur) => cur || batches[0].id);
          setVaccineBatchId((cur) => cur || batches[0].id);
        }
      },
      onMoneyEntries: (moneyEntries) => setStore((prev) => ({ ...prev, moneyEntries })),
      onIncubator: (incubatorRecords) => setStore((prev) => ({ ...prev, incubatorRecords })),
      onBookings: (eggBookings) => setStore((prev) => ({ ...prev, eggBookings })),
      onUdhar: (udharRecords) => setStore((prev) => ({ ...prev, udharRecords })),
      onOrders: (shopOrders) => setStore((prev) => ({ ...prev, shopOrders })),
      onReminders: (vaccineReminders) => {
        setStore((prev) => ({ ...prev, vaccineReminders }));
        setRemindersLoaded(true);
      },
      onVaccineStock: (vaccineStock) => setStore((prev) => ({ ...prev, vaccineStock })),
      onScans: (scanHistory) => setStore((prev) => ({ ...prev, scanHistory })),
      onConsultations: (consultations) => setStore((prev) => ({ ...prev, consultations })),
    });
    return () => {
      cancelled = true;
      unsub();
      unsubHealth();
    };
  }, [cloudUser]);

  // Automatically save upcoming/due/overdue vaccine reminders to Firestore at 8:00 AM
  useEffect(() => {
    if (!cloudUser || !remindersLoaded || store.batches.length === 0) return;
    const uid = cloudUser.uid;
    const existingIds = new Set((store.vaccineReminders || []).map((r) => r.id));
    const toCreate: VaccineReminder[] = [];

    for (const batch of store.batches) {
      const schedule = getEffectiveVaccineSchedule(batch);
      for (const v of schedule) {
        const status = getVaccineItemStatus(batch, v.day);
        if (status === 'done' || status === 'not-recorded') continue;
        const id = makeReminderId(batch.id, v.day);
        if (existingIds.has(id) || autoSavedReminderIdsRef.current.has(id)) continue;
        autoSavedReminderIdsRef.current.add(id);
        toCreate.push({
          id,
          batchId: batch.id,
          batchName: batch.name,
          vaccineDay: v.day,
          vaccineNameTe: v.nameTe,
          vaccineNameEn: v.nameEn,
          dueDate: addDaysISO(batch.startDate, v.day - 1),
          remindTime: '08:00',
          enabled: true,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (toCreate.length > 0) {
      setStore((prev) => {
        const current = prev.vaccineReminders || [];
        const currentIds = new Set(current.map((r) => r.id));
        const additions = toCreate.filter((r) => !currentIds.has(r.id));
        return additions.length > 0
          ? { ...prev, vaccineReminders: [...additions, ...current] }
          : prev;
      });
      toCreate.forEach((rem) => {
        void saveUserSubDoc(uid, 'vaccineReminders', rem);
      });
    }
  }, [cloudUser, remindersLoaded, store.batches, store.vaccineReminders]);

  const farmerSignedIn = isSignedInFarmer(cloudUser);

  useEffect(() => {
    if (!farmerSignedIn || !cloudUser) {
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
  }, [farmerSignedIn, cloudUser, te]);

  useEffect(() => {
    if (!farmerSignedIn || !cloudUser) return;
    const unsub = subscribeUserPlan(cloudUser.uid, (cloudPlan) => {
      if (!cloudPlan) return;
      try {
        window.localStorage.setItem(
          getPlanStorageKey(cloudUser.uid),
          JSON.stringify(cloudPlan)
        );
      } catch {
        // ignore storage quota errors
      }
      const isPaid =
        cloudPlan.planKey === 'monthly' || cloudPlan.planKey === 'yearly';
      const todayISO = getTodayISO();
      const notExpired = cloudPlan.expiryDateISO >= todayISO;
      if (isPaid && notExpired && !storeRef.current.isPremium) {
        setStore((prev) => ({ ...prev, isPremium: true }));
      }
    });
    return () => unsub();
  }, [farmerSignedIn, cloudUser]);

  useEffect(() => {
    if (!farmerSignedIn) {
      setMarketRates([]);
      setSellerRatings([]);
      return;
    }
    const unsubRates = subscribeMarketRates(setMarketRates);
    const unsubRatings = subscribeSellerRatings(setSellerRatings);
    return () => {
      unsubRates();
      unsubRatings();
    };
  }, [farmerSignedIn]);

  useEffect(() => {
    const unsub = subscribeVerifiedSellers(setVerifiedSellersMap);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!farmerSignedIn || !cloudUser) {
      setUnreadChatsCount(0);
      return;
    }
    const unsub = subscribeMyListingChats(cloudUser.uid, (_, unread) => {
      setUnreadChatsCount(unread);
    });
    return () => unsub();
  }, [farmerSignedIn, cloudUser]);

  const handleOpenListingChat = async (ad: MarketAd) => {
    if (!farmerSignedIn || !cloudUser) {
      handleCloudSignIn();
      return;
    }
    if (!ad.ownerUid) {
      setVoiceToast(
        te
          ? 'ఈ ప్రకటన ఆన్‌లైన్ విక్రేత ఖాతాకు అనుసంధానం కాలేదు.'
          : 'This listing is not linked to an online seller account.'
      );
      window.setTimeout(() => setVoiceToast(''), 3000);
      return;
    }
    if (ad.ownerUid === cloudUser.uid) {
      setVoiceToast(
        te ? 'మీ స్వంత ప్రకటనతో మీరు చాట్ చేయలేరు.' : 'You cannot chat on your own listing.'
      );
      window.setTimeout(() => setVoiceToast(''), 3000);
      return;
    }
    if (ad.status === 'sold') {
      setVoiceToast(te ? 'ఈ వస్తువు అమ్ముడైంది.' : 'This item is sold out.');
      window.setTimeout(() => setVoiceToast(''), 3000);
      return;
    }
    try {
      const thread = await getOrCreateListingChat({
        ad,
        buyerUid: cloudUser.uid,
        buyerName: storeRef.current.farmerProfile?.name || cloudUser.displayName || 'Buyer',
        sellerVerified: Boolean(verifiedSellersMap[ad.ownerUid]),
      });
      setActiveChatThread(thread);
      setActiveChatId(thread.id);
      setChatBackScreen('ad-detail');
      navigate('listing-chat');
    } catch {
      setVoiceToast(te ? 'చాట్ తెరవడం విఫలమైంది.' : 'Could not open chat. Please retry.');
      window.setTimeout(() => setVoiceToast(''), 3000);
    }
  };

  const handleCloudSignIn = () => {
    setAuthStage('login');
  };

  const navigate = (next: ScreenId) => {
    setShowAlerts(false);
    const activeUser = auth.currentUser || cloudUser;
    const signedIn = isSignedInFarmer(activeUser);
    if (!signedIn && (next === 'ad-post' || next === 'partner-register')) {
      setVoiceToast(
        next === 'ad-post'
          ? te
            ? 'ప్రకటన వేయడానికి దయచేసి లాగిన్ చేయండి.'
            : 'Please login to post an ad.'
          : te
            ? 'భాగస్వామి నమోదుకు దయచేసి లాగిన్ చేయండి.'
            : 'Please login for Partner Registration.'
      );
      window.setTimeout(() => setVoiceToast(''), 3200);
      setAuthStage('login');
      return;
    }
    if (next === 'upgrade-plan' && screen !== 'upgrade-plan') {
      setUpgradeBackScreen(screen);
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSplashDone = useCallback(() => {
    setSplashDone(true);
  }, []);

  const handleLoginComplete = (profile: FarmerProfile) => {
    setStore((prev) => ({ ...prev, farmerProfile: profile }));
    const uid = auth.currentUser?.uid || cloudUser?.uid;
    if (uid) {
      void saveUserProfile(uid, profile, storeRef.current.settings, {
        bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
        isPremium: storeRef.current.isPremium,
      });
    }
    setAuthStage('app');
    setVoiceToast(te ? `స్వాగతం, ${profile.name}!` : `Welcome, ${profile.name}!`);
    window.setTimeout(() => setVoiceToast(''), 3000);
  };

  const requireAuthForSave = useCallback((): boolean => {
    const user = auth.currentUser;
    if (user && isVerifiedOrPhoneAuthUser(user)) return true;
    setVoiceToast(
      te
        ? 'డేటా సేవ్ చేయడానికి దయచేసి లాగిన్ చేయండి.'
        : 'Please login to save data.'
    );
    window.setTimeout(() => setVoiceToast(''), 3200);
    return false;
  }, [te]);

  const handleUpdateProfile = (profile: FarmerProfile) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({ ...prev, farmerProfile: profile }));
    if (cloudUser) {
      void saveUserProfile(cloudUser.uid, profile, storeRef.current.settings, {
        bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
        isPremium: storeRef.current.isPremium,
      });
    }
  };

  const handleLoginCompleteWithGuestClear = (profile: FarmerProfile) => {
    try {
      window.localStorage.removeItem('kodimitra_guest_mode');
      window.localStorage.removeItem('guestMode');
    } catch {
      // ignore storage errors
    }
    handleLoginComplete(profile);
  };

  const handleGuestContinue = () => {
    try {
      window.localStorage.setItem('kodimitra_guest_mode', 'true');
      window.history.replaceState({ stage: 'app' }, '', window.location.href);
    } catch {
      // ignore storage/history errors
    }
    setScreen('home');
    setAuthStage('app');
  };

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    setShowAlerts(false);
    setShowVoice(false);
    try {
      window.localStorage.removeItem('kodimitra_guest_mode');
      window.localStorage.removeItem('guestMode');
      window.history.replaceState({ stage: 'login' }, '', window.location.href);
    } catch {
      // ignore storage/history errors
    }
    clearLocalHealthMirror();
    setStore(createEmptyNCareStore(storeRef.current.settings.language));
    signOut(auth).catch(() => {});
    setAuthStage('login');
  };

  const setLanguage = (nextLang: 'en' | 'te') => {
    try {
      window.localStorage.setItem('kodimitra_language', nextLang);
    } catch {
      // ignore storage errors
    }
    const nextSettings = { ...storeRef.current.settings, language: nextLang };
    setStore((prev) => ({ ...prev, settings: nextSettings }));
    if (cloudUser) {
      void saveUserProfile(cloudUser.uid, storeRef.current.farmerProfile, nextSettings, {
        bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
        isPremium: storeRef.current.isPremium,
      });
    }
  };

  const toggleLanguage = () => {
    const nextLang = storeRef.current.settings.language === 'te' ? 'en' : 'te';
    setLanguage(nextLang);
  };

  const persistAppState = (next: NCareStore) => {
    if (!cloudUser) return;
    void saveUserAppState(cloudUser.uid, {
      dailyTasks: next.dailyTasks,
      eggRecords: next.eggRecords,
      eggBreakdowns: next.eggBreakdowns,
      feedStock: next.feedStock,
      savedAdIds: next.savedAdIds,
      reportedAdIds: next.reportedAdIds,
      equipmentItems: next.equipmentItems,
      biosecurityChecklist: next.biosecurityChecklist,
      predatorLogs: next.predatorLogs,
    });
  };

  const handleToggleTask = (task: 'feedDone' | 'waterDone' | 'eggsDone' | 'cleanDone') => {
    if (!requireAuthForSave()) return;
    const today = getTodayISO();
    const prev = storeRef.current;
    const current =
      prev.dailyTasks.date === today
        ? prev.dailyTasks
        : { date: today, feedDone: false, waterDone: false, eggsDone: false, cleanDone: false };
    const nextDaily = { ...current, [task]: !current[task] };
    const next = { ...prev, dailyTasks: nextDaily };
    setStore(next);
    persistAppState(next);
  };

  const handleSaveEquipment = (equipmentItems: EquipmentItem[]) => {
    if (!requireAuthForSave()) return;
    const next = { ...storeRef.current, equipmentItems };
    setStore(next);
    persistAppState(next);
  };

  const handleSaveBiosecurity = (biosecurityChecklist: BiosecurityState) => {
    if (!requireAuthForSave()) return;
    const next = { ...storeRef.current, biosecurityChecklist };
    setStore(next);
    persistAppState(next);
  };

  const handleSavePredatorLogs = (predatorLogs: PredatorLossLog[]) => {
    if (!requireAuthForSave()) return;
    const next = { ...storeRef.current, predatorLogs };
    setStore(next);
    persistAppState(next);
  };

  const handleDeleteAccount = async () => {
    const user = auth.currentUser;
    if (!user) {
      handleLogout();
      return;
    }
    try {
      await Promise.allSettled([
        deleteDoc(doc(db, 'users', user.uid, 'private', 'profile')),
        deleteDoc(doc(db, 'users', user.uid, 'state', 'app')),
        deleteDoc(doc(db, 'users', user.uid, 'state', 'health')),
        deleteDoc(doc(db, 'users', user.uid, 'state', 'migration')),
      ]);
      clearLocalHealthMirror();
      await deleteUser(user);
      setStore(createEmptyNCareStore(storeRef.current.settings.language));
      setAuthStage('login');
      setVoiceToast(te ? 'ఖాతా తొలగించబడింది.' : 'Account deleted.');
      window.setTimeout(() => setVoiceToast(''), 3000);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        setVoiceToast(
          te
            ? 'భద్రత కోసం మళ్లీ లాగిన్ చేసి ఖాతా తొలగించండి.'
            : 'Please re-login and try Delete Account again.'
        );
      } else {
        setVoiceToast(
          te ? 'ఖాతా తొలగింపు విఫలమైంది.' : 'Could not delete account. Please retry.'
        );
      }
      window.setTimeout(() => setVoiceToast(''), 3500);
    }
  };

  const handleAddBatch = (batch: Batch) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({ ...prev, batches: [batch, ...prev.batches] }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, batch);
    }
  };

  const handleLogDeath = (
    batchId: string,
    count: number,
    reason: string,
    date?: string
  ) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const safeCount = Math.min(target.aliveCount, Math.max(1, count));
    if (safeCount <= 0) return;
    const updatedBatch: Batch = {
      ...target,
      aliveCount: Math.max(0, target.aliveCount - safeCount),
      deathLogs: [
        { id: `d-${Date.now()}`, date: date || getTodayISO(), count: safeCount, reason },
        ...target.deathLogs,
      ],
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleDeleteDeathLog = (batchId: string, logId: string) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const removed = target.deathLogs.find((d) => d.id === logId);
    if (!removed) return;
    const updatedBatch: Batch = {
      ...target,
      aliveCount: Math.min(target.initialCount, target.aliveCount + removed.count),
      deathLogs: target.deathLogs.filter((d) => d.id !== logId),
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleLogWeight = (
    batchId: string,
    avgGrams: number,
    week?: number,
    date?: string
  ) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const nextWeek =
      week && week > 0
        ? week
        : target.weightLogs.length > 0
          ? Math.max(...target.weightLogs.map((w) => w.week)) + 1
          : 1;
    const updatedBatch: Batch = {
      ...target,
      weightLogs: [
        ...target.weightLogs,
        {
          id: `w-${Date.now()}`,
          week: nextWeek,
          date: date || getTodayISO(),
          avgGrams,
        },
      ],
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleDeleteWeightLog = (batchId: string, logId: string) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const updatedBatch: Batch = {
      ...target,
      weightLogs: target.weightLogs.filter((w) => w.id !== logId),
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleExecuteVoiceCommand = (cmd: ParsedVoiceCommand) => {
    if (!requireAuthForSave()) return;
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
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.filter((b) => b.id !== batchId),
    }));
    if (cloudUser) {
      void deleteUserBatch(cloudUser.uid, batchId);
    }
    navigate('batches');
  };

  const handleToggleVaccine = (batchId: string, day: number) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const done = target.completedVaccines.includes(day);
    const updatedBatch: Batch = {
      ...target,
      completedVaccines: done
        ? target.completedVaccines.filter((d) => d !== day)
        : [...target.completedVaccines, day].sort((a, z) => a - z),
      notRecordedVaccines: done
        ? target.notRecordedVaccines
        : (target.notRecordedVaccines || []).filter((d) => d !== day),
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleMarkVaccineDone = (batchId: string, entry: VaccineLogEntry) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const cleanEntry: VaccineLogEntry = {
      day: entry.day,
      date: entry.date,
      vaccineName: entry.vaccineName,
      doses: entry.doses,
      ...(entry.note ? { note: entry.note } : {}),
    };
    const existingLogs = target.vaccineLogs || [];
    const nextLogs = [
      ...existingLogs.filter((l) => l.day !== entry.day),
      cleanEntry,
    ].sort((a, z) => a.day - z.day);
    const nextCompleted = Array.from(new Set([...target.completedVaccines, entry.day])).sort(
      (a, z) => a - z
    );
    const updatedBatch: Batch = {
      ...target,
      completedVaccines: nextCompleted,
      notRecordedVaccines: (target.notRecordedVaccines || []).filter((d) => d !== entry.day),
      vaccineLogs: nextLogs,
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
    setVoiceToast(te ? 'టీకా నమోదు అయింది!' : 'Vaccine marked as done!');
    window.setTimeout(() => setVoiceToast(''), 2500);
  };

  const handleAnswerMareksHatchery = (batchId: string, givenAtHatchery: boolean) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const nextCompleted = givenAtHatchery
      ? Array.from(new Set([...target.completedVaccines, 1])).sort((a, z) => a - z)
      : target.completedVaccines;
    const existingLogs = target.vaccineLogs || [];
    const nextLogs: VaccineLogEntry[] = givenAtHatchery
      ? [
          ...existingLogs.filter((l) => l.day !== 1),
          {
            day: 1,
            date: target.startDate,
            vaccineName: te ? "మారెక్స్ (Marek's)" : "Marek's",
            doses: target.initialCount,
            note: te ? 'హ్యాచరీలో ఇచ్చారు' : 'Given at hatchery',
          },
        ].sort((a, z) => a.day - z.day)
      : existingLogs;
    const updatedBatch: Batch = {
      ...target,
      mareksAtHatchery: givenAtHatchery,
      completedVaccines: nextCompleted,
      notRecordedVaccines: givenAtHatchery
        ? (target.notRecordedVaccines || []).filter((d) => d !== 1)
        : target.notRecordedVaccines,
      vaccineLogs: nextLogs,
    };
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
  };

  const handleUpdateBatchSchedule = (
    batchId: string,
    schedule: VaccineScheduleItem[] | undefined
  ) => {
    if (!requireAuthForSave()) return;
    const target = storeRef.current.batches.find((b) => b.id === batchId);
    if (!target) return;
    const updatedBatch: Batch = { ...target };
    if (schedule && schedule.length > 0) {
      updatedBatch.customVaccineSchedule = [...schedule].sort((a, z) => a.day - z.day);
    } else {
      delete updatedBatch.customVaccineSchedule;
    }
    setStore((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, updatedBatch);
    }
    setVoiceToast(te ? 'టీకా షెడ్యూల్ అప్‌డేట్ అయింది!' : 'Vaccine schedule updated!');
    window.setTimeout(() => setVoiceToast(''), 2500);
  };

  const handleSaveVaccineStock = (item: VaccineStockItem) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => {
      const existing = prev.vaccineStock || [];
      const idx = existing.findIndex((s) => s.id === item.id);
      const next =
        idx >= 0
          ? existing.map((s) => (s.id === item.id ? item : s))
          : [item, ...existing];
      return { ...prev, vaccineStock: next };
    });
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'vaccineStock', item);
    }
  };

  const handleDeleteVaccineStock = (stockId: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      vaccineStock: (prev.vaccineStock || []).filter((s) => s.id !== stockId),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'vaccineStock', stockId);
    }
  };

  const handleSaveEggBreakdown = (dateISO: string, breakdown: EggBreakdown) => {
    if (!requireAuthForSave()) return;
    const clean: EggBreakdown = {
      naatu: Math.max(0, Math.round(breakdown.naatu || 0)),
      kadaknath: Math.max(0, Math.round(breakdown.kadaknath || 0)),
      other: Math.max(0, Math.round(breakdown.other || 0)),
    };
    const total = clean.naatu + clean.kadaknath + clean.other;
    const prev = storeRef.current;
    const next: NCareStore = {
      ...prev,
      eggRecords: { ...prev.eggRecords, [dateISO]: total },
      eggBreakdowns: { ...(prev.eggBreakdowns || {}), [dateISO]: clean },
      dailyTasks:
        dateISO === getTodayISO()
          ? { ...prev.dailyTasks, date: dateISO, eggsDone: total > 0 }
          : prev.dailyTasks,
    };
    setStore(next);
    persistAppState(next);
  };

  const handleSaveEggs = (dateISO: string, count: number, eggType?: EggTypeKey) => {
    if (!requireAuthForSave()) return;
    const prev = storeRef.current;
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

    const next: NCareStore = {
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
    setStore(next);
    persistAppState(next);
  };

  const handleAddIncubator = (record: IncubatorRecord) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      incubatorRecords: [record, ...(prev.incubatorRecords || [])],
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'incubatorRecords', record);
    }
  };

  const handleUpdateIncubatorHatched = (id: string, hatchedCount: number) => {
    if (!requireAuthForSave()) return;
    const target = (storeRef.current.incubatorRecords || []).find((r) => r.id === id);
    if (!target) return;
    const clamped = Math.min(target.eggsPlaced, Math.max(0, Math.round(hatchedCount)));
    const updated: IncubatorRecord = {
      ...target,
      hatchedCount: clamped,
      notHatchedCount: Math.max(0, target.eggsPlaced - clamped),
    };
    setStore((prev) => ({
      ...prev,
      incubatorRecords: (prev.incubatorRecords || []).map((r) => (r.id === id ? updated : r)),
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'incubatorRecords', updated);
    }
  };

  const handleDeleteIncubator = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      incubatorRecords: (prev.incubatorRecords || []).filter((r) => r.id !== id),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'incubatorRecords', id);
    }
  };

  const handleCreateBatchFromHatch = (rec: IncubatorRecord) => {
    if (!requireAuthForSave()) return;
    if (rec.hatchedCount <= 0) return;
    if (rec.createdBatchId) {
      setSelectedBatchId(rec.createdBatchId);
      navigate('batch-detail');
      return;
    }
    const breed: BreedKey =
      rec.eggType === 'kadaknath'
        ? 'kadaknath'
        : rec.eggType === 'other'
          ? 'other'
          : 'local';
    const hatchDate = addDaysISO(rec.startDate, 21);
    const newBatchId = `b-hatch-${Date.now()}`;
    const labelBreed =
      rec.eggType === 'kadaknath'
        ? te ? 'కడక్‌నాథ్' : 'Kadaknath'
        : rec.eggType === 'other'
          ? te ? 'ఇతర' : 'Other'
          : te ? 'నాటు కోడి' : 'Local Naatu';
    const newBatch: Batch = {
      id: newBatchId,
      name: `${labelBreed} ${te ? 'పిల్లలు' : 'Chicks'} (${rec.hatchedCount})`,
      breed,
      source: 'own',
      startDate: hatchDate > getTodayISO() ? getTodayISO() : hatchDate,
      initialCount: rec.hatchedCount,
      aliveCount: rec.hatchedCount,
      costPerChick: 0,
      expectedSaleDays: getExpectedSaleDays(breed),
      pricePerBird: 350,
      completedVaccines: [],
      deathLogs: [],
      weightLogs: [],
    };
    const updatedRec: IncubatorRecord = { ...rec, createdBatchId: newBatchId };
    setStore((prev) => ({
      ...prev,
      batches: [newBatch, ...prev.batches],
      incubatorRecords: (prev.incubatorRecords || []).map((r) =>
        r.id === rec.id ? updatedRec : r
      ),
    }));
    if (cloudUser) {
      void saveUserBatch(cloudUser.uid, newBatch);
      void saveUserSubDoc(cloudUser.uid, 'incubatorRecords', updatedRec);
    }
    setSelectedBatchId(newBatchId);
    setVaccineBatchId(newBatchId);
    setVoiceToast(te ? 'పొదిగిన పిల్లలతో బ్యాచ్ రూపొందించబడింది!' : 'Batch created from hatched chicks!');
    window.setTimeout(() => setVoiceToast(''), 3000);
    navigate('batch-detail');
  };

  const handleSaveEggBooking = (booking: EggBookingRecord) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      eggBookings: [booking, ...(prev.eggBookings || [])].slice(0, 25),
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'eggBookings', booking);
    }
    setVoiceToast(
      te ? 'WhatsApp బుకింగ్ సేవ్ అయింది!' : 'WhatsApp booking saved!'
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleDeleteEggBooking = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      eggBookings: (prev.eggBookings || []).filter((b) => b.id !== id),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'eggBookings', id);
    }
  };

  const handleChangeBookingWhatsApp = (phone: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({ ...prev, bookingWhatsAppNumber: phone }));
    if (cloudUser) {
      void saveUserProfile(cloudUser.uid, storeRef.current.farmerProfile, storeRef.current.settings, {
        bookingWhatsAppNumber: phone,
        isPremium: storeRef.current.isPremium,
      });
    }
  };

  const handleTogglePremium = (next: boolean) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({ ...prev, isPremium: next }));
    if (cloudUser) {
      void saveUserProfile(cloudUser.uid, storeRef.current.farmerProfile, storeRef.current.settings, {
        bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
        isPremium: next,
      });
    }
  };

  const handleAddShopOrder = (order: ShopOrderRecord) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      shopOrders: [order, ...(prev.shopOrders || [])],
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'shopOrders', order);
    }
  };

  const handleDeleteShopOrder = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      shopOrders: (prev.shopOrders || []).filter((o) => o.id !== id),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'shopOrders', id);
    }
  };

  const handlePlaceFeedOrder = (order: ShopOrderRecord) => {
    if (!requireAuthForSave()) return;
    handleAddShopOrder(order);
    const expenseEntry: MoneyEntry = {
      id: `money-feed-${Date.now()}`,
      date: order.date,
      type: 'expense',
      category: 'feed',
      amount: order.amount,
      note: `${te ? 'దాణా ఆర్డర్' : 'Feed Order'}: ${order.productName}`.slice(0, 280),
    };
    handleAddMoney(expenseEntry);
  };

  const handleSubmitMarketRate = (rate: Omit<MarketRateSubmission, 'id' | 'ownerUid'>) => {
    if (!isSignedInFarmer(cloudUser) || !cloudUser) {
      setAuthStage('login');
      return;
    }
    void submitMarketRate(rate, cloudUser)
      .then(() => {
        setVoiceToast(te ? 'నేటి మార్కెట్ ధర సేవ్ అయింది!' : "Today's local rate submitted!");
        window.setTimeout(() => setVoiceToast(''), 2500);
      })
      .catch(() => {
        setVoiceToast(te ? 'ధర సేవ్ కాలేదు.' : 'Could not submit rate.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
  };

  const handleRateSeller = (sellerUid: string, rating: number, comment: string) => {
    if (!isSignedInFarmer(cloudUser) || !cloudUser) {
      setAuthStage('login');
      return;
    }
    void submitSellerRating(sellerUid, rating, comment, cloudUser)
      .then(() => {
        setVoiceToast(te ? 'రేటింగ్ సేవ్ అయింది!' : 'Seller rating saved!');
        window.setTimeout(() => setVoiceToast(''), 2500);
      })
      .catch(() => {
        setVoiceToast(te ? 'రేటింగ్ సేవ్ కాలేదు.' : 'Could not save rating.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
  };

  const handleCreateConsultation = (record: ConsultationCase, initialMessage: ConsultationMessage) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      consultations: [record, ...(prev.consultations || [])],
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'consultations', record);
      void saveConsultationMessage(cloudUser.uid, record.id, initialMessage);
    }
    setVoiceToast(te ? 'డాక్టర్ కన్సల్టేషన్ బుక్ అయింది!' : 'Doctor consultation booked!');
    window.setTimeout(() => setVoiceToast(''), 2800);
  };

  const handleDeleteConsultation = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      consultations: (prev.consultations || []).filter((c) => c.id !== id),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'consultations', id);
    }
  };

  const handleSaveMarketAd = (ad: MarketAd) => {
    if (!requireAuthForSave()) return;
    const isEdit = Boolean(editingAdId);
    const prevCloudMatch = cloudAds.find((a) => a.id === ad.id);
    const canSync = isSignedInFarmer(cloudUser);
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

  const handleMarkAdSoldOnce = (adId: string) => {
    setStore((prev) => ({
      ...prev,
      marketAds: (prev.marketAds || []).map((a) =>
        a.id === adId ? { ...a, status: 'sold' } : a
      ),
    }));
  };

  const handleToggleAdSold = (adId: string) => {
    if (!requireAuthForSave()) return;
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

    if (isSignedInFarmer(cloudUser) && cloudUser && cloudMatch && cloudMatch.ownerUid === cloudUser.uid) {
      void toggleMarketAdSoldInCloud(adId, nextStatus).catch(() => {
        setVoiceToast(te ? 'లైవ్ అప్‌డేట్ కాలేదు.' : 'Live status update failed.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
      if (nextStatus === 'sold') {
        void broadcastAdSoldOutToChats(cloudUser.uid, adId).catch(() => {});
      }
    }
  };

  const handleDeleteMarketAd = (adId: string) => {
    if (!requireAuthForSave()) return;
    const cloudMatch = cloudAds.find((a) => a.id === adId);

    setStore((prev) => ({
      ...prev,
      marketAds: (prev.marketAds || []).filter((a) => a.id !== adId),
    }));

    if (isSignedInFarmer(cloudUser) && cloudUser && cloudMatch && cloudMatch.ownerUid === cloudUser.uid) {
      void deleteMarketAdFromCloud(adId).catch(() => {
        setVoiceToast(te ? 'లైవ్ డిలీట్ కాలేదు.' : 'Live delete failed.');
        window.setTimeout(() => setVoiceToast(''), 2500);
      });
    }

    setVoiceToast(te ? 'ప్రకటన తొలగించబడింది.' : 'Ad deleted.');
    window.setTimeout(() => setVoiceToast(''), 2500);
  };

  const handleAddMoney = (entry: MoneyEntry) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      moneyEntries: [entry, ...prev.moneyEntries],
    }));
    if (cloudUser) {
      void saveUserMoneyEntry(cloudUser.uid, entry);
    }
  };

  const handleDeleteMoney = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      moneyEntries: prev.moneyEntries.filter((e) => e.id !== id),
    }));
    if (cloudUser) {
      void deleteUserMoneyEntry(cloudUser.uid, id);
    }
  };

  const handleAddUdhar = (record: UdharRecord) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      udharRecords: [record, ...(prev.udharRecords || [])],
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'udharRecords', record);
    }
    setVoiceToast(te ? 'ఉధార్ రికార్డు సేవ్ అయింది!' : 'Udhar record saved!');
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleCollectUdhar = (id: string, amount: number, addToIncome: boolean) => {
    if (!requireAuthForSave()) return;
    const today = getTodayISO();
    const target = (storeRef.current.udharRecords || []).find((u) => u.id === id);
    if (!target) return;
    const remaining = Math.max(0, target.totalAmount - target.paidAmount);
    const safeAmt = Math.min(remaining, Math.max(0, Math.round(amount)));
    if (safeAmt <= 0) return;

    const updatedRec: UdharRecord = {
      ...target,
      paidAmount: target.paidAmount + safeAmt,
      payments: [
        ...(target.payments || []),
        { id: `pay-${Date.now()}`, date: today, amount: safeAmt },
      ],
    };

    const newMoneyEntry: MoneyEntry | null = addToIncome
      ? {
          id: `m-ud-${Date.now()}`,
          date: today,
          type: 'income' as const,
          category: 'other' as const,
          amount: safeAmt,
          note: te
            ? `ఉధార్ వసూలు: ${target.customerName}`
            : `Udhar received: ${target.customerName}`,
        }
      : null;

    setStore((prev) => ({
      ...prev,
      udharRecords: (prev.udharRecords || []).map((u) => (u.id === id ? updatedRec : u)),
      moneyEntries: newMoneyEntry ? [newMoneyEntry, ...prev.moneyEntries] : prev.moneyEntries,
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'udharRecords', updatedRec);
      if (newMoneyEntry) {
        void saveUserMoneyEntry(cloudUser.uid, newMoneyEntry);
      }
    }
    setVoiceToast(
      te
        ? `₹${safeAmt.toLocaleString('en-IN')} వసూలు సేవ్ అయింది!`
        : `₹${safeAmt.toLocaleString('en-IN')} collection saved!`
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleDeleteUdhar = (id: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      udharRecords: (prev.udharRecords || []).filter((u) => u.id !== id),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'udharRecords', id);
    }
  };

  const handleAddFeedStock = (
    kg: number,
    costRs: number,
    addExpense: boolean,
    note: string
  ) => {
    if (!requireAuthForSave()) return;
    const today = getTodayISO();
    const safeKg = Math.max(0.5, Number(kg) || 0);
    const prev = storeRef.current;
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
    const newExp: MoneyEntry | null =
      addExpense && costRs > 0
        ? {
            id: `m-fs-${Date.now()}`,
            date: today,
            type: 'expense' as const,
            category: 'feed' as const,
            amount: Math.round(costRs),
            note: note || (te ? `దాణా +${safeKg} kg` : `Feed +${safeKg} kg`),
          }
        : null;
    const next: NCareStore = {
      ...prev,
      feedStock: nextStock,
      moneyEntries: newExp ? [newExp, ...prev.moneyEntries] : prev.moneyEntries,
    };
    setStore(next);
    persistAppState(next);
    if (cloudUser && newExp) {
      void saveUserMoneyEntry(cloudUser.uid, newExp);
    }
    setVoiceToast(te ? `+${safeKg} kg దాణా స్టాక్ సేవ్ అయింది!` : `+${safeKg} kg feed added!`);
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleUseFeedStock = (kg: number, note: string) => {
    if (!requireAuthForSave()) return;
    const today = getTodayISO();
    const safeKg = Math.max(0.5, Number(kg) || 0);
    const prev = storeRef.current;
    const alive = prev.batches.reduce((s, b) => s + b.aliveCount, 0);
    const defaultDaily = Math.max(1, Number(((alive || 50) * 0.095).toFixed(1)));
    const cur = prev.feedStock;
    const nextKg = Math.max(0, Number(((cur?.currentKg || 0) - safeKg).toFixed(1)));
    const next: NCareStore = {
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
    setStore(next);
    persistAppState(next);
    setVoiceToast(te ? `-${safeKg} kg దాణా తగ్గించబడింది!` : `-${safeKg} kg feed deducted!`);
    window.setTimeout(() => setVoiceToast(''), 2400);
  };

  const handleUpdateFeedStockSettings = (dailyUseKg: number, lowStockAlertDays: number) => {
    if (!requireAuthForSave()) return;
    const today = getTodayISO();
    const prev = storeRef.current;
    const cur = prev.feedStock;
    const next: NCareStore = {
      ...prev,
      feedStock: {
        currentKg: cur?.currentKg || 0,
        dailyUseKg: Math.max(0.5, Number(dailyUseKg.toFixed(1))),
        lowStockAlertDays: Math.max(1, Math.round(lowStockAlertDays)),
        lastUpdatedDate: today,
        logs: cur?.logs || [],
      },
    };
    setStore(next);
    persistAppState(next);
  };

  const handleToggleSaveAd = (adId: string) => {
    if (!requireAuthForSave()) return;
    const prev = storeRef.current;
    const prevIds = prev.savedAdIds || [];
    const exists = prevIds.includes(adId);
    const next: NCareStore = {
      ...prev,
      savedAdIds: exists ? prevIds.filter((id) => id !== adId) : [adId, ...prevIds],
    };
    setStore(next);
    persistAppState(next);
    setVoiceToast(
      exists
        ? te ? 'సేవ్ చేసిన జాబితా నుండి తీసివేయబడింది' : 'Removed from Saved'
        : te ? 'ప్రకటన సేవ్ చేయబడింది ❤️' : 'Saved to Favorites ❤️'
    );
    window.setTimeout(() => setVoiceToast(''), 2000);
  };

  const handleReportAd = (adId: string) => {
    if (!requireAuthForSave()) return;
    const prev = storeRef.current;
    const current = prev.reportedAdIds || [];
    if (!current.includes(adId)) {
      const next: NCareStore = { ...prev, reportedAdIds: [...current, adId] };
      setStore(next);
      persistAppState(next);
    }
    setVoiceToast(
      te ? 'రిపోర్ట్ నమోదు అయింది. జాగ్రత్తగా వ్యవహరించండి.' : 'Report noted. Please trade safely.'
    );
    window.setTimeout(() => setVoiceToast(''), 2600);
  };

  const handleSaveScanToHistory = () => {
    if (!requireAuthForSave()) return;
    if (!pendingScan) return;
    const record: ScanHistoryRecord = {
      id: `scan-${Date.now()}`,
      date: pendingScan.date || getTodayISO(),
      scanType,
      ...(pendingScan.batchId ? { batchId: pendingScan.batchId } : {}),
      ...(pendingScan.batchName ? { batchName: pendingScan.batchName } : {}),
      ...(pendingScan.symptoms && pendingScan.symptoms.length > 0
        ? { symptoms: pendingScan.symptoms }
        : {}),
      ...(pendingScan.symptomNotes ? { symptomNotes: pendingScan.symptomNotes } : {}),
      photoDataUrl: pendingScan.photoDataUrl,
      result: pendingScan.result,
    };
    setStore((prev) => ({
      ...prev,
      scanHistory: [record, ...prev.scanHistory].slice(0, 30),
    }));
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'scanHistory', record);
    }
    setPendingScan((prev) => (prev ? { ...prev, alreadySaved: true } : null));
  };

  const handleUpdateSettings = (settings: NCareSettings) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({ ...prev, settings }));
    if (cloudUser) {
      void saveUserProfile(cloudUser.uid, storeRef.current.farmerProfile, settings, {
        bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
        isPremium: storeRef.current.isPremium,
      });
    }
  };

  const handleClearAll = () => {
    if (!requireAuthForSave()) return;
    const empty = createEmptyNCareStore(storeRef.current.settings.language);
    setStore({ ...empty, farmerProfile: storeRef.current.farmerProfile, settings: storeRef.current.settings });
    if (cloudUser) {
      persistAppState(empty);
    }
  };

  const handleSaveVaccineReminder = (reminder: VaccineReminder) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => {
      const existing = prev.vaccineReminders || [];
      const idx = existing.findIndex((r) => r.id === reminder.id);
      const next =
        idx >= 0
          ? existing.map((r) => (r.id === reminder.id ? reminder : r))
          : [reminder, ...existing];
      return { ...prev, vaccineReminders: next };
    });
    if (cloudUser) {
      void saveUserSubDoc(cloudUser.uid, 'vaccineReminders', reminder);
    }
  };

  const handleRemoveVaccineReminder = (reminderId: string) => {
    if (!requireAuthForSave()) return;
    setStore((prev) => ({
      ...prev,
      vaccineReminders: (prev.vaccineReminders || []).filter((r) => r.id !== reminderId),
    }));
    if (cloudUser) {
      void deleteUserSubDoc(cloudUser.uid, 'vaccineReminders', reminderId);
    }
  };

  // Monthly AI scan usage for Free tier limit (3 scans/month)
  const currentMonthPrefix = getTodayISO().slice(0, 7);
  const scansUsedThisMonth = store.scanHistory.filter((s) =>
    (s.date || '').startsWith(currentMonthPrefix)
  ).length;

  // Unified Alerts List for Notification Bell with "Overdue" Red Badge
  const dueAlerts = store.batches.flatMap((b) =>
    getEffectiveVaccineSchedule(b)
      .filter((v) => {
        const status = getVaccineItemStatus(b, v.day);
        return status === 'overdue' || status === 'due-today' || status === 'upcoming';
      })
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

  const overdueUdharAlerts = (store.udharRecords || []).filter(
    (u) => u.totalAmount - u.paidAmount > 0 && u.dueDate && daysDiffFromToday(u.dueDate) < 0
  );
  const mortalitySpikeAlerts = getAllMortalityAlerts(store.batches);
  const overdueEqCount = getOverdueEquipmentCount(store.equipmentItems || []);
  const hatchAlerts = getUrgentHomeHatchAlerts(store);
  const totalAliveBirds = store.batches.reduce((s, b) => s + b.aliveCount, 0);
  const feedAlertSummary = getFeedStockSummary(store.feedStock, totalAliveBirds);
  const hasLowFeedAlert =
    feedAlertSummary.isSet &&
    (feedAlertSummary.level === 'low' || feedAlertSummary.level === 'critical');

  const todayISO = getTodayISO();
  const yesterdayISO = addDaysISO(todayISO, -1);
  const missingEggTwoDays =
    store.batches.length > 0 &&
    Object.keys(store.eggRecords || {}).length > 0 &&
    !(store.eggRecords[todayISO] > 0) &&
    !(store.eggRecords[yesterdayISO] > 0);

  const unifiedAlerts: Array<{
    id: string;
    title: string;
    badge: string;
    isOverdue: boolean;
    onClick: () => void;
  }> = [
    ...dueAlerts.map((a, idx) => ({
      id: `vac-${a.batchId}-${idx}`,
      title: `${a.batchName} · ${a.vaccineName}${a.remindTime ? ` (${formatTime12h(a.remindTime)})` : ''}`,
      badge:
        a.diff < 0
          ? te ? 'ఆలస్యం' : 'Overdue'
          : a.diff === 0
            ? te ? 'ఈరోజు' : 'Today'
            : `${a.diff}d`,
      isOverdue: a.diff < 0,
      onClick: () => {
        setVaccineBatchId(a.batchId);
        navigate('vaccines');
      },
    })),
    ...overdueUdharAlerts.map((u) => ({
      id: `ud-${u.id}`,
      title: te
        ? `ఉధార్ గడువు: ${u.customerName} (₹${u.totalAmount - u.paidAmount})`
        : `Due overdue: ${u.customerName} (₹${u.totalAmount - u.paidAmount})`,
      badge: te ? 'ఆలస్యం' : 'Overdue',
      isOverdue: true,
      onClick: () => navigate('money'),
    })),
    ...mortalitySpikeAlerts.map((m) => ({
      id: `mort-${m.batchId}`,
      title: te
        ? `మరణాల హెచ్చరిక: ${m.batchName} — వెంటనే 1962 కు కాల్ చేయండి`
        : `Mortality alert: ${m.batchName} — Call 1962`,
      badge: te ? 'అత్యవసరం' : 'Overdue',
      isOverdue: true,
      onClick: () => navigate('mortality'),
    })),
    ...(overdueEqCount > 0
      ? [
          {
            id: 'eq-overdue',
            title: te
              ? `${overdueEqCount} ఫీడర్/డ్రింకర్ శుభ్రత ఆలస్యం`
              : `${overdueEqCount} feeder/drinker cleaning overdue`,
            badge: te ? 'ఆలస్యం' : 'Overdue',
            isOverdue: true,
            onClick: () => navigate('farm-care'),
          },
        ]
      : []),
    ...(missingEggTwoDays
      ? [
          {
            id: 'egg-missing',
            title: te ? 'ఈరోజు గుడ్ల ఎంట్రీ చేయలేదు (2 రోజులు)' : 'No egg entry for 2 consecutive days',
            badge: te ? 'రిమైండర్' : 'Due',
            isOverdue: true,
            onClick: () => navigate('eggs'),
          },
        ]
      : []),
    ...(hasLowFeedAlert
      ? [
          {
            id: 'feed-low',
            title: te
              ? `దాణా తక్కువ: ${feedAlertSummary.currentKg.toFixed(1)} kg`
              : `Low feed stock: ${feedAlertSummary.currentKg.toFixed(1)} kg`,
            badge: te ? 'దాణా' : 'Low',
            isOverdue: feedAlertSummary.level === 'critical',
            onClick: () => navigate('feed'),
          },
        ]
      : []),
    ...hatchAlerts.map((h) => ({
      id: `hatch-${h.id}`,
      title: te ? h.titleTe : h.titleEn,
      badge: te ? h.badgeTe : h.badgeEn,
      isOverdue: false,
      onClick: () => navigate(h.targetScreen),
    })),
    ...phReminderAlerts.map((r) => ({
      id: `phrem-${r.id}`,
      title: te && r.titleTe ? r.titleTe : r.titleEn,
      badge:
        r.diff < 0
          ? te ? 'ఆలస్యం' : 'Overdue'
          : te ? 'ఈరోజు' : 'Today',
      isOverdue: r.diff < 0,
      onClick: () => {
        setSelectedHealthModuleId('health-reminders');
        navigate('poultry-health-module');
      },
    })),
  ];

  const overdueTotalCount = unifiedAlerts.filter((a) => a.isOverdue).length;

  const activeBatch =
    store.batches.find((b) => b.id === selectedBatchId) || store.batches[0];

  const isHomeActive =
    screen === 'home' ||
    screen === 'feed' ||
    screen === 'settings' ||
    screen === 'farm-care' ||
    screen === 'poultry-health' ||
    screen === 'poultry-health-module' ||
    screen === 'reminder-settings' ||
    screen === 'farm-guide' ||
    screen === 'admin-approval';
  const isBatchActive =
    screen === 'batches' ||
    screen === 'batch-detail' ||
    screen === 'eggs' ||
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
    screen === 'my-deal-receipts' ||
    screen === 'my-chats' ||
    screen === 'listing-chat' ||
    screen === 'ad-post' ||
    screen === 'owner-sell' ||
    screen === 'admin-approval';
  const hasCustomHeader =
    screen === 'home' ||
    screen === 'settings' ||
    isMarketFlow ||
    screen === 'community-chat' ||
    screen === 'upgrade-plan';
  const isMarketActive =
    (isMarketFlow && screen !== 'admin-approval') ||
    screen === 'plans-shop' ||
    screen === 'partner-detail' ||
    screen === 'partner-register' ||
    screen === 'my-partner-profile';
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
      <div className="relative mx-auto min-h-screen w-full max-w-[430px] bg-[#FFFBF0] shadow-[0_10px_40px_rgba(20,83,45,0.18)] sm:min-h-[calc(100vh-2rem)] sm:overflow-x-clip sm:rounded-[30px] sm:border sm:border-[#DDD5BC]">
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
        {/* Login (Mobile Number OTP & Guest) */}
        {authStage === 'login' ? (
          <SplashLoginScreen
            mode="login"
            language={language}
            initialProfile={store.farmerProfile}
            onToggleLanguage={toggleLanguage}
            onSetLanguage={setLanguage}
            onSplashDone={handleSplashDone}
            onComplete={handleLoginCompleteWithGuestClear}
            onSkip={handleGuestContinue}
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
                  <span className="text-[#0B4D2E]">Kodi</span>
                  <span className="text-[#F97316]">Mitra</span>
                </p>
                <p className="truncate text-[9.5px] font-bold text-[#14532D]">
                  {t(language, 'appSubtitle')}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowVoice(true)}
                aria-label={t(language, 'voiceHelper')}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-xs"
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[30px] rounded-lg border border-[#14532D]/20 bg-white px-2 text-[10.5px] font-extrabold text-[#14532D]"
              >
                {te ? 'EN' : 'తెలుగు'}
              </button>
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D]"
              >
                <Bell className="h-4 w-4" />
                {unifiedAlerts.length > 0 && (
                  <span
                    className={`absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[8.5px] font-extrabold text-white shadow-xs ${
                      overdueTotalCount > 0 ? 'bg-[#DC2626]' : 'bg-[#FF7A00]'
                    }`}
                  >
                    {unifiedAlerts.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {showAlerts && (
            <div className="mt-2 max-h-[60vh] overflow-y-auto rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#14532D]">
                  {te ? 'అన్ని అలర్ట్‌లు & రిమైండర్లు' : 'All Farm Alerts'}
                </p>
                {overdueTotalCount > 0 && (
                  <span className="rounded-md bg-[#DC2626] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                    {te ? `ఆలస్యం (${overdueTotalCount})` : `Overdue (${overdueTotalCount})`}
                  </span>
                )}
              </div>
              {unifiedAlerts.length === 0 ? (
                <p className="mt-1.5 text-xs text-[#4B5C50]">
                  {te ? 'ప్రస్తుతం పెండింగ్ అలర్ట్‌లు లేవు 🎉' : 'No pending alerts right now 🎉'}
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {unifiedAlerts.slice(0, 12).map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAlerts(false);
                          a.onClick();
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs ${
                          a.isOverdue
                            ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                            : 'border-[#EAE0C8] bg-[#FFF8E1]'
                        }`}
                      >
                        <span className="min-w-0 truncate font-bold text-[#1A1F1C]">
                          {a.title}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                            a.isOverdue
                              ? 'bg-[#DC2626] text-white'
                              : 'bg-[#FFEDD5] text-[#C2410C]'
                          }`}
                        >
                          {a.badge}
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

        {screen === 'home' && showAlerts && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-20 backdrop-blur-[2px]"
            onClick={() => setShowAlerts(false)}
          >
            <div
              className="w-full max-w-[404px] max-h-[70vh] overflow-y-auto rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0B4D2E]">
                  {te ? 'అన్ని అలర్ట్‌లు & రిమైండర్లు' : 'All Farm Alerts'}
                </p>
                <div className="flex items-center gap-1.5">
                  {overdueTotalCount > 0 && (
                    <span className="rounded-md bg-[#F97316] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                      {te ? `ఆలస్యం (${overdueTotalCount})` : `Overdue (${overdueTotalCount})`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAlerts(false)}
                    className="rounded-lg bg-[#FFFDF0] px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E] border border-[#EAE0C8]"
                  >
                    {te ? 'మూయి' : 'Close'}
                  </button>
                </div>
              </div>
              {unifiedAlerts.length === 0 ? (
                <p className="mt-2 text-xs text-[#4B5C50]">
                  {te ? 'ప్రస్తుతం పెండింగ్ అలర్ట్‌లు లేవు' : 'No pending alerts right now'}
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {unifiedAlerts.slice(0, 12).map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAlerts(false);
                          a.onClick();
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs ${
                          a.isOverdue
                            ? 'border-[#FDBA74] bg-[#FFF7ED]'
                            : 'border-[#EAE0C8] bg-[#FFFDF0]'
                        }`}
                      >
                        <span className="min-w-0 truncate font-bold text-[#1A1F1C]">
                          {a.title}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                            a.isOverdue
                              ? 'bg-[#F97316] text-white'
                              : 'bg-[#FFEDD5] text-[#C2410C]'
                          }`}
                        >
                          {a.badge}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {!farmerSignedIn && (
          <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#F97316]/40 bg-[#FFF7ED] px-3 py-2 text-[11px] font-bold text-[#9A3412]">
            <span className="min-w-0 leading-snug">
              {te
                ? 'డేటా సేవ్ చేయడానికి ఫోన్ OTP తో లాగిన్ చేయండి.'
                : 'Login with Phone OTP to save your farm data.'}
            </span>
            <button
              type="button"
              onClick={handleCloudSignIn}
              className="shrink-0 rounded-lg bg-[#F97316] px-2.5 py-1 text-[10.5px] font-extrabold text-white"
            >
              {te ? 'లాగిన్' : 'Login'}
            </button>
          </div>
        )}

        {/* Scrollable Screen Body */}
        <main className={hasCustomHeader ? '' : 'px-3.5 pb-24 pt-3'}>
          {!hasCustomHeader && (
            <>
              <OfflineBanner message={t(language, 'offlineSaved')} />

              <div className="mb-2 empty:hidden">
                <PWAInstallButton
                  installLabel={te ? 'KodiMitra ఇన్‌స్టాల్' : 'Install KodiMitra'}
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
              marketAds={marketAds}
              alertsCount={unifiedAlerts.length}
              overdueAlertsCount={overdueTotalCount}
              onNavigate={navigate}
              onOpenMarket={(opts) => {
                setMarketInitQuery(opts?.query ?? '');
                setMarketInitGroup(opts?.group ?? 'all');
                setMarketInitOpenFilters(Boolean(opts?.openFilters));
                setMarketInitTab(opts?.tab ?? 'sell');
                setMarketLaunchKey((k) => k + 1);
                navigate('market');
              }}
              onSelectAd={(id) => {
                setSelectedAdId(id);
                setAdDetailBackScreen('market');
                navigate('ad-detail');
              }}
              onOpenAdPost={() => {
                setEditingAdId(null);
                navigate('ad-post');
              }}
              onOpenHealthModule={(modId) => {
                setSelectedHealthModuleId(modId);
                navigate('poultry-health-module');
              }}
              onOpenPartnerCategory={(cat) => {
                setPartnerInitCategory(cat);
                setPartnerLaunchKey((k) => k + 1);
                navigate('plans-shop');
              }}
              onToggleAlerts={() => setShowAlerts((prev) => !prev)}
              onToggleLanguage={toggleLanguage}
              onUpdateLocation={(loc) => {
                handleUpdateSettings({
                  ...storeRef.current.settings,
                  farmLocation: loc,
                });
                if (storeRef.current.farmerProfile) {
                  handleUpdateProfile({
                    ...storeRef.current.farmerProfile,
                    village: loc,
                  });
                }
              }}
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
              feedPricePerKg={store.settings.feedPricePerKg}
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
              batches={store.batches}
              consultations={store.consultations || []}
              currentUid={cloudUser?.uid}
              farmerName={store.farmerProfile?.name || 'Farmer'}
              farmerMobile={store.farmerProfile?.mobile || ''}
              farmerArea={store.farmerProfile?.village || ''}
              onRequireLogin={handleCloudSignIn}
              onCreateConsultation={handleCreateConsultation}
              onDeleteConsultation={handleDeleteConsultation}
              onBack={() => navigate('home')}
            />
          )}

          {screen === 'plans-shop' && (
            <PlansAndShopScreen
              key={partnerLaunchKey}
              language={language}
              shopOrders={store.shopOrders || []}
              initialPartnerCategory={partnerInitCategory}
              onBack={() => navigate('home')}
              onAddShopOrder={handleAddShopOrder}
              onDeleteShopOrder={handleDeleteShopOrder}
              onOpenPartnerRegister={() => {
                setEditingPartner(null);
                setPartnerRegisterBackScreen('plans-shop');
                navigate('partner-register');
              }}
              onSelectPartner={(partner, distanceKm) => {
                setSelectedPartner({ partner, distanceKm });
                navigate('partner-detail');
              }}
              onOpenMyPartnerProfile={() => {
                setMyPartnerBackScreen('plans-shop');
                navigate('my-partner-profile');
              }}
            />
          )}

          {screen === 'partner-register' && (
            <PartnerRegisterScreen
              language={language}
              cloudUser={cloudUser}
              defaultMobile={store.farmerProfile?.mobile || ''}
              defaultName={store.farmerProfile?.name || ''}
              editingPartner={editingPartner}
              onBack={() => {
                setEditingPartner(null);
                navigate(partnerRegisterBackScreen);
              }}
              onOpenLogin={() => setAuthStage('login')}
              onSuccessDone={() => {
                setEditingPartner(null);
                navigate('plans-shop');
              }}
            />
          )}

          {screen === 'partner-detail' && selectedPartner && (
            <PartnerDetailsScreen
              partner={selectedPartner.partner}
              distanceKm={selectedPartner.distanceKm}
              language={language}
              onBack={() => navigate('plans-shop')}
            />
          )}

          {screen === 'my-partner-profile' && (
            <MyPartnerProfileScreen
              language={language}
              cloudUser={cloudUser}
              onBack={() => navigate(myPartnerBackScreen)}
              onOpenLogin={() => setAuthStage('login')}
              onRegisterNew={() => {
                setEditingPartner(null);
                setPartnerRegisterBackScreen('my-partner-profile');
                navigate('partner-register');
              }}
              onEditPartner={(partner) => {
                setEditingPartner(partner);
                setPartnerRegisterBackScreen('my-partner-profile');
                navigate('partner-register');
              }}
            />
          )}

          {screen === 'upgrade-plan' && (
            <UpgradePlanScreen
              language={language}
              farmerProfile={store.farmerProfile}
              userId={cloudUser?.uid}
              isGuest={!farmerSignedIn}
              onRequireLogin={() => {
                setVoiceToast(
                  te
                    ? 'చెల్లింపు చేయడానికి దయచేసి లాగిన్ చేయండి.'
                    : 'Please login to continue payment.'
                );
                window.setTimeout(() => setVoiceToast(''), 3200);
                setAuthStage('login');
              }}
              onPlanActivated={() => {
                setStore((prev) => ({ ...prev, isPremium: true }));
                const uid = auth.currentUser?.uid || cloudUser?.uid;
                if (uid) {
                  void saveUserProfile(
                    uid,
                    storeRef.current.farmerProfile,
                    storeRef.current.settings,
                    {
                      bookingWhatsAppNumber: storeRef.current.bookingWhatsAppNumber,
                      isPremium: true,
                    }
                  );
                }
              }}
              onBack={() => navigate(upgradeBackScreen)}
            />
          )}

          {screen === 'farm-care' && (
            <FarmCareScreen
              language={language}
              batches={store.batches}
              equipmentItems={store.equipmentItems || []}
              biosecurityChecklist={store.biosecurityChecklist}
              predatorLogs={store.predatorLogs || []}
              onBack={() => navigate('home')}
              onSaveEquipment={handleSaveEquipment}
              onSaveBiosecurity={handleSaveBiosecurity}
              onSavePredatorLogs={handleSavePredatorLogs}
            />
          )}

          {screen === 'vaccines' && (
            <VaccinationScreen
              batches={store.batches}
              initialBatchId={vaccineBatchId}
              language={language}
              farmerProfile={store.farmerProfile}
              reminders={store.vaccineReminders || []}
              vaccineStock={store.vaccineStock || []}
              onSaveReminder={handleSaveVaccineReminder}
              onRemoveReminder={handleRemoveVaccineReminder}
              onToggleVaccine={handleToggleVaccine}
              onMarkVaccineDone={handleMarkVaccineDone}
              onAnswerMareksHatchery={handleAnswerMareksHatchery}
              onUpdateBatchSchedule={handleUpdateBatchSchedule}
              onSaveVaccineStock={handleSaveVaccineStock}
              onDeleteVaccineStock={handleDeleteVaccineStock}
            />
          )}

          {screen === 'feed' && (
            <NCareFeedCalculator
              batches={store.batches}
              defaultBirds={totalAliveBirds}
              defaultPricePerKg={store.settings.feedPricePerKg}
              feedStock={store.feedStock}
              shopOrders={store.shopOrders || []}
              language={language}
              onAddStock={handleAddFeedStock}
              onUseStock={handleUseFeedStock}
              onUpdateStockSettings={handleUpdateFeedStockSettings}
              onPlaceFeedOrder={handlePlaceFeedOrder}
              onDeleteShopOrder={handleDeleteShopOrder}
            />
          )}

          {screen === 'ai-doctor' && (
            <AIDoctorHome
              language={language}
              batches={store.batches}
              history={store.scanHistory}
              onStartScan={(type) => {
                setScanType(type);
                navigate('ai-scan-camera');
              }}
              onOpenOfflineCheck={() => navigate('offline-check')}
              onOpenVetLocator={() => navigate('vet-locator')}
              onOpenHistoryItem={(item) => {
                setScanType(item.scanType);
                setPendingScan({
                  photoDataUrl: item.photoDataUrl,
                  result: item.result,
                  alreadySaved: true,
                  date: item.date,
                  batchId: item.batchId,
                  batchName: item.batchName,
                  symptoms: item.symptoms,
                  symptomNotes: item.symptomNotes,
                });
                navigate('ai-scan-result');
              }}
              onDeleteHistoryItem={(id) => {
                setStore((prev) => ({
                  ...prev,
                  scanHistory: prev.scanHistory.filter((item) => item.id !== id),
                }));
                if (cloudUser) {
                  void deleteUserSubDoc(cloudUser.uid, 'scanHistory', id);
                }
              }}
            />
          )}

          {screen === 'ai-scan-camera' && (
            <AIScanCameraScreen
              scanType={scanType}
              batches={store.batches}
              defaultBatchId={selectedBatchId}
              isPremium={Boolean(store.isPremium)}
              scansUsedThisMonth={scansUsedThisMonth}
              language={language}
              onBack={() => navigate('ai-doctor')}
              onOfflineCheck={() => navigate('offline-check')}
              onOpenPlans={() => navigate('upgrade-plan')}
              onScanComplete={(photoDataUrl, result, meta) => {
                const scanDate = getTodayISO();
                const autoRecord: ScanHistoryRecord = {
                  id: `scan-${Date.now()}`,
                  date: scanDate,
                  scanType,
                  ...(meta.batchId ? { batchId: meta.batchId } : {}),
                  ...(meta.batchName ? { batchName: meta.batchName } : {}),
                  ...(meta.symptoms && meta.symptoms.length > 0
                    ? { symptoms: meta.symptoms }
                    : {}),
                  ...(meta.symptomNotes ? { symptomNotes: meta.symptomNotes } : {}),
                  photoDataUrl,
                  result,
                };
                setStore((prev) => ({
                  ...prev,
                  scanHistory: [autoRecord, ...prev.scanHistory].slice(0, 30),
                }));
                if (cloudUser) {
                  void saveUserSubDoc(cloudUser.uid, 'scanHistory', autoRecord);
                }
                setPendingScan({
                  photoDataUrl,
                  result,
                  alreadySaved: true,
                  date: scanDate,
                  batchId: meta.batchId,
                  batchName: meta.batchName,
                  symptoms: meta.symptoms,
                  symptomNotes: meta.symptomNotes,
                });
                navigate('ai-scan-result');
              }}
            />
          )}

          {screen === 'ai-scan-result' && pendingScan && (
            <AIScanResultScreen
              photoDataUrl={pendingScan.photoDataUrl}
              result={pendingScan.result}
              scanType={scanType}
              batchName={pendingScan.batchName}
              scanDate={pendingScan.date}
              symptoms={pendingScan.symptoms}
              symptomNotes={pendingScan.symptomNotes}
              alreadySaved={pendingScan.alreadySaved}
              language={language}
              onSave={handleSaveScanToHistory}
              onScanAgain={() => navigate('ai-scan-camera')}
              onOpenVetLocator={() => navigate('vet-locator')}
            />
          )}

          {screen === 'offline-check' && (
            <OfflineDiseaseCheckScreen
              language={language}
              onBack={() => navigate('ai-doctor')}
              onOpenVetLocator={() => navigate('vet-locator')}
            />
          )}

          {screen === 'eggs' && (
            <EggRecordScreen
              eggRecords={store.eggRecords}
              eggBreakdowns={store.eggBreakdowns || {}}
              incubatorRecords={store.incubatorRecords || []}
              eggPriceEach={store.settings.eggPriceEach}
              layingHensCount={store.settings.layingHensCount || 0}
              language={language}
              farmerProfile={store.farmerProfile}
              eggBookings={store.eggBookings || []}
              bookingWhatsAppNumber={store.bookingWhatsAppNumber || ''}
              onSaveEggBreakdown={handleSaveEggBreakdown}
              onChangeLayingHens={(count) =>
                handleUpdateSettings({
                  ...storeRef.current.settings,
                  layingHensCount: count,
                })
              }
              onAddIncubator={handleAddIncubator}
              onUpdateIncubatorHatched={handleUpdateIncubatorHatched}
              onDeleteIncubator={handleDeleteIncubator}
              onCreateBatchFromHatch={handleCreateBatchFromHatch}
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
              key={marketLaunchKey}
              ads={marketAds}
              savedAdIds={store.savedAdIds || []}
              initialQuery={marketInitQuery}
              initialGroup={marketInitGroup}
              initialOpenFilters={marketInitOpenFilters}
              initialTab={marketInitTab}
              language={language}
              cloudSignedIn={farmerSignedIn}
              cloudAdsCount={cloudAds.length}
              cloudSigningIn={false}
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
              marketRates={marketRates}
              sellerRatings={sellerRatings}
              verifiedSellersMap={verifiedSellersMap}
              unreadChatsCount={unreadChatsCount}
              onOpenMyChats={() => navigate('my-chats')}
              onSubmitMarketRate={handleSubmitMarketRate}
            />
          )}

          {screen === 'ad-detail' && activeAd && (
            <AdDetailsScreen
              ad={activeAd}
              isSaved={(store.savedAdIds || []).includes(activeAd.id)}
              isReported={(store.reportedAdIds || []).includes(activeAd.id)}
              language={language}
              currentUid={cloudUser?.uid}
              cloudSignedIn={farmerSignedIn}
              farmerProfile={store.farmerProfile}
              sellerRatings={sellerRatings}
              verifiedSeller={
                activeAd.ownerUid ? verifiedSellersMap[activeAd.ownerUid] || null : null
              }
              onOpenLogin={handleCloudSignIn}
              onOpenChat={(ad) => {
                void handleOpenListingChat(ad);
              }}
              onRateSeller={handleRateSeller}
              onToggleSave={() => handleToggleSaveAd(activeAd.id)}
              onToggleSold={handleToggleAdSold}
              onReport={() => handleReportAd(activeAd.id)}
              onBack={() => navigate(adDetailBackScreen)}
            />
          )}

          {screen === 'my-ads' && (
            <MyAdsScreen
              ads={marketAds}
              uid={cloudUser?.uid}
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
              onMarkAdSold={handleMarkAdSoldOnce}
              onOpenDealReceipts={() => navigate('my-deal-receipts')}
              onDeleteAd={handleDeleteMarketAd}
            />
          )}

          {screen === 'my-deal-receipts' && (
            <MyDealReceiptsScreen
              uid={cloudUser?.uid}
              language={language}
              onBack={() => navigate('settings')}
              onOpenLogin={handleCloudSignIn}
              onAdMarkedSold={handleMarkAdSoldOnce}
            />
          )}

          {screen === 'my-chats' && (
            <MyChatsScreen
              uid={cloudUser?.uid}
              language={language}
              onBack={() => navigate('market')}
              onOpenLogin={handleCloudSignIn}
              onOpenChat={(thread) => {
                setActiveChatThread(thread);
                setActiveChatId(thread.id);
                setChatBackScreen('my-chats');
                navigate('listing-chat');
              }}
            />
          )}

          {screen === 'listing-chat' && cloudUser && activeChatId && (
            <ListingChatScreen
              chatId={activeChatId}
              initialThread={activeChatThread}
              adForReceipt={
                activeChatThread
                  ? marketAds.find((a) => a.id === activeChatThread.adId) || null
                  : null
              }
              currentUid={cloudUser.uid}
              farmerProfile={store.farmerProfile}
              language={language}
              onBack={() => navigate(chatBackScreen)}
            />
          )}

          {screen === 'ad-post' && (
            <AdPostScreen
              language={language}
              editingAd={editingAd}
              farmerProfile={store.farmerProfile}
              isCloudSignedIn={farmerSignedIn}
              onOpenLogin={handleCloudSignIn}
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

          {screen === 'admin-approval' && (isVerifiedAdmin || adminGateAllowed) && (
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
              onOpenLogin={() => setAuthStage('login')}
            />
          )}

          {screen === 'poultry-health' && (
            <PoultryHealthModulesScreen
              language={language}
              onBack={() => navigate('home')}
              onSelectModule={(moduleId) => {
                setSelectedHealthModuleId(moduleId);
                navigate('poultry-health-module');
              }}
            />
          )}

          {screen === 'poultry-health-module' && (
            <PoultryHealthModuleDetailScreen
              language={language}
              moduleId={selectedHealthModuleId}
              batches={store.batches}
              currentUid={cloudUser?.uid}
              farmerName={store.farmerProfile?.name || 'Farmer'}
              farmerMobile={store.farmerProfile?.mobile || ''}
              farmerArea={store.farmerProfile?.village || ''}
              onRequireLogin={handleCloudSignIn}
              onBack={() => navigate('poultry-health')}
              onOpenMortality={() => navigate('mortality')}
              onOpenVaccination={() => navigate('vaccines')}
              onOpenModule={(nextModId) => {
                setSelectedHealthModuleId(nextModId);
                navigate('poultry-health-module');
              }}
              onOpenScanner={() => navigate('ai-doctor')}
              onOpenReminderSettings={() => {
                setReminderSettingsBackScreen('poultry-health-module');
                navigate('reminder-settings');
              }}
            />
          )}

          {screen === 'reminder-settings' && (
            <ReminderSettingsScreen
              language={language}
              onBack={() => navigate(reminderSettingsBackScreen)}
            />
          )}

          {screen === 'farm-guide' && (
            <FarmCompleteGuideScreen
              language={language}
              onBack={() => navigate('home')}
              onOpenReminders={() => {
                setSelectedHealthModuleId('health-reminders');
                navigate('poultry-health-module');
              }}
              onOpenHealth={() => navigate('poultry-health')}
              onOpenRecords={() => navigate('batches')}
              onOpenMarket={() => navigate('market')}
            />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              store={store}
              settings={store.settings}
              farmerProfile={store.farmerProfile}
              userId={cloudUser?.uid}
              isAdmin={isVerifiedAdmin}
              onOpenAdminGate={() => {
                setAdminGateAllowed(true);
                navigate('admin-approval');
              }}
              onChangeSettings={handleUpdateSettings}
              onUpdateProfile={handleUpdateProfile}
              onRestoreStore={(next) => {
                setStore(next);
                persistAppState(next);
                setVoiceToast(te ? 'బ్యాకప్ రీస్టోర్ అయింది!' : 'Backup restored!');
                window.setTimeout(() => setVoiceToast(''), 2800);
              }}
              onNavigate={(nextScreen) => {
                if (nextScreen === 'admin-approval' && !isVerifiedAdmin && !adminGateAllowed) {
                  return;
                }
                if (nextScreen === 'my-partner-profile') {
                  setMyPartnerBackScreen('settings');
                }
                if (nextScreen === 'reminder-settings') {
                  setReminderSettingsBackScreen('settings');
                }
                navigate(nextScreen);
              }}
              onClearAll={handleClearAll}
              onDeleteAccount={() => void handleDeleteAccount()}
              onOpenLogin={() => setAuthStage('login')}
              onReplaySplash={() => {
                setSplashDone(false);
                setAuthStage('splash');
              }}
              onLogout={() => setShowLogoutConfirm(true)}
            />
          )}
        </main>

        {/* Unified 5-Tab Bottom Navigation (hidden on Upgrade Plan screen where Upgrade Now is fixed) */}
        {screen !== 'upgrade-plan' && (
        <nav
          aria-label="Bottom Navigation"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EAE0C8] bg-white pb-safe shadow-[0_-4px_18px_rgba(20,83,45,0.08)] sm:sticky sm:bottom-0 sm:left-0 sm:translate-x-0"
        >
          <div className="grid h-[64px] grid-cols-5 items-center px-1">
            <button
              type="button"
              onClick={() => navigate('home')}
              aria-current={isHomeActive ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                isHomeActive ? 'text-[#0B4D2E]' : 'text-[#64746B]'
              }`}
            >
              <Home
                className={`h-[22px] w-[22px] transition-transform ${
                  isHomeActive ? 'scale-105 text-[#0B4D2E]' : 'text-[#64746B]'
                }`}
                strokeWidth={isHomeActive ? 2.5 : 2}
              />
              <span className={`whitespace-nowrap text-[10px] leading-tight ${isHomeActive ? 'font-extrabold' : 'font-bold'}`}>
                {t(language, 'navHome')}
              </span>
              {isHomeActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#0B4D2E]" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('batches')}
              aria-current={isBatchActive ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                isBatchActive ? 'text-[#0B4D2E]' : 'text-[#64746B]'
              }`}
            >
              <Layers
                className={`h-[22px] w-[22px] transition-transform ${
                  isBatchActive ? 'scale-105 text-[#0B4D2E]' : 'text-[#64746B]'
                }`}
                strokeWidth={isBatchActive ? 2.5 : 2}
              />
              <span className={`whitespace-nowrap text-[10px] leading-tight ${isBatchActive ? 'font-extrabold' : 'font-bold'}`}>
                {t(language, 'navBatch')}
              </span>
              {isBatchActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#0B4D2E]" />}
            </button>

            {/* Elevated Orange Center AI Doctor Button with Stethoscope icon */}
            <button
              type="button"
              onClick={() => navigate('ai-doctor')}
              aria-current={isAIActive ? 'page' : undefined}
              className="flex h-full flex-col items-center justify-center"
            >
              <div
                className={`-mt-5 flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white shadow-[0_5px_14px_rgba(249,115,22,0.4)] ring-2 transition-transform active:scale-95 ${
                  isAIActive
                    ? 'bg-[#0B4D2E] text-white ring-[#F97316]'
                    : 'bg-[#F97316] text-white ring-[#0B4D2E]/20'
                }`}
              >
                <Stethoscope className="h-6 w-6" strokeWidth={2.4} />
              </div>
              <span className={`mt-0.5 whitespace-nowrap text-[10px] leading-tight font-extrabold ${isAIActive ? 'text-[#F97316]' : 'text-[#0B4D2E]'}`}>
                {t(language, 'navAiDoctor')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('market')}
              aria-current={isMarketActive ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                isMarketActive ? 'text-[#0B4D2E]' : 'text-[#64746B]'
              }`}
            >
              <Store
                className={`h-[22px] w-[22px] transition-transform ${
                  isMarketActive ? 'scale-105 text-[#0B4D2E]' : 'text-[#64746B]'
                }`}
                strokeWidth={isMarketActive ? 2.5 : 2}
              />
              <span className={`whitespace-nowrap text-[10px] leading-tight ${isMarketActive ? 'font-extrabold' : 'font-bold'}`}>
                {t(language, 'navMarket')}
              </span>
              {isMarketActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#0B4D2E]" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('money')}
              aria-current={isMoneyActive ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                isMoneyActive ? 'text-[#0B4D2E]' : 'text-[#64746B]'
              }`}
            >
              <Wallet
                className={`h-[22px] w-[22px] transition-transform ${
                  isMoneyActive ? 'scale-105 text-[#0B4D2E]' : 'text-[#64746B]'
                }`}
                strokeWidth={isMoneyActive ? 2.5 : 2}
              />
              <span className={`whitespace-nowrap text-[10px] leading-tight ${isMoneyActive ? 'font-extrabold' : 'font-bold'}`}>
                {t(language, 'navMoney')}
              </span>
              {isMoneyActive && <span className="absolute bottom-0.5 h-[2.5px] w-7 rounded-full bg-[#0B4D2E]" />}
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

        {/* Active Voice/Text Reminder Alert Banner */}
        {activeReminderAlert && (
          <div className="fixed left-1/2 top-3 z-50 w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 rounded-[20px] border-2 border-[#F97316] bg-white p-3.5 shadow-[0_10px_28px_rgba(11,77,46,0.24)]">
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316]">
                <Volume2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-extrabold text-[#C2410C]">
                  {activeReminderAlert.quietHoursActive
                    ? te
                      ? 'నిశ్శబ్ద సమయం - టెక్స్ట్ రిమైండర్'
                      : 'Quiet Hours - Text Reminder'
                    : te
                      ? 'కోడిమిత్ర వాయిస్ రిమైండర్'
                      : 'KodiMitra Reminder'}
                </p>
                <p className="truncate text-[14.5px] font-extrabold text-[#0B4D2E]">
                  {te
                    ? activeReminderAlert.reminder.titleTe ||
                      getTypeVoiceLabel(activeReminderAlert.reminder.type, true)
                    : activeReminderAlert.reminder.titleEn ||
                      getTypeVoiceLabel(activeReminderAlert.reminder.type, false)}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissActiveAlertBanner}
                aria-label={te ? 'మూసివేయి' : 'Dismiss'}
                className="rounded-lg bg-[#FFFDF0] px-2 py-1 text-[11px] font-extrabold text-[#4B5C50]"
              >
                {te ? 'మూయి' : 'Close'}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => snoozeReminder30MinGlobal(activeReminderAlert.reminder.id)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#F97316]/45 bg-[#FFF7ED] text-xs font-extrabold text-[#C2410C] active:scale-[0.98]"
              >
                <Clock className="h-4 w-4" />
                <span>{te ? '30 నిమి. వాయిదా' : 'Snooze 30 min'}</span>
              </button>
              <button
                type="button"
                onClick={() => markReminderDoneGlobal(activeReminderAlert.reminder.id)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{te ? 'పూర్తి' : 'Done'}</span>
              </button>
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
