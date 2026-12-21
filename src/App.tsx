import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Mic,
} from 'lucide-react';
import { AIDoctorHome } from './components/ncare/AIDoctorHome';
import { AIScanCameraScreen } from './components/ncare/AIScanCameraScreen';
import { AIScanResultScreen } from './components/ncare/AIScanResultScreen';
import { BatchDetailScreen } from './components/ncare/BatchDetailScreen';
import { BatchesScreen } from './components/ncare/BatchesScreen';
import { EggRecordScreen } from './components/ncare/EggRecordScreen';
import { NCareFeedCalculator } from './components/ncare/FeedCalculatorScreen';
import { HomeDashboard } from './components/ncare/HomeDashboard';
import { MoneyScreen } from './components/ncare/MoneyScreen';
import { MortalityRecordScreen } from './components/ncare/MortalityRecordScreen';
import { OfflineDiseaseCheckScreen } from './components/ncare/OfflineDiseaseCheckScreen';
import { PlansAndShopScreen } from './components/ncare/PlansAndShopScreen';
import { RoosterLogo } from './components/ncare/RoosterLogo';
import { SettingsScreen } from './components/ncare/SettingsScreen';
import { SplashLoginScreen } from './components/ncare/SplashLoginScreen';
import { TeluguVoiceModal } from './components/ncare/TeluguVoiceModal';
import { VaccinationScreen } from './components/ncare/VaccinationScreen';
import { VetLocatorScreen } from './components/ncare/VetLocatorScreen';
import { WeightTrackingScreen } from './components/ncare/WeightTrackingScreen';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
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
  EggBreakdown,
  EggTypeKey,
  FarmerProfile,
  IncubatorRecord,
  MoneyEntry,
  NCareSettings,
  NCareStore,
  ScanHistoryRecord,
  ScanType,
  ScreenId,
  ShopOrderRecord,
} from './types';
import { addDaysISO, daysDiffFromToday, getTodayISO, readStorage, writeStorage } from './utils/storage';
import type { ParsedVoiceCommand } from './utils/teluguVoiceParser';

function loadStore(): NCareStore {
  const existing = readStorage<NCareStore | null>(NCARE_STORAGE_KEY, null);
  if (existing && Array.isArray(existing.batches)) {
    return existing;
  }
  const initial = createInitialNCareStore();
  writeStorage(NCARE_STORAGE_KEY, initial);
  return initial;
}

