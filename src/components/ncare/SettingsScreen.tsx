import { useState } from 'react';
import {
  Bell,
  ChevronRight,
  Globe,
  HelpCircle,
  Info,
  MapPin,
  PhoneCall,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Language, NCareSettings, ScreenId } from '../../types';

interface SettingsScreenProps {
  settings: NCareSettings;
  onChangeSettings: (next: NCareSettings) => void;
  onNavigate: (screen: ScreenId) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

export function SettingsScreen({
  settings,
  onChangeSettings,
  onNavigate,
  onResetSample,
  onClearAll,
}: SettingsScreenProps) {
  const te = settings.language === 'te';
  const [confirmClear, setConfirmClear] = useState(false);

  const marketPrices = [
    {
      nameTe: 'వరంగల్ మార్కెట్ (ట్రే గుడ్లు)',
      nameEn: 'Warangal Egg Tray (12)',
      price: '₹96',
      delta: '▲ ₹6',
      up: true,
    },
    {
      nameTe: 'నాటు కోడి (కిలో)',
      nameEn: 'Native Chicken (kg)',
      price: '₹320',
      delta: '▲ ₹20',
      up: true,
    },
    {
      nameTe: 'మేత (కిలో)',
      nameEn: 'Feed (kg)',
      price: `₹${settings.feedPricePerKg}`,
      delta: '▼ ₹2',
      up: false,
    },
  ];

  const toggleLang = () => {
    const next: Language = te ? 'en' : 'te';
    onChangeSettings({ ...settings, language: next });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
          {te ? 'మార్కెట్ & సెట్టింగ్స్' : 'Market & Settings'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te ? 'తెలంగాణ ధరలు మరియు యాప్ సెట్టింగ్స్' : 'Today rates & app preferences'}
        </p>
      </div>

      {/* Market Prices Card matching Reference Right Phone */}
      <section className="ncare-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[#14532D]">
            <MapPin className="h-5 w-5 text-[#FF7A00]" />
            <h2 className="text-[17px] font-bold">
              {te ? 'మార్కెట్ ధరలు' : 'Market Prices'}
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'వరంగల్' : 'Warangal'}
          </span>
        </div>

        <div className="divide-y divide-[#F2E9D2]">
          {marketPrices.map((row) => (
            <div key={row.nameEn} className="flex items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-[#1A1F1C]">
                  {te ? row.nameTe : row.nameEn}
                </p>
                <p className="text-[11px] text-[#4B5C50]">{row.nameEn}</p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="text-[16px] font-extrabold text-[#1A1F1C]">
                  {row.price}
                </span>
                <span
                  className={`ml-2 text-xs font-bold ${
                    row.up ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {row.delta}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Farm Photo Banner */}
      <div className="overflow-hidden rounded-[20px] border border-[#EAE0C8] shadow-sm">
        <img
          src={ASSETS.hero}
          alt="Telangana native chicken farm"
          className="h-36 w-full object-cover"
        />
      </div>

      {/* Settings List with Icons */}
      <section className="ncare-card divide-y divide-[#F2E9D2] px-4 py-1">
        <button
          type="button"
          onClick={toggleLang}
          className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left"
        >
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-[#14532D]" />
            <div>
              <p className="text-[15px] font-bold text-[#1A1F1C]">
                {te ? 'భాష: తెలుగు' : 'Language: English'}
              </p>
              <p className="text-[11px] text-[#4B5C50]">
                {te ? 'English కోసం నొక్కండి' : 'Tap to switch to Telugu'}
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-[#FFF3E0] px-2.5 py-1 text-xs font-bold text-[#FF7A00]">
            {te ? 'TE / EN' : 'EN / TE'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vaccines')}
          className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left"
        >
          <div className="flex items-center gap-3">
            <Bell className="h-5 w-5 text-[#FF7A00]" />
            <div>
              <p className="text-[15px] font-bold text-[#1A1F1C]">
                {te ? 'అలర్ట్‌లు & టీకాలు' : 'Alerts & Vaccines'}
              </p>
              <p className="text-[11px] text-[#4B5C50]">Alerts & Schedule</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#4B5C50]" />
        </button>

        <div className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <Settings className="h-5 w-5 text-[#4B5C50]" />
            <div>
              <p className="text-[15px] font-bold text-[#1A1F1C]">
                {te ? 'మేత ధర (కిలో ₹)' : 'Feed Price (₹/kg)'}
              </p>
            </div>
          </div>
          <input
            type="number"
            min={10}
            max={150}
            value={settings.feedPricePerKg}
            onChange={(e) =>
              onChangeSettings({
                ...settings,
                feedPricePerKg: Math.max(1, Number(e.target.value) || 32),
              })
            }
            className="h-10 w-20 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] text-center text-sm font-bold tabular-nums"
          />
        </div>

        <a
          href="tel:1962"
          className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2 text-left"
        >
          <div className="flex items-center gap-3">
            <HelpCircle className="h-5 w-5 text-[#14532D]" />
            <div>
              <p className="text-[15px] font-bold text-[#1A1F1C]">
                {te ? 'సహాయం (1962 హెల్ప్‌లైన్)' : 'Help (1962 Helpline)'}
              </p>
              <p className="text-[11px] text-[#4B5C50]">Toll-free veterinary support</p>
            </div>
          </div>
          <PhoneCall className="h-4 w-4 text-[#14532D]" />
        </a>

        <div className="flex min-h-[50px] items-center gap-3 py-2">
          <Info className="h-5 w-5 text-[#4B5C50]" />
          <p className="text-xs font-semibold text-[#4B5C50]">
            NCare · Nattu Kodi Care · Offline Ready
          </p>
        </div>
      </section>

      {/* Data Controls */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onResetSample}
          className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#14532D]/30 bg-white text-xs font-bold text-[#14532D]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{te ? 'నమూనా డేటా' : 'Reset Sample'}</span>
        </button>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#FCA5A5] bg-white text-xs font-bold text-[#C62828]"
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
            }}
            className="min-h-[46px] rounded-2xl bg-[#C62828] text-xs font-bold text-white"
          >
            {te ? 'నిర్ధారించండి' : 'Confirm'}
          </button>
        )}
      </div>
    </div>
  );
}
