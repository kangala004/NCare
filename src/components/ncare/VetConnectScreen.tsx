import { ArrowLeft, PhoneCall, ShieldAlert, Stethoscope } from 'lucide-react';
import type { Batch, Language } from '../../types';
import { AskDoctorPanel } from './AskDoctorPanel';

interface VetConnectScreenProps {
  onBack: () => void;
  language: Language;
  batches?: Batch[];
  currentUid?: string;
  farmerName?: string;
  farmerMobile?: string;
  farmerArea?: string;
  onRequireLogin?: () => void;
}

export function VetConnectScreen({
  onBack,
  language,
  batches = [],
  currentUid,
  farmerName = '',
  farmerMobile = '',
  farmerArea = '',
  onRequireLogin,
}: VetConnectScreenProps) {
  const te = language === 'te';

  return (
    <div className="min-h-screen space-y-4 bg-[#FFFDF0] px-4 pb-24 pt-3">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E] shadow-xs active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.3} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 text-[18px] font-extrabold leading-tight text-[#0B4D2E]">
            <Stethoscope className="h-5 w-5 shrink-0 text-[#F97316]" />
            <span className="truncate">
              {te ? 'పశువైద్యుడిని సంప్రదించండి' : 'Vet Connect'}
            </span>
          </h1>
          <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
            {te
              ? 'అడ్మిన్ ఆమోదించిన నిజమైన పశువైద్యులు మాత్రమే'
              : 'Admin-approved real vet doctors only'}
          </p>
        </div>
      </header>

      {/* 1962 Free Vet Helpline Card (preserved) */}
      <a
        href="tel:1962"
        className="flex items-center justify-between gap-3 rounded-[22px] bg-[#0B4D2E] px-4 py-3.5 text-white shadow-sm"
      >
        <div className="min-w-0">
          <p className="text-[14.5px] font-extrabold">
            {te ? '1962 ఉచిత పశు వైద్య హెల్ప్‌లైన్' : '1962 Free Vet Helpline'}
          </p>
          <p className="text-[11px] font-semibold text-[#FFE082]">
            {te
              ? 'అత్యవసర పరిస్థితుల్లో వెంటనే టోల్ ఫ్రీ కాల్ చేయండి'
              : 'Toll-free government emergency veterinary service'}
          </p>
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-white">
          <PhoneCall className="h-5 w-5" />
        </div>
      </a>

      {/* Emergency Guidance */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3 text-[11px] font-bold text-[#7A4400]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
        <p>
          {te
            ? 'ఆకస్మిక మరణాలు, రక్తస్రావం లేదా శ్వాస సమస్యలు ఉంటే వెంటనే 1962 హెల్ప్‌లైన్‌కు కాల్ చేయండి.'
            : 'For sudden deaths, bleeding, or breathing trouble, call 1962 helpline immediately.'}
        </p>
      </div>

      {/* Real Doctor Booking, My Consultations & Doctor Portal */}
      <AskDoctorPanel
        language={language}
        batches={batches}
        consultations={[]}
        currentUid={currentUid}
        farmerName={farmerName}
        farmerMobile={farmerMobile}
        farmerArea={farmerArea}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