export default function App() {
  const [store, setStore] = useState<NCareStore>(loadStore);
  const [authStage, setAuthStage] = useState<'splash' | 'login' | 'app'>('splash');
  const [screen, setScreen] = useState<ScreenId>('settings');
  const [showAlerts, setShowAlerts] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [voiceToast, setVoiceToast] = useState('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    store.batches[0]?.id || ''
  );
  const [vaccineBatchId, setVaccineBatchId] = useState<string>(
    store.batches[0]?.id || ''
  );
  const [scanType, setScanType] = useState<ScanType>('chicken');
  const [pendingScan, setPendingScan] = useState<{
    photoDataUrl: string;
    result: AIScanResultData;
    alreadySaved: boolean;
  } | null>(null);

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
    setStore((prev) => ({ ...prev, farmerProfile: undefined }));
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
    setStore({ ...sample, settings: store.settings });
    navigate('home');
  };

  const handleClearAll = () => {
    setStore({
      batches: [],
      eggRecords: {},
      moneyEntries: [],
      scanHistory: [],
      dailyTasks: { date: getTodayISO(), feedDone: false, waterDone: false, eggsDone: false },
      settings: store.settings,
    });
  };

  // Compute upcoming vaccine alerts for the Bell popover
  const dueAlerts = store.batches.flatMap((b) =>
    NCARE_VACCINE_PLAN.filter((v) => !b.completedVaccines.includes(v.day))
      .map((v) => ({
        batchId: b.id,
        batchName: b.name,
        vaccineName: te ? v.nameTe : v.nameEn,
        diff: daysDiffFromToday(addDaysISO(b.startDate, v.day - 1)),
      }))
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
  const isEggsActive = screen === 'eggs';
  const isMoneyActive = screen === 'money';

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
            className="w-[300px] max-w-[78%] object-contain opacity-[0.085] mix-blend-multiply"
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
        {/* Splash & Login (Name, Mobile Number, OTP) */}
        {authStage !== 'app' ? (
          <SplashLoginScreen
            mode={authStage === 'splash' ? 'splash' : 'login'}
            language={language}
            initialProfile={store.farmerProfile}
            onToggleLanguage={toggleLanguage}
            onSplashDone={handleSplashDone}
            onComplete={handleLoginComplete}
            onSkip={() => setAuthStage('app')}
          />
        ) : (
        <>
        {/* Top Header hidden on Screen 12 (Market & Settings) which renders edge-to-edge hero */}
        {screen !== 'settings' && (
        <header className="sticky top-0 z-30 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 py-2.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <RoosterLogo size={38} />
              <div className="min-w-0">
                <p className="text-[20px] font-extrabold leading-none tracking-tight">
                  <span className="text-[#14532D]">N</span>
                  <span className="text-[#FF7A00]">Care</span>
                </p>
                <p className="truncate text-[10px] font-bold text-[#14532D]">
                  Nattu Kodi Care - నాటు కోడి సంరక్షణ
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowVoice(true)}
                aria-label={te ? 'తెలుగు వాయిస్ ఎంట్రీ' : 'Telugu Voice Entry'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-xs"
              >
                <Mic className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[34px] rounded-xl border border-[#14532D]/20 bg-white px-2.5 text-[11px] font-extrabold text-[#14532D]"
              >
                {te ? 'TE' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D]"
              >
                <Bell className="h-5 w-5" />
                {dueAlerts.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF7A00] text-[9px] font-bold text-white">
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
        <main className={screen === 'settings' ? '' : 'px-3.5 pb-24 pt-3'}>
          {screen !== 'settings' && (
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
                  installLabel={te ? 'NCare ఇన్‌స్టాల్' : 'Install NCare'}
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
              onToggleVaccine={handleToggleVaccine}
            />
          )}

          {screen === 'feed' && (
            <NCareFeedCalculator
              defaultBirds={totalAliveBirds}
              defaultPricePerKg={store.settings.feedPricePerKg}
              language={language}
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
              onSaveEggBreakdown={handleSaveEggBreakdown}
              onAddIncubator={handleAddIncubator}
              onUpdateIncubatorHatched={handleUpdateIncubatorHatched}
              onDeleteIncubator={handleDeleteIncubator}
              onOpenVoice={() => setShowVoice(true)}
            />
          )}

          {screen === 'money' && (
            <MoneyScreen
              entries={store.moneyEntries}
              language={language}
              onAddEntry={handleAddMoney}
              onDeleteEntry={handleDeleteMoney}
            />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              settings={store.settings}
              farmerProfile={store.farmerProfile}
              onChangeSettings={handleUpdateSettings}
              onNavigate={navigate}
              onResetSample={handleResetSample}
              onClearAll={handleClearAll}
              onOpenLogin={() => setAuthStage('login')}
              onReplaySplash={() => setAuthStage('splash')}
              onLogout={handleLogout}
            />
          )}
        </main>

        {/* White 5-Tab Bottom Navigation with Orange Center AI Doctor Button (hidden on Screen 12 which uses exact 4-tab bar) */}
        {screen !== 'settings' && (
        <nav
          aria-label="Bottom Navigation"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EAE0C8] bg-white pb-safe shadow-[0_-4px_18px_rgba(20,83,45,0.08)] sm:sticky sm:bottom-0 sm:left-0 sm:translate-x-0"
        >
          <div className="grid h-[74px] grid-cols-5 items-center px-1">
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
                className={`h-7 w-7 object-contain transition-transform ${
                  isHomeActive ? 'scale-110 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[10px] ${isHomeActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'హోమ్' : 'Home'}
              </span>
              {isHomeActive && <span className="absolute bottom-0.5 h-[3px] w-8 rounded-full bg-[#14532D]" />}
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
                className={`h-7 w-7 object-contain transition-transform ${
                  isBatchActive ? 'scale-110 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[10px] ${isBatchActive ? 'font-extrabold' : 'font-bold'}`}>
                Batch
              </span>
              {isBatchActive && <span className="absolute bottom-0.5 h-[3px] w-8 rounded-full bg-[#14532D]" />}
            </button>

            {/* Elevated Orange Center AI Doctor Button with real PNG icon */}
            <button
              type="button"
              onClick={() => navigate('ai-doctor')}
              className="flex flex-col items-center justify-center"
            >
              <div
                className={`-mt-6 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#FFF3E0] shadow-[0_6px_16px_rgba(255,122,0,0.42)] ring-2 ${
                  isAIActive ? 'ring-[#14532D]' : 'ring-[#FF7A00]/75'
                }`}
              >
                <img
                  src={NAV_ICONS.aiDoctor}
                  alt="AI Doctor"
                  className="h-11 w-11 object-contain"
                />
              </div>
              <span className={`mt-0.5 text-[10px] font-extrabold ${isAIActive ? 'text-[#FF7A00]' : 'text-[#1A1F1C]'}`}>
                AI Doctor
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('eggs')}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 ${
                isEggsActive ? 'text-[#14532D]' : 'text-[#64746B]'
              }`}
            >
              <img
                src={NAV_ICONS.eggs}
                alt=""
                className={`h-7 w-7 object-contain transition-transform ${
                  isEggsActive ? 'scale-110 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[10px] ${isEggsActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'గుడ్లు' : 'Eggs'}
              </span>
              {isEggsActive && <span className="absolute bottom-0.5 h-[3px] w-8 rounded-full bg-[#14532D]" />}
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
                className={`h-7 w-7 object-contain transition-transform ${
                  isMoneyActive ? 'scale-110 opacity-100 drop-shadow-xs' : 'opacity-75 grayscale-[20%]'
                }`}
              />
              <span className={`text-[10px] ${isMoneyActive ? 'font-extrabold' : 'font-bold'}`}>
                {te ? 'డబ్బు' : 'Money'}
              </span>
              {isMoneyActive && <span className="absolute bottom-0.5 h-[3px] w-8 rounded-full bg-[#14532D]" />}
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
