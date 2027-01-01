import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Egg,
  Eye,
  EyeOff,
  Globe,
  Leaf,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  createUserWithEmailAndPassword,
  db,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  updateProfile,
  type ConfirmationResult,
} from '../../firebase';
import { ASSETS } from '../../data/ncareData';
import { t } from '../../i18n/translations';
import type { FarmerProfile, Language } from '../../types';
import { getTodayISO } from '../../utils/storage';

interface SplashLoginScreenProps {
  mode: 'splash' | 'login';
  language: Language;
  initialProfile?: FarmerProfile;
  onToggleLanguage: () => void;
  onSetLanguage?: (lang: Language) => void;
  onSplashDone: () => void;
  onComplete: (profile: FarmerProfile) => void;
  onSkip?: () => void;
}

type LoginStep = 'details' | 'otp' | 'email-login' | 'email-register' | 'forgot-password';

function formatMobileDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 10);
  if (clean.length <= 5) return clean;
  return `${clean.slice(0, 5)} ${clean.slice(5)}`;
}

function mapPhoneAuthError(err: unknown, language: Language): string {
  const errObj = err as { code?: string; message?: string } | null;
  const code = String(errObj?.code || 'unknown-error').trim();
  const rawMessage = String(errObj?.message || (err instanceof Error ? err.message : String(err || ''))).trim();
  const te = language === 'te';

  if (code === 'auth/operation-not-allowed') {
    return te
      ? `${code} - ఫోన్ లాగిన్ ఇంకా ప్రారంభించబడలేదు.`
      : `${code} - Phone sign-in is not enabled`;
  }
  if (code === 'auth/unauthorized-domain') {
    return te
      ? `${code} - ఈ డొమైన్ అనుమతించబడలేదు.`
      : `${code} - This domain is not authorized`;
  }
  if (code === 'auth/captcha-check-failed') {
    return te
      ? `${code} - భద్రతా తనిఖీ విఫలమైంది.`
      : `${code} - reCAPTCHA failed`;
  }
  if (code === 'auth/invalid-app-credential') {
    return te
      ? `${code} - యాప్ ధృవీకరణ విఫలమైంది.`
      : `${code} - App credential verification failed`;
  }
  if (code === 'auth/billing-not-enabled') {
    return te
      ? `${code} - ఫోన్ లాగిన్ కోసం బిల్లింగ్ ప్రారంభించబడలేదు.`
      : `${code} - Billing is not enabled for Phone Auth`;
  }
  if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') {
    return te
      ? `${code} - చాలాసార్లు ప్రయత్నించారు. కొంచెం సేపట్లో మళ్ళీ చూడండి.`
      : `${code} - Too many attempts. Please try again shortly.`;
  }
  if (code === 'auth/invalid-verification-code' || code === 'auth/code-expired') {
    return te
      ? `${code} - ఓటిపి తప్పు లేదా గడువు ముగిసింది.`
      : `${code} - Wrong or expired OTP`;
  }
  if (code === 'auth/invalid-phone-number') {
    return te
      ? `${code} - సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.`
      : `${code} - Enter valid 10 digit mobile number`;
  }
  if (code === 'auth/network-request-failed') {
    return te
      ? `${code} - ఇంటర్నెట్ కనెక్షన్ విఫలమైంది.`
      : `${code} - Network request failed`;
  }
  if (code === 'auth/internal-error') {
    return te
      ? `${code} - సర్వర్ లోపం జరిగింది.`
      : `${code} - Firebase internal error`;
  }
  if (code === 'auth/missing-client-identifier') {
    return te
      ? `${code} - భద్రతా తనిఖీ గుర్తింపు అందలేదు.`
      : `${code} - Missing client identifier`;
  }

  return rawMessage
    ? `${code} - ${rawMessage}`
    : te
      ? `${code} - ఓటిపి పంపలేకపోయాము.`
      : `${code} - Could not send OTP`;
}

function mapEmailAuthError(err: unknown, language: Language): string {
  const errObj = err as { code?: string; message?: string } | null;
  const code = String(errObj?.code || '').trim();
  const te = language === 'te';

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return te ? 'తప్పు ఇమెయిల్ లేదా పాస్‌వర్డ్.' : 'Wrong email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return te
      ? 'ఈ ఇమెయిల్ ఇప్పటికే నమోదై ఉంది. దయచేసి లాగిన్ చేయండి.'
      : 'Email already registered. Please login.';
  }
  if (code === 'auth/invalid-email') {
    return te
      ? 'సరైన ఇమెయిల్ చిరునామా నమోదు చేయండి.'
      : 'Enter a valid email address.';
  }
  if (code === 'auth/weak-password') {
    return te
      ? 'పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.'
      : 'Password must be at least 6 characters.';
  }
  if (code === 'auth/operation-not-allowed') {
    return te
      ? 'ఇమెయిల్ లాగిన్ ఇంకా ప్రారంభించబడలేదు.'
      : 'Email sign-in is not enabled yet.';
  }
  if (code === 'auth/too-many-requests') {
    return te
      ? 'చాలాసార్లు ప్రయత్నించారు. కొంచెం సేపట్లో మళ్ళీ ప్రయత్నించండి.'
      : 'Too many attempts. Please try again shortly.';
  }
  if (code === 'auth/network-request-failed') {
    return te
      ? 'ఇంటర్నెట్ కనెక్షన్ విఫలమైంది. మళ్ళీ ప్రయత్నించండి.'
      : 'Network error. Check internet and try again.';
  }
  return te
    ? 'లాగిన్ కాలేదు. దయచేసి మళ్ళీ ప్రయత్నించండి.'
    : 'Authentication failed. Please try again.';
}

