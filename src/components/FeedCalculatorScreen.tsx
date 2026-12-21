import { useState } from 'react';
import { Calculator, Droplets, Minus, Plus, Wheat } from 'lucide-react';
import { ASSETS, FEED_MIX_RATIO } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { Language } from '../types';

type AgeGroup = 'chick' | 'grower' | 'adult';
type RearingMode = 'freeRange' | 'stallFed';

const GRAMS_PER_BIRD_STALL: Record<AgeGroup, number> = {
  chick: 28,
  grower: 65,
  adult: 110,
};

interface FeedCalculatorScreenProps {
  language: Language;
}

export function FeedCalculatorScreen({ language }: FeedCalculatorScreenProps) {
  const copy = UI_COPY[language].feed;
  const [imgError, setImgError] = useState(false);

  const [birds, setBirds] = useState(50);
  const [age, setAge] = useState<AgeGroup>('grower');
  const [mode, setMode] = useState<RearingMode>('freeRange');
  const [pricePerKg, setPricePerKg] = useState(32);

  const baseGrams = GRAMS_PER_BIRD_STALL[age];
  const factor = mode === 'freeRange' ? 0.6 : 1.0;
  const perBirdGrams = Math.round(baseGrams * factor);
  const dailyKg = (birds * perBirdGrams) / 1000;
  const monthlyKg = dailyKg * 30;
  const bagsPerMonth = monthlyKg / 50;

  const dailyCost = dailyKg * pricePerKg;
  const weeklyCost = dailyCost * 7;
  const monthlyCost = dailyCost * 30;
  const waterLiters = dailyKg * 2.2;

  const adjustBirds = (delta: number) => {
    setBirds((prev) => Math.max(1, Math.min(5000, prev + delta)));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-3xl border border-[#E2E7DF] bg-white lg:grid lg:grid-cols-12 lg:items-stretch">
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFECE3] lg:col-span-5 lg:aspect-auto lg:min-h-[200px]">
          {!imgError ? (
            <img
              src={ASSETS.feedGrains}
              alt={language === 'te' ? 'సహజ నాటు కోళ్ల దాణా గింజలు' : 'Natural poultry feed grains and moringa leaves'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#EFECE3] text-[#5C4924]">
              <Wheat className="h-14 w-14" />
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Inputs */}
        <section className="space-y-5 rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6 lg:col-span-5">
          {/* Number of Birds */}
          <div>
            <label htmlFor="bird-count-input" className="block text-sm font-bold text-[#1A2B20]">
              {copy.birdsLabel}
            </label>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustBirds(-10)}
                aria-label="Decrease birds by 10"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] text-[#1A2B20] hover:bg-[#E6F2EC]"
              >
                <Minus className="h-5 w-5" />
              </button>
              <input
                id="bird-count-input"
                type="number"
                min={1}
                max={5000}
                value={birds}
                onChange={(e) => setBirds(Math.max(1, Math.min(5000, Number(e.target.value) || 1)))}
                className="min-h-[48px] flex-1 rounded-xl border border-[#D4DDD1] bg-white text-center text-xl font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => adjustBirds(10)}
                aria-label="Increase birds by 10"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] text-[#1A2B20] hover:bg-[#E6F2EC]"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
            <input
              type="range"
              min={5}
              max={500}
              step={5}
              value={Math.min(500, birds)}
              onChange={(e) => setBirds(Number(e.target.value))}
              className="mt-3 w-full accent-[#1F6B43]"
            />
          </div>

          {/* Age Group */}
          <div>
            <p className="text-sm font-bold text-[#1A2B20]">{copy.ageLabel}</p>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {(['chick', 'grower', 'adult'] as AgeGroup[]).map((key) => {
                const active = age === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAge(key)}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-4 py-2.5 text-left text-sm font-bold transition-colors ${
                      active
                        ? 'border-[#1F6B43] bg-[#E6F2EC] text-[#175333]'
                        : 'border-[#E2E7DF] bg-[#FAFBF9] text-[#4E6254] hover:border-[#1F6B43]/40'
                    }`}
                  >
                    {copy.ages[key]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rearing Mode */}
          <div>
            <p className="text-sm font-bold text-[#1A2B20]">{copy.modeLabel}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['freeRange', 'stallFed'] as RearingMode[]).map((key) => {
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-center text-xs font-bold transition-colors sm:text-sm ${
                      active
                        ? 'border-[#1F6B43] bg-[#1F6B43] text-white'
                        : 'border-[#E2E7DF] bg-[#FAFBF9] text-[#4E6254] hover:border-[#1F6B43]/40'
                    }`}
                  >
                    {copy.modes[key]}
                  </button>
                );
              })}
            </div>
            {mode === 'freeRange' && (
              <p className="mt-2 text-xs text-[#1F6B43]">{copy.mixNote}</p>
            )}
          </div>

          {/* Feed Price */}
          <div>
            <label htmlFor="feed-price-input" className="block text-sm font-bold text-[#1A2B20]">
              {copy.priceLabel}
            </label>
            <input
              id="feed-price-input"
              type="number"
              min={5}
              max={200}
              value={pricePerKg}
              onChange={(e) => setPricePerKg(Math.max(1, Number(e.target.value) || 0))}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-4 text-lg font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        {/* Outputs */}
        <section className="space-y-5 lg:col-span-7">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4E6254]">
                <Calculator className="h-4 w-4 text-[#1F6B43]" />
                <span>{copy.dailyQty}</span>
              </div>
              <p className="mt-2 text-3xl font-bold text-[#1F6B43] tabular-nums">
                {dailyKg.toFixed(1)} kg
              </p>
              <p className="mt-1 text-xs text-[#4E6254] tabular-nums">
                {perBirdGrams} g {copy.perBird}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
              <p className="text-xs font-bold text-[#4E6254]">{copy.dailyCost}</p>
              <p className="mt-2 text-3xl font-bold text-[#1A2B20] tabular-nums">
                ₹{Math.round(dailyCost).toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-xs text-[#4E6254] tabular-nums">
                {copy.weeklyCost}: ₹{Math.round(weeklyCost).toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
              <p className="text-xs font-bold text-[#4E6254]">{copy.monthlyQty}</p>
              <p className="mt-2 text-2xl font-bold text-[#1A2B20] tabular-nums">
                {monthlyKg.toFixed(0)} kg
              </p>
              <p className="mt-1 text-xs text-[#4E6254] tabular-nums">
                {bagsPerMonth.toFixed(1)} {copy.bags50}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
              <p className="text-xs font-bold text-[#4E6254]">{copy.monthlyCost}</p>
              <p className="mt-2 text-2xl font-bold text-[#1A2B20] tabular-nums">
                ₹{Math.round(monthlyCost).toLocaleString('en-IN')}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#175333] tabular-nums">
                <Droplets className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {copy.waterNeeded}: {waterLiters.toFixed(1)} L
                </span>
              </p>
            </div>
          </div>

          {/* Local Grain Mix Table */}
          <div className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.mixTitle}</h2>
            <ul className="mt-4 divide-y divide-[#EEF2EC]">
              {FEED_MIX_RATIO.map((item) => {
                const kgAmount = (dailyKg * item.pct) / 100;
                return (
                  <li key={item.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1A2B20]">
                        {language === 'te' ? item.labelTe : item.labelEn}
                      </p>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EEF2EC]">
                        <div
                          className="h-full rounded-full bg-[#1F6B43]"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-bold text-[#1F6B43]">
                        {kgAmount >= 1 ? `${kgAmount.toFixed(2)} kg` : `${Math.round(kgAmount * 1000)} g`}
                      </p>
                      <p className="text-xs text-[#4E6254]">{item.pct}%</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
