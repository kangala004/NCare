import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronRight,
  Crown,
  FileSpreadsheet,
  Globe,
  Headphones,
  Info,
  LogOut,
  MapPin,
  MessageSquare,
  PhoneCall,
  ReceiptText,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import { t } from '../../i18n/translations';
import type {
  FarmerProfile,
  Language,
  NCareSettings,
  NCareStore,
  RiskLevel,
  ScreenId,
  SellerVerificationRecord,
} from '../../types';
import { readStorage } from '../../utils/storage';
import { subscribeMySellerVerification } from '../../utils/sellerVerificationSync';
import { BackupReportModal } from './BackupReportModal';
import {
  LIVE_MARKET_CACHE_KEY,
  LiveMarketSheet,
  type LiveMarketSnapshot,
} from './LiveMarketSheet';
import { SellerVerificationModal } from './SellerVerificationModal';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';
import { getLocalPlanSnapshot } from './UpgradePlanScreen';

interface SettingsScreenProps {
  store: NCareStore;
  settings: NCareSettings;
  farmerProfile?: FarmerProfile;
  userId?: string;
  isAdmin?: boolean;
  onOpenAdminGate?: () => void;
  onChangeSettings: (next: NCareSettings) => void;
  onUpdateProfile?: (next: FarmerProfile) => void;
  onRestoreStore: (next: NCareStore) => void;
  onNavigate: (screen: ScreenId) => void;
  onClearAll: () => void;
  onDeleteAccount?: () => void;
  onOpenLogin: () => void;
  onReplaySplash: () => void;
  onLogout: () => void;
}

