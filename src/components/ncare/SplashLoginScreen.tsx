import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Phone,
  RefreshCw,
  HeartPulse,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Syringe,
  User,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { FarmerProfile, Language } from '../../types';
import { getTodayISO } from '../../utils/storage';
import { RoosterLogo } from './RoosterLogo';

interface SplashLoginScreenProps {
  mode: 'splash' | 'login';
  language: Language;
  initialProfile?: FarmerProfile;
  onToggleLanguage: () => void;
  onSplashDone: () => void;
  onComplete: (profile: FarmerProfile) => void;
  onSkip: () => void;
}

type LoginStep = 'details' | 'otp';

function generateDemoOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function formatMobileDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 10);
  if (clean.length <= 5) return clean;
  return `${clean.slice(0, 5)} ${clean.slice(5)}`;
}

export function SplashLoginScreen({
  mode,
  language,
  initialProfile,
  onToggleLanguage,
  onSplashDone,
  onComplete,
  onSkip,
}: SplashLoginScreenProps) {
  const te = language === 'te';

  // Login form state
  const [step, setStep] = useState<LoginStep>('details');
  const [name, setName] = useState(initialProfile?.name || '');
  const [mobile, setMobile] = useState(initialProfile?.mobile || '');
  const [error, setError] = useState('');

  // OTP state
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '']);
  const [resendTimer, setResendTimer] = useState(0);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (mode !== 'splash') return;
    const doneTimer = window.setTimeout(() => {
      onSplashDone();
    }, 2500);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [mode, onSplashDone]);

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [step, resendTimer]);

  const handleSendOtp = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = name.trim();
    const cleanMobile = mobile.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setError(te ? 'దయచేసి మీ పేరు నమోదు చేయండి (కనీసం 2 అక్షరాలు).' : 'Please enter your name (at least 2 letters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError(te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.' : 'Enter a valid 10-digit Indian mobile number.');
      return;
    }

    const code = generateDemoOtp();
    setGeneratedOtp(code);
    setOtpDigits(['', '', '', '']);
    setResendTimer(30);
    setError('');
    setStep('otp');

    window.setTimeout(() => {
      otpRefs.current[0]?.focus();
    }, 120);
  };

  const handleResendOtp = () => {
    if (resendTimer > 0) return;
    const code = generateDemoOtp();
    setGeneratedOtp(code);
    setOtpDigits(['', '', '', '']);
    setResendTimer(30);
    setError('');
    otpRefs.current[0]?.focus();
  };

  const handleAutoFillOtp = () => {
    if (!generatedOtp) return;
    setOtpDigits(generatedOtp.split(''));
    setError('');
  };

  const handleOtpChange = (idx: number, raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      return;
    }

    // Handle paste of full 4-digit OTP
    if (digitsOnly.length > 1) {
      const slice = digitsOnly.slice(0, 4).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        slice.forEach((d, i) => {
          next[i] = d;
        });
        return next;
      });
      setError('');
      otpRefs.current[Math.min(3, slice.length - 1)]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[idx] = digitsOnly;
      return next;
    });
    setError('');
    if (idx < 3) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyOtp = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length !== 4) {
      setError(te ? '4 అంకెల OTP పూర్తిగా నమోదు చేయండి.' : 'Please enter all 4 OTP digits.');
      return;
    }
    if (entered !== generatedOtp) {
      setError(te ? 'OTP తప్పుగా ఉంది. పై ఉన్న కోడ్ చూసి మళ్లీ నమోదు చేయండి.' : 'Incorrect OTP. Check the code shown above and retry.');
      return;
    }

    setError('');
    setVerifiedSuccess(true);
    window.setTimeout(() => {
      onComplete({
        name: name.trim(),
        mobile: mobile.replace(/\D/g, ''),
        verifiedAt: getTodayISO(),
      });
    }, 650);
  };

  if (mode === 'splash') {
    const features = [
      {
        icon: HeartPulse,
        en: 'Healthy Care',
        te: 'ఆరోగ్య సంరక్షణ',
        ring: 'border-[#16A34A]/35 bg-[#16A34A]/10 text-[#14532D]',
      },
      {
        icon: ScanLine,
        en: 'AI Scanner',
        te: 'AI స్కానర్',
        ring: 'border-[#F97316]/35 bg-[#F97316]/10 text-[#F97316]',
      },
      {
        icon: Syringe,
        en: 'Vaccination',
        te: 'టీకాలు',
        ring: 'border-[#14532D]/30 bg-[#14532D]/10 text-[#14532D]',
      },
      {
        icon: ShoppingBag,
        en: 'Buy & Sell',
        te: 'కొనుగోలు & అమ్మకం',
        ring: 'border-[#F97316]/35 bg-[#16A34A]/10 text-[#16A34A]',
      },
    ];

    return (
      <div
        aria-label="SV Farms — Nattu Kodi Care / నాటుకోడి కేర్"
        className="fixed inset-0 z-50 flex h-[100dvh] w-[100vw] flex-col justify-between overflow-hidden bg-[#FFFDF0] select-none"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Subtle very light green curved leaf background pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 430 900"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Flowing corner ribbons inspired by clean cream leaf aesthetic */}
          <path
            d="M275 -20 C305 70, 365 115, 455 180 L455 -20 Z"
            fill="#16A34A"
            fillOpacity="0.06"
          />
          <path
            d="M295 -10 C320 65, 385 112, 445 190"
            fill="none"
            stroke="#16A34A"
            strokeOpacity="0.16"
            strokeWidth="1.5"
          />
          <path
            d="M325 -15 C345 50, 398 95, 450 165"
            fill="none"
            stroke="#F97316"
            strokeOpacity="0.14"
            strokeWidth="1.2"
          />

          {/* Top-left delicate leaf sprigs */}
          <g fill="none" stroke="#16A34A" strokeOpacity="0.13" strokeWidth="1.2">
            <path d="M-12 110 C22 102, 52 124, 62 162 C26 164, -2 142, -12 110 Z" />
            <path d="M-12 110 C18 128, 42 144, 62 162" />
            <path d="M16 58 C34 86, 30 116, 10 138 C-4 114, 0 82, 16 58 Z" />
            <path d="M16 58 C14 88, 12 114, 10 138" />
          </g>

          {/* Mid-right faint leaf outlines */}
          <g fill="none" stroke="#16A34A" strokeOpacity="0.12" strokeWidth="1.2">
            <path d="M442 290 C406 286, 378 310, 368 346 C404 348, 432 326, 442 290 Z" />
            <path d="M442 290 C414 310, 390 328, 368 346" />
          </g>

          {/* Mid-left faint leaf outlines */}
          <g fill="none" stroke="#16A34A" strokeOpacity="0.11" strokeWidth="1.1">
            <path d="M-8 430 C24 422, 54 440, 68 470 C34 476, 6 458, -8 430 Z" />
            <path d="M-8 430 C22 446, 44 458, 68 470" />
            <path d="M32 505 C56 492, 82 502, 92 526 C64 534, 42 524, 32 505 Z" />
          </g>

          {/* Scattered tiny botanical dots */}
          <circle cx="350" cy="118" r="2.2" fill="#16A34A" fillOpacity="0.12" />
          <circle cx="368" cy="132" r="1.8" fill="#F97316" fillOpacity="0.14" />
          <circle cx="336" cy="136" r="1.5" fill="#16A34A" fillOpacity="0.1" />
          <circle cx="72" cy="196" r="2" fill="#F97316" fillOpacity="0.12" />
          <circle cx="88" cy="212" r="1.6" fill="#16A34A" fillOpacity="0.1" />
          <circle cx="356" cy="442" r="2" fill="#16A34A" fillOpacity="0.1" />
        </svg>

        {/* Center Brand Stack (Top Logo -> Name -> Subtitle -> Telugu -> Divider -> Tagline -> 4 Features) */}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-5 pt-3 pb-1 text-center animate-sv-splash-rise">
          {/* 2. Top Center Circular Logo: colorful Nattu Kodi rooster, green leaf wreath, orange sun behind */}
          <div className="relative flex h-[clamp(124px,21dvh,172px)] w-[clamp(124px,21dvh,172px)] shrink-0 items-center justify-center">
            {/* Green Leaf Wreath Ring SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              className="absolute inset-0 h-full w-full"
            >
              {/* Soft outer ring */}
              <circle
                cx="100"
                cy="100"
                r="82"
                fill="#FFFDF0"
                stroke="#16A34A"
                strokeOpacity="0.28"
                strokeWidth="2"
              />
              {/* Orange sun glow behind rooster */}
              <circle cx="100" cy="88" r="44" fill="#F97316" fillOpacity="0.18" />
              <circle cx="100" cy="84" r="28" fill="#F97316" fillOpacity="0.34" />

              {/* Left Wreath Branch */}
              <path
                d="M100 183 C46 183, 18 140, 20 96 C22 58, 42 30, 72 19"
                fill="none"
                stroke="#14532D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Right Wreath Branch */}
              <path
                d="M100 183 C154 183, 182 140, 180 96 C178 58, 158 30, 128 19"
                fill="none"
                stroke="#14532D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* Left wreath leaves */}
              <g>
                <path d="M23 128 C8 122, 5 108, 12 100 C24 106, 28 118, 23 128 Z" fill="#16A34A" />
                <path d="M27 148 C14 146, 8 134, 15 125 C26 129, 32 139, 27 148 Z" fill="#14532D" />
                <path d="M40 165 C28 167, 20 158, 24 148 C35 148, 43 156, 40 165 Z" fill="#16A34A" />
                <path d="M62 177 C52 183, 40 177, 41 167 C52 164, 61 169, 62 177 Z" fill="#14532D" />
                <path d="M20 98 C7 89, 8 74, 17 69 C26 78, 27 89, 20 98 Z" fill="#14532D" />
                <path d="M29 70 C19 59, 24 44, 34 42 C41 52, 38 63, 29 70 Z" fill="#16A34A" />
                <path d="M49 43 C42 30, 50 18, 60 20 C64 31, 58 40, 49 43 Z" fill="#16A34A" />
                <path d="M68 25 C67 13, 77 7, 85 13 C82 22, 75 26, 68 25 Z" fill="#14532D" />
              </g>

              {/* Right wreath leaves */}
              <g transform="translate(200,0) scale(-1,1)">
                <path d="M23 128 C8 122, 5 108, 12 100 C24 106, 28 118, 23 128 Z" fill="#16A34A" />
                <path d="M27 148 C14 146, 8 134, 15 125 C26 129, 32 139, 27 148 Z" fill="#14532D" />
                <path d="M40 165 C28 167, 20 158, 24 148 C35 148, 43 156, 40 165 Z" fill="#16A34A" />
                <path d="M62 177 C52 183, 40 177, 41 167 C52 164, 61 169, 62 177 Z" fill="#14532D" />
                <path d="M20 98 C7 89, 8 74, 17 69 C26 78, 27 89, 20 98 Z" fill="#14532D" />
                <path d="M29 70 C19 59, 24 44, 34 42 C41 52, 38 63, 29 70 Z" fill="#16A34A" />
                <path d="M49 43 C42 30, 50 18, 60 20 C64 31, 58 40, 49 43 Z" fill="#16A34A" />
                <path d="M68 25 C67 13, 77 7, 85 13 C82 22, 75 26, 68 25 Z" fill="#14532D" />
              </g>

              {/* Small orange accent berry at bottom knot */}
              <circle cx="100" cy="183" r="4" fill="#F97316" />
              <circle cx="91" cy="181" r="2.2" fill="#16A34A" />
              <circle cx="109" cy="181" r="2.2" fill="#16A34A" />
            </svg>

            {/* Inner circular emblem holding the real colorful Nattu Kodi rooster */}
            <div className="relative z-10 flex h-[68%] w-[68%] items-center justify-center overflow-hidden rounded-full border-2 border-[#14532D]/15 bg-gradient-to-b from-[#F97316]/20 via-[#FFFDF0] to-[#16A34A]/10 shadow-[0_6px_18px_rgba(20,83,45,0.14)]">
              <img
                src={ASSETS.logoEmblem}
                alt="SV Farms Nattu Kodi Rooster Emblem"
                className="h-[92%] w-[92%] object-contain drop-shadow-[0_2px_6px_rgba(20,83,45,0.18)]"
              />
            </div>
          </div>

          {/* 3. App Name: "SV" dark green bold + leaf on V + "Farms" orange script */}
          <h1 className="mt-[clamp(6px,1.4dvh,14px)] flex items-baseline justify-center gap-1.5 leading-none tracking-tight">
            <span className="font-sv-serif relative inline-block text-[clamp(38px,6.8dvh,54px)] font-extrabold text-[#14532D]">
              SV
              {/* Small green leaf perched on letter V */}
              <svg
                aria-hidden="true"
                viewBox="0 0 28 22"
                className="absolute -right-2 -top-1.5 h-[16px] w-[20px] rotate-12"
              >
                <path
                  d="M2 20 C4 7, 15 2, 26 3 C25 14, 15 21, 2 20 Z"
                  fill="#16A34A"
                />
                <path
                  d="M3 19 C10 13, 18 8, 25 4"
                  fill="none"
                  stroke="#FFFDF0"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-sv-script text-[clamp(42px,7.2dvh,58px)] font-bold text-[#F97316]">
              Farms
            </span>
          </h1>

          {/* 4. "Nattu Kodi Care" - Nattu Kodi in dark green, Care in orange */}
          <p className="mt-1 text-[clamp(18px,3dvh,23px)] font-extrabold leading-tight tracking-wide">
            <span className="text-[#14532D]">Nattu Kodi </span>
            <span className="text-[#F97316]">Care</span>
          </p>

          {/* 5. Telugu text "నాటుకోడి కేర్" in dark green */}
          <p className="mt-0.5 text-[clamp(16px,2.7dvh,21px)] font-bold leading-snug text-[#14532D]">
            నాటుకోడి కేర్
          </p>

          {/* 6. Small divider line with leaf in center */}
          <div className="my-[clamp(6px,1.2dvh,12px)] flex w-full max-w-[230px] items-center gap-2.5">
            <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-r from-transparent via-[#16A34A]/50 to-[#14532D]/60" />
            <svg aria-hidden="true" viewBox="0 0 24 18" className="h-4 w-5 shrink-0">
              <path
                d="M12 16 C4 14, 2 6, 12 2 C22 6, 20 14, 12 16 Z"
                fill="#16A34A"
              />
              <path
                d="M12 15 L12 4"
                stroke="#FFFDF0"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-l from-transparent via-[#F97316]/55 to-[#F97316]/75" />
          </div>

          {/* 7. Tagline */}
          <p className="text-[clamp(12px,1.9dvh,14px)] font-semibold tracking-[0.02em] text-[#14532D]">
            Healthy Birds, Prosperous Farmers
          </p>

          {/* 8. Four small feature icons in one row with bilingual labels */}
          <div className="mt-[clamp(10px,2.3dvh,22px)] grid w-full max-w-[400px] grid-cols-4 gap-1.5 sm:gap-2.5">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.en}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className={`flex h-[clamp(40px,6.4dvh,50px)] w-[clamp(40px,6.4dvh,50px)] items-center justify-center rounded-2xl border shadow-[0_3px_10px_rgba(20,83,45,0.08)] ${item.ring}`}
                  >
                    <Icon className="h-[clamp(19px,3dvh,23px)] w-[clamp(19px,3dvh,23px)]" strokeWidth={2.2} />
                  </div>
                  <p className="mt-1.5 text-[clamp(9.5px,1.4dvh,11px)] font-extrabold leading-tight text-[#14532D]">
                    {item.en}
                  </p>
                  <p className="mt-0.5 text-[clamp(8.5px,1.25dvh,10px)] font-semibold leading-tight text-[#16A34A]">
                    {item.te}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 9 & 10. Bottom Farm Illustration (Nattu Kodi ONLY — NO cow, NO goat) + Green-to-Orange Loading Bar */}
        <div className="relative w-full shrink-0 overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 480 185"
            preserveAspectRatio="xMidYMax slice"
            className="block h-[clamp(138px,24dvh,198px)] w-full"
          >
            <defs>
              <linearGradient id="svSunGlow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F97316" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FFFDF0" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="svHillBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#16A34A" stopOpacity="0.52" />
              </linearGradient>
              <linearGradient id="svHillMid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#14532D" stopOpacity="0.88" />
              </linearGradient>
              <linearGradient id="svHillFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14532D" />
                <stop offset="100%" stopColor="#14532D" />
              </linearGradient>
            </defs>

            {/* Sunrise glow & disc */}
            <circle cx="240" cy="86" r="76" fill="url(#svSunGlow)" />
            <g stroke="#F97316" strokeOpacity="0.32" strokeWidth="2.2" strokeLinecap="round">
              <line x1="240" y1="16" x2="240" y2="30" />
              <line x1="186" y1="36" x2="196" y2="46" />
              <line x1="294" y1="36" x2="284" y2="46" />
              <line x1="158" y1="74" x2="173" y2="76" />
              <line x1="322" y1="74" x2="307" y2="76" />
            </g>
            <circle cx="240" cy="86" r="30" fill="#F97316" fillOpacity="0.88" />
            <circle cx="240" cy="86" r="21" fill="#FFFDF0" fillOpacity="0.28" />

            {/* Back rolling hills */}
            <path
              d="M0 98 Q110 62, 235 88 T480 80 L480 185 L0 185 Z"
              fill="url(#svHillBack)"
            />

            {/* Farm trees on left (central safe zone) */}
            <g>
              <rect x="86" y="70" width="5" height="30" rx="2" fill="#14532D" />
              <circle cx="88.5" cy="59" r="17" fill="#16A34A" />
              <circle cx="77" cy="67" r="11" fill="#14532D" />
              <circle cx="100" cy="68" r="10" fill="#16A34A" />

              <rect x="44" y="78" width="4.5" height="24" rx="2" fill="#14532D" />
              <circle cx="46" cy="69" r="13" fill="#14532D" />
              <circle cx="56" cy="73" r="9" fill="#16A34A" />
            </g>

            {/* Farm trees on right (central safe zone) */}
            <g>
              <rect x="389" y="68" width="5" height="32" rx="2" fill="#14532D" />
              <circle cx="391.5" cy="56" r="18" fill="#16A34A" />
              <circle cx="379" cy="65" r="11" fill="#16A34A" />
              <circle cx="404" cy="66" r="11" fill="#14532D" />

              <rect x="430" y="78" width="4.5" height="24" rx="2" fill="#14532D" />
              <circle cx="432" cy="69" r="12" fill="#14532D" />
            </g>

            {/* Farm Wooden Fence along the mid-horizon */}
            <g stroke="#14532D" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.62">
              <line x1="0" y1="90" x2="480" y2="90" />
              <line x1="0" y1="100" x2="480" y2="100" />
              {[24, 62, 108, 146, 184, 296, 334, 372, 418, 456].map((x) => (
                <line key={x} x1={x} y1="81" x2={x} y2="112" strokeWidth="3.2" />
              ))}
            </g>

            {/* Mid green rolling field */}
            <path
              d="M0 104 Q140 84, 255 104 T480 96 L480 185 L0 185 Z"
              fill="url(#svHillMid)"
            />

            {/* Foreground dark green field */}
            <path
              d="M0 124 Q130 108, 260 126 T480 118 L480 185 L0 185 Z"
              fill="url(#svHillFront)"
            />

            {/* Subtle sunlight highlights on grass */}
            <path
              d="M40 126 Q150 114, 240 125"
              fill="none"
              stroke="#16A34A"
              strokeOpacity="0.55"
              strokeWidth="2"
            />
            <path
              d="M270 128 Q370 116, 448 124"
              fill="none"
              stroke="#16A34A"
              strokeOpacity="0.45"
              strokeWidth="2"
            />

            {/* Nattu Kodi Rooster (left-center) */}
            <g transform="translate(116, 78)">
              {/* Tail feathers */}
              <path d="M12 20 C2 10, 0 2, 10 6 C10 0, 18 4, 17 18 Z" fill="#14532D" />
              <path d="M11 19 C3 14, 1 9, 8 10" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              {/* Body */}
              <ellipse cx="22" cy="23" rx="12" ry="9" fill="#FFFDF0" />
              <ellipse cx="21" cy="24" rx="7" ry="4.5" fill="#16A34A" fillOpacity="0.55" />
              {/* Neck & Head */}
              <path d="M27 20 C29 12, 33 8, 37 11 C40 14, 37 22, 30 24 Z" fill="#FFFDF0" />
              {/* Comb & Wattle */}
              <path d="M32 9 C32 4, 36 4, 37 8 C39 5, 42 7, 39 11 Z" fill="#F97316" />
              <circle cx="38" cy="15" r="2.2" fill="#F97316" />
              {/* Beak */}
              <path d="M39 11.5 L44 13 L39 14.5 Z" fill="#F97316" />
              {/* Eye */}
              <circle cx="36" cy="11.5" r="1.2" fill="#14532D" />
              {/* Legs */}
              <path d="M20 31 L19 39 M19 39 L15 40 M19 39 L23 40" stroke="#F97316" strokeWidth="2" strokeLinecap="round" />
              <path d="M26 31 L27 39 M27 39 L23 40 M27 39 L31 40" stroke="#F97316" strokeWidth="2" strokeLinecap="round" />
            </g>

            {/* Small Chick #1 */}
            <g transform="translate(174, 102)">
              <circle cx="9" cy="10" r="6" fill="#F97316" />
              <circle cx="13" cy="6" r="4.2" fill="#F97316" />
              <path d="M16.5 5.5 L20 6.5 L16.5 7.5 Z" fill="#FFFDF0" />
              <circle cx="14" cy="5.2" r="0.9" fill="#14532D" />
              <path d="M7 15 L7 19 M11 15 L11 19" stroke="#FFFDF0" strokeWidth="1.4" strokeLinecap="round" />
            </g>

            {/* Small Chick #2 */}
            <g transform="translate(202, 104)">
              <circle cx="8" cy="9" r="5" fill="#FFFDF0" />
              <circle cx="11.5" cy="5.5" r="3.6" fill="#FFFDF0" />
              <path d="M14.5 5 L17.5 6 L14.5 7 Z" fill="#F97316" />
              <circle cx="12.2" cy="4.8" r="0.8" fill="#14532D" />
              <path d="M6.5 13.5 L6.5 17 M9.5 13.5 L9.5 17" stroke="#F97316" strokeWidth="1.3" strokeLinecap="round" />
            </g>

            {/* Nattu Kodi Hen (right-center, facing left) */}
            <g transform="translate(332, 82) scale(-1, 1)">
              {/* Tail */}
              <path d="M14 21 C6 13, 6 7, 13 10 Z" fill="#14532D" />
              {/* Body */}
              <ellipse cx="22" cy="24" rx="11.5" ry="8.5" fill="#F97316" />
              <path d="M16 24 C20 20, 26 20, 29 25 C24 28, 19 28, 16 24 Z" fill="#FFFDF0" fillOpacity="0.45" />
              {/* Neck & Head */}
              <path d="M26 20 C29 12, 33 9, 36 12 C39 15, 36 22, 30 24 Z" fill="#F97316" />
              {/* Small Comb */}
              <path d="M32 10 C33 7, 36 7, 37 10 Z" fill="#14532D" />
              {/* Beak */}
              <path d="M37 12.5 L41.5 13.8 L37 15 Z" fill="#FFFDF0" />
              {/* Eye */}
              <circle cx="34.5" cy="12.5" r="1.1" fill="#14532D" />
              {/* Legs */}
              <path d="M20 31.5 L19 38 M26 31.5 L27 38" stroke="#FFFDF0" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Small Chick #3 near Hen */}
            <g transform="translate(278, 102) scale(-1, 1)">
              <circle cx="9" cy="10" r="5.5" fill="#F97316" />
              <circle cx="12.5" cy="6" r="4" fill="#F97316" />
              <path d="M15.8 5.5 L19 6.5 L15.8 7.5 Z" fill="#FFFDF0" />
              <circle cx="13.2" cy="5.2" r="0.85" fill="#14532D" />
              <path d="M7.5 14.8 L7.5 18.5 M10.5 14.8 L10.5 18.5" stroke="#FFFDF0" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </svg>

          {/* 10. Bottom center loading bar (green to orange gradient) + "Loading..." below */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-end px-6 pb-4 pt-2 sm:pb-5">
            <div className="h-[8px] w-full max-w-[260px] overflow-hidden rounded-full border border-[#FFFDF0]/70 bg-[#FFFDF0]/90 p-[1px] shadow-[0_2px_10px_rgba(20,83,45,0.28)]">
              <div
                className="h-full rounded-full animate-sv-splash-bar"
                style={{
                  background: 'linear-gradient(90deg, #16A34A 0%, #14532D 32%, #F97316 100%)',
                }}
              />
            </div>
            <p className="mt-1.5 text-[12px] font-bold tracking-[0.06em] text-[#FFFDF0] drop-shadow-[0_1px_2px_rgba(20,83,45,0.7)]">
              Loading...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-gradient-to-b from-[#FFF8E1] via-[#FFFBF0] to-[#F0F7F1] px-4 py-6 sm:min-h-[calc(100vh-2rem)]">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RoosterLogo size={36} />
          <div>
            <p className="text-[18px] font-extrabold leading-none">
              <span className="text-[#14532D]">SV </span>
              <span className="text-[#FF7A00]">Farms</span>
            </p>
            <p className="text-[10px] font-bold text-[#14532D]">Nattu Kodi Care / నాటుకోడి కేర్</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="min-h-[34px] rounded-xl border border-[#14532D]/20 bg-white px-3 text-[11px] font-extrabold text-[#14532D] shadow-xs"
        >
          {te ? 'TE / EN' : 'EN / TE'}
        </button>
      </div>

      {/* Main Login Card with SV Farms Branding */}
      <div className="my-4 space-y-3.5">
        <div className="flex flex-col items-center text-center">
          <img
            src={ASSETS.logoEmblem}
            alt="SV Farms - Nattu Kodi Care / నాటుకోడి కేర్"
            className="h-24 w-24 object-contain drop-shadow-[0_6px_14px_rgba(20,83,45,0.12)]"
          />
          <p className="mt-1.5 text-[28px] font-extrabold leading-none tracking-tight">
            <span className="text-[#14532D]">SV </span>
            <span className="text-[#FF7A00]">Farms</span>
          </p>
          <p className="mt-1 text-[11.5px] font-bold text-[#14532D]">
            Nattu Kodi Care / నాటుకోడి కేర్
          </p>
          <h1 className="mt-2 text-[22px] font-extrabold leading-tight text-[#14532D]">
            {step === 'details'
              ? te ? 'రైతు లాగిన్' : 'Farmer Login'
              : te ? 'OTP ధృవీకరణ' : 'Verify OTP'}
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-[#4B5C50]">
            {step === 'details'
              ? te
                ? 'మీ పేరు మరియు మొబైల్ నంబర్ నమోదు చేయండి'
                : 'Enter your name and mobile number'
              : te
                ? `+91 ${formatMobileDisplay(mobile)} నంబర్‌కు కోడ్ సిద్ధంగా ఉంది`
                : `Code ready for +91 ${formatMobileDisplay(mobile)}`}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 px-1">
          <span
            className={`h-2 flex-1 rounded-full transition-colors ${
              step === 'details' ? 'bg-[#14532D]' : 'bg-[#16A34A]'
            }`}
          />
          <span
            className={`h-2 flex-1 rounded-full transition-colors ${
              step === 'otp' ? 'bg-[#FF7A00]' : 'bg-[#EAE0C8]'
            }`}
          />
        </div>

        <div className="ncare-card p-5">
          {step === 'details' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              {/* Name Input */}
              <div>
                <label
                  htmlFor="farmer-name"
                  className="mb-1.5 block text-sm font-extrabold text-[#14532D]"
                >
                  {te ? 'మీ పేరు' : 'Full Name'}{' '}
                  <span className="text-[11px] font-semibold text-[#6B7280]">
                    {te ? '(Name)' : ''}
                  </span>
                </label>
                <div className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-[#DDD5BC] bg-[#FFFDF7] px-3.5 focus-within:border-[#14532D] focus-within:ring-2 focus-within:ring-[#14532D]/15">
                  <User className="h-5 w-5 shrink-0 text-[#14532D]" />
                  <input
                    id="farmer-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError('');
                    }}
                    placeholder={te ? 'ఉదా: రాజు గారు' : 'e.g., Raju Garu'}
                    className="w-full bg-transparent text-[15px] font-bold text-[#1A1F1C] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
              </div>

              {/* Mobile Number Input */}
              <div>
                <label
                  htmlFor="farmer-mobile"
                  className="mb-1.5 block text-sm font-extrabold text-[#14532D]"
                >
                  {te ? 'మొబైల్ నంబర్' : 'Mobile Number'}{' '}
                  <span className="text-[11px] font-semibold text-[#6B7280]">
                    {te ? '(10 అంకెలు)' : '(10 digits)'}
                  </span>
                </label>
                <div className="flex min-h-[52px] items-center gap-2 rounded-2xl border border-[#DDD5BC] bg-[#FFFDF7] px-3.5 focus-within:border-[#14532D] focus-within:ring-2 focus-within:ring-[#14532D]/15">
                  <Phone className="h-4.5 w-4.5 shrink-0 text-[#14532D]" />
                  <span className="border-r border-[#EAE0C8] pr-2.5 text-[15px] font-extrabold text-[#14532D] tabular-nums">
                    +91
                  </span>
                  <input
                    id="farmer-mobile"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setError('');
                    }}
                    placeholder="98480 12345"
                    className="w-full bg-transparent text-[16px] font-extrabold tracking-wide text-[#1A1F1C] tabular-nums placeholder:font-semibold placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-[16px] font-extrabold text-white shadow-[0_6px_16px_rgba(255,122,0,0.3)] transition-transform active:scale-[0.99]"
              >
                <span>{te ? 'OTP పంపండి' : 'Send OTP'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <p className="text-center text-[11px] font-semibold text-[#6B7280]">
                {te
                  ? 'మీ వివరాలన్నీ మీ ఫోన్‌లోనే సురక్షితంగా సేవ్ అవుతాయి.'
                  : 'Your farmer profile stays safely saved on this device.'}
              </p>
            </form>
          ) : verifiedSuccess ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <p className="mt-3 text-lg font-extrabold text-[#14532D]">
                {te ? `స్వాగతం, ${name.trim()}!` : `Welcome, ${name.trim()}!`}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                {te ? 'లాగిన్ విజయవంతమైంది...' : 'Login verified...'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {/* Back / Change Number Row */}
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1 font-extrabold text-[#14532D]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{te ? 'నంబర్ మార్చండి' : 'Change Number'}</span>
                </button>
                <span className="font-bold text-[#6B7280] tabular-nums">
                  +91 {formatMobileDisplay(mobile)}
                </span>
              </div>

              {/* Honest Demo OTP Helper Banner */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-[11px] font-extrabold text-[#14532D]">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />
                    <span>{te ? 'డెమో OTP కోడ్' : 'Demo OTP Code'}</span>
                  </p>
                  <p className="mt-0.5 text-[20px] font-extrabold tracking-[0.25em] text-[#14532D] tabular-nums">
                    {generatedOtp}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAutoFillOtp}
                  className="shrink-0 rounded-xl bg-[#14532D] px-3 py-2 text-xs font-extrabold text-white"
                >
                  {te ? 'ఆటో ఫిల్' : 'Auto-fill'}
                </button>
              </div>

              {/* 4 Chunky OTP Digit Boxes */}
              <div>
                <p className="mb-2 text-center text-xs font-bold text-[#4B5C50]">
                  {te ? '4 అంకెల OTP నమోదు చేయండి' : 'Enter the 4-digit OTP'}
                </p>
                <div className="grid grid-cols-4 gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      aria-label={`OTP digit ${idx + 1}`}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className="h-14 w-full rounded-2xl border-2 border-[#DDD5BC] bg-[#FFFDF7] text-center text-[24px] font-extrabold text-[#14532D] tabular-nums focus:border-[#FF7A00] focus:bg-white focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] text-[16px] font-extrabold text-white shadow-[0_6px_16px_rgba(20,83,45,0.28)] transition-transform active:scale-[0.99]"
              >
                <ShieldCheck className="h-5 w-5" />
                <span>{te ? 'ధృవీకరించి ప్రారంభించండి' : 'Verify & Enter'}</span>
              </button>

              {/* Resend Countdown */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={handleResendOtp}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#14532D] disabled:text-[#9CA3AF]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {resendTimer > 0
                      ? te
                        ? `${resendTimer} సెకన్లలో మళ్లీ పంపవచ్చు`
                        : `Resend OTP in ${resendTimer}s`
                      : te
                        ? 'OTP మళ్లీ పంపండి'
                        : 'Resend OTP'}
                  </span>
                </button>
              </div>

              <p className="rounded-xl bg-[#FFF8E1] px-3 py-2 text-center text-[10.5px] font-semibold text-[#92400E]">
                {te
                  ? 'గమనిక: ఇది ఆఫ్‌లైన్ డెమో OTP. రియల్ SMS సేవ ఇంకా కలుపలేదు.'
                  : 'Note: Offline demo OTP. Live SMS gateway is not connected yet.'}
              </p>
            </form>
          )}
        </div>
      </div>

      {/* Bottom Skip Link */}
      <div className="text-center">
        <button
          type="button"
          onClick={onSkip}
          className="rounded-full px-4 py-2 text-xs font-bold text-[#4B5C50] underline decoration-[#4B5C50]/40 underline-offset-4"
        >
          {te ? 'ఇప్పుడే డెమోగా చూడండి (Skip)' : 'Skip & explore app'}
        </button>
      </div>
    </div>
  );
}
