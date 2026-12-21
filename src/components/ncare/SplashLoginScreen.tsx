import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { ASSETS, SPLASH_ASSETS } from '../../data/ncareData';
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

  // Splash animation video state (enter -> walk -> eat)
  const [progress, setProgress] = useState(0);
  const [animRun, setAnimRun] = useState(0);
  const [birdsEntered, setBirdsEntered] = useState(false);
  const [animPhase, setAnimPhase] = useState<'walk' | 'eat'>('walk');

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
    setProgress(0);
    setBirdsEntered(false);
    setAnimPhase('walk');

    const start = Date.now();
    const duration = 5600;

    // Trigger CSS walk transition cleanly on next frame so birds smoothly enter from off-screen
    const walkStartTimer = window.setTimeout(() => {
      setBirdsEntered(true);
    }, 60);

    // Swap from walking poses to pecking/eating feed poses once birds arrive at the bowl
    const eatTimer = window.setTimeout(() => {
      setAnimPhase('eat');
    }, 2050);

    const tick = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - start) / duration) * 100));
      setProgress(pct);
    }, 45);

    const doneTimer = window.setTimeout(() => {
      onSplashDone();
    }, duration);

    return () => {
      window.clearTimeout(walkStartTimer);
      window.clearTimeout(eatTimer);
      window.clearInterval(tick);
      window.clearTimeout(doneTimer);
    };
  }, [mode, animRun, onSplashDone]);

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
    const isEating = animPhase === 'eat';
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#FFF8E1] via-[#FFFBF0] to-[#E6F4EA] px-4 py-7 text-center sm:min-h-[calc(100vh-2rem)]">
        {/* Top Row: Telangana Farmer Tag & Language Switch */}
        <div className="flex w-full items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#14532D]/15 bg-white/90 px-3 py-1 text-[11px] font-bold text-[#14532D] shadow-xs">
            <span>🌾</span>
            <span>{te ? 'తెలంగాణ రైతు మిత్రుడు' : 'Telangana Farmer App'}</span>
          </span>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[32px] rounded-xl border border-[#14532D]/20 bg-white px-2.5 text-[11px] font-extrabold text-[#14532D] shadow-xs"
          >
            {te ? 'TE' : 'EN'}
          </button>
        </div>

        {/* Brand Title */}
        <div className="mt-2 flex flex-col items-center">
          <div className="flex items-center gap-2">
            <RoosterLogo size={38} />
            <div className="text-left">
              <h1 className="text-[30px] font-extrabold leading-none tracking-tight">
                <span className="text-[#14532D]">N</span>
                <span className="text-[#FF7A00]">Care</span>
              </h1>
              <p className="mt-0.5 text-[11px] font-extrabold text-[#14532D]">
                {te ? 'నాటు కోడి సంరక్షణ' : 'Nattu Kodi Care'}
              </p>
            </div>
          </div>
        </div>

        {/* Center Video-Style Animated Farmyard Stage: Naatu Kodi walking in & eating feed */}
        <div className="w-full space-y-2.5">
          <div
            key={animRun}
            className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-[24px] border-2 border-white bg-[#2E2517] shadow-[0_14px_38px_rgba(20,83,45,0.28)]"
          >
            {/* Golden-hour Telangana village courtyard backdrop */}
            <img
              src={SPLASH_ASSETS.yardBg}
              alt="Telangana village farmyard with feed bowl"
              className="h-full w-full object-cover object-center"
            />
            <img src={SPLASH_ASSETS.roosterPeck} alt="" aria-hidden="true" className="hidden" />
            <img src={SPLASH_ASSETS.henPeck} alt="" aria-hidden="true" className="hidden" />

            {/* Warm top/bottom cinema vignette */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35" />

            {/* Soft sunlit floating dust motes */}
            <span
              className="animate-sun-drift pointer-events-none absolute left-[22%] top-[24%] h-1.5 w-1.5 rounded-full bg-[#FEF08A]"
              aria-hidden="true"
            />
            <span
              className="animate-sun-drift pointer-events-none absolute left-[58%] top-[18%] h-2 w-2 rounded-full bg-[#FDE68A]/80"
              style={{ animationDelay: '0.8s' }}
              aria-hidden="true"
            />
            <span
              className="animate-sun-drift pointer-events-none absolute left-[78%] top-[30%] h-1.5 w-1.5 rounded-full bg-[#FEF08A]"
              style={{ animationDelay: '1.5s' }}
              aria-hidden="true"
            />

            {/* Top-left subtle intro badge & top-right Replay button */}
            <div className="absolute inset-x-2.5 top-2.5 z-20 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                <span>{isEating ? (te ? 'దాణా తింటున్నాయి' : 'Eating feed') : (te ? 'నడుచుకుంటూ వస్తున్నాయి' : 'Walking in')}</span>
              </span>
              <button
                type="button"
                onClick={() => setAnimRun((n) => n + 1)}
                aria-label={te ? 'మళ్లీ చూడండి' : 'Replay animation'}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs transition-transform active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Rooster (enters from LEFT -> walks to terracotta feed bowl -> bends down & pecks!) */}
            <div
              className="pointer-events-none absolute bottom-[12%] left-[8%] z-10 w-[42%] transition-transform duration-[1950ms] ease-out"
              style={{
                transform: birdsEntered ? 'translateX(0%)' : 'translateX(-140%)',
              }}
            >
              <div
                className="absolute bottom-0 left-1/2 h-2.5 w-[64%] -translate-x-1/2 translate-y-0.5 rounded-full bg-black/40 blur-[3px]"
                aria-hidden="true"
              />
              <img
                src={isEating ? SPLASH_ASSETS.roosterPeck : SPLASH_ASSETS.roosterWalk}
                alt="Naatu Kodi rooster"
                className={`relative w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.22)] ${
                  isEating ? 'animate-peck-right' : 'animate-step-bob-l'
                }`}
              />
            </div>

            {/* Hen (enters from RIGHT -> walks to scattered golden corn grains -> pecks!) */}
            <div
              className="pointer-events-none absolute bottom-[10%] right-[3%] z-10 w-[40%] transition-transform duration-[2050ms] ease-out"
              style={{
                transform: birdsEntered ? 'translateX(0%)' : 'translateX(140%)',
              }}
            >
              <div
                className="absolute bottom-0 left-1/2 h-2.5 w-[64%] -translate-x-1/2 translate-y-0.5 rounded-full bg-black/40 blur-[3px]"
                aria-hidden="true"
              />
              <img
                src={isEating ? SPLASH_ASSETS.henPeck : SPLASH_ASSETS.henWalk}
                alt="Naatu Kodi hen"
                className={`relative w-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.22)] ${
                  isEating ? 'animate-peck-left' : 'animate-step-bob-r'
                }`}
              />
            </div>

            {/* Hopping golden feed grains when birds are actively pecking! */}
            {isEating && (
              <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
                <span className="animate-grain-hop absolute left-[46%] bottom-[22%] h-1.5 w-1.5 rounded-full bg-[#FACC15] shadow-xs" />
                <span
                  className="animate-grain-hop absolute left-[49%] bottom-[21%] h-1 w-1 rounded-full bg-[#FEF08A]"
                  style={{ animationDelay: '0.2s' }}
                />
                <span
                  className="animate-grain-hop absolute left-[59%] bottom-[17%] h-1.5 w-1.5 rounded-full bg-[#F59E0B] shadow-xs"
                  style={{ animationDelay: '0.36s' }}
                />
                <span
                  className="animate-grain-hop absolute left-[63%] bottom-[16%] h-1 w-1 rounded-full bg-[#FDE047]"
                  style={{ animationDelay: '0.52s' }}
                />
              </div>
            )}

            {/* Video-player caption strip + smooth timeline progress bar */}
            <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-3 pb-2.5 pt-5 text-left">
              <p className="text-[12px] font-extrabold text-white drop-shadow-xs">
                {isEating
                  ? te
                    ? '🐓 ఆరోగ్యమైన నాటు కోళ్లు · మంచి దాణాతో లాభం!'
                    : '🐓 Healthy Naatu Kodi · Better feed, better profit!'
                  : te
                    ? '🌾 మీ నాటు కోడి ఫామ్‌కు స్వాగతం...'
                    : '🌾 Welcome to your Naatu Kodi farm...'}
              </p>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/30">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] via-[#FACC15] to-[#FF7A00] transition-all duration-75"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-[12px] font-bold text-[#14532D]">
            {te
              ? 'బ్యాచ్ · గుడ్లు · టీకా · AI డాక్టర్ · మార్కెట్ ధరలు'
              : 'Batches · Eggs · Vaccines · AI Doctor · Market Prices'}
          </p>
        </div>

        {/* Bottom Primary CTA / Skip */}
        <div className="flex w-full flex-col items-center gap-2">
          <button
            type="button"
            onClick={onSplashDone}
            className="flex min-h-[50px] w-full max-w-[280px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-[15px] font-extrabold text-white shadow-[0_6px_18px_rgba(20,83,45,0.28)] transition-transform active:scale-[0.98]"
          >
            <span>{te ? 'ప్రారంభించండి' : 'Get Started'}</span>
            <ArrowRight className="h-4.5 w-4.5" />
          </button>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {te ? 'యాప్ ఆటోమేటిక్‌గా తెరుచుకుంటుంది...' : 'Opening automatically...'}
          </p>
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
              <span className="text-[#14532D]">N</span>
              <span className="text-[#FF7A00]">Care</span>
            </p>
            <p className="text-[10px] font-bold text-[#14532D]">నాటు కోడి సంరక్షణ</p>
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

      {/* Main Card */}
      <div className="my-5 space-y-4">
        {/* Friendly Farmer Header */}
        <div className="flex items-center gap-3.5 px-1">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
            <img
              src={ASSETS.watermark}
              alt="Naatu Kodi"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold leading-tight text-[#14532D]">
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