type ModalId = 'none' | 'settings' | 'help' | 'about' | 'profile' | 'privacy';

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
  userId,
  onOpenAdminGate,
  onChangeSettings,
  onUpdateProfile,
  onRestoreStore,
  onNavigate,
  onClearAll,
  onDeleteAccount,
  onOpenLogin,
  onReplaySplash,
  onLogout,
}: SettingsScreenProps) {
  const te = settings.language === 'te';
  const [selectedRisk, setSelectedRisk] = useState<RiskLevel>('medium');
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const [logoTapCount, setLogoTapCount] = useState(0);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [liveSheetTab, setLiveSheetTab] = useState<'none' | 'table' | 'buyers'>('none');
  const [liveSnapshot, setLiveSnapshot] = useState<LiveMarketSnapshot | null>(() =>
    readStorage<LiveMarketSnapshot | null>(LIVE_MARKET_CACHE_KEY, null)
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAcct, setConfirmDeleteAcct] = useState(false);
  const [editName, setEditName] = useState(farmerProfile?.name || '');
  const [editVillage, setEditVillage] = useState(farmerProfile?.village || '');
  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const [verificationRecord, setVerificationRecord] = useState<SellerVerificationRecord | null>(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifySubmittedToast, setVerifySubmittedToast] = useState(false);

  useEffect(() => {
    if (!userId) {
      setVerificationRecord(null);
      return;
    }
    const unsub = subscribeMySellerVerification(userId, setVerificationRecord);
    return () => unsub();
  }, [userId]);

  const isSellerVerified = verificationRecord?.status === 'approved';

  const handleOpenVerifyApply = () => {
    if (!userId) {
      onOpenLogin();
      return;
    }
    if (verificationRecord?.status === 'pending' || verificationRecord?.status === 'approved') {
      return;
    }
    setShowVerifyModal(true);
  };

  const renderSellerVerificationCard = () => {
    if (verificationRecord?.status === 'approved') {
      return (
        <div className="rounded-2xl border border-[#86EFAC] bg-[#ECFDF5] p-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <VerifiedSellerBadge verified language={settings.language} size="sm" />
            {verificationRecord.verifiedAtDate && (
              <span className="text-[11px] font-bold text-[#0B4D2E]">
                {te
                  ? `ధృవీకరించిన తేదీ: ${verificationRecord.verifiedAtDate}`
                  : `Verified on ${verificationRecord.verifiedAtDate}`}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[11.5px] font-semibold text-[#0B4D2E]">
            {te
              ? 'మీ ప్రకటనలలో కొనుగోలుదారులకు ధృవీకరించిన బ్యాడ్జ్ కనిపిస్తుంది.'
              : 'Your ads display the Verified Seller badge to buyers.'}
          </p>
        </div>
      );
    }

    if (verificationRecord?.status === 'pending') {
      return (
        <div className="rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] p-3.5 shadow-xs">
          <p className="text-[13.5px] font-extrabold text-[#C2410C]">
            {te ? 'ధృవీకరణ పెండింగ్‌లో ఉంది' : 'Verification Pending'}
          </p>
          <p className="mt-1 text-[11.5px] font-semibold text-[#9A3412]">
            {te
              ? 'మీ ధృవీకరణ పరిశీలనలో ఉంది.'
              : 'Your verification is under review.'}
          </p>
        </div>
      );
    }

    if (verificationRecord?.status === 'rejected' || verificationRecord?.status === 'removed') {
      const reason =
        verificationRecord.status === 'rejected'
          ? verificationRecord.rejectionReason
          : verificationRecord.removedReason;
      return (
        <div className="rounded-2xl border border-[#FDBA74] bg-white p-3.5 shadow-xs">
          <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
            {verificationRecord.status === 'rejected'
              ? te
                ? 'ధృవీకరణ తిరస్కరించబడింది'
                : 'Verification Rejected'
              : te
                ? 'ధృవీకరణ బ్యాడ్జ్ తొలగించబడింది'
                : 'Verification Removed'}
          </p>
          {reason && (
            <p className="mt-1 rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#991B1B]">
              {te ? `కారణం: ${reason}` : `Reason: ${reason}`}
            </p>
          )}
          <button
            type="button"
            onClick={handleOpenVerifyApply}
            className="mt-2.5 min-h-[42px] w-full rounded-xl bg-[#F97316] px-4 text-[13px] font-extrabold text-white shadow-xs active:scale-[0.99]"
          >
            {te ? 'మళ్లీ దరఖాస్తు చేయండి' : 'Apply Again'}
          </button>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs">
        <p className="text-[14px] font-extrabold text-[#0B4D2E]">
          {te ? 'ధృవీకరించిన విక్రేత అవ్వండి' : 'Become a Verified Seller'}
        </p>
        <p className="mt-0.5 text-[11.5px] font-semibold text-[#4B5C50]">
          {te
            ? 'ధృవీకరించిన విక్రేతలకు ఎక్కువ కొనుగోలుదారులు మరియు నమ్మకం లభిస్తుంది.'
            : 'Verified sellers get more buyers and trust.'}
        </p>
        <button
          type="button"
          onClick={handleOpenVerifyApply}
          className="mt-2.5 min-h-[42px] w-full rounded-xl bg-[#F97316] px-4 text-[13px] font-extrabold text-white shadow-xs active:scale-[0.99]"
        >
          {te ? 'ధృవీకరణ కోసం దరఖాస్తు చేయండి' : 'Apply for Verification'}
        </button>
      </div>
    );
  };

  const regionalLive = liveSnapshot?.markets.find((m) => m.state === 'TS' || m.state === 'AP');

  const marketPrices: RateItem[] = [
    {
      id: 'eggs',
      titleTe: 'గుడ్ల ట్రే (12)',
      titleEn: 'Egg Tray (12)',
      price: regionalLive?.eggTray12 || settings.eggPriceEach * 12,
      delta: regionalLive?.eggDelta
        ? `${regionalLive.eggDelta.startsWith('-') ? '▼' : '▲'} ${regionalLive.eggDelta.replace(/^[+-]/, '')}`
        : '—',
      up: regionalLive?.eggDelta ? !regionalLive.eggDelta.startsWith('-') : true,
    },
    {
      id: 'chicken',
      titleTe: 'నాటు కోడి (కిలో)',
      titleEn: 'Native chicken (kg)',
      price: regionalLive?.naatuKodiPerKg || 0,
      delta: regionalLive?.chickenDelta
        ? `${regionalLive.chickenDelta.startsWith('-') ? '▼' : '▲'} ${regionalLive.chickenDelta.replace(/^[+-]/, '')}`
        : '—',
      up: regionalLive?.chickenDelta ? !regionalLive.chickenDelta.startsWith('-') : true,
    },
    {
      id: 'feed',
      titleTe: 'మేత (కిలో)',
      titleEn: 'Feed (kg)',
      price: regionalLive?.feedPerKg || settings.feedPricePerKg || 38,
      delta: regionalLive?.feedDelta
        ? `${regionalLive.feedDelta.startsWith('-') ? '▼' : '▲'} ${regionalLive.feedDelta.replace(/^[+-]/, '')}`
        : '—',
      up: regionalLive?.feedDelta ? regionalLive.feedDelta.startsWith('-') : false,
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
            className="h-full w-full object-cover object-center"
          />
          {/* Subtle gradient overlay */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/15" />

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
                      <span className="block text-[15px] font-bold text-[#1A1F1C]">
                        {te ? row.teLabel : row.enLabel}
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
                  {t(settings.language, 'liveRates')}
                </h1>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLiveSheetTab('buyers')}
              className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-[#F3F4F6] px-3 py-1.5 text-[12px] font-semibold text-[#374151] transition-colors hover:bg-[#E5E7EB]"
            >
              <span>{te ? 'కొనుగోలుదారులు' : 'Buyers'}</span>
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
                    {row.id === 'eggs' ? (
                      <MapPin className="h-5 w-5 fill-[#FF7A00] text-white" strokeWidth={1.8} />
                    ) : row.id === 'chicken' ? (
                      <RoosterRowIcon />
                    ) : (
                      <FeedBagIcon />
                    )}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate text-[15.5px] font-bold text-[#1A1F1C]">
                      {te ? row.titleTe : row.titleEn}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-[18px] font-extrabold text-[#111827]">
                    {row.price > 0 ? `₹${row.price}` : '—'}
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

        {/* Plan Expired Banner (click opens Upgrade Plan) */}
        {(() => {
          const planSnap = getLocalPlanSnapshot(userId);
          if (!planSnap.expired) return null;
          return (
            <button
              type="button"
              onClick={() => onNavigate('upgrade-plan')}
              className="mt-2 flex w-full items-center justify-between gap-2.5 bg-[#FEF2F2] px-4 py-3 text-left border-y border-[#FECACA] active:bg-[#FEE2E2]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#DC2626]" strokeWidth={2.2} />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-extrabold text-[#991B1B]">
                    {te ? 'మీ ప్లాన్ గడువు ముగిసింది' : 'Your Plan Has Expired'}
                  </p>
                  <p className="truncate text-[11px] font-semibold text-[#B91C1C]">
                    {te ? 'అప్‌గ్రేడ్ చేయడానికి ఇక్కడ క్లిక్ చేయండి' : 'Tap here to upgrade now'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-[#F97316] px-2.5 py-1 text-[11px] font-extrabold text-white">
                {te ? 'అప్‌గ్రేడ్' : 'Upgrade'}
              </span>
            </button>
          );
        })()}

        {/* Seller Verification Status / Apply Card */}
        <div className="mt-2 px-3">
          {verifySubmittedToast && (
            <div className="mb-2 rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0]">
              {te
                ? 'మీ ధృవీకరణ పరిశీలనలో ఉంది.'
                : 'Your verification is under review.'}
            </div>
          )}
          {renderSellerVerificationCard()}
        </div>

        {/* 4. SETTINGS LIST (White background, My Plan + existing rows) */}
        <section className="mt-2 bg-white px-4 py-1 shadow-[0_2px_10px_rgba(20,83,45,0.04)]">
          <div className="divide-y divide-[#EFECE4]">
            {/* My Plan Card Row (opens Upgrade Plan screen) */}
            {(() => {
              const planSnap = getLocalPlanSnapshot(userId);
              const planTitle = planSnap.expired
                ? te
                  ? 'గడువు ముగిసింది'
                  : 'Expired'
                : planSnap.planKey === 'yearly'
                  ? te
                    ? 'వార్షిక'
                    : 'Yearly'
                  : planSnap.planKey === 'monthly'
                    ? te
                      ? 'నెలవారీ'
                      : 'Monthly'
                    : te
                      ? 'ఉచిత ట్రయల్'
                      : 'Free Trial';
              return (
                <button
                  type="button"
                  onClick={() => onNavigate('upgrade-plan')}
                  className="flex min-h-[54px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFEDD5] text-[#F97316]">
                      <Crown className="h-4.5 w-4.5" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-[#0B4D2E]">
                        {te ? 'నా ప్లాన్' : 'My Plan'}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                        {planSnap.expired
                          ? te
                            ? 'ప్లాన్ గడువు ముగిసింది • అప్‌గ్రేడ్ చేయండి'
                            : 'Expired • Tap to upgrade'
                          : te
                            ? `${planTitle} • ${planSnap.daysLeft} రోజులు మిగిలి ఉన్నాయి`
                            : `${planTitle} • ${planSnap.daysLeft} days left`}
                      </p>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#15803D]">
                    {te ? 'అప్‌గ్రేడ్' : 'Upgrade'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })()}

            {/* Row 0a: My Partner Profile */}
            <button
              type="button"
              onClick={() => onNavigate('my-partner-profile')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Store className="h-5 w-5 shrink-0 text-[#0B4D2E]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#0B4D2E]">
                  {te ? 'నా భాగస్వామి ప్రొఫైల్' : 'My Partner Profile'}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 0: My Profile (phone number shown ONLY here) */}
            <button
              type="button"
              onClick={() => {
                setEditName(farmerProfile?.name || '');
                setEditVillage(farmerProfile?.village || '');
                setProfileSavedToast(false);
                setActiveModal('profile');
              }}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <User className="h-5 w-5 shrink-0 text-[#14532D]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'profileTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 0b: My Deal Receipts */}
            <button
              type="button"
              onClick={() => onNavigate('my-deal-receipts')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <ReceiptText className="h-5 w-5 shrink-0 text-[#0B4D2E]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#0B4D2E]">
                  {te ? 'నా ఒప్పంద రసీదులు' : 'My Deal Receipts'}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 0c: My Chats */}
            <button
              type="button"
              onClick={() => onNavigate('my-chats')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <MessageSquare className="h-5 w-5 shrink-0 text-[#0B4D2E]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#0B4D2E]">
                  {te ? 'నా చాట్‌లు' : 'My Chats'}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 1: Settings */}
            <button
              type="button"
              onClick={() => setActiveModal('settings')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Settings className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'settingsTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 2: Alerts */}
            <button
              type="button"
              onClick={() => onNavigate('vaccines')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Bell className="h-5 w-5 shrink-0 fill-[#52525B] text-[#52525B]" strokeWidth={1.8} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'alertsTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 2b: Reminder Settings */}
            <button
              type="button"
              onClick={() => onNavigate('reminder-settings')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Volume2 className="h-5 w-5 shrink-0 text-[#0B4D2E]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#0B4D2E]">
                  {te ? 'రిమైండర్ సెట్టింగ్‌లు' : 'Reminder Settings'}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 3: Language */}
            <button
              type="button"
              onClick={toggleLang}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Globe className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'languageTitle')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-[#14532D]">
                <span>{te ? 'తెలుగు' : 'English'}</span>
                <ChevronRight className="h-4.5 w-4.5 text-[#6B7280]" />
              </div>
            </button>

            {/* Row 4: Help */}
            <button
              type="button"
              onClick={() => setActiveModal('help')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Headphones className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'helpTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 5: About */}
            <button
              type="button"
              onClick={() => setActiveModal('about')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FFFBF0]"
            >
              <div className="flex items-center gap-3.5">
                <Info className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {t(settings.language, 'aboutTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 6: Backup & Report */}
            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#F0FDF4]"
            >
              <div className="flex items-center gap-3.5">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#14532D]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#14532D]">
                  {t(settings.language, 'backupTitle')}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
            </button>

            {/* Row 6b: Privacy Policy */}
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#F0FDF4]"
            >
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#52525B]" strokeWidth={2} />
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {te ? 'ప్రైవసీ పాలసీ' : 'Privacy Policy'}
                </p>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" />
            </button>

            {/* Row 7: Admin Panel hidden from Settings UI — open via 5 taps on About logo or ?admin=1 */}

            {/* Row 8: Logout / Login */}
            <button
              type="button"
              onClick={() => (farmerProfile?.mobile ? onLogout() : onOpenLogin())}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left transition-colors active:bg-[#FEF2F2]"
            >
              <div className="flex items-center gap-3.5">
                <LogOut
                  className={`h-5 w-5 shrink-0 ${
                    farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#14532D]'
                  }`}
                  strokeWidth={2}
                />
                <p
                  className={`text-[15px] font-bold ${
                    farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#14532D]'
                  }`}
                >
                  {farmerProfile?.mobile
                    ? t(settings.language, 'logoutBtn')
                    : t(settings.language, 'loginHeading')}
                </p>
              </div>
              <ChevronRight
                className={`h-4.5 w-4.5 shrink-0 ${
                  farmerProfile?.mobile ? 'text-[#B91C1C]' : 'text-[#6B7280]'
                }`}
              />
            </button>
          </div>
        </section>
      </div>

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
                  ? t(settings.language, 'settingsTitle')
                  : activeModal === 'help'
                    ? t(settings.language, 'helpTitle')
                    : activeModal === 'about'
                      ? t(settings.language, 'aboutTitle')
                      : activeModal === 'privacy'
                        ? te ? 'ప్రైవసీ పాలసీ' : 'Privacy Policy'
                        : t(settings.language, 'profileTitle')}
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
              <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-0.5">
                <div className="rounded-2xl bg-white p-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                      {te ? 'ఫామ్ పేరు' : 'Farm Name'}
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={settings.farmName || ''}
                      onChange={(e) =>
                        onChangeSettings({ ...settings, farmName: e.target.value })
                      }
                      placeholder={te ? 'ఉదా: SV నాటుకోడి ఫామ్' : 'e.g. SV Native Poultry Farm'}
                      className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] px-3 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                      {te ? 'ఫామ్ ప్రాంతం / ఊరు' : 'Farm Location'}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={settings.farmLocation || ''}
                      onChange={(e) =>
                        onChangeSettings({ ...settings, farmLocation: e.target.value })
                      }
                      placeholder={te ? 'గ్రామం, మండలం, జిల్లా' : 'Village, Mandal, District'}
                      className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] px-3 text-sm font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-[#EFECE4] pt-3">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                        {te ? 'ఉదయం రిమైండర్' : 'Morning Alert'}
                      </span>
                      <input
                        type="time"
                        value={settings.morningRemindTime || '08:00'}
                        onChange={(e) =>
                          onChangeSettings({ ...settings, morningRemindTime: e.target.value })
                        }
                        className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] px-2 text-xs font-bold"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                        {te ? 'సాయంత్రం రిమైండర్' : 'Evening Alert'}
                      </span>
                      <input
                        type="time"
                        value={settings.eveningRemindTime || '18:00'}
                        onChange={(e) =>
                          onChangeSettings({ ...settings, eveningRemindTime: e.target.value })
                        }
                        className="h-10 w-full rounded-xl border border-[#EAE0C8] bg-[#FFFBF0] px-2 text-xs font-bold"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EFECE4] pt-3">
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

                <div className="space-y-2">
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-[#FDBA74] bg-white text-xs font-bold text-[#C2410C]"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{te ? 'ఫామ్ డేటా రీసెట్ చేయండి' : 'Reset Farm Records'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                        setActiveModal('none');
                      }}
                      className="min-h-[44px] w-full rounded-2xl bg-[#EA580C] text-xs font-bold text-white"
                    >
                      {te ? 'రీసెట్ నిర్ధారించండి' : 'Confirm Reset'}
                    </button>
                  )}

                  {onDeleteAccount && (
                    !confirmDeleteAcct ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAcct(true)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] text-xs font-extrabold text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>{te ? 'ఖాతా తొలగించండి' : 'Delete Account Permanently'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteAcct(false);
                          setActiveModal('none');
                          onDeleteAccount();
                        }}
                        className="min-h-[44px] w-full rounded-2xl bg-[#DC2626] text-xs font-extrabold text-white"
                      >
                        {te ? 'ఖాతా & డేటా శాశ్వతంగా తొలగించండి' : 'Confirm Permanent Deletion'}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {activeModal === 'privacy' && (
              <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs font-medium leading-relaxed text-[#374151]">
                <p className="font-extrabold text-[#14532D]">
                  {te ? 'మీ డేటా మీదే — పూర్తి భద్రత' : 'Your Farm Data Stays Private'}
                </p>
                <p>
                  {te
                    ? '• మీ బ్యాచ్‌లు, గుడ్లు, ఖర్చులు మరియు టీకాల వివరాలు మీ ఖాతా కింద మాత్రమే (users/{uid}) భద్రపరచబడతాయి.'
                    : '• Your batches, egg logs, money ledger, and vaccine schedules are strictly private under your own account.'}
                </p>
                <p>
                  {te
                    ? '• మీ ఫోన్ నంబర్ కమ్యూనిటీ చాట్ లేదా ఇతర షేర్డ్ స్క్రీన్లలో కనిపించదు — ప్రొఫైల్‌లో మాత్రమే ఉంటుంది.'
                    : '• Your phone number is hidden on shared screens and shown only inside your private profile (unless you choose to publish a marketplace ad).'}
                </p>
                <p>
                  {te
                    ? '• మీరు ఎప్పుడైనా JSON/Excel బ్యాకప్ డౌన్‌లోడ్ చేసుకోవచ్చు లేదా Settings → Delete Account ద్వారా మీ ఖాతాను తొలగించుకోవచ్చు.'
                    : '• You can export a full backup anytime or permanently delete your account from Settings → Delete Account.'}
                </p>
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
                  {te
                    ? 'ఇది సూచన మాత్రమే. ఖచ్చితమైన చికిత్స కోసం స్థానిక వెటర్నరీ డాక్టర్‌ను సంప్రదించండి.'
                    : 'For guidance only. Consult a local veterinarian for exact treatment.'}
                </p>
              </div>
            )}

            {activeModal === 'about' && (
              <div className="space-y-3 rounded-2xl bg-white p-4 text-center text-sm text-[#374151]">
                <img
                  src={ASSETS.logoEmblem}
                  alt={
                    te
                      ? 'KodiMitra - కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
                      : 'KodiMitra - Poultry, Goat & Sheep Farm Companion'
                  }
                  onClick={() => {
                    const next = logoTapCount + 1;
                    if (next >= 5) {
                      setLogoTapCount(0);
                      setActiveModal('none');
                      onOpenAdminGate?.();
                    } else {
                      setLogoTapCount(next);
                    }
                  }}
                  className="mx-auto h-24 w-24 cursor-pointer object-contain select-none"
                />
                <p className="text-lg font-extrabold leading-tight">
                  <span className="text-[#0B4D2E]">Kodi</span>
                  <span className="text-[#F97316]">Mitra</span>
                </p>
                <p className="text-xs font-extrabold text-[#0B4D2E]">
                  {te
                    ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
                    : 'Poultry, Goat & Sheep Farm Companion'}
                </p>
                <p className="text-xs font-semibold leading-relaxed text-[#4B5C50]">
                  {te
                    ? 'కోళ్లు, బాతులు, కౌజు పిట్టలు, టర్కీ, గిన్నె కోళ్లు, మేకలు, గొర్రెల పెంపకందారుల కోసం.'
                    : 'For poultry, duck, quail, turkey, guinea fowl, goat and sheep farmers.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const shareText = te
                      ? `KodiMitra\nకోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు\n${window.location.origin}`
                      : `KodiMitra\nPoultry, Goat & Sheep Farm Companion\n${window.location.origin}`;
                    if (navigator.share) {
                      void navigator.share({
                        title: 'KodiMitra',
                        text: shareText,
                        url: window.location.origin,
                      }).catch(() => undefined);
                    } else if (navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(shareText).catch(() => undefined);
                    }
                  }}
                  className="mx-auto inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#F97316] px-5 text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
                >
                  {te ? 'యాప్ షేర్ చేయండి' : 'Share App'}
                </button>
              </div>
            )}

            {activeModal === 'profile' && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={ASSETS.farmerAvatar}
                      alt={farmerProfile?.name || t(settings.language, 'farmerDefault')}
                      className="h-14 w-14 shrink-0 rounded-full border-2 border-[#14532D] object-cover object-top"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-base font-bold text-[#14532D]">
                          {farmerProfile?.name || t(settings.language, 'farmerDefault')}
                        </p>
                        <VerifiedSellerBadge
                          verified={isSellerVerified}
                          language={settings.language}
                          size="xs"
                        />
                      </div>
                      {farmerProfile?.mobile ? (
                        <p className="text-xs font-bold text-[#16A34A] tabular-nums">
                          +91 {farmerProfile.mobile.slice(0, 5)} {farmerProfile.mobile.slice(5)}
                        </p>
                      ) : (
                        <p className="text-xs text-[#6B7280]">
                          {t(settings.language, 'tapForLocation')}
                        </p>
                      )}
                      <p className="mt-0.5 text-[10.5px] text-[#6B7280]">
                        {t(settings.language, 'phonePrivateHint')}
                      </p>
                    </div>
                  </div>

                  {farmerProfile && onUpdateProfile && (
                    <div className="space-y-2 border-t border-[#EFECE4] pt-3">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder={t(settings.language, 'farmerNameLabel')}
                        className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
                      />
                      <input
                        type="text"
                        value={editVillage}
                        onChange={(e) => setEditVillage(e.target.value)}
                        placeholder={t(settings.language, 'villageLabel')}
                        className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-semibold text-[#1A1F1C]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProfile({
                            ...farmerProfile,
                            name: editName.trim() || farmerProfile.name,
                            village: editVillage.trim(),
                          });
                          setProfileSavedToast(true);
                          window.setTimeout(() => setProfileSavedToast(false), 2000);
                        }}
                        className="min-h-[42px] w-full rounded-xl bg-[#14532D] text-xs font-extrabold text-white"
                      >
                        {profileSavedToast
                          ? t(settings.language, 'profileSaved')
                          : t(settings.language, 'save')}
                      </button>
                    </div>
                  )}
                </div>

                {renderSellerVerificationCard()}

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
                    { id: 'upgrade-plan' as ScreenId, label: te ? '👑 ప్లాన్ అప్‌గ్రేడ్' : '👑 Upgrade Plan' },
                    { id: 'plans-shop' as ScreenId, label: te ? '🛒 పార్ట్‌నర్ షాప్' : '🛒 Partner Shop' },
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

      {showVerifyModal && userId && (
        <SellerVerificationModal
          uid={userId}
          language={settings.language}
          farmerProfile={farmerProfile}
          existingRecord={verificationRecord}
          onClose={() => setShowVerifyModal(false)}
          onSubmitted={() => {
            setShowVerifyModal(false);
            setVerifySubmittedToast(true);
            window.setTimeout(() => setVerifySubmittedToast(false), 5000);
          }}
        />
      )}
    </div>
  );
}
