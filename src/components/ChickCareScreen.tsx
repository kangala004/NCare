import { useState } from 'react';
import { AlertTriangle, Droplets, ThermometerSun, Wheat } from 'lucide-react';
import { ASSETS, CHICK_CARE_WEEKS } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { Language } from '../types';

interface ChickCareScreenProps {
  language: Language;
}

function ComfortDiagram({
  type,
  title,
  desc,
}: {
  type: 'cold' | 'right' | 'hot';
  title: string;
  desc: string;
}) {
  const dots =
    type === 'cold'
      ? [
          [48, 44], [56, 48], [44, 52], [52, 56], [60, 54], [49, 49], [55, 43],
        ]
      : type === 'right'
        ? [
            [30, 32], [68, 30], [26, 62], [72, 64], [50, 26], [42, 70], [58, 52],
          ]
        : [
            [18, 32], [82, 34], [20, 68], [80, 70], [50, 14], [48, 84], [14, 50],
          ];

  const strokeColor =
    type === 'cold' ? '#2563EB' : type === 'right' ? '#1F6B43' : '#B91C1C';

  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#E2E7DF] bg-[#FAFBF9] p-4 text-center">
      <svg viewBox="0 0 100 100" className="h-24 w-24" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="#FFFFFF"
          stroke={strokeColor}
          strokeWidth="2.5"
        />
        {/* Brooder bulb center */}
        <circle cx="50" cy="50" r="8" fill="#F59E0B" opacity="0.25" />
        <circle cx="50" cy="50" r="4" fill="#D97706" />
        {/* Chick positions */}
        {dots.map(([x, y], idx) => (
          <circle key={idx} cx={x} cy={y} r="3.8" fill={strokeColor} />
        ))}
      </svg>
      <p className="mt-2 text-sm font-bold" style={{ color: strokeColor }}>
        {title}
      </p>
      <p className="mt-0.5 text-xs text-[#4E6254]">{desc}</p>
    </div>
  );
}

export function ChickCareScreen({ language }: ChickCareScreenProps) {
  const copy = UI_COPY[language].chickCare;
  const [selectedId, setSelectedId] = useState(CHICK_CARE_WEEKS[0].id);
  const [imgError, setImgError] = useState(false);

  const week =
    CHICK_CARE_WEEKS.find((w) => w.id === selectedId) || CHICK_CARE_WEEKS[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-3xl border border-[#E2E7DF] bg-white lg:grid lg:grid-cols-12 lg:items-stretch">
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#1F6B43]/10 lg:col-span-5 lg:aspect-auto lg:min-h-[220px]">
          {!imgError ? (
            <img
              src={ASSETS.chickCare}
              alt={language === 'te' ? 'బ్రూడింగ్ బల్బు కింద కోడి పిల్లలు' : 'Baby country chicks under brooding lamp'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#FEF3C7] text-[#9A4E08]">
              <ThermometerSun className="h-14 w-14" />
            </div>
          )}
        </div>
        <div className="flex flex-col justify-center p-5 sm:p-6 lg:col-span-7">
          <h1 className="text-2xl font-bold text-[#1A2B20] sm:text-3xl">{copy.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4E6254] sm:text-base">
            {copy.subtitle}
          </p>
        </div>
      </section>

      {/* Week Selector Tabs */}
      <div
        role="tablist"
        aria-label={copy.title}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {CHICK_CARE_WEEKS.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(item.id)}
              className={`min-h-[46px] rounded-xl px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1F6B43] text-white'
                  : 'border border-[#E2E7DF] bg-white text-[#4E6254] hover:border-[#1F6B43]/40 hover:text-[#1A2B20]'
              }`}
            >
              {language === 'te' ? item.labelTe : item.labelEn}
            </button>
          );
        })}
      </div>

      {/* Selected Week Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
          <div className="flex items-center gap-2.5 text-[#9A4E08]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7]">
              <ThermometerSun className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.tempCard}</h2>
          </div>
          <p className="mt-4 text-2xl font-bold text-[#9A4E08] tabular-nums">
            {week.tempC}
          </p>
          <p className="text-xs font-semibold text-[#4E6254] tabular-nums">
            {week.tempF}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#2D3E32]">
            {language === 'te' ? week.bulbTipTe : week.bulbTipEn}
          </p>
        </article>

        <article className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
          <div className="flex items-center gap-2.5 text-[#1F6B43]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2EC]">
              <Wheat className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.feedCard}</h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#2D3E32]">
            {language === 'te' ? week.feedTe : week.feedEn}
          </p>
        </article>

        <article className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
          <div className="flex items-center gap-2.5 text-[#175333]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1E8]">
              <Droplets className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.waterCard}</h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#2D3E32]">
            {language === 'te' ? week.waterTe : week.waterEn}
          </p>
        </article>
      </section>

      {/* Common Problems */}
      <section className="rounded-2xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[#B45309]">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <h2 className="text-base font-bold text-[#1A2B20]">{copy.problemsCard}</h2>
        </div>
        <ul className="mt-3 space-y-2.5 text-sm text-[#2D3E32]">
          {(language === 'te' ? week.problemsTe : week.problemsEn).map((tip, idx) => (
            <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-xs font-bold text-[#9A4E08] tabular-nums">
                {idx + 1}
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Visual Comfort Guide for Low-Literacy Users */}
      <section className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-[#1A2B20]">{copy.comfortTitle}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ComfortDiagram
            type="cold"
            title={copy.tooCold}
            desc={copy.tooColdDesc}
          />
          <ComfortDiagram
            type="right"
            title={copy.justRight}
            desc={copy.justRightDesc}
          />
          <ComfortDiagram
            type="hot"
            title={copy.tooHot}
            desc={copy.tooHotDesc}
          />
        </div>
      </section>
    </div>
  );
}
