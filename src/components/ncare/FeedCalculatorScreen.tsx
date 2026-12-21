import { useState } from 'react';
import { Minus, Plus, Wheat } from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Language } from '../../types';

interface NCareFeedCalculatorProps {
  defaultBirds: number;
  defaultPricePerKg: number;
  language: Language;
}

export function NCareFeedCalculator({
  defaultBirds,
  defaultPricePerKg,
  language,
}: NCareFeedCalculatorProps) {
  const te = language === 'te';
  const [birds, setBirds] = useState(Math.max(10, defaultBirds || 146));
  const [ageWeeks, setAgeWeeks] = useState(6);
  const [pricePerKg, setPricePerKg] = useState(defaultPricePerKg || 32);

  const gramsPerBird = ageWeeks <= 4 ? 32 : ageWeeks <= 12 ? 85 : 110;
  const feedType =
    ageWeeks <= 4
      ? {
          name: te ? 'Starter (స్టార్టర్ దాణా)' : 'Starter Feed',
          tip: te ? '0–4 వారాల పిల్లలకు సన్నని దాణా.' : 'Fine mash for 0–4 week chicks.',
          bg: 'bg-[#FFF3E0] text-[#C2410C]',
        }
      : ageWeeks <= 12
        ? {
            name: te ? 'Grower (గ్రోవర్ దాణా)' : 'Grower Feed',
            tip: te ? '5–12 వారాలకు మొక్కజొన్న, సజ్జలు, ఆకుకూరలు.' : 'Grains & greens for growers.',
            bg: 'bg-[#DCFCE7] text-[#14532D]',
          }
        : {
            name: te ? 'Layer (లేయర్ దాణా)' : 'Layer Feed',
            tip: te ? '13+ వారాలకు కాల్షియం / సున్నపు పొడి అవసరం.' : 'Add calcium grit for layers.',
            bg: 'bg-[#DCFCE7] text-[#14532D]',
          };

  const dailyKg = (birds * gramsPerBird) / 1000;
  const monthlyKg = dailyKg * 30;
  const monthlyCost = monthlyKg * pricePerKg;
  const dailyCost = dailyKg * pricePerKg;

  return (
    <div className="space-y-4">
      <div className="ncare-card flex items-center justify-between gap-3 p-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#14532D]">
            {te ? 'మేత కాలిక్యులేటర్' : 'Feed Calculator'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'Feed Calculator · సరైన మేత' : 'Daily quantity & cost'}
          </p>
        </div>
        <img
          src={ASSETS.feedGrains}
          alt="Poultry feed grains"
          className="h-14 w-16 rounded-2xl border border-[#EAE0C8] object-cover"
        />
      </div>

      <section className="ncare-card space-y-4 p-4">
        <div>
          <label htmlFor="fc-birds" className="block text-sm font-bold text-[#14532D]">
            {te ? 'కోళ్ల సంఖ్య' : 'Number of Birds'}
          </label>
          <div className="mt-1.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setBirds((b) => Math.max(1, b - 10))}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EAE0C8] bg-[#FFF8E1] text-[#14532D]"
            >
              <Minus className="h-5 w-5" />
            </button>
            <input
              id="fc-birds"
              type="number"
              min={1}
              value={birds}
              onChange={(e) => setBirds(Math.max(1, Number(e.target.value) || 1))}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D7CCB0] text-center text-2xl font-extrabold text-[#14532D] tabular-nums"
            />
            <button
              type="button"
              onClick={() => setBirds((b) => b + 10)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EAE0C8] bg-[#FFF8E1] text-[#14532D]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="fc-age" className="text-sm font-bold text-[#14532D]">
              {te ? 'వయసు (వారాల్లో)' : 'Age (weeks)'}
            </label>
            <span className="text-lg font-extrabold text-[#FF7A00] tabular-nums">
              {ageWeeks} {te ? 'వా.' : 'wks'}
            </span>
          </div>
          <input
            id="fc-age"
            type="range"
            min={1}
            max={40}
            value={ageWeeks}
            onChange={(e) => setAgeWeeks(Number(e.target.value))}
            className="mt-2 w-full accent-[#14532D]"
          />
        </div>

        <div>
          <label htmlFor="fc-price" className="block text-sm font-bold text-[#14532D]">
            {te ? 'మేత ధర (కిలో Rs.)' : 'Feed Price (Rs./kg)'}
          </label>
          <input
            id="fc-price"
            type="number"
            min={1}
            value={pricePerKg}
            onChange={(e) => setPricePerKg(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1 min-h-[48px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-lg font-bold tabular-nums"
          />
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="ncare-card p-3 text-center">
          <p className="text-[11px] font-bold text-[#4B5C50]">
            {te ? 'రోజుకు దాణా' : 'Daily'}
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#14532D] tabular-nums">
            {dailyKg.toFixed(1)}kg
          </p>
          <p className="text-[10px] text-[#4B5C50] tabular-nums">
            ₹{Math.round(dailyCost)}
          </p>
        </div>

        <div className="ncare-card p-3 text-center">
          <p className="text-[11px] font-bold text-[#4B5C50]">
            {te ? 'నెలకు దాణా' : 'Monthly'}
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#1A1F1C] tabular-nums">
            {monthlyKg.toFixed(0)}kg
          </p>
          <p className="text-[10px] text-[#4B5C50] tabular-nums">
            {(monthlyKg / 50).toFixed(1)} bags
          </p>
        </div>

        <div className="ncare-card p-3 text-center">
          <p className="text-[11px] font-bold text-[#4B5C50]">
            {te ? 'నెల ఖర్చు' : 'Cost/mo'}
          </p>
          <p className="mt-1 text-lg font-extrabold text-[#FF7A00] tabular-nums">
            ₹{Math.round(monthlyCost).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className={`rounded-[20px] p-4 shadow-sm ${feedType.bg}`}>
        <div className="flex items-center gap-3">
          <Wheat className="h-7 w-7 shrink-0" />
          <div>
            <p className="text-[11px] font-bold opacity-80">
              {te ? 'మేత రకం సూచన' : 'Recommended Feed'}
            </p>
            <h2 className="text-lg font-bold">{feedType.name}</h2>
            <p className="text-xs font-semibold">{feedType.tip}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
