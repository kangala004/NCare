import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Phone,
  RefreshCw,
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
    }, 3600);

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
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onSplashDone}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSplashDone();
        }}
        aria-label="SV Farms - Nattu Kodi Care / నాటుకోడి కేర్"
        className="relative min-h-screen w-full cursor-pointer overflow-hidden bg-[#1D3521] sm:min-h-[calc(100vh-2rem)]"
      >
        <img
          src={SPLASH_ASSETS.splashFull}
          alt="SV Farms - Nattu Kodi Care / నాటుకోడి కేర్"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Minimal unobtrusive top-right controls so artwork & loading bar stay clear */}
        <div
          className="absolute right-3.5 top-3.5 z-20 flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[32px] rounded-xl border border-white/60 bg-white/85 px-2.5 text-[11px] font-extrabold text-[#14532D] shadow-sm backdrop-blur-xs"
          >
            {te ? 'TE' : 'EN'}
          </button>
          <button
            type="button"
            onClick={onSplashDone}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-[#14532D]/90 px-3 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-xs"
          >
            <span>{te ? 'ప్రవేశించండి' : 'Skip'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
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
