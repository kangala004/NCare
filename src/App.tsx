import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Home,
  Stethoscope,
  TrendingUp,
  UserRoundCheck,
} from 'lucide-react';
import { AskDoctorScreen } from './components/AskDoctorScreen';
import { ChickCareScreen } from './components/ChickCareScreen';
import { FeedCalculatorScreen } from './components/FeedCalculatorScreen';
import { FarmTrackerScreen } from './components/FarmTrackerScreen';
import { HomeScreen } from './components/HomeScreen';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { SymptomCheckerScreen } from './components/SymptomCheckerScreen';
import { VaccineCalendarScreen } from './components/VaccineCalendarScreen';
import { UI_COPY } from './data/translations';
import type {
  FarmEntry,
  Language,
  ScreenId,
  SymptomHistoryItem,
  VaccineState,
  VetRequest,
} from './types';
import { readStorage, writeStorage } from './utils/storage';

const STORAGE_KEYS = {
  lang: 'nkd_lang',
  vaccines: 'nkd_vaccines_v1',
  tracker: 'nkd_tracker_v1',
  vetRequests: 'nkd_vet_requests_v1',
  symptomHistory: 'nkd_symptom_history_v1',
};

export default function App() {
  const [language, setLanguage] = useState<Language>(() =>
    readStorage<Language>(STORAGE_KEYS.lang, 'te')
  );
  const [screen, setScreen] = useState<ScreenId>('home');

  const [vaccineState, setVaccineState] = useState<VaccineState>(() =>
    readStorage<VaccineState>(STORAGE_KEYS.vaccines, {
      hatchDate: '',
      batchName: '',
      birdCount: 50,
      completedIds: [],
      remindersEnabled: false,
    })
  );

  const [farmEntries, setFarmEntries] = useState<FarmEntry[]>(() =>
    readStorage<FarmEntry[]>(STORAGE_KEYS.tracker, [])
  );

  const [vetRequests, setVetRequests] = useState<VetRequest[]>(() =>
    readStorage<VetRequest[]>(STORAGE_KEYS.vetRequests, [])
  );

  const [symptomHistory, setSymptomHistory] = useState<SymptomHistoryItem[]>(() =>
    readStorage<SymptomHistoryItem[]>(STORAGE_KEYS.symptomHistory, [])
  );

  useEffect(() => {
    writeStorage(STORAGE_KEYS.lang, language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.vaccines, vaccineState);
  }, [vaccineState]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.tracker, farmEntries);
  }, [farmEntries]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.vetRequests, vetRequests);
  }, [vetRequests]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.symptomHistory, symptomHistory);
  }, [symptomHistory]);

  const copy = UI_COPY[language];

  const handleNavigate = (next: ScreenId) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'te' ? 'en' : 'te'));
  };

  const desktopNav: Array<{ id: ScreenId; label: string }> = [
    { id: 'symptoms', label: copy.nav.symptoms },
    { id: 'vaccines', label: copy.nav.vaccines },
    { id: 'chick-care', label: copy.nav.chickCare },
    { id: 'feed', label: copy.nav.feed },
    { id: 'tracker', label: copy.nav.tracker },
  ];

  const mobileTabs: Array<{
    id: ScreenId;
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'home', label: copy.nav.home, icon: Home },
    { id: 'symptoms', label: copy.nav.symptoms, icon: Stethoscope },
    { id: 'vaccines', label: copy.nav.vaccines, icon: CalendarDays },
    { id: 'tracker', label: copy.nav.tracker, icon: TrendingUp },
    { id: 'ask-vet', label: copy.nav.askVet, icon: UserRoundCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#1A2B20]">
      {/* Compact Sticky Top Bar (52px height on mobile) */}
      <header className="sticky top-0 z-30 border-b border-[#E2E7DF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[54px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
          {/* Zone 1: Brand or Mobile Back */}
          <div className="flex min-w-0 items-center gap-2 shrink-0">
            {screen !== 'home' && (
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                aria-label={copy.backHome}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#1A2B20] hover:bg-[#F7F8F5] lg:hidden"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="text-base font-bold tracking-tight text-[#1F6B43] whitespace-nowrap shrink-0 sm:text-lg"
            >
              {copy.appName}
            </button>
          </div>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm font-semibold text-[#4E6254] lg:flex"
          >
            {desktopNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1F6B43] ${
                  screen === item.id
                    ? 'text-[#1F6B43] underline decoration-2 underline-offset-8'
                    : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Language Toggle (+ optional PWA install button on desktop) */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton
                installLabel={copy.installApp}
                iosTitle={copy.installIosTitle}
                iosSteps={copy.installIosSteps}
                closeLabel={copy.close}
              />
            </div>
            <button
              type="button"
              onClick={toggleLanguage}
              className="min-h-[38px] rounded-lg border border-[#1F6B43]/30 bg-[#E6F2EC] px-3 py-1.5 text-xs font-bold text-[#175333] transition-colors hover:bg-[#D1E8DC] whitespace-nowrap shrink-0"
            >
              {copy.langToggle}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-14 lg:pt-8">
        <OfflineBanner message={copy.offlineNotice} />

        {/* Mobile-only PWA Install Prompt Strip */}
        <div className="mb-4 sm:hidden empty:hidden">
          <PWAInstallButton
            installLabel={copy.installApp}
            iosTitle={copy.installIosTitle}
            iosSteps={copy.installIosSteps}
            closeLabel={copy.close}
          />
        </div>

        {screen === 'home' && (
          <HomeScreen
            language={language}
            onNavigate={handleNavigate}
            vaccineState={vaccineState}
            farmEntries={farmEntries}
          />
        )}

        {screen === 'symptoms' && (
          <SymptomCheckerScreen
            language={language}
            history={symptomHistory}
            onSaveHistory={(item) =>
              setSymptomHistory((prev) => [item, ...prev].slice(0, 15))
            }
            onClearHistory={() => setSymptomHistory([])}
          />
        )}

        {screen === 'vaccines' && (
          <VaccineCalendarScreen
            language={language}
            state={vaccineState}
            onChange={setVaccineState}
          />
        )}

        {screen === 'chick-care' && <ChickCareScreen language={language} />}

        {screen === 'feed' && <FeedCalculatorScreen language={language} />}

        {screen === 'tracker' && (
          <FarmTrackerScreen
            language={language}
            entries={farmEntries}
            onAddEntry={(entry) => setFarmEntries((prev) => [entry, ...prev])}
            onDeleteEntry={(id) =>
              setFarmEntries((prev) => prev.filter((item) => item.id !== id))
            }
            onReplaceEntries={setFarmEntries}
          />
        )}

        {screen === 'ask-vet' && (
          <AskDoctorScreen
            language={language}
            requests={vetRequests}
            onAddRequest={(req) => setVetRequests((prev) => [req, ...prev])}
            onDeleteRequest={(id) =>
              setVetRequests((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}
      </main>

      {/* Quiet Footer on Desktop */}
      <footer className="hidden border-t border-[#E2E7DF] bg-white py-5 lg:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 text-xs text-[#4E6254]">
          <span>{copy.appName}</span>
          <span>{copy.disclaimerShort}</span>
          <a href="tel:1962" className="font-bold text-[#1F6B43] hover:underline tabular-nums">
            {copy.helplineLabel} {copy.helplineValue}
          </a>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation (60px height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E7DF] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = screen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active ? 'text-[#1F6B43]' : 'text-[#4E6254]'
                }`}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  strokeWidth={active ? 2.5 : 2}
                />
                <span className={`truncate text-[10px] leading-tight ${active ? 'font-bold' : 'font-semibold'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
