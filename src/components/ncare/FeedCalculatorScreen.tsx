import { useEffect, useState } from 'react';
import { Calculator, Minus, Package, Plus, ShoppingBag, Wheat } from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Batch, FeedStockState, Language, ShopOrderRecord } from '../../types';
import { daysDiffFromToday } from '../../utils/storage';
import { FeedOrderingPanel } from './FeedOrderingPanel';
import { FeedStockTrackerPanel, getFeedStockSummary } from './FeedStockTrackerPanel';

interface NCareFeedCalculatorProps {
  batches?: Batch[];
  defaultBirds: number;
  defaultPricePerKg: number;
  feedStock: FeedStockState | undefined;
  shopOrders?: ShopOrderRecord[];
  language: Language;
  onAddStock: (kg: number, costRs: number, addExpense: boolean, note: string) => void;
  onUseStock: (kg: number, note: string) => void;
  onUpdateStockSettings: (dailyUseKg: number, lowStockAlertDays: number) => void;
  onPlaceFeedOrder?: (order: ShopOrderRecord) => void;
  onDeleteShopOrder?: (id: string) => void;
}

export function NCareFeedCalculator({
  batches = [],
  defaultBirds,
  defaultPricePerKg,
  feedStock,
  shopOrders = [],
  language,
  onAddStock,
  onUseStock,
  onUpdateStockSettings,
  onPlaceFeedOrder,
  onDeleteShopOrder,
}: NCareFeedCalculatorProps) {
  const te = language === 'te';
  const [activeTab, setActiveTab] = useState<'stock' | 'calc' | 'order'>('stock');
  const stockSummary = getFeedStockSummary(feedStock, defaultBirds);

  const [selectedBatchId, setSelectedBatchId] = useState<string>(batches[0]?.id || 'manual');
  const [birds, setBirds] = useState(Math.max(10, defaultBirds || 100));
  const [ageWeeks, setAgeWeeks] = useState(6);
  const [avgWeightGrams, setAvgWeightGrams] = useState(750);
  const [pricePerKg, setPricePerKg] = useState(defaultPricePerKg || 32);

  // Sync batch size, age, and latest weight when user picks a batch
  useEffect(() => {
    if (selectedBatchId === 'manual') return;
    const b = batches.find((item) => item.id === selectedBatchId);
    if (!b) return;
    setBirds(Math.max(1, b.aliveCount));
    const ageDays = Math.max(1, -daysDiffFromToday(b.startDate));
    setAgeWeeks(Math.min(40, Math.max(1, Math.round(ageDays / 7))));
    const latestWeight = [...(b.weightLogs || [])]
      .sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
    if (latestWeight && latestWeight.avgGrams > 0) {
      setAvgWeightGrams(latestWeight.avgGrams);
    } else {
      setAvgWeightGrams(ageDays <= 28 ? 220 : ageDays <= 84 ? 850 : 1450);
    }
  }, [selectedBatchId, batches]);

  // Estimate daily feed per bird considering both age stage and body weight
  const baseGramsByAge = ageWeeks <= 4 ? 32 : ageWeeks <= 12 ? 85 : 110;
  const weightAdjustedGrams = Math.round(Math.max(baseGramsByAge, avgWeightGrams * 0.065));
  const gramsPerBird = Math.min(160, Math.max(20, weightAdjustedGrams));

  const feedType =
    ageWeeks <= 4
      ? {
          name: te ? 'స్టార్టర్ దాణా' : 'Starter Feed',
          tip: te ? '0–4 వారాల పిల్లలకు సన్నని దాణా.' : 'Fine crumble mash for 0–4 week chicks.',
          bg: 'bg-[#FFF3E0] text-[#C2410C]',
        }
      : ageWeeks <= 12
        ? {
            name: te ? 'గ్రోవర్ దాణా' : 'Grower Feed',
            tip: te ? '5–12 వారాలకు మొక్కజొన్న, సజ్జలు, ఆకుకూరలు.' : 'Grains & greens for growing birds.',
            bg: 'bg-[#DCFCE7] text-[#14532D]',
          }
        : {
            name: te ? 'లేయర్ దాణా' : 'Layer Feed',
            tip: te ? '13+ వారాలకు కాల్షియం / సున్నపు పొడి అవసరం.' : 'Add calcium grit for laying hens.',
            bg: 'bg-[#DCFCE7] text-[#14532D]',
          };

  const dailyKg = (birds * gramsPerBird) / 1000;
  const monthlyKg = dailyKg * 30;
  const monthlyCost = monthlyKg * pricePerKg;
  const dailyCost = dailyKg * pricePerKg;

  return (
    <div className="space-y-4">
      <div className="ncare-card flex items-center justify-between gap-3 p-3.5">
        <div>
          <h1 className="text-[19px] font-bold leading-tight text-[#14532D]">
            {te ? 'దాణా స్టాక్, లెక్క & ఆర్డర్' : 'Feed Stock, Calc & Order'}
          </h1>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {te ? 'మిగిలిన kg · రోజు ఖర్చు · సప్లయర్ ఆర్డర్' : 'Stock, batch cost & supplier orders'}
          </p>
        </div>
        <img
          src={ASSETS.feedGrains}
          alt="Poultry feed grains"
          className="h-12 w-14 shrink-0 rounded-xl border border-[#EAE0C8] object-cover object-bottom"
        />
      </div>

      {/* 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'stock'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>{te ? 'స్టాక్' : 'Stock'}</span>
          {stockSummary.isSet && (
            <span
              className={`rounded px-1 text-[9.5px] font-extrabold tabular-nums ${
                stockSummary.level === 'critical'
                  ? 'bg-[#DC2626] text-white'
                  : stockSummary.level === 'low'
                    ? 'bg-[#FF7A00] text-white'
                    : activeTab === 'stock'
                      ? 'bg-white/25 text-white'
                      : 'bg-[#DCFCE7] text-[#14532D]'
              }`}
            >
              {Math.round(stockSummary.currentKg)}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('calc')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'calc'
              ? 'bg-[#FF7A00] text-white shadow-xs'
              : 'text-[#9A3412]'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          <span>{te ? 'లెక్క' : 'Calc'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('order')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'order'
              ? 'bg-[#16A34A] text-white shadow-xs'
              : 'text-[#14532D]'
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>{te ? 'ఆర్డర్' : 'Order'}</span>
        </button>
      </div>

      {activeTab === 'stock' ? (
        <FeedStockTrackerPanel
          feedStock={feedStock}
          aliveBirds={defaultBirds}
          defaultPricePerKg={defaultPricePerKg}
          language={language}
          onAddStock={onAddStock}
          onUseStock={onUseStock}
          onUpdateSettings={onUpdateStockSettings}
        />
      ) : activeTab === 'order' ? (
        <FeedOrderingPanel
          language={language}
          defaultPricePerKg={defaultPricePerKg}
          shopOrders={shopOrders}
          onPlaceFeedOrder={(ord) => onPlaceFeedOrder?.(ord)}
          onDeleteShopOrder={(id) => onDeleteShopOrder?.(id)}
        />
      ) : (
        <>
          <section className="ncare-card space-y-4 p-4">
            {batches.length > 0 && (
              <div>
                <label htmlFor="fc-batch" className="block text-sm font-bold text-[#14532D]">
                  {te ? 'బ్యాచ్ ఎంచుకోండి' : 'Link to Batch'}
                </label>
                <select
                  id="fc-batch"
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold text-[#14532D]"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.aliveCount} {te ? 'కోళ్లు' : 'birds'})
                    </option>
                  ))}
                  <option value="manual">{te ? 'స్వయంగా నమోదు' : 'Custom / Manual'}</option>
                </select>
              </div>
            )}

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
              <div className="flex items-center justify-between">
                <label htmlFor="fc-weight" className="text-sm font-bold text-[#14532D]">
                  {te ? 'సగటు బరువు (గ్రాములు)' : 'Avg Bird Weight (grams)'}
                </label>
                <span className="text-lg font-extrabold text-[#14532D] tabular-nums">
                  {(avgWeightGrams / 1000).toFixed(2)} kg
                </span>
              </div>
              <input
                id="fc-weight"
                type="range"
                min={100}
                max={3000}
                step={50}
                value={avgWeightGrams}
                onChange={(e) => setAvgWeightGrams(Number(e.target.value))}
                className="mt-2 w-full accent-[#16A34A]"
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
            <div className="ncare-card border-[#F97316]/35 bg-[#FFF8EB] p-3 text-center">
              <p className="text-[11px] font-bold text-[#9A3412]">
                {te ? 'రోజు ఖర్చు' : 'Daily Cost'}
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#F97316] tabular-nums">
                ₹{Math.round(dailyCost).toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] font-semibold text-[#4B5C50] tabular-nums">
                {dailyKg.toFixed(1)}kg ({gramsPerBird}g/{te ? 'కోడి' : 'bird'})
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
              <p className="mt-1 text-lg font-extrabold text-[#14532D] tabular-nums">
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
        </>
      )}
    </div>
  );
}
