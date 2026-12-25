import { useState } from 'react';
import {
  AlertTriangle,
  BatteryFull,
  Bell,
  Check,
  ChevronRight,
  FileSpreadsheet,
  Globe,
  Headphones,
  Info,
  LogOut,
  MapPin,
  PhoneCall,
  RotateCcw,
  Settings,
  ShieldCheck,
  Signal,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { ASSETS, NAV_ICONS } from '../../data/ncareData';
import type { FarmerProfile, Language, NCareSettings, NCareStore, RiskLevel, ScreenId } from '../../types';
import { readStorage } from '../../utils/storage';
import { BackupReportModal } from './BackupReportModal';
import {
  LIVE_MARKET_CACHE_KEY,
  LiveMarketSheet,
  type LiveMarketSnapshot,
} from './LiveMarketSheet';

interface SettingsScreenProps {
  store: NCareStore;
  settings: NCareSettings;
  farmerProfile?: FarmerProfile;
  onChangeSettings: (next: NCareSettings) => void;
  onRestoreStore: (next: NCareStore) => void;
  onNavigate: (screen: ScreenId) => void;
  onResetSample: () => void;
  onClearAll: () => void;
  onOpenLogin: () => void;
  onReplaySplash: () => void;
  onLogout: () => void;
}

type ModalId = 'none' | 'settings' | 'help' | 'about' | 'profile';

interface RateItem {
  id: string;
  titleTe: string;
  titleEn: string;
  inlineEn?: boolean;
  price: number;
  delta: string;
  up: boolean;
}

function RoosterRowIcon() {
  return (
    <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
      <path
        d="M15.5 4.8c.7-1.1 2.2-1.2 2.8-.2.8-.2 1.7.4 1.6 1.3.7.4.9 1.4.3 2-.5.5-1.1.6-1.7.5l-.6-.5-2.4-1.3c-.4-.5-.4-1.3 0-1.8Z"
        fill="#DC2626"
      />
      <path
        d="M8.8 18.6c-1.8-1-3.8-3.2-4.2-6-.1-.8.7-1.4 1.4-.9 1.2.9 2.6 1.8 3.9 2.1 1.6-1.8 3.7-2.8 5.6-3.1l1.2-2.9c.2-.6.8-1 1.5-.9l2.4.4c1 .2 1.4 1.2.8 2l-.9 1.1.7 1.1c.2.4.1 1-.3 1.2l-1 .4c-.2 3.8-2.3 7-5.6 8.3h-5.5Z"
        fill="#B45309"
      />
      <path
        d="M16.2 13.8c-.4 1.9-1.9 3.6-4.1 4.1-1.3.3-2.5.1-3.5-.4"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M12.5 21.5v3.2M16.2 21.5v3.2" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11 24.7h2.6M14.7 24.7h2.6" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M21 9.5l2.2.8-2.1 1.1z" fill="#F59E0B" />
      <circle cx="18.8" cy="9.2" r="0.9" fill="#1A1F1C" />
    </svg>
  );
}

function FeedBagIcon() {
  return (
    <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
      <path
        d="M10.2 6.2h7.6l-1.4 3.2h-4.8L10.2 6.2Z"
        fill="#D97706"
      />
      <path
        d="M9.6 9.8h8.8l3 10.6c.4 1.5-.7 3.1-2.3 3.1H8.9c-1.6 0-2.7-1.6-2.3-3.1l3-10.6Z"
        fill="#C2783B"
      />
      <rect x="9.6" y="8.8" width="8.8" height="2" rx="1" fill="#92400E" />
      <circle cx="14" cy="16.2" r="2.6" fill="#FDE68A" />
      <path
        d="M14 14.3v3.8M12.8 15.5l1.2-1 1.2 1"
        stroke="#92400E"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function SettingsScreen({
  store,
  settings,
  farmerProfile,
  onChangeSettings,
  onRestoreStore,
  onNavigate,
  onResetSample,
  onClearAll,
  onOpenLogin,
  onReplaySplash,
  onLogout,
}: SettingsScreenProps) {
  const te = settings.language === 'te';
  const [selectedRisk, setSelectedRisk] = useState<RiskLevel>('medium');
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [liveSheetTab, setLiveSheetTab] = useState<'none' | 'table' | 'buyers'>('none');
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMarketSnapshot | null>(() =>
    readStorage<LiveMarketSnapshot | null>(LIVE_MARKET_CACHE_KEY, null)
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const warangalLive = liveSnapshot?.markets.find(
    (m) => m.cityEn.toLowerCase().includes('warangal') || m.state === 'TS'
  );

  const marketPrices: RateItem[] = [
    {
      id: 'warangal',
      titleTe: 'వరంగల్ మార్కెట్',
      titleEn: '(Warangal Market)',
      inlineEn: true,
      price: warangalLive?.eggTray12 || 96,
      delta: warangalLive?.eggDelta
        ? `${warangalLive.eggDelta.startsWith('-') ? '▼' : '▲'} ${warangalLive.eggDelta.replace(/^[+-]/, '')}`
        : '▲ ₹6',
      up: warangalLive?.eggDelta ? !warangalLive.eggDelta.startsWith('-') : true,
    },
    {
      id: 'chicken',
      titleTe: 'నాటు కోడి (కిలో)',
      titleEn: 'Native chicken (kg)',
      price: warangalLive?.naatuKodiPerKg || 320,
      delta: warangalLive?.chickenDelta
        ? `${warangalLive.chickenDelta.startsWith('-') ? '▼' : '▲'} ${warangalLive.chickenDelta.replace(/^[+-]/, '')}`
        : '▲ ₹20',
      up: warangalLive?.chickenDelta ? !warangalLive.chickenDelta.startsWith('-') : true,
    },
    {
      id: 'feed',
      titleTe: 'మేత (కిలో)',
      titleEn: 'Feed (kg)',
      price: warangalLive?.feedPerKg || settings.feedPricePerKg || 38,
      delta: warangalLive?.feedDelta
        ? `${warangalLive.feedDelta.startsWith('-') ? '▼' : '▲'} ${warangalLive.feedDelta.replace(/^[+-]/, '')}`
        : '▼ ₹2',
      up: warangalLive?.feedDelta ? warangalLive.feedDelta.startsWith('-') : false,
    },
  ];

  const trafficRows: Array<{
    level: RiskLevel;
    teLabel: string;
    enLabel: string;
    circleStyle: string;
  }> = [
    {
      level: 'high',
      teLabel: 'ఎక్కువ',
      enLabel: 'High',
      circleStyle:
        'bg-[radial-gradient(circle_at_35%_35%,#FF8A8A_0%,#EF4444_48%,#991B1B_100%)] shadow-[0_0_8px_rgba(239,68,68,0.65)]',
    },
    {
      level: 'medium',
      teLabel: 'మధ్యస్థం',
      enLabel: 'Medium',
      circleStyle:
        'bg-[radial-gradient(circle_at_35%_35%,#FEF08A_0%,#FACC15_48%,#CA8A04_100%)] shadow-[0_0_10px_rgba(250,204,21,0.75)]',
    },
    {
      level: 'low',
      teLabel: 'తక్కువ',
      enLabel: 'Low',
      circleStyle:
        'bg-[radial-gradient(circle_at_35%_35%,#86EFAC_0%,#22C55E_48%,#15803D_100%)] shadow-[0_0_8px_rgba(34,197,94,0.65)]',
    },
  ];

  const toggleLang = () => {
    const next: Language = te ? 'en' : 'te';
    onChangeSettings({ ...settings, language: next });
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#FFFBF0] sm:min-h-[calc(100vh-2rem)]">
      {/* Scrollable Middle Content */}
      <div className="flex-1 overflow-y-auto pb-[72px]">
        {/* 1. TOP HERO IMAGE SECTION (approx 40% screen height) */}
        <section className="relative h-[300px] w-full overflow-hidden bg-[#87A8B8]">
          <img
            src={ASSETS.henEyeCloseup}
            alt="Brown native hen close-up side face"
            className="h-full w-full object-cover object-[28%_40%]"
          />
          {/* Subtle sky tint on top so status bar reads clearly like reference */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/55 via-white/25 to-transparent" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/15" />

          {/* Status Bar matching reference (9:41 left, signal/wifi/battery right) */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pt-2.5 text-[#111827]">
            <span className="text-[13px] font-bold tracking-tight tabular-nums">9:41</span>
            <div className="flex items-center gap-1.5">
              <Signal className="h-3.5 w-3.5" strokeWidth={2.5} />
              <Wifi className="h-3.5 w-3.5" strokeWidth={2.5} />
              <BatteryFull className="h-4 w-4" strokeWidth={2.4} />
            </div>
          </div>

          {/* Left side: Dashed circle scan overlay + orange top corner brackets + green tick */}
          <button
            type="button"
            onClick={() => onNavigate('ai-doctor')}
            aria-label="Open AI Chicken Scan"
            className="absolute left-3.5 top-[58px] h-[196px] w-[196px] cursor-pointer focus:outline-none"
          >
            {/* Top-left orange corner bracket */}
            <span className="pointer-events-none absolute left-1 top-1 h-7 w-7 rounded-tl-md border-l-[3.5px] border-t-[3.5px] border-[#FF7A00]" />
            {/* Top-right orange corner bracket */}
            <span className="pointer-events-none absolute right-1 top-1 h-7 w-7 rounded-tr-md border-r-[3.5px] border-t-[3.5px] border-[#FF7A00]" />

            {/* White dashed circular scan overlay */}
            <span className="pointer-events-none absolute inset-3 rounded-full border-[2px] border-dashed border-white/95 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]" />

            {/* Small green circle with white tick mark at bottom-right of photo scan */}
            <span className="absolute bottom-0 right-1 flex h-7 w-7 items-center justify-center rounded-full border border-white/70 bg-[#16A34A] text-white shadow-md">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
          </button>

          {/* Right side: Floating White Rounded Traffic Light Card (20px radius) */}
          <div className="absolute right-3 top-[66px] z-10 w-[166px] rounded-[20px] bg-white/95 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.18)] backdrop-blur-xs">
            <div className="space-y-1">
              {trafficRows.map((row) => {
                const isSelected = selectedRisk === row.level;
                return (
                  <button
                    key={row.level}
                    type="button"
                    onClick={() => setSelectedRisk(row.level)}
                    className={`flex w-full items-center gap-2.5 rounded-[14px] px-1.5 py-1.5 text-left transition-colors ${
                      isSelected ? 'bg-[#FFF3C4]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[12px] bg-[#18181B] shadow-inner">
                      <span className={`h-7 w-7 rounded-full ${row.circleStyle}`} />
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-[16px] font-bold text-[#1A1F1C]">
                        {row.teLabel}
                      </span>
                      <span className="block text-[12px] font-medium text-[#6B7280]">
                        {row.enLabel}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. MARKET PRICES CARD (White card below hero) */}
        <section className="bg-white px-4 pb-3 pt-4 shadow-[0_2px_10px_rgba(20,83,45,0.04)]">
          {/* Header Row */}
          <div className="mb-2 flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => setLiveSheetTab('table')}
              className="flex items-start gap-2.5 text-left"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E0]">
                <AlertTriangle className="h-5 w-5 fill-[#FF7A00] text-white" strokeWidth={1.8} />
              </div>
              <div>
                <h1 className="text-[18px] font-bold leading-tight text-[#1A1F1C]">
                  {te ? 'మార్కెట్ ధరలు' : 'Market Prices'}
                </h1>
                <p className="text-[12px] font-medium text-[#6B7280]">
                  Market Prices
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLiveSheetTab('buyers')}
              className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-[#F3F4F6] px-3 py-1.5 text-[12px] font-semibold text-[#374151] transition-colors hover:bg-[#E5E7EB]"
            >
              <span>Buyers</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 3 Price Rows with divider lines */}
          <div className="divide-y divide-[#EFECE4]">
            {marketPrices.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setLiveSheetTab('table')}
                className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition-colors active:bg-[#FFFBF0]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center">
                    {row.id === 'warangal' ? (
                      <MapPin className="h-5 w-5 fill-[#FF7A00] text-white" strokeWidth={1.8} />
                    ) : row.id === 'chicken' ? (
                      <RoosterRowIcon />
                    ) : (
                      <FeedBagIcon />
                    )}
                  </span>

                  <div className="min-w-0">
                    {row.inlineEn ? (
                      <p className="truncate text-[15.5px] font-bold text-[#1A1F1C]">
                        {row.titleTe}{' '}
                        <span className="text-[11.5px] font-normal text-[#6B7280]">
                          {row.titleEn}
                        </span>
                      </p>
                    ) : (
                      <>
                        <p className="text-[15.5px] font-bold leading-snug text-[#1A1F1C]">
                          {row.titleTe}
                        </p>
                        <p className="text-[12px] font-medium text-[#6B7280]">
                          {row.titleEn}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-[18px] font-extrabold text-[#111827]">
                    ₹{row.price}
                  </span>
                  <span
                    className={`min-w-[44px] text-right text-[12px] font-bold ${
                      row.up ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {row.delta}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* 3. FARM BANNER IMAGE + ATTACHED LIGHT YELLOW ALERT STRIP */}
          <div className="mt-3 overflow-hidden rounded-[16px] border border-[#EFECE4] shadow-[0_3px_12px_rgba(20,83,45,0.08)]">
            <div className="relative h-[138px] w-full overflow-hidden">
              <img
                src={ASSETS.farmEggsHarvest}
                alt="Village farm with brown hens and baskets full of eggs"
                className="h-full w-full object-cover object-center"
              />
              {/* Small green dot on left side of image matching reference */}
              <span
                className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-white/80 bg-[#22C55E] shadow"
                aria-hidden="true"
              />
            </div>

            {/* Attached light yellow strip #FFF3C4 */}
            <button
              type="button"
              onClick={() => onNavigate('offline-check')}
              className="flex w-full items-center justify-between gap-2 bg-[#FFF3C4] px-3.5 py-2.5 text-left transition-colors hover:bg-[#FEEBA8]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AlertTriangle
                  className="h-5 w-5 shrink-0 fill-[#FF7A00] text-white"
                  strokeWidth={1.8}
                />
                <span className="truncate text-[14.5px] font-bold text-[#1A1F1C]">
                  రాణిఖేట్ ప్రారంభ లక్షణాలు కావచ్చు.
                </span>
              </span>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#D97706]" strokeWidth={2.5} />
            </button>
          </div>
        </section>

        {/* 4. SETTINGS LIST (White background, exactly 5 rows) */}
        <section className="mt-2 bg-white px-4 py-1 shadow-[0_2px_10px_rgba(20,83,45,0.04)]">
          <div className="divide-y divide-[#EFECE4]">
            {/* Row 1: Settings */}
            <button
              type="button"
              onClick={() => setActiveModal('settings')}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Settings className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#1A1F1C]">
                    సెట్టింగ్స్
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">Settings</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 2: Alerts */}
            <button
              type="button"
              onClick={() => onNavigate('vaccines')}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Bell className="h-5 w-5 shrink-0 fill-[#52525B] text-[#52525B]" strokeWidth={1.8} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#1A1F1C]">
                    అలర్ట్‌లు
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">Alerts</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 3: Language: Telugu */}
            <button
              type="button"
              onClick={toggleLang}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Globe className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#1A1F1C]">
                    {te ? 'భాష: తెలుగు' : 'Language: English'}
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">
                    {te ? 'Language: Telugu' : 'భాష: ఇంగ్లీష్'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-[#374151]">
                <span>{te ? 'తెలుగు' : 'English'}</span>
                <ChevronRight className="h-4.5 w-4.5 text-[#6B7280]" />
              </div>
            </button>

            {/* Row 4: Help */}
            <button
              type="button"
              onClick={() => setActiveModal('help')}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Headphones className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#1A1F1C]">
                    సహాయం
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">Help</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 5: About */}
            <button
              type="button"
              onClick={() => setActiveModal('about')}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Info className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#1A1F1C]">
                    గురించి
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">About</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 6: Backup & Report (Excel / WhatsApp / JSON) */}
            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#F0FDF4]"
            >
              <div className="flex items-center gap-3.5">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#14532D]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#14532D]">
                    {te ? 'బ్యాకప్ & రిపోర్ట్' : 'Backup & Report'}
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">
                    Excel / WhatsApp / JSON
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
            </button>

            {/* Row 7: Logout / Login */}
            <button
              type="button"
              onClick={() => (farmerProfile?.mobile ? onLogout() : onOpenLogin())}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FEF2F2]"
            >
              <div className="flex items-center gap-3.5">
                <LogOut
                  className={`h-5 w-5 shrink-0 ${
                    farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#14532D]'
                  }`}
                  strokeWidth={2}
                />
                <div>
                  <p
                    className={`text-[14.5px] font-bold leading-tight ${
                      farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#14532D]'
                    }`}
                  >
                    {farmerProfile?.mobile
                      ? te ? 'లాగ్ అవుట్' : 'Logout'
                      : te ? 'లాగిన్' : 'Login'}
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">
                    {farmerProfile?.mobile ? 'Logout' : 'OTP Login'}
                  </p>
                </div>
              </div>
              <ChevronRight
                className={`h-4.5 w-4.5 shrink-0 ${
                  farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#6B7280]'
                }`}
              />
            </button>

            {/* Row 8: Admin Approval Panel (PIN-protected, Owner Only) */}
            <button
              type="button"
              onClick={() => onNavigate('admin-approval')}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#F0FDF4]"
            >
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#14532D]" strokeWidth={2} />
                <div>
                  <p className="text-[14.5px] font-bold leading-tight text-[#14532D]">
                    Admin Panel / అడ్మిన్ ప్యానెల్
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">
                    Owner Listing Approvals (PIN Only)
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
            </button>
          </div>
        </section>
      </div>

      {/* 5. BOTTOM NAVIGATION (Fixed white bar, exact 4 tabs matching reference) */}
      <nav
        aria-label="Screen 12 Navigation"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EFECE4] bg-white pb-safe shadow-[0_-4px_14px_rgba(20,83,45,0.06)] sm:sticky sm:bottom-0 sm:left-0 sm:translate-x-0"
      >
        <div className="grid h-[62px] grid-cols-4 items-center px-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B7280]"
          >
            <img
              src={NAV_ICONS.home}
              alt=""
              className="h-7 w-7 object-contain opacity-85"
            />
            <span className="text-[11px] font-semibold">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="relative flex h-full flex-col items-center justify-center gap-0.5 text-[#14532D]"
          >
            <img
              src={NAV_ICONS.market}
              alt=""
              className="h-7 w-7 scale-110 object-contain drop-shadow-xs"
            />
            <span className="text-[11px] font-bold text-[#14532D]">Market</span>
            <span className="absolute bottom-0.5 h-[3px] w-12 rounded-full bg-[#15803D]" />
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B7280]"
          >
            <img
              src={NAV_ICONS.settings}
              alt=""
              className="h-7 w-7 object-contain opacity-85"
            />
            <span className="text-[11px] font-semibold">Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('profile')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B7280]"
          >
            <img
              src={NAV_ICONS.profile}
              alt=""
              className="h-7 w-7 rounded-full object-cover ring-1 ring-[#14532D]/25"
            />
            <span className="text-[11px] font-semibold">Profile</span>
          </button>
        </div>
      </nav>

      {/* Live Market Table & Buyers Sheet (tablet + mobile friendly) */}
      {liveSheetTab !== 'none' && (
        <LiveMarketSheet
          language={settings.language}
          initialTab={liveSheetTab}
          onClose={() => setLiveSheetTab('none')}
          onRatesUpdated={(snap) => setLiveSnapshot(snap)}
        />
      )}

      {showBackupModal && (
        <BackupReportModal
          store={store}
          language={settings.language}
          onRestore={onRestoreStore}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {/* Interactive Modals (only open on click so Screen 12 stays exact & clean) */}
      {activeModal !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => {
            setActiveModal('none');
            setConfirmClear(false);
          }}
        >
          <div
            className="w-full max-w-[430px] rounded-t-[24px] bg-[#FFFBF0] p-5 shadow-2xl sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#14532D]">
                {activeModal === 'settings'
                  ? te ? 'సెట్టింగ్స్ (Settings)' : 'Settings'
                  : activeModal === 'help'
                    ? te ? 'సహాయం (Help)' : 'Help & Support'
                    : activeModal === 'about'
                      ? te ? 'గురించి (About)' : 'About SV Farms'
                      : te ? 'రైతు ప్రొఫైల్' : 'Farmer Profile'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveModal('none');
                  setConfirmClear(false);
                }}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#374151] shadow-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeModal === 'settings' && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#1A1F1C]">
                      {te ? 'మేత ధర (₹/కిలో)' : 'Feed Price (₹/kg)'}
                    </span>
                    <input
                      type="number"
                      min={10}
                      max={150}
                      value={settings.feedPricePerKg}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          feedPricePerKg: Math.max(1, Number(e.target.value) || 38),
                        })
                      }
                      className="h-10 w-24 rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] text-center text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-[#EFECE4] pt-3">
                    <span className="text-sm font-bold text-[#1A1F1C]">
                      {te ? 'గుడ్డు ధర (₹/ఒక్కటి)' : 'Egg Price (₹/each)'}
                    </span>
                    <input
                      type="number"
                      min={2}
                      max={40}
                      value={settings.eggPriceEach}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          eggPriceEach: Math.max(1, Number(e.target.value) || 8),
                        })
                      }
                      className="h-10 w-24 rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] text-center text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSample();
                      setActiveModal('none');
                    }}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#14532D]/30 bg-white text-xs font-bold text-[#14532D]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{te ? 'నమూనా డేటా' : 'Reset Sample'}</span>
                  </button>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#FCA5A5] bg-white text-xs font-bold text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{te ? 'డేటా తొలగించు' : 'Clear All'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                        setActiveModal('none');
                      }}
                      className="min-h-[46px] rounded-2xl bg-[#DC2626] text-xs font-bold text-white"
                    >
                      {te ? 'నిర్ధారించండి' : 'Confirm'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeModal === 'help' && (
              <div className="space-y-3">
                <a
                  href="tel:1962"
                  className="flex items-center justify-between rounded-2xl bg-[#14532D] p-4 text-white"
                >
                  <div>
                    <p className="text-base font-bold">
                      {te ? '1962 పశు వైద్య హెల్ప్‌లైన్' : '1962 Veterinary Helpline'}
                    </p>
                    <p className="text-xs text-white/80">
                      {te ? 'ఉచిత ప్రభుత్వ సేవ (తెలంగాణ & AP)' : 'Toll-free emergency vet care'}
                    </p>
                  </div>
                  <PhoneCall className="h-6 w-6 text-[#FFE082]" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal('none');
                    onNavigate('vet-locator');
                  }}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-[#14532D]/20 bg-white px-4 text-sm font-extrabold text-[#14532D]"
                >
                  <span>
                    {te ? '🏥 వెట్ · మెడికల్ · హ్యాచరీ (GPS)' : '🏥 Vet, Medical & Hatchery (GPS)'}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
                <p className="rounded-2xl bg-white p-3.5 text-xs font-semibold text-[#4B5C50]">
                  ఇది సూచన మాత్రమే. ఖచ్చితమైన చికిత్స కోసం స్థానిక వెటర్నరీ డాక్టర్‌ను సంప్రదించండి.
                </p>
              </div>
            )}

            {activeModal === 'about' && (
              <div className="space-y-3 rounded-2xl bg-white p-4 text-center text-sm text-[#374151]">
                <img
                  src={ASSETS.logoEmblem}
                  alt="SV Farms - Nattu Kodi Care / నాటుకోడి కేర్"
                  className="mx-auto h-24 w-24 object-contain"
                />
                <p className="text-lg font-extrabold leading-tight">
                  <span className="text-[#14532D]">SV </span>
                  <span className="text-[#FF7A00]">Farms</span>
                </p>
                <p className="text-xs font-bold text-[#14532D]">Nattu Kodi Care / నాటుకోడి కేర్</p>
                <p className="text-xs text-[#6B7280]">
                  {te
                    ? 'తెలంగాణ నాటు కోళ్ల రైతుల కోసం రూపొందించిన ఆఫ్‌లైన్-రెడీ యాప్. మీ బ్యాచ్‌లు, టీకాలు, గుడ్లు, లాభనష్టాలు మరియు AI స్కాన్‌లను సులభంగా నిర్వహించండి.'
                    : 'Offline-first farm care companion built for rural Telangana country chicken farmers.'}
                </p>
              </div>
            )}

            {activeModal === 'profile' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={ASSETS.farmerAvatar}
                      alt={farmerProfile?.name || 'Raju Garu'}
                      className="h-14 w-14 shrink-0 rounded-full border-2 border-[#14532D] object-cover object-top"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-[#14532D]">
                        {farmerProfile?.name || (te ? 'రాజు గారు' : 'Raju Garu')}
                      </p>
                      <p className="text-xs font-semibold text-[#6B7280] tabular-nums">
                        {farmerProfile?.mobile
                          ? `+91 ${farmerProfile.mobile.slice(0, 5)} ${farmerProfile.mobile.slice(5)}`
                          : te
                            ? 'వరంగల్, తెలంగాణ'
                            : 'Warangal, Telangana'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal('none');
                      onOpenLogin();
                    }}
                    className="shrink-0 rounded-xl border border-[#14532D]/20 bg-[#FFF8E1] px-2.5 py-1.5 text-[11px] font-extrabold text-[#14532D]"
                  >
                    {farmerProfile ? (te ? 'మార్చు' : 'Edit') : (te ? 'లాగిన్' : 'Login')}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'home' as ScreenId, label: te ? 'హోమ్' : 'Home' },
                    { id: 'batches' as ScreenId, label: te ? 'బ్యాచ్‌లు' : 'Batches' },
                    { id: 'ai-doctor' as ScreenId, label: 'AI Doctor' },
                    { id: 'eggs' as ScreenId, label: te ? 'గుడ్లు' : 'Eggs' },
                    { id: 'money' as ScreenId, label: te ? 'డబ్బు' : 'Money' },
                    { id: 'vaccines' as ScreenId, label: te ? 'టీకాలు' : 'Vaccines' },
                    { id: 'mortality' as ScreenId, label: te ? '💀 మరణాల రికార్డు' : '💀 Mortality' },
                    { id: 'weight' as ScreenId, label: te ? '⚖️ బరువు ట్రాకింగ్' : '⚖️ Weight' },
                    { id: 'vet-locator' as ScreenId, label: te ? '🏥 వెట్/హ్యాచరీ' : '🏥 Vet/Hatch' },
                    { id: 'plans-shop' as ScreenId, label: te ? '⭐ ₹99 & షాప్' : '⭐ Plans/Shop' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveModal('none');
                        onNavigate(item.id);
                      }}
                      className="min-h-[44px] rounded-xl bg-white text-sm font-bold text-[#14532D] shadow-xs"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal('none');
                      onReplaySplash();
                    }}
                    className="min-h-[42px] rounded-xl border border-[#14532D]/20 bg-white text-xs font-extrabold text-[#14532D]"
                  >
                    {te ? '🐓 స్ప్లాష్ చూడండి' : '🐓 View Splash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal('none');
                      onLogout();
                    }}
                    className="min-h-[42px] rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-xs font-extrabold text-[#B91C1C]"
                  >
                    {farmerProfile
                      ? te ? 'లాగ్ అవుట్' : 'Logout'
                      : te ? 'OTP లాగిన్' : 'OTP Login'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
