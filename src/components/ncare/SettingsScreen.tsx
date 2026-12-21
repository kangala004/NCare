import { useState } from 'react';
import {
  AlertTriangle,
  BatteryFull,
  Bell,
  Check,
  ChevronRight,
  Globe,
  Headphones,
  Home,
  Info,
  LayoutGrid,
  MapPin,
  PhoneCall,
  RotateCcw,
  Settings,
  Signal,
  Trash2,
  User,
  Wifi,
  X,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Language, NCareSettings, RiskLevel, ScreenId } from '../../types';

interface SettingsScreenProps {
  settings: NCareSettings;
  onChangeSettings: (next: NCareSettings) => void;
  onNavigate: (screen: ScreenId) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

type ModalId = 'none' | 'buyers' | 'settings' | 'help' | 'about' | 'profile' | 'rate';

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
  settings,
  onChangeSettings,
  onNavigate,
  onResetSample,
  onClearAll,
}: SettingsScreenProps) {
  const te = settings.language === 'te';
  const [selectedRisk, setSelectedRisk] = useState<RiskLevel>('medium');
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const [selectedRate, setSelectedRate] = useState<RateItem | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const marketPrices: RateItem[] = [
    {
      id: 'warangal',
      titleTe: 'వరంగల్ మార్కెట్',
      titleEn: '(Warangal Market)',
      inlineEn: true,
      price: 96,
      delta: '▲ ₹6',
      up: true,
    },
    {
      id: 'chicken',
      titleTe: 'నాటు కోడి (కిలో)',
      titleEn: 'Native chicken (kg)',
      price: 320,
      delta: '▲ ₹20',
      up: true,
    },
    {
      id: 'feed',
      titleTe: 'మేత (కిలో)',
      titleEn: 'Feed (kg)',
      price: settings.feedPricePerKg || 38,
      delta: '▼ ₹2',
      up: false,
    },
  ];

  const buyersList = [
    { name: te ? 'శ్రీనివాస్ పౌల్ట్రీ ట్రేడర్స్' : 'Srinivas Poultry Traders', area: te ? 'వరంగల్' : 'Warangal', phone: '98480 11223', rate: '₹320/kg' },
    { name: te ? 'లక్ష్మి నాటు కోళ్ల మార్కెట్' : 'Lakshmi Naatu Kodi Market', area: te ? 'హనుమకొండ' : 'Hanamkonda', phone: '94401 44556', rate: '₹96/tray' },
    { name: te ? 'రామకృష్ణ ఫార్మ్ బయర్స్' : 'Ramakrishna Farm Buyers', area: te ? 'ఖాజీపేట' : 'Kazipet', phone: '90005 77889', rate: '₹315/kg' },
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
            <div className="flex items-start gap-2.5">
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
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('buyers')}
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
                onClick={() => {
                  setSelectedRate(row);
                  setActiveModal('rate');
                }}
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
              className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Settings className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[16px] font-bold leading-tight text-[#1A1F1C]">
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
              className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Bell className="h-5 w-5 shrink-0 fill-[#52525B] text-[#52525B]" strokeWidth={1.8} />
                <div>
                  <p className="text-[16px] font-bold leading-tight text-[#1A1F1C]">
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
              className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Globe className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[16px] font-bold leading-tight text-[#1A1F1C]">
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
              className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Headphones className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[16px] font-bold leading-tight text-[#1A1F1C]">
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
              className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Info className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <div>
                  <p className="text-[16px] font-bold leading-tight text-[#1A1F1C]">
                    గురించి
                  </p>
                  <p className="text-[12px] font-medium text-[#6B7280]">About</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>
          </div>
        </section>
      </div>

      {/* 5. BOTTOM NAVIGATION (Fixed white bar, exact 4 tabs matching reference) */}
      <nav
        aria-label="Screen 12 Navigation"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#EFECE4] bg-white pb-safe shadow-[0_-4px_14px_rgba(20,83,45,0.06)] sm:sticky sm:bottom-0 sm:left-0 sm:translate-x-0"
      >
        <div className="grid h-[64px] grid-cols-4 items-center px-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex flex-col items-center justify-center gap-1 text-[#6B7280]"
          >
            <Home className="h-5 w-5 fill-[#9CA3AF] text-[#9CA3AF]" strokeWidth={1.8} />
            <span className="text-[11px] font-semibold">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="relative flex h-full flex-col items-center justify-center gap-1 text-[#14532D]"
          >
            <LayoutGrid className="h-5 w-5 fill-[#15803D] text-[#15803D]" strokeWidth={1.6} />
            <span className="text-[11px] font-bold text-[#14532D]">Market</span>
            <span className="absolute bottom-0.5 h-[3px] w-12 rounded-full bg-[#15803D]" />
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            className="flex flex-col items-center justify-center gap-1 text-[#6B7280]"
          >
            <Settings className="h-5 w-5 text-[#6B7280]" strokeWidth={2} />
            <span className="text-[11px] font-semibold">Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('profile')}
            className="flex flex-col items-center justify-center gap-1 text-[#6B7280]"
          >
            <User className="h-5 w-5 text-[#6B7280]" strokeWidth={2} />
            <span className="text-[11px] font-semibold">Profile</span>
          </button>
        </div>
      </nav>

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
                {activeModal === 'buyers'
                  ? te ? 'స్థానిక కొనుగోలుదారులు (Buyers)' : 'Local Buyers'
                  : activeModal === 'settings'
                    ? te ? 'సెట్టింగ్స్ (Settings)' : 'Settings'
                    : activeModal === 'help'
                      ? te ? 'సహాయం (Help)' : 'Help & Support'
                      : activeModal === 'about'
                        ? te ? 'గురించి (About)' : 'About NCare'
                        : activeModal === 'profile'
                          ? te ? 'రైతు ప్రొఫైల్' : 'Farmer Profile'
                          : selectedRate?.titleTe}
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

            {activeModal === 'buyers' && (
              <div className="space-y-2.5">
                {buyersList.map((b) => (
                  <a
                    key={b.phone}
                    href={`tel:${b.phone.replace(/\s+/g, '')}`}
                    className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-xs"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#1A1F1C]">{b.name}</p>
                      <p className="text-xs text-[#6B7280]">
                        {b.area} · {b.rate}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]">
                      <PhoneCall className="h-4 w-4" />
                    </span>
                  </a>
                ))}
              </div>
            )}

            {activeModal === 'rate' && selectedRate && (
              <div className="space-y-3 rounded-2xl bg-white p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#6B7280]">
                    {selectedRate.titleEn.replace('(', '')}
                  </span>
                  <span className="text-2xl font-extrabold text-[#111827] tabular-nums">
                    ₹{selectedRate.price}
                  </span>
                </div>
                <p className={`text-sm font-bold ${selectedRate.up ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                  {selectedRate.delta} ({te ? 'ఈరోజు మార్పు' : 'today'})
                </p>
                {selectedRate.id === 'feed' && (
                  <div className="pt-2 border-t border-[#EFECE4]">
                    <label className="block text-xs font-bold text-[#14532D]">
                      {te ? 'మీ ఊరి మేత ధర మార్చండి (₹/kg)' : 'Update local feed price (₹/kg)'}
                    </label>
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
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] px-3 text-base font-bold tabular-nums"
                    />
                  </div>
                )}
              </div>
            )}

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
                <p className="rounded-2xl bg-white p-3.5 text-xs font-semibold text-[#4B5C50]">
                  ఇది సూచన మాత్రమే. ఖచ్చితమైన చికిత్స కోసం స్థానిక వెటర్నరీ డాక్టర్‌ను సంప్రదించండి.
                </p>
              </div>
            )}

            {activeModal === 'about' && (
              <div className="space-y-2 rounded-2xl bg-white p-4 text-sm text-[#374151]">
                <p className="font-bold text-[#14532D]">NCare - Nattu Kodi Care</p>
                <p className="text-xs text-[#6B7280]">
                  {te
                    ? 'తెలంగాణ నాటు కోళ్ల రైతుల కోసం రూపొందించిన ఆఫ్‌లైన్-రెడీ యాప్. మీ బ్యాచ్‌లు, టీకాలు, గుడ్లు, లాభనష్టాలు మరియు AI స్కాన్‌లను సులభంగా నిర్వహించండి.'
                    : 'Offline-first farm care companion built for rural Telangana country chicken farmers.'}
                </p>
              </div>
            )}

            {activeModal === 'profile' && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5">
                  <img
                    src={ASSETS.farmerAvatar}
                    alt="Raju Garu"
                    className="h-14 w-14 rounded-full border-2 border-[#14532D] object-cover object-top"
                  />
                  <div>
                    <p className="text-base font-bold text-[#14532D]">
                      {te ? 'రాజు గారు' : 'Raju Garu'}
                    </p>
                    <p className="text-xs font-semibold text-[#6B7280]">
                      {te ? 'వరంగల్, తెలంగాణ' : 'Warangal, Telangana'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'home' as ScreenId, label: te ? 'హోమ్' : 'Home' },
                    { id: 'batches' as ScreenId, label: te ? 'బ్యాచ్‌లు' : 'Batches' },
                    { id: 'ai-doctor' as ScreenId, label: 'AI Doctor' },
                    { id: 'eggs' as ScreenId, label: te ? 'గుడ్లు' : 'Eggs' },
                    { id: 'money' as ScreenId, label: te ? 'డబ్బు' : 'Money' },
                    { id: 'vaccines' as ScreenId, label: te ? 'టీకాలు' : 'Vaccines' },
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
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
