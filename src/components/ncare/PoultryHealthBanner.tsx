import { ArrowRight, ChevronRight, HeartPulse, Plus } from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Language } from '../../types';

interface PoultryHealthBannerProps {
  language: Language;
  onOpen: () => void;
}

export function PoultryHealthBanner({ language, onOpen }: PoultryHealthBannerProps) {
  const te = language === 'te';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={
        te ? 'కోళ్ల ఆరోగ్యం & పశువైద్య సంరక్షణ తెరవండి' : 'Open Poultry Health & Veterinary Care'
      }
      className="group relative w-full overflow-hidden rounded-[22px] bg-[#14532D] text-left shadow-[0_8px_22px_rgba(20,83,45,0.24)] transition-transform active:scale-[0.99]"
    >
      {/* Subtle layered green ambient glow on the right behind the rooster */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 86% 24%, rgba(255,253,240,0.28) 0%, rgba(22,163,74,0.42) 34%, rgba(20,83,45,0) 68%)',
        }}
      />

      {/* Soft curved wave lines along bottom matching reference banner */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full opacity-25"
      >
        <path
          d="M0,96 C90,112 135,44 215,58 C295,72 340,108 400,82 L400,120 L0,120 Z"
          fill="#16A34A"
        />
        <path
          d="M0,104 C95,90 140,48 225,68 C300,86 350,102 400,74"
          fill="none"
          stroke="#FFFDF0"
          strokeWidth="1.2"
        />
        <path
          d="M0,110 C105,98 148,58 232,76 C306,92 356,108 400,84"
          fill="none"
          stroke="#FFFDF0"
          strokeWidth="0.8"
          strokeOpacity="0.6"
        />
      </svg>

      {/* Top-right translucent medical pulse cross badge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-[#FFFDF0]/30 bg-[#FFFDF0]/18 backdrop-blur-[2px]"
      >
        <div className="relative flex h-7 w-7 items-center justify-center">
          <span className="absolute h-6 w-2.5 rounded-[3px] bg-[#FFFDF0]/85" />
          <span className="absolute h-2.5 w-6 rounded-[3px] bg-[#FFFDF0]/85" />
          <HeartPulse className="relative z-10 h-4 w-4 text-[#16A34A]" strokeWidth={2.5} />
        </div>
      </div>

      {/* Main Content Grid — ensures text & rooster never cut off on mobile */}
      <div className="relative z-10 flex min-h-[168px] items-stretch justify-between gap-1 px-4 py-3.5">
        {/* Left Copy Column */}
        <div className="flex min-w-0 flex-[1.45] flex-col justify-between pr-1">
          <div>
            {/* HEALTH • CARE Orange Badge */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F97316] px-2.5 py-1 shadow-xs">
              <span className="text-[10px] font-extrabold tracking-[0.06em] text-[#FFFDF0]">
                {te ? 'ఆరోగ్యం • సంరక్షణ' : 'HEALTH • CARE'}
              </span>
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FFFDF0] text-[#F97316]">
                <Plus className="h-2.5 w-2.5" strokeWidth={3.2} />
              </span>
            </div>

            {/* Title */}
            <h2 className="mt-2 text-[19px] font-extrabold leading-[1.12] tracking-tight text-[#FFFDF0]">
              {te ? (
                <>
                  కోళ్ల ఆరోగ్యం
                  <br />
                  &amp; పశువైద్య సంరక్షణ
                </>
              ) : (
                <>
                  Poultry Health
                  <br />
                  &amp; Veterinary Care
                </>
              )}
            </h2>

            {/* Supporting Line */}
            <p className="mt-1.5 text-[11px] font-medium leading-snug text-[#FFFDF0]/85">
              {te
                ? 'మీ కోళ్ల మందకు నిపుణుల సంరక్షణ, వ్యాధుల గుర్తింపు & చికిత్స సహాయం.'
                : 'Expert care, disease guidance & treatment support for your flock.'}
            </p>
          </div>

          {/* Tap to Open CTA Pill */}
          <div className="mt-2.5 inline-flex w-fit items-center gap-2 rounded-full bg-[#FFFDF0] py-1 pl-3.5 pr-1 shadow-sm transition-transform group-hover:translate-x-0.5">
            <span className="text-[12px] font-extrabold text-[#14532D]">
              {te ? 'తెరవండి' : 'Tap to Open'}
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F97316] text-[#FFFDF0]">
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.8} />
            </span>
          </div>
        </div>

        {/* Right Rooster Column */}
        <div className="relative flex w-[36%] min-w-[110px] max-w-[148px] shrink-0 items-end justify-end">
          <img
            src={ASSETS.watermark}
            alt={te ? 'నాటు కోడి పుంజు' : 'Nattu Kodi rooster'}
            className="pointer-events-none h-[138px] w-full select-none object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]"
          />

          {/* Bottom-right circular arrow button */}
          <span
            aria-hidden="true"
            className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF0] text-[#14532D] shadow-md transition-transform group-hover:scale-105"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.8} />
          </span>
        </div>
      </div>
    </button>
  );
}