function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SplashLoginScreen({
  mode,
  language,
  initialProfile,
  onToggleLanguage,
  onSetLanguage,
  onSplashDone,
  onComplete,
  onSkip,
}: SplashLoginScreenProps) {
  const te = language === 'te';

  // Login form state
  const [step, setStep] = useState<LoginStep>('details');
  const [name] = useState(initialProfile?.name || '');
  const [mobile, setMobile] = useState(initialProfile?.mobile || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [legalModal, setLegalModal] = useState<'none' | 'terms' | 'privacy'>('none');

  // Email & Password Auth state (password kept strictly in memory, never persisted)
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');

  // Real Firebase Phone Auth 6-digit OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(0);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  useEffect(() => {
    if (mode !== 'splash') return;
    const doneTimer = window.setTimeout(() => {
      onSplashDone();
    }, 2000);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [mode, onSplashDone]);

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const timer = window.setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [step, resendTimer]);

  useEffect(() => {
    if (mode !== 'login' || step !== 'otp' || verifiedSuccess) return;
    const focusTimer = window.setTimeout(() => {
      otpRefs.current[0]?.focus();
    }, 120);
    return () => window.clearTimeout(focusTimer);
  }, [mode, step, verifiedSuccess]);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // ignore cleanup errors
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const resetVerifier = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  const createFreshVerifier = async (): Promise<RecaptchaVerifier> => {
    resetVerifier();
    const container = recaptchaContainerRef.current;
    if (!container) {
      throw Object.assign(new Error('Missing recaptcha container'), {
        code: 'auth/captcha-check-failed',
      });
    }
    const mountNode = document.createElement('div');
    container.appendChild(mountNode);
    const verifier = new RecaptchaVerifier(auth, mountNode, {
      size: 'invisible',
    });
    recaptchaVerifierRef.current = verifier;
    await verifier.render();
    return verifier;
  };

  const sendSmsOtp = async () => {
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    const e164Phone = `+91${cleanMobile}`.replace(/\s+/g, '');
    setBusy(true);
    setError('');
    try {
      const verifier = await createFreshVerifier();
      const confirmation = await signInWithPhoneNumber(auth, e164Phone, verifier);
      confirmationRef.current = confirmation;
      setOtpDigits(['', '', '', '', '', '']);
      setResendTimer(30);
      setStep('otp');
      window.setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 150);
    } catch (err) {
      const errObj = err as { code?: string; message?: string } | null;
      console.error('[Firebase Phone Auth - sendOTP Error]', {
        code: errObj?.code || 'unknown-error',
        message: errObj?.message || String(err),
        phone: e164Phone,
        error: err,
      });
      resetVerifier();
      setError(mapPhoneAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanMobile = mobile.replace(/\D/g, '');

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError(
        te
          ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి'
          : 'Enter valid 10 digit mobile number'
      );
      return;
    }

    await sendSmsOtp();
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || busy) return;
    setOtpDigits(['', '', '', '', '', '']);
    setError('');
    resetVerifier();
    await sendSmsOtp();
  };

  const fillOtpFromText = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 6);
    if (!digitsOnly) return;
    const next = ['', '', '', '', '', ''];
    digitsOnly.split('').forEach((d, i) => {
      next[i] = d;
    });
    setOtpDigits(next);
    setError('');
    const focusIdx = Math.min(5, digitsOnly.length - 1);
    window.setTimeout(() => {
      otpRefs.current[focusIdx]?.focus();
    }, 0);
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

    if (digitsOnly.length > 1) {
      // Handle SMS autofill / multi-character paste into a box
      if (digitsOnly.length >= 6 || idx === 0) {
        fillOtpFromText(digitsOnly);
        return;
      }
      const nextChar = digitsOnly.slice(-1);
      setOtpDigits((prev) => {
        const next = [...prev];
        next[idx] = nextChar;
        return next;
      });
      setError('');
      if (idx < 5) {
        otpRefs.current[idx + 1]?.focus();
      }
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[idx] = digitsOnly;
      return next;
    });
    setError('');
    if (idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text') || '';
    const digitsOnly = pasted.replace(/\D/g, '');
    if (!digitsOnly) return;
    e.preventDefault();
    fillOtpFromText(digitsOnly);
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[idx]) {
        setOtpDigits((prev) => {
          const next = [...prev];
          next[idx] = '';
          return next;
        });
        setError('');
        e.preventDefault();
      } else if (idx > 0) {
        setOtpDigits((prev) => {
          const next = [...prev];
          next[idx - 1] = '';
          return next;
        });
        setError('');
        otpRefs.current[idx - 1]?.focus();
        e.preventDefault();
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (busy) return;
    const entered = otpDigits.join('');
    if (entered.length !== 6) {
      setError(te ? '6 అంకెల ఓటిపి నమోదు చేయండి' : 'Enter 6 digit OTP');
      const firstEmpty = otpDigits.findIndex((d) => !d);
      otpRefs.current[firstEmpty >= 0 ? firstEmpty : 0]?.focus();
      return;
    }
    if (!confirmationRef.current) {
      setError(te ? 'ఓటిపి తప్పు, మళ్ళీ ప్రయత్నించండి' : 'Wrong OTP, try again');
      setOtpDigits(['', '', '', '', '', '']);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 20);
      return;
    }

    setBusy(true);
    setError('');
    try {
      await confirmationRef.current.confirm(entered);
      setVerifiedSuccess(true);
      window.setTimeout(() => {
        onComplete({
          name: name.trim() || initialProfile?.name || (te ? 'రైతు' : 'Farmer'),
          mobile: mobile.replace(/\D/g, ''),
          verifiedAt: getTodayISO(),
        });
      }, 450);
    } catch (err) {
      const errObj = err as { code?: string; message?: string } | null;
      const code = String(errObj?.code || 'unknown-error');
      console.error('[Firebase Phone Auth - verifyOTP Error]', {
        code,
        message: errObj?.message || String(err),
        error: err,
      });
      setError(mapPhoneAuthError(err, language));
      if (code === 'auth/invalid-verification-code' || code === 'auth/code-expired') {
        setOtpDigits(['', '', '', '', '', '']);
        window.setTimeout(() => otpRefs.current[0]?.focus(), 20);
      }
    } finally {
      setBusy(false);
    }
  };

  const clearEmailSensitiveFields = () => {
    setPasswordInput('');
    setConfirmPasswordInput('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const switchEmailStep = (next: LoginStep) => {
    resetVerifier();
    clearEmailSensitiveFields();
    setError('');
    setResetSuccessMsg('');
    setStep(next);
  };

  const handleEmailLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (busy) return;
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!isValidEmailFormat(cleanEmail)) {
      setError(te ? 'సరైన ఇమెయిల్ చిరునామా నమోదు చేయండి.' : 'Enter a valid email address.');
      return;
    }
    if (passwordInput.length < 6) {
      setError(te ? 'పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.' : 'Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
      clearEmailSensitiveFields();
      let savedName = cred.user.displayName || (te ? 'రైతు' : 'Farmer');
      let savedMobile = '';
      let savedVillage = '';
      try {
        const snap = await getDoc(doc(db, 'users', cred.user.uid, 'private', 'profile'));
        if (snap.exists()) {
          const data = snap.data();
          if (typeof data.name === 'string' && data.name.trim()) savedName = data.name.trim();
          if (typeof data.mobile === 'string' && data.mobile.trim()) savedMobile = data.mobile.trim();
          if (typeof data.village === 'string' && data.village.trim()) savedVillage = data.village.trim();
        }
      } catch {
        // profile will also hydrate from live listener once Home mounts
      }
      onComplete({
        name: savedName,
        email: cred.user.email || cleanEmail,
        mobile: savedMobile,
        village: savedVillage,
        verifiedAt: getTodayISO(),
      });
    } catch (err) {
      console.error('[Firebase Email Login Error]', err);
      setError(mapEmailAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailRegister = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (busy) return;
    const cleanName = fullName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanMobile = regMobile.replace(/\D/g, '').slice(0, 10);

    if (cleanName.length < 2) {
      setError(te ? 'దయచేసి మీ పూర్తి పేరు నమోదు చేయండి.' : 'Please enter your full name.');
      return;
    }
    if (!isValidEmailFormat(cleanEmail)) {
      setError(te ? 'సరైన ఇమెయిల్ చిరునామా నమోదు చేయండి.' : 'Enter a valid email address.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError(
        te
          ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
          : 'Enter a valid 10 digit mobile number.'
      );
      return;
    }
    if (passwordInput.length < 6) {
      setError(
        te
          ? 'పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setError(
        te
          ? 'పాస్‌వర్డ్ మరియు నిర్ధారణ పాస్‌వర్డ్ ఒకేలా లేవు.'
          : 'Passwords do not match.'
      );
      return;
    }

    setBusy(true);
    setError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
      clearEmailSensitiveFields();
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // non-fatal; Firestore profile stores the name
      }
      onComplete({
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        verifiedAt: getTodayISO(),
      });
    } catch (err) {
      console.error('[Firebase Email Register Error]', err);
      setError(mapEmailAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (busy) return;
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!isValidEmailFormat(cleanEmail)) {
      setError(te ? 'సరైన ఇమెయిల్ చిరునామా నమోదు చేయండి.' : 'Enter a valid email address.');
      return;
    }

    setBusy(true);
    setError('');
    setResetSuccessMsg('');
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetSuccessMsg(
        te
          ? 'పాస్‌వర్డ్ రీసెట్ లింక్ మీ ఇమెయిల్‌కు పంపబడింది.'
          : 'Password reset link sent to your email.'
      );
    } catch (err) {
      console.error('[Firebase Password Reset Error]', err);
      setError(mapEmailAuthError(err, language));
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'splash') {
    return (
      <div
        aria-label="KodiMitra - Nattu Kodi Poultry Farm App"
        className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#FFFDF0] select-none"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Main Centered Content */}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
          {/* Decorative Soft Organic Shapes & Floating Leaves Behind Logo */}
          <div className="relative flex w-full max-w-[340px] flex-col items-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 360 280"
              className="pointer-events-none absolute -top-6 left-1/2 h-[270px] w-[360px] max-w-none -translate-x-1/2"
            >
              {/* Soft pale-green blob on top-left */}
              <ellipse cx="130" cy="128" rx="98" ry="110" fill="#DDEBD2" fillOpacity="0.62" />
              {/* Soft pale-peach blob on right */}
              <ellipse cx="235" cy="146" rx="102" ry="96" fill="#FCEAD4" fillOpacity="0.72" />
              {/* Subtle left dotted grid */}
              {[0, 1, 2, 3, 4].map((col) =>
                [0, 1, 2, 3].map((row) => (
                  <circle
                    key={`l-${col}-${row}`}
                    cx={26 + col * 11}
                    cy={118 + row * 11}
                    r="1.9"
                    fill="#E6B980"
                    fillOpacity="0.45"
                  />
                ))
              )}
              {/* Floating green leaves top-right */}
              <g transform="translate(274, 52)">
                <path
                  d="M4 26 C2 10, 12 0, 26 2 C24 16, 16 26, 4 26 Z"
                  fill="#86B948"
                />
                <path
                  d="M4 26 C12 16, 18 10, 24 4"
                  fill="none"
                  stroke="#FFFDF0"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <path
                  d="M1 22 C-8 14, -10 2, 0 -4 C8 4, 8 16, 1 22 Z"
                  fill="#6FA336"
                  fillOpacity="0.9"
                />
              </g>
            </svg>

            {/* Circular Rooster Emblem with Thin Green-to-Orange Dual Arc Ring */}
            <div className="relative z-10 flex h-[clamp(168px,25dvh,206px)] w-[clamp(168px,25dvh,206px)] items-center justify-center rounded-full bg-[#FFFDF0] shadow-[0_8px_28px_rgba(11,77,46,0.08)]">
              <svg
                aria-hidden="true"
                viewBox="0 0 210 210"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="kmRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#65A30D" />
                    <stop offset="55%" stopColor="#15803D" />
                    <stop offset="100%" stopColor="#F97316" />
                  </linearGradient>
                </defs>
                <circle
                  cx="105"
                  cy="105"
                  r="100"
                  fill="#FFFDF6"
                  stroke="url(#kmRingGrad)"
                  strokeWidth="2.8"
                />
                <circle
                  cx="105"
                  cy="105"
                  r="94"
                  fill="none"
                  stroke="#F97316"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                  strokeDasharray="175 120"
                  strokeDashoffset="40"
                />
              </svg>

              <div className="relative z-10 flex h-[86%] w-[86%] items-center justify-center overflow-hidden rounded-full bg-white p-3">
                <img
                  src={ASSETS.logoEmblem}
                  alt="KodiMitra logo"
                  className="h-full w-full object-contain"
                />
              </div>

              {/* Ground leaf accents at bottom of circle */}
              <svg
                aria-hidden="true"
                viewBox="0 0 180 28"
                className="pointer-events-none absolute -bottom-1 left-1/2 h-7 w-[176px] -translate-x-1/2"
              >
                <path
                  d="M12 22 C54 14, 126 14, 168 22"
                  fill="none"
                  stroke="#0B4D2E"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeOpacity="0.65"
                />
                <path
                  d="M28 24 C66 19, 114 19, 152 24"
                  fill="none"
                  stroke="#F97316"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeOpacity="0.7"
                />
                <path d="M52 17 C46 9, 48 3, 55 4 C58 10, 56 15, 52 17 Z" fill="#65A30D" />
                <path d="M128 17 C124 10, 126 5, 132 6 C135 11, 132 16, 128 17 Z" fill="#65A30D" />
              </svg>
            </div>

            {/* App Name: Kodi (dark green) + Mitra (orange) */}
            <h1 className="relative z-10 mt-[clamp(14px,2.4dvh,22px)] text-[clamp(44px,7.2dvh,56px)] font-extrabold leading-none tracking-tight">
              <span className="text-[#0B4D2E]">Kodi</span>
              <span className="text-[#F97316]">Mitra</span>
            </h1>

            {/* Leaf Divider */}
            <div className="relative z-10 my-[clamp(8px,1.5dvh,14px)] flex w-full max-w-[180px] items-center justify-center gap-2.5">
              <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-r from-transparent to-[#F97316]/75" />
              <svg aria-hidden="true" viewBox="0 0 28 18" className="h-4.5 w-6 shrink-0">
                <path d="M14 16 C12 9, 12 4, 14 1 C16 4, 16 9, 14 16 Z" fill="#65A30D" />
                <path d="M14 16 C6 15, 2 10, 4 5 C10 6, 13 10, 14 16 Z" fill="#84CC16" />
                <path d="M14 16 C22 15, 26 10, 24 5 C18 6, 15 10, 14 16 Z" fill="#4D7C0F" />
              </svg>
              <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-l from-transparent to-[#F97316]/75" />
            </div>

            {/* Subtitle */}
            <p className="relative z-10 text-[clamp(17px,2.6dvh,21px)] font-extrabold leading-tight tracking-tight text-[#0B4D2E]">
              Nattu Kodi Poultry Farm App
            </p>

            {/* Tagline */}
            <p className="relative z-10 mt-2.5 flex flex-wrap items-center justify-center gap-x-2 text-[clamp(12px,1.8dvh,14px)] font-semibold text-[#4B5C50]">
              <span>Healthy Hens</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" aria-hidden="true" />
              <span>Fresh Eggs</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" aria-hidden="true" />
              <span>Happy Farms</span>
            </p>

            {/* 3 Bouncing Loading Dots: Orange, Dark Green, Light Orange */}
            <div
              role="status"
              aria-label="Loading"
              className="relative z-10 mt-[clamp(24px,4.5dvh,42px)] flex items-center justify-center gap-3.5"
            >
              <span
                className="h-3.5 w-3.5 rounded-full bg-[#F97316] animate-bounce"
                style={{ animationDelay: '0ms', animationDuration: '0.9s' }}
              />
              <span
                className="h-3.5 w-3.5 rounded-full bg-[#0B4D2E] animate-bounce"
                style={{ animationDelay: '150ms', animationDuration: '0.9s' }}
              />
              <span
                className="h-3.5 w-3.5 rounded-full bg-[#FDBA74] animate-bounce"
                style={{ animationDelay: '300ms', animationDuration: '0.9s' }}
              />
            </div>
          </div>
        </div>

        {/* Bottom Corner Farm Hills, Leaves & Trust Strip */}
        <div className="relative w-full shrink-0 overflow-hidden pt-10">
          {/* Right dotted grid accent */}
          <svg
            aria-hidden="true"
            viewBox="0 0 80 60"
            className="pointer-events-none absolute right-2 top-0 h-14 w-18 opacity-45"
          >
            {[0, 1, 2, 3, 4].map((col) =>
              [0, 1, 2, 3].map((row) => (
                <circle
                  key={`r-${col}-${row}`}
                  cx={8 + col * 11}
                  cy={8 + row * 11}
                  r="1.9"
                  fill="#E6B980"
                />
              ))
            )}
          </svg>

          {/* Soft Green Corner Hills & Foliage SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 430 165"
            preserveAspectRatio="xMidYMax slice"
            className="block h-[clamp(124px,20dvh,165px)] w-full"
          >
            {/* Soft back rolling shapes */}
            <path
              d="M0 24 C45 36, 78 96, 130 120 L130 165 L0 165 Z"
              fill="#DCE9D0"
              fillOpacity="0.85"
            />
            <path
              d="M430 32 C382 48, 342 98, 286 122 L286 165 L430 165 Z"
              fill="#D4E5C7"
              fillOpacity="0.85"
            />
            {/* Warm bottom-left & center ground wash */}
            <path
              d="M0 104 Q115 92, 225 128 T430 112 L430 165 L0 165 Z"
              fill="#EFE7CE"
              fillOpacity="0.5"
            />
            <path
              d="M0 118 Q105 104, 210 132 T430 124 L430 165 L0 165 Z"
              fill="#B9D793"
              fillOpacity="0.45"
            />

            {/* Wooden fence left side */}
            <g stroke="#B8956A" strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.65">
              <line x1="58" y1="120" x2="156" y2="132" />
              <line x1="58" y1="132" x2="156" y2="144" />
              <line x1="78" y1="114" x2="78" y2="150" strokeWidth="4.2" />
              <line x1="114" y1="119" x2="114" y2="154" strokeWidth="4.2" />
              <line x1="148" y1="124" x2="148" y2="156" strokeWidth="4.2" />
            </g>

            {/* Bottom-left botanical leaves */}
            <g fill="#7BB03D">
              <path d="M0 68 C22 72, 34 92, 26 116 C8 106, -4 88, 0 68 Z" />
              <path d="M0 108 C24 106, 40 122, 34 146 C14 140, -2 126, 0 108 Z" fill="#65A30D" />
              <path d="M22 142 C46 132, 68 142, 74 162 C50 166, 30 158, 22 142 Z" fill="#84CC16" fillOpacity="0.85" />
            </g>

            {/* Bottom-right botanical leaves */}
            <g fill="#7BB03D">
              <path d="M430 82 C406 88, 394 108, 404 132 C422 122, 434 104, 430 82 Z" fillOpacity="0.85" />
              <path d="M430 116 C404 118, 388 136, 396 158 C416 152, 432 136, 430 116 Z" fill="#65A30D" />
            </g>

            {/* Tiny grass tufts & eggs accent */}
            <ellipse cx="32" cy="145" rx="8" ry="10.5" fill="#FDE6C4" stroke="#E5B98A" strokeWidth="1" />
            <ellipse cx="44" cy="147" rx="7.5" ry="9.5" fill="#FFF7EB" stroke="#E5B98A" strokeWidth="1" />

            {/* Soft green outline hen silhouette on bottom-right */}
            <g
              transform="translate(344, 96)"
              fill="none"
              stroke="#65A30D"
              strokeOpacity="0.4"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22 C8 14, 10 8, 16 12 C22 8, 30 12, 34 22 C40 24, 44 30, 40 38 C35 46, 20 46, 14 38 C10 34, 8 28, 12 22 Z" />
              <circle cx="15" cy="16" r="1" fill="#65A30D" fillOpacity="0.4" />
              <path d="M8 17 L4 18 L8 20" />
              <path d="M22 44 L22 50 M30 44 L30 50" />
            </g>
          </svg>

          {/* Small real hen accent sitting gently on bottom-left eggs */}
          <img
            src="/assets/splash/hen-walk.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-8 left-3 h-16 w-16 object-contain drop-shadow-sm"
          />

          {/* Bottom Trust Strip */}
          <div className="relative z-10 flex items-center justify-center gap-3 border-t border-[#E6E0CC]/60 bg-[#F4F2E2]/85 px-3 py-2.5 text-[10.5px] font-bold text-[#0B4D2E] backdrop-blur-xs">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
              Trusted Farm
            </span>
            <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Leaf className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
              Natural &amp; Healthy
            </span>
            <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Egg className="h-3.5 w-3.5 shrink-0 text-[#F97316]" strokeWidth={2.2} />
              Farm Fresh Eggs
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'details') {
    const handleSelectLanguage = (target: Language) => {
      if (target === language) return;
      if (onSetLanguage) {
        onSetLanguage(target);
      } else {
        onToggleLanguage();
      }
      setError('');
    };

    return (
      <div
        className="relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden overflow-y-auto bg-[#FFFDF0]"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
        <div ref={recaptchaContainerRef} />

        {/* Decorative Top Background Blobs & Leaves */}
        <svg
          aria-hidden="true"
          viewBox="0 0 430 280"
          className="pointer-events-none absolute top-0 left-1/2 h-[280px] w-full max-w-[430px] -translate-x-1/2"
        >
          {/* Soft pale-green blob left of logo */}
          <ellipse cx="165" cy="142" rx="95" ry="96" fill="#DDEBD2" fillOpacity="0.62" />
          {/* Soft pale-peach blob right of logo */}
          <ellipse cx="268" cy="158" rx="98" ry="86" fill="#FCEAD4" fillOpacity="0.72" />
          {/* Subtle left dotted grid */}
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2, 3].map((row) => (
              <circle
                key={`ld-${col}-${row}`}
                cx={82 + col * 10}
                cy={124 + row * 10}
                r="1.8"
                fill="#E6B980"
                fillOpacity="0.5"
              />
            ))
          )}
          {/* Floating green leaves top-right of logo */}
          <g transform="translate(294, 78)">
            <path d="M4 22 C2 8, 11 0, 22 2 C20 14, 14 22, 4 22 Z" fill="#86B948" />
            <path
              d="M4 22 C11 14, 16 8, 20 4"
              fill="none"
              stroke="#FFFDF0"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M1 19 C-7 12, -8 2, 0 -3 C7 4, 7 14, 1 19 Z"
              fill="#6FA336"
              fillOpacity="0.9"
            />
          </g>
        </svg>

        {/* Top-Right Language Selector Pill: English | Telugu */}
        <div className="relative z-20 flex w-full items-center justify-end px-4 pt-3">
          <div
            role="group"
            aria-label={te ? 'భాష ఎంపిక' : 'Language selector'}
            className="inline-flex items-center rounded-full border border-[#D4DEC9] bg-white/85 p-0.5 shadow-[0_2px_10px_rgba(11,77,46,0.06)] backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => handleSelectLanguage('en')}
              aria-pressed={!te}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                !te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
              }`}
            >
              {!te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
              <span>{te ? 'ఆంగ్లం' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectLanguage('te')}
              aria-pressed={te}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
              }`}
            >
              {te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
              <span>{te ? 'తెలుగు' : 'Telugu'}</span>
            </button>
          </div>
        </div>

        {/* Center Branding & Login Card */}
        <div className="relative z-10 flex w-full flex-col items-center px-5 pt-1 pb-4">
          {/* Circular Rooster Logo */}
          <div className="relative flex h-[116px] w-[116px] items-center justify-center rounded-full bg-[#FFFDF0] shadow-[0_8px_24px_rgba(11,77,46,0.09)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="kmLoginRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#65A30D" />
                  <stop offset="55%" stopColor="#15803D" />
                  <stop offset="100%" stopColor="#F97316" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r="57"
                fill="#FFFDF6"
                stroke="url(#kmLoginRingGrad)"
                strokeWidth="2.2"
              />
              <circle
                cx="60"
                cy="60"
                r="53"
                fill="none"
                stroke="#F97316"
                strokeOpacity="0.4"
                strokeWidth="1.1"
                strokeDasharray="95 75"
                strokeDashoffset="24"
              />
            </svg>
            <div className="relative z-10 flex h-[86%] w-[86%] items-center justify-center overflow-hidden rounded-full bg-white p-2">
              <img
                src={ASSETS.logoEmblem}
                alt="KodiMitra"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          {/* App Name: Kodi (dark green) + Mitra (orange) */}
          <p className="mt-2.5 text-[40px] font-extrabold leading-none tracking-tight">
            <span className="text-[#0B4D2E]">Kodi</span>
            <span className="text-[#F97316]">Mitra</span>
          </p>

          {/* Delicate Orange-Line + Green-Leaf Divider */}
          <div className="my-2 flex w-full max-w-[164px] items-center justify-center gap-2">
            <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-r from-transparent to-[#F97316]/75" />
            <svg aria-hidden="true" viewBox="0 0 28 18" className="h-4 w-5 shrink-0">
              <path d="M14 16 C12 9, 12 4, 14 1 C16 4, 16 9, 14 16 Z" fill="#65A30D" />
              <path d="M14 16 C6 15, 2 10, 4 5 C10 6, 13 10, 14 16 Z" fill="#84CC16" />
              <path d="M14 16 C22 15, 26 10, 24 5 C18 6, 15 10, 14 16 Z" fill="#4D7C0F" />
            </svg>
            <span className="h-[1.5px] flex-1 rounded-full bg-gradient-to-l from-transparent to-[#F97316]/75" />
          </div>

          {/* Subtitle */}
          <p className="text-center text-[17px] font-extrabold leading-tight tracking-tight text-[#0B4D2E]">
            {te ? 'నాటు కోడి పౌల్ట్రీ ఫామ్ యాప్' : 'Nattu Kodi Poultry Farm App'}
          </p>

          {/* Tagline */}
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-[11.5px] font-semibold text-[#4B5C50]">
            <span>{te ? 'ఆరోగ్యకరమైన కోళ్లు' : 'Healthy Hens'}</span>
            <span className="h-1 w-1 rounded-full bg-[#F97316]" aria-hidden="true" />
            <span>{te ? 'తాజా గుడ్లు' : 'Fresh Eggs'}</span>
            <span className="h-1 w-1 rounded-full bg-[#F97316]" aria-hidden="true" />
            <span>{te ? 'సంతోషకరమైన ఫామ్‌లు' : 'Happy Farms'}</span>
          </p>

          {/* White Rounded Login Card */}
          <div className="mt-5 w-full max-w-[372px] rounded-[28px] border border-[#EFEADA] bg-white/95 p-6 shadow-[0_14px_40px_rgba(11,77,46,0.09)] backdrop-blur-xs">
            <h1 className="text-[28px] font-extrabold leading-tight text-[#0B4D2E]">
              {te ? 'స్వాగతం' : 'Welcome'}
            </h1>
            <p className="mt-0.5 text-[15px] font-medium text-[#5A675E]">
              {te ? 'కొనసాగడానికి లాగిన్ చేయండి' : 'Login to continue'}
            </p>
            <div className="mt-2 h-[3px] w-10 rounded-full bg-[#F97316]" aria-hidden="true" />

            <form onSubmit={handleSendOtp} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="farmer-mobile"
                  className="mb-2 block text-[14px] font-extrabold text-[#0B4D2E]"
                >
                  {te ? 'మొబైల్ నంబర్' : 'Mobile Number'}{' '}
                  <span className="text-[#F97316]">*</span>
                </label>
                <div className="flex min-h-[54px] items-center overflow-hidden rounded-2xl border border-[#CFD9C8] bg-[#FFFDF8] transition-all focus-within:border-[#F97316] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F97316]/20">
                  <div className="flex shrink-0 items-center gap-2 border-r border-[#DCE3D7] px-3 py-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F2E5] text-[#0B4D2E]">
                      <Phone className="h-3.5 w-3.5" strokeWidth={2.4} />
                    </span>
                    <span className="text-[15px] font-extrabold text-[#0B4D2E] tabular-nums">
                      +91
                    </span>
                  </div>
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
                    placeholder={
                      te ? 'మొబైల్ నంబర్ నమోదు చేయండి' : 'Enter mobile number'
                    }
                    className="min-w-0 flex-1 bg-transparent px-3 text-[15.5px] font-bold tracking-wide text-[#0B4D2E] tabular-nums caret-[#F97316] placeholder:font-medium placeholder:text-[#8E9A91] focus:outline-none"
                  />
                  <User
                    className="mr-3.5 h-5 w-5 shrink-0 text-[#B4BFB6]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-bold text-[#B91C1C]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="relative flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#F97316] px-14 text-[17px] font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] transition-transform active:scale-[0.99] disabled:opacity-60"
              >
                <span>
                  {busy
                    ? te
                      ? 'పంపుతోంది...'
                      : 'Sending...'
                    : te
                      ? 'ఓటిపి పంపండి'
                      : 'Send OTP'}
                </span>
                <span className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <ArrowRight className="h-5 w-5 text-white" strokeWidth={2.4} />
                </span>
              </button>
            </form>

            {/* Divider: or */}
            <div className="my-4 flex items-center gap-3">
              <span className="h-[1px] flex-1 bg-[#E7E2D2]" />
              <span className="text-[13px] font-semibold text-[#6F7B72]">
                {te ? 'లేదా' : 'or'}
              </span>
              <span className="h-[1px] flex-1 bg-[#E7E2D2]" />
            </div>

            {/* White Outline Button: Login with Email */}
            <button
              type="button"
              onClick={() => switchEmailStep('email-login')}
              className="mb-3 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-[#0B4D2E] bg-white px-4 text-[16px] font-extrabold text-[#0B4D2E] transition-colors active:bg-[#F3F8F1]"
            >
              <Mail className="h-5 w-5 text-[#0B4D2E]" strokeWidth={2} />
              <span>{te ? 'ఇమెయిల్‌తో లాగిన్' : 'Login with Email'}</span>
            </button>

            {/* White Outline Button: Continue as Guest */}
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.setItem('kodimitra_guest_mode', 'true');
                } catch {
                  // ignore storage errors
                }
                if (onSkip) onSkip();
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-[#0B4D2E] bg-white px-4 text-[16px] font-extrabold text-[#0B4D2E] transition-colors active:bg-[#F3F8F1]"
            >
              <User className="h-5 w-5 text-[#0B4D2E]" strokeWidth={2} />
              <span>{te ? 'అతిథిగా కొనసాగండి' : 'Continue as Guest'}</span>
            </button>

            {/* Terms & Privacy Policy */}
            <p className="mt-4 text-center text-[12px] font-medium leading-relaxed text-[#5C6960]">
              {te ? (
                <>
                  కొనసాగడం ద్వారా, మీరు మా{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="font-extrabold text-[#F97316] underline-offset-2 hover:underline"
                  >
                    నిబంధనలు
                  </button>{' '}
                  మరియు{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="font-extrabold text-[#F97316] underline-offset-2 hover:underline"
                  >
                    గోప్యతా విధానం
                  </button>{' '}
                  కు అంగీకరిస్తున్నారు.
                </>
              ) : (
                <>
                  By continuing, you agree to our{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="font-extrabold text-[#F97316] underline-offset-2 hover:underline"
                  >
                    Terms
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="font-extrabold text-[#F97316] underline-offset-2 hover:underline"
                  >
                    Privacy Policy
                  </button>
                  .
                </>
              )}
            </p>
          </div>
        </div>

        {/* Bottom Farm Hills, Leaves & Trust Strip (matches Splash & attached image) */}
        <div className="pointer-events-none relative mt-auto w-full shrink-0 overflow-hidden pt-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 70 50"
            className="absolute right-1 top-0 h-12 w-16 opacity-45"
          >
            {[0, 1, 2, 3, 4].map((col) =>
              [0, 1, 2, 3].map((row) => (
                <circle
                  key={`rd-${col}-${row}`}
                  cx={8 + col * 11}
                  cy={8 + row * 11}
                  r="1.9"
                  fill="#E6B980"
                />
              ))
            )}
          </svg>

          <svg
            aria-hidden="true"
            viewBox="0 0 430 132"
            preserveAspectRatio="xMidYMax slice"
            className="block h-[112px] w-full"
          >
            <path
              d="M0 18 C45 32, 78 78, 130 98 L130 132 L0 132 Z"
              fill="#DCE9D0"
              fillOpacity="0.85"
            />
            <path
              d="M430 24 C382 42, 342 82, 286 100 L286 132 L430 132 Z"
              fill="#D4E5C7"
              fillOpacity="0.85"
            />
            <path
              d="M0 84 Q115 74, 225 104 T430 90 L430 132 L0 132 Z"
              fill="#EFE7CE"
              fillOpacity="0.5"
            />
            <path
              d="M0 96 Q105 84, 210 108 T430 100 L430 132 L0 132 Z"
              fill="#B9D793"
              fillOpacity="0.45"
            />
            <g stroke="#B8956A" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.65">
              <line x1="60" y1="96" x2="156" y2="108" />
              <line x1="60" y1="108" x2="156" y2="119" />
              <line x1="78" y1="90" x2="78" y2="124" strokeWidth="4" />
              <line x1="114" y1="95" x2="114" y2="126" strokeWidth="4" />
              <line x1="148" y1="100" x2="148" y2="128" strokeWidth="4" />
            </g>
            <g fill="#7BB03D">
              <path d="M0 46 C22 50, 34 70, 26 94 C8 84, -4 66, 0 46 Z" />
              <path d="M0 86 C24 84, 40 100, 34 122 C14 116, -2 102, 0 86 Z" fill="#65A30D" />
              <path
                d="M22 114 C46 106, 68 114, 74 132 C50 134, 30 128, 22 114 Z"
                fill="#84CC16"
                fillOpacity="0.85"
              />
            </g>
            <g fill="#7BB03D">
              <path
                d="M430 58 C406 64, 394 84, 404 106 C422 96, 434 80, 430 58 Z"
                fillOpacity="0.85"
              />
              <path d="M430 92 C404 94, 388 110, 396 130 C416 124, 432 110, 430 92 Z" fill="#65A30D" />
            </g>
            <ellipse cx="32" cy="116" rx="8" ry="10.5" fill="#FDE6C4" stroke="#E5B98A" strokeWidth="1" />
            <ellipse cx="44" cy="118" rx="7.5" ry="9.5" fill="#FFF7EB" stroke="#E5B98A" strokeWidth="1" />
            <g
              transform="translate(346, 68)"
              fill="none"
              stroke="#65A30D"
              strokeOpacity="0.4"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22 C8 14, 10 8, 16 12 C22 8, 30 12, 34 22 C40 24, 44 30, 40 38 C35 46, 20 46, 14 38 C10 34, 8 28, 12 22 Z" />
              <circle cx="15" cy="16" r="1" fill="#65A30D" fillOpacity="0.4" />
              <path d="M8 17 L4 18 L8 20" />
              <path d="M22 44 L22 50 M30 44 L30 50" />
            </g>
          </svg>

          <img
            src="/assets/splash/hen-walk.png"
            alt=""
            aria-hidden="true"
            className="absolute bottom-8 left-3 h-14 w-14 object-contain drop-shadow-sm"
          />

          <div className="relative z-10 flex items-center justify-center gap-3 border-t border-[#E6E0CC]/60 bg-[#F4F2E2]/90 px-3 py-2.5 text-[10.5px] font-bold text-[#0B4D2E] backdrop-blur-xs">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
              {te ? 'నమ్మకమైన ఫామ్' : 'Trusted Farm'}
            </span>
            <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Leaf className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
              {te ? 'సహజం మరియు ఆరోగ్యం' : 'Natural & Healthy'}
            </span>
            <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Egg className="h-3.5 w-3.5 shrink-0 text-[#F97316]" strokeWidth={2.2} />
              {te ? 'తాజా ఫామ్ గుడ్లు' : 'Farm Fresh Eggs'}
            </span>
          </div>
        </div>

        {/* Terms / Privacy Policy Modal */}
        {legalModal !== 'none' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              legalModal === 'terms'
                ? te
                  ? 'నిబంధనలు'
                  : 'Terms of Use'
                : te
                  ? 'గోప్యతా విధానం'
                  : 'Privacy Policy'
            }
            onClick={() => setLegalModal('none')}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B4D2E]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] rounded-t-[28px] bg-[#FFFDF0] p-5 shadow-2xl sm:rounded-[28px]"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-[19px] font-extrabold text-[#0B4D2E]">
                  {legalModal === 'terms'
                    ? te
                      ? 'సేవా నిబంధనలు'
                      : 'Terms of Service'
                    : te
                      ? 'గోప్యతా విధానం'
                      : 'Privacy Policy'}
                </h2>
                <button
                  type="button"
                  onClick={() => setLegalModal('none')}
                  aria-label={te ? 'మూసివేయి' : 'Close'}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0B4D2E] shadow-xs"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[60dvh] space-y-3 overflow-y-auto rounded-2xl border border-[#EAE0C8] bg-white p-4 text-[13px] leading-relaxed text-[#334139]">
                {legalModal === 'terms' ? (
                  te ? (
                    <>
                      <p className="font-bold text-[#0B4D2E]">
                        KodiMitra యాప్ నిబంధనలకు స్వాగతం.
                      </p>
                      <p>
                        ఈ యాప్ నాటు కోడి ఫామ్ నిర్వహణ, టీకాల రిమైండర్లు, గుడ్ల లెక్కలు, లాభనష్టాలు మరియు మార్కెట్ ప్రకటనల కోసం రూపొందించబడింది.
                      </p>
                      <p>
                        మీరు నమోదు చేసే బ్యాచ్ వివరాలు మరియు మార్కెట్ ప్రకటనలు నిజమైనవిగా ఉండాలి. తప్పు లేదా మోసపూరిత సమాచారాన్ని తొలగించే హక్కు యాప్ నిర్వాహకులకు ఉంటుంది.
                      </p>
                      <p>
                        ఆరోగ్య సూచనలు కేవలం ప్రాథమిక మార్గదర్శకం కోసం మాత్రమే. తీవ్రమైన కోళ్ల వ్యాధుల కోసం దగ్గరి పశువైద్యుని సంప్రదించండి.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-[#0B4D2E]">
                        Welcome to KodiMitra Terms of Service.
                      </p>
                      <p>
                        KodiMitra helps poultry farmers manage flocks, vaccination schedules, egg records, farm finances, and marketplace listings.
                      </p>
                      <p>
                        All farm details and marketplace listings you post must be accurate and lawful. We reserve the right to remove misleading or abusive content.
                      </p>
                      <p>
                        Health guidance in the app is informational only. Please consult a qualified veterinarian for serious poultry health concerns.
                      </p>
                    </>
                  )
                ) : te ? (
                  <>
                    <p className="font-bold text-[#0B4D2E]">
                      మీ గోప్యత మాకు చాలా ముఖ్యం.
                    </p>
                    <p>
                      మీ మొబైల్ నంబర్ మీ ఖాతా ధృవీకరణ మరియు సురక్షిత లాగిన్ కోసం మాత్రమే ఉపయోగించబడుతుంది. మీ అనుమతి లేకుండా ఇతర రైతులకు మీ నంబర్ కనిపించదు.
                    </p>
                    <p>
                      మీ ఫామ్ బ్యాచ్ వివరాలు, గుడ్లు, మేత మరియు ఖర్చుల రికార్డులు సురక్షితంగా నిల్వ చేయబడతాయి.
                    </p>
                    <p>
                      మీరు ఎప్పుడైనా సెట్టింగ్‌లలో మీ ఖాతాను మరియు డేటాను తొలగించుకోవచ్చు.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-[#0B4D2E]">
                      Your privacy matters to KodiMitra.
                    </p>
                    <p>
                      Your mobile number is used strictly for secure account verification and sign-in. It is never displayed publicly to other farmers without your action.
                    </p>
                    <p>
                      Your flock batches, egg counts, feed records, and farm expenses are stored privately for your account.
                    </p>
                    <p>
                      You may request account and data deletion anytime from your app settings.
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setLegalModal('none')}
                className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#0B4D2E] text-[15px] font-extrabold text-white"
              >
                {te ? 'సరే, అర్థమైంది' : 'Got It'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (step === 'email-login' || step === 'email-register' || step === 'forgot-password') {
    const handleEmailViewLanguage = (target: Language) => {
      if (target === language) return;
      if (onSetLanguage) {
        onSetLanguage(target);
      } else {
        onToggleLanguage();
      }
      setError('');
      setResetSuccessMsg('');
    };

    const handleEmailBack = () => {
      if (step === 'email-login') {
        switchEmailStep('details');
      } else {
        switchEmailStep('email-login');
      }
    };

    return (
      <div
        className="relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden overflow-y-auto bg-[#FFFDF0]"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Decorative Top Background Blobs & Leaves */}
        <svg
          aria-hidden="true"
          viewBox="0 0 430 280"
          className="pointer-events-none absolute top-0 left-1/2 h-[280px] w-full max-w-[430px] -translate-x-1/2"
        >
          <ellipse cx="165" cy="142" rx="95" ry="96" fill="#DDEBD2" fillOpacity="0.62" />
          <ellipse cx="268" cy="158" rx="98" ry="86" fill="#FCEAD4" fillOpacity="0.72" />
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2, 3].map((row) => (
              <circle
                key={`emd-${col}-${row}`}
                cx={82 + col * 10}
                cy={124 + row * 10}
                r="1.8"
                fill="#E6B980"
                fillOpacity="0.5"
              />
            ))
          )}
          <g transform="translate(294, 78)">
            <path d="M4 22 C2 8, 11 0, 22 2 C20 14, 14 22, 4 22 Z" fill="#86B948" />
            <path
              d="M4 22 C11 14, 16 8, 20 4"
              fill="none"
              stroke="#FFFDF0"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M1 19 C-7 12, -8 2, 0 -3 C7 4, 7 14, 1 19 Z"
              fill="#6FA336"
              fillOpacity="0.9"
            />
          </g>
        </svg>

        {/* Top Bar: Back Button + Language Selector Pill */}
        <div className="relative z-20 flex w-full items-center justify-between px-4 pt-3">
          <button
            type="button"
            onClick={handleEmailBack}
            aria-label={te ? 'వెనుకకు వెళ్ళండి' : 'Go back'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D4DEC9] bg-white/90 text-[#0B4D2E] shadow-[0_2px_10px_rgba(11,77,46,0.06)] active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.4} />
          </button>

          <div
            role="group"
            aria-label={te ? 'భాష ఎంపిక' : 'Language selector'}
            className="inline-flex items-center rounded-full border border-[#D4DEC9] bg-white/85 p-0.5 shadow-[0_2px_10px_rgba(11,77,46,0.06)] backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => handleEmailViewLanguage('en')}
              aria-pressed={!te}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                !te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
              }`}
            >
              {!te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
              <span>{te ? 'ఆంగ్లం' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleEmailViewLanguage('te')}
              aria-pressed={te}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
                te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
              }`}
            >
              {te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
              <span>{te ? 'తెలుగు' : 'Telugu'}</span>
            </button>
          </div>
        </div>

        {/* Center Branding & Form Card */}
        <div className="relative z-10 flex w-full flex-col items-center px-5 pt-2 pb-10">
          {/* Circular Rooster Logo */}
          <div className="relative flex h-[96px] w-[96px] items-center justify-center rounded-full bg-[#FFFDF0] shadow-[0_8px_24px_rgba(11,77,46,0.09)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="kmEmailRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#65A30D" />
                  <stop offset="55%" stopColor="#15803D" />
                  <stop offset="100%" stopColor="#F97316" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r="57"
                fill="#FFFDF6"
                stroke="url(#kmEmailRingGrad)"
                strokeWidth="2.2"
              />
              <circle
                cx="60"
                cy="60"
                r="53"
                fill="none"
                stroke="#F97316"
                strokeOpacity="0.4"
                strokeWidth="1.1"
                strokeDasharray="95 75"
                strokeDashoffset="24"
              />
            </svg>
            <div className="relative z-10 flex h-[86%] w-[86%] items-center justify-center overflow-hidden rounded-full bg-white p-2">
              <img
                src={ASSETS.logoEmblem}
                alt="KodiMitra"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          <p className="mt-2 text-[32px] font-extrabold leading-none tracking-tight">
            <span className="text-[#0B4D2E]">Kodi</span>
            <span className="text-[#F97316]">Mitra</span>
          </p>

          {/* Email Login Card */}
          {step === 'email-login' && (
            <form
              onSubmit={handleEmailLogin}
              noValidate
              className="mt-4 w-full max-w-[390px] rounded-[28px] border border-[#EFEADA] bg-white/95 p-5 shadow-[0_14px_40px_rgba(11,77,46,0.09)]"
            >
              <h1 className="text-center text-[24px] font-extrabold tracking-tight text-[#0B4D2E]">
                {te ? 'తిరిగి స్వాగతం' : 'Welcome Back'}
              </h1>
              <p className="mt-1 text-center text-[13px] font-medium text-[#556B5E]">
                {te ? 'మీ ఇమెయిల్‌తో లాగిన్ చేయండి' : 'Login with your email'}
              </p>

              <div className="mt-5 space-y-3.5">
                {/* Email */}
                <div>
                  <label
                    htmlFor="km-login-email"
                    className="mb-1.5 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'ఇమెయిల్' : 'Email'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Mail className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-login-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'మీ ఇమెయిల్ నమోదు చేయండి' : 'Enter your email'}
                      className="h-12 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="km-login-password"
                    className="mb-1.5 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'పాస్‌వర్డ్' : 'Password'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Lock className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'మీ పాస్‌వర్డ్ నమోదు చేయండి' : 'Enter your password'}
                      className="h-12 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? te
                            ? 'పాస్‌వర్డ్ దాచండి'
                            : 'Hide password'
                          : te
                            ? 'పాస్‌వర్డ్ చూపించండి'
                            : 'Show password'
                      }
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#556B5E] active:bg-[#EEF2E9]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4.5 w-4.5" strokeWidth={2} />
                      ) : (
                        <Eye className="h-4.5 w-4.5" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => switchEmailStep('forgot-password')}
                  className="text-[13px] font-bold text-[#0B4D2E] underline-offset-2 hover:underline"
                >
                  {te ? 'పాస్‌వర్డ్ మర్చిపోయారా?' : 'Forgot Password?'}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-2xl border border-[#F5C2C7] bg-[#FFF5F5] px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-[#B42318]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-5 text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-transform active:scale-[0.985] disabled:opacity-70"
              >
                {busy && <Loader2 className="h-5 w-5 animate-spin" />}
                <span>{te ? 'లాగిన్' : 'Login'}</span>
              </button>

              <p className="mt-4 text-center text-[13px] font-medium text-[#556B5E]">
                {te ? 'కొత్త వినియోగదారు?' : 'New user?'}{' '}
                <button
                  type="button"
                  onClick={() => switchEmailStep('email-register')}
                  className="font-extrabold text-[#0B4D2E] underline-offset-2 hover:underline"
                >
                  {te ? 'ఖాతా సృష్టించండి' : 'Create Account'}
                </button>
              </p>
            </form>
          )}

          {/* Create Account (Register) Card */}
          {step === 'email-register' && (
            <form
              onSubmit={handleEmailRegister}
              noValidate
              className="mt-4 w-full max-w-[390px] rounded-[28px] border border-[#EFEADA] bg-white/95 p-5 shadow-[0_14px_40px_rgba(11,77,46,0.09)]"
            >
              <h1 className="text-center text-[24px] font-extrabold tracking-tight text-[#0B4D2E]">
                {te ? 'ఖాతా సృష్టించండి' : 'Create Account'}
              </h1>
              <p className="mt-1 text-center text-[13px] font-medium text-[#556B5E]">
                {te ? 'మీ ఇమెయిల్‌తో నమోదు చేసుకోండి' : 'Register with your email'}
              </p>

              <div className="mt-4 space-y-3">
                {/* Full Name */}
                <div>
                  <label
                    htmlFor="km-reg-name"
                    className="mb-1 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'పూర్తి పేరు' : 'Full Name'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <User className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-reg-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'మీ పూర్తి పేరు నమోదు చేయండి' : 'Enter your full name'}
                      className="h-11 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="km-reg-email"
                    className="mb-1 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'ఇమెయిల్' : 'Email'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Mail className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-reg-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'మీ ఇమెయిల్ నమోదు చేయండి' : 'Enter your email'}
                      className="h-11 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                  </div>
                </div>

                {/* Mobile Number with +91 fixed prefix */}
                <div>
                  <label
                    htmlFor="km-reg-mobile"
                    className="mb-1 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'మొబైల్ నంబర్' : 'Mobile Number'}
                  </label>
                  <div className="flex items-center gap-2 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Phone className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <span className="shrink-0 border-r border-[#DCE4D5] pr-2 text-[15px] font-extrabold text-[#0B4D2E]">
                      +91
                    </span>
                    <input
                      id="km-reg-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      value={regMobile}
                      onChange={(e) => {
                        setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                        if (error) setError('');
                      }}
                      placeholder={te ? '10 అంకెల మొబైల్ నంబర్' : '10 digit mobile number'}
                      className="h-11 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="km-reg-password"
                    className="mb-1 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'పాస్‌వర్డ్' : 'Password'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Lock className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'కనీసం 6 అక్షరాలు' : 'Minimum 6 characters'}
                      className="h-11 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? te
                            ? 'పాస్‌వర్డ్ దాచండి'
                            : 'Hide password'
                          : te
                            ? 'పాస్‌వర్డ్ చూపించండి'
                            : 'Show password'
                      }
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#556B5E] active:bg-[#EEF2E9]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4.5 w-4.5" strokeWidth={2} />
                      ) : (
                        <Eye className="h-4.5 w-4.5" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label
                    htmlFor="km-reg-confirm-password"
                    className="mb-1 block text-[12px] font-bold text-[#0B4D2E]"
                  >
                    {te ? 'పాస్‌వర్డ్ నిర్ధారించండి' : 'Confirm Password'}
                  </label>
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                    <Lock className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                    <input
                      id="km-reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPasswordInput}
                      onChange={(e) => {
                        setConfirmPasswordInput(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={te ? 'పాస్‌వర్డ్ మళ్ళీ నమోదు చేయండి' : 'Re-enter password'}
                      className="h-11 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? te
                            ? 'పాస్‌వర్డ్ దాచండి'
                            : 'Hide password'
                          : te
                            ? 'పాస్‌వర్డ్ చూపించండి'
                            : 'Show password'
                      }
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#556B5E] active:bg-[#EEF2E9]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4.5 w-4.5" strokeWidth={2} />
                      ) : (
                        <Eye className="h-4.5 w-4.5" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-2xl border border-[#F5C2C7] bg-[#FFF5F5] px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-[#B42318]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-5 text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-transform active:scale-[0.985] disabled:opacity-70"
              >
                {busy && <Loader2 className="h-5 w-5 animate-spin" />}
                <span>{te ? 'ఖాతా సృష్టించండి' : 'Create Account'}</span>
              </button>

              <p className="mt-4 text-center text-[13px] font-medium text-[#556B5E]">
                {te ? 'ఇప్పటికే ఖాతా ఉందా?' : 'Already have an account?'}{' '}
                <button
                  type="button"
                  onClick={() => switchEmailStep('email-login')}
                  className="font-extrabold text-[#0B4D2E] underline-offset-2 hover:underline"
                >
                  {te ? 'లాగిన్' : 'Login'}
                </button>
              </p>
            </form>
          )}

          {/* Forgot Password Card */}
          {step === 'forgot-password' && (
            <form
              onSubmit={handleForgotPassword}
              noValidate
              className="mt-4 w-full max-w-[390px] rounded-[28px] border border-[#EFEADA] bg-white/95 p-5 shadow-[0_14px_40px_rgba(11,77,46,0.09)]"
            >
              <h1 className="text-center text-[24px] font-extrabold tracking-tight text-[#0B4D2E]">
                {te ? 'పాస్‌వర్డ్ మర్చిపోయారా' : 'Forgot Password'}
              </h1>
              <p className="mt-1 text-center text-[13px] font-medium text-[#556B5E]">
                {te
                  ? 'రీసెట్ లింక్ కోసం మీ ఇమెయిల్ నమోదు చేయండి'
                  : 'Enter your email to get a reset link'}
              </p>

              <div className="mt-5">
                <label
                  htmlFor="km-forgot-email"
                  className="mb-1.5 block text-[12px] font-bold text-[#0B4D2E]"
                >
                  {te ? 'ఇమెయిల్' : 'Email'}
                </label>
                <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCE4D5] bg-[#FBFCF9] px-3.5 focus-within:border-[#0B4D2E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0B4D2E]/10">
                  <Mail className="h-4.5 w-4.5 shrink-0 text-[#556B5E]" strokeWidth={2} />
                  <input
                    id="km-forgot-email"
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (error) setError('');
                      if (resetSuccessMsg) setResetSuccessMsg('');
                    }}
                    placeholder={te ? 'మీ ఇమెయిల్ నమోదు చేయండి' : 'Enter your email'}
                    className="h-12 w-full bg-transparent text-[15px] font-semibold text-[#0B4D2E] outline-none placeholder:font-normal placeholder:text-[#9AA89F]"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-2xl border border-[#F5C2C7] bg-[#FFF5F5] px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-[#B42318]"
                >
                  {error}
                </div>
              )}

              {resetSuccessMsg && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-2xl border border-[#BCE3C5] bg-[#EFFAF1] px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-[#0B4D2E]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={2.3} />
                  <span>{resetSuccessMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-5 text-[16px] font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)] transition-transform active:scale-[0.985] disabled:opacity-70"
              >
                {busy && <Loader2 className="h-5 w-5 animate-spin" />}
                <span>{te ? 'రీసెట్ లింక్ పంపండి' : 'Send Reset Link'}</span>
              </button>

              <p className="mt-4 text-center text-[13px] font-medium text-[#556B5E]">
                <button
                  type="button"
                  onClick={() => switchEmailStep('email-login')}
                  className="font-extrabold text-[#0B4D2E] underline-offset-2 hover:underline"
                >
                  {te ? 'లాగిన్‌కు తిరిగి వెళ్ళండి' : 'Back to Login'}
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  const handleOtpSelectLanguage = (target: Language) => {
    if (target === language) return;
    if (onSetLanguage) {
      onSetLanguage(target);
    } else {
      onToggleLanguage();
    }
    setError('');
  };

  const handleBackToLogin = () => {
    resetVerifier();
    setStep('details');
    setOtpDigits(['', '', '', '', '', '']);
    setError('');
  };

  const formattedTimer = `00:${String(resendTimer).padStart(2, '0')}`;

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden overflow-y-auto bg-[#FFFDF0]"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
      <div ref={recaptchaContainerRef} />

      {/* Decorative Top Background Blobs & Leaves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 430 280"
        className="pointer-events-none absolute top-0 left-1/2 h-[280px] w-full max-w-[430px] -translate-x-1/2"
      >
        <ellipse cx="165" cy="142" rx="95" ry="96" fill="#DDEBD2" fillOpacity="0.62" />
        <ellipse cx="268" cy="158" rx="98" ry="86" fill="#FCEAD4" fillOpacity="0.72" />
        {[0, 1, 2, 3, 4].map((col) =>
          [0, 1, 2, 3].map((row) => (
            <circle
              key={`od-${col}-${row}`}
              cx={82 + col * 10}
              cy={124 + row * 10}
              r="1.8"
              fill="#E6B980"
              fillOpacity="0.5"
            />
          ))
        )}
        <g transform="translate(294, 78)">
          <path d="M4 22 C2 8, 11 0, 22 2 C20 14, 14 22, 4 22 Z" fill="#86B948" />
          <path
            d="M4 22 C11 14, 16 8, 20 4"
            fill="none"
            stroke="#FFFDF0"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <path
            d="M1 19 C-7 12, -8 2, 0 -3 C7 4, 7 14, 1 19 Z"
            fill="#6FA336"
            fillOpacity="0.9"
          />
        </g>
      </svg>

      {/* Top Bar: Back Button (white circle) + Language Selector Pill */}
      <div className="relative z-20 flex w-full items-center justify-between px-4 pt-3">
        <button
          type="button"
          onClick={handleBackToLogin}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE5D3] bg-white text-[#0B4D2E] shadow-[0_3px_10px_rgba(11,77,46,0.08)] transition-transform active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
        </button>

        <div
          role="group"
          aria-label={te ? 'భాష ఎంపిక' : 'Language selector'}
          className="inline-flex items-center rounded-full border border-[#D4DEC9] bg-white/85 p-0.5 shadow-[0_2px_10px_rgba(11,77,46,0.06)] backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => handleOtpSelectLanguage('en')}
            aria-pressed={!te}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
              !te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
            }`}
          >
            {!te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
            <span>{te ? 'ఆంగ్లం' : 'English'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleOtpSelectLanguage('te')}
            aria-pressed={te}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors ${
              te ? 'bg-[#0B4D2E] text-white shadow-xs' : 'text-[#0B4D2E]'
            }`}
          >
            {te && <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
            <span>{te ? 'తెలుగు' : 'Telugu'}</span>
          </button>
        </div>
      </div>

      {/* Center Rooster Emblem & OTP Card */}
      <div className="relative z-10 flex w-full flex-col items-center px-5 pt-4 pb-6">
        {/* Circular KodiMitra Rooster Logo */}
        <div className="relative flex h-[132px] w-[132px] items-center justify-center rounded-full bg-[#FFFDF0] shadow-[0_8px_24px_rgba(11,77,46,0.09)]">
          <svg
            aria-hidden="true"
            viewBox="0 0 132 132"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="kmOtpRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#65A30D" />
                <stop offset="55%" stopColor="#15803D" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
            </defs>
            <circle
              cx="66"
              cy="66"
              r="62"
              fill="#FFFDF6"
              stroke="url(#kmOtpRingGrad)"
              strokeWidth="2.3"
            />
            <circle
              cx="66"
              cy="66"
              r="58"
              fill="none"
              stroke="#F97316"
              strokeOpacity="0.4"
              strokeWidth="1.2"
              strokeDasharray="105 80"
              strokeDashoffset="28"
            />
          </svg>
          <div className="relative z-10 flex h-[86%] w-[86%] items-center justify-center overflow-hidden rounded-full bg-white p-2.5">
            <img
              src={ASSETS.logoEmblem}
              alt="KodiMitra"
              className="h-full w-full object-contain"
            />
          </div>
          {/* Small ground leaf accents */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 20"
            className="pointer-events-none absolute -bottom-1 left-1/2 h-5 w-[116px] -translate-x-1/2"
          >
            <path
              d="M10 15 C38 9, 82 9, 110 15"
              fill="none"
              stroke="#0B4D2E"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeOpacity="0.6"
            />
            <path d="M32 12 C28 6, 30 2, 35 3 C37 7, 36 11, 32 12 Z" fill="#65A30D" />
            <path d="M88 12 C85 7, 86 3, 91 4 C93 8, 91 11, 88 12 Z" fill="#65A30D" />
          </svg>
        </div>

        {/* White Rounded OTP Card */}
        <div className="mt-7 w-full max-w-[372px] rounded-[28px] border border-[#EFEADA] bg-white/95 px-5 py-7 shadow-[0_14px_40px_rgba(11,77,46,0.09)] backdrop-blur-xs">
          {verifiedSuccess ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#0B4D2E]">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <p className="mt-3 text-[20px] font-extrabold text-[#0B4D2E]">
                {t(language, 'namaste')}
                {name.trim() ? `, ${name.trim()}` : ''}!
              </p>
              <p className="mt-1 text-[13px] font-semibold text-[#4B5C50]">
                {te ? 'లోడ్ అవుతోంది...' : 'Loading...'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col items-center">
              <h1 className="text-center text-[30px] font-extrabold leading-tight tracking-tight text-[#0B4D2E]">
                {te ? 'ఓటిపి ధృవీకరించండి' : 'Verify OTP'}
              </h1>
              <p className="mt-2 text-center text-[14.5px] font-medium text-[#526056]">
                {te
                  ? 'పంపిన 6 అంకెల కోడ్ నమోదు చేయండి'
                  : 'Enter the 6 digit code sent to'}
              </p>
              <p className="mt-1 text-center text-[18px] font-extrabold tracking-wide text-[#0B4D2E] tabular-nums">
                +91 {formatMobileDisplay(mobile)}
              </p>

              <button
                type="button"
                onClick={handleBackToLogin}
                className="mt-2.5 text-[14px] font-bold text-[#F97316] underline underline-offset-4 decoration-[#F97316]/80 transition-opacity active:opacity-75"
              >
                {te ? 'నంబర్ మార్చండి' : 'Change Number'}
              </button>

              {/* 6 Separate OTP Boxes in One Row */}
              <div className="mt-6 grid w-full grid-cols-6 gap-2 sm:gap-2.5">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    autoFocus={idx === 0}
                    maxLength={6}
                    aria-label={te ? `ఓటిపి అంకె ${idx + 1}` : `OTP digit ${idx + 1}`}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    onFocus={(e) => e.currentTarget.select()}
                    className={`h-[52px] w-full rounded-[14px] border-[1.8px] bg-[#FFFDF8] text-center text-[22px] font-extrabold text-[#0B4D2E] tabular-nums caret-[#F97316] transition-all focus:border-[#F97316] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]/20 sm:h-[58px] ${
                      digit
                        ? 'border-[#0B4D2E]/50 bg-white'
                        : idx === 0
                          ? 'border-[#F97316]'
                          : 'border-[#CFD9C8]'
                    }`}
                  />
                ))}
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-4 w-full rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-center text-[12.5px] font-bold text-[#B91C1C]"
                >
                  {error}
                </p>
              )}

              {/* Resend OTP Section with 00:30 Orange Countdown */}
              <div className="mt-5 text-center text-[13.5px] font-medium text-[#526056]">
                <p>{te ? 'కోడ్ రాలేదా?' : "Didn't receive the code?"}</p>
                {resendTimer > 0 ? (
                  <p className="mt-1 font-semibold text-[#526056]">
                    {te ? 'మళ్ళీ ఓటిపి పంపడానికి ' : 'Resend OTP in '}
                    <span className="font-extrabold text-[#F97316] tabular-nums">
                      {formattedTimer}
                    </span>
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResendOtp}
                    className="mt-1 text-[14px] font-extrabold text-[#F97316] underline underline-offset-4 disabled:opacity-50"
                  >
                    {te ? 'ఓటిపి మళ్ళీ పంపండి' : 'Resend OTP'}
                  </button>
                )}
              </div>

              {/* Big Orange Button: Verify and Continue */}
              <button
                type="submit"
                disabled={busy}
                className="relative mt-6 flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#F97316] px-14 text-[16.5px] font-extrabold text-white shadow-[0_8px_20px_rgba(249,115,22,0.3)] transition-transform active:scale-[0.99] disabled:opacity-70"
              >
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{te ? 'తనిఖీ చేస్తోంది...' : 'Verifying...'}</span>
                  </span>
                ) : (
                  <span>{te ? 'ధృవీకరించి కొనసాగండి' : 'Verify and Continue'}</span>
                )}
                <span className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <ArrowRight className="h-5 w-5 text-white" strokeWidth={2.4} />
                </span>
              </button>

              {/* Safety Badge Row */}
              <div className="mt-5 flex items-center justify-center gap-2 text-[13px] font-semibold text-[#4B5C50]">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E6F2E3] text-[#0B4D2E]">
                  <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <span>
                  {te
                    ? 'మీ నంబర్ మా వద్ద సురక్షితంగా ఉంటుంది'
                    : 'Your number is safe with us'}
                </span>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Bottom Farm Hills, Leaves & Trust Strip */}
      <div className="pointer-events-none relative mt-auto w-full shrink-0 overflow-hidden pt-2">
        <svg
          aria-hidden="true"
          viewBox="0 0 70 50"
          className="absolute right-1 top-0 h-12 w-16 opacity-45"
        >
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2, 3].map((row) => (
              <circle
                key={`ord-${col}-${row}`}
                cx={8 + col * 11}
                cy={8 + row * 11}
                r="1.9"
                fill="#E6B980"
              />
            ))
          )}
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 430 132"
          preserveAspectRatio="xMidYMax slice"
          className="block h-[112px] w-full"
        >
          <path
            d="M0 18 C45 32, 78 78, 130 98 L130 132 L0 132 Z"
            fill="#DCE9D0"
            fillOpacity="0.85"
          />
          <path
            d="M430 24 C382 42, 342 82, 286 100 L286 132 L430 132 Z"
            fill="#D4E5C7"
            fillOpacity="0.85"
          />
          <path
            d="M0 84 Q115 74, 225 104 T430 90 L430 132 L0 132 Z"
            fill="#EFE7CE"
            fillOpacity="0.5"
          />
          <path
            d="M0 96 Q105 84, 210 108 T430 100 L430 132 L0 132 Z"
            fill="#B9D793"
            fillOpacity="0.45"
          />
          <g stroke="#B8956A" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.65">
            <line x1="60" y1="96" x2="156" y2="108" />
            <line x1="60" y1="108" x2="156" y2="119" />
            <line x1="78" y1="90" x2="78" y2="124" strokeWidth="4" />
            <line x1="114" y1="95" x2="114" y2="126" strokeWidth="4" />
            <line x1="148" y1="100" x2="148" y2="128" strokeWidth="4" />
          </g>
          <g fill="#7BB03D">
            <path d="M0 46 C22 50, 34 70, 26 94 C8 84, -4 66, 0 46 Z" />
            <path d="M0 86 C24 84, 40 100, 34 122 C14 116, -2 102, 0 86 Z" fill="#65A30D" />
            <path
              d="M22 114 C46 106, 68 114, 74 132 C50 134, 30 128, 22 114 Z"
              fill="#84CC16"
              fillOpacity="0.85"
            />
          </g>
          <g fill="#7BB03D">
            <path
              d="M430 58 C406 64, 394 84, 404 106 C422 96, 434 80, 430 58 Z"
              fillOpacity="0.85"
            />
            <path d="M430 92 C404 94, 388 110, 396 130 C416 124, 432 110, 430 92 Z" fill="#65A30D" />
          </g>
          <ellipse cx="32" cy="116" rx="8" ry="10.5" fill="#FDE6C4" stroke="#E5B98A" strokeWidth="1" />
          <ellipse cx="44" cy="118" rx="7.5" ry="9.5" fill="#FFF7EB" stroke="#E5B98A" strokeWidth="1" />
          <g
            transform="translate(346, 68)"
            fill="none"
            stroke="#65A30D"
            strokeOpacity="0.4"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22 C8 14, 10 8, 16 12 C22 8, 30 12, 34 22 C40 24, 44 30, 40 38 C35 46, 20 46, 14 38 C10 34, 8 28, 12 22 Z" />
            <circle cx="15" cy="16" r="1" fill="#65A30D" fillOpacity="0.4" />
            <path d="M8 17 L4 18 L8 20" />
            <path d="M22 44 L22 50 M30 44 L30 50" />
          </g>
        </svg>

        <img
          src="/assets/splash/hen-walk.png"
          alt=""
          aria-hidden="true"
          className="absolute bottom-8 left-3 h-14 w-14 object-contain drop-shadow-sm"
        />

        <div className="relative z-10 flex items-center justify-center gap-3 border-t border-[#E6E0CC]/60 bg-[#F4F2E2]/90 px-3 py-2.5 text-[10.5px] font-bold text-[#0B4D2E] backdrop-blur-xs">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
            {te ? 'నమ్మకమైన ఫామ్' : 'Trusted Farm'}
          </span>
          <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[#0B4D2E]" strokeWidth={2.2} />
            {te ? 'సహజం మరియు ఆరోగ్యం' : 'Natural & Healthy'}
          </span>
          <span className="h-3 w-[1px] bg-[#0B4D2E]/20" aria-hidden="true" />
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Egg className="h-3.5 w-3.5 shrink-0 text-[#F97316]" strokeWidth={2.2} />
            {te ? 'తాజా ఫామ్ గుడ్లు' : 'Farm Fresh Eggs'}
          </span>
        </div>
      </div>
    </div>
  );
}
