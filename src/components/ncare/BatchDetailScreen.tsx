import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock,
  Egg,
  IndianRupee,
  Leaf,
  Pencil,
  PhoneCall,
  Scale,
  Skull,
  Syringe,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wheat,
} from 'lucide-react';
import {
  ASSETS,
  BREED_IMAGES,
  BREED_LABELS,
  getBatchAgeDays,
  getEstimatedTotalFeedKg,
  getExpectedSaleDays,
} from '../../data/ncareData';
import type { Batch, Language, ScreenId } from '../../types';
import { getBatchMortalityAlert } from '../../utils/mortalityAlert';
import { addDaysISO, daysDiffFromToday, formatShortDate, getTodayISO } from '../../utils/storage';
import {
  getEffectiveVaccineSchedule,
  getVaccineItemStatus,
  getVaccineStatusMeta,
} from '../../utils/vaccineSchedule';

const QUICK_DEATH_CAUSES: Array<{ te: string; en: string }> = [
  { te: 'బలహీనత', en: 'Weakness' },
  { te: 'చలి', en: 'Cold' },
  { te: 'వర్షం', en: 'Rain' },
  { te: 'వ్యాధి', en: 'Disease' },
  { te: 'వేట జంతువు (నక్క/గ్రద్ద/పాము)', en: 'Predator (fox/eagle/snake)' },
  { te: 'ప్రమాదం', en: 'Accident' },
  { te: 'తెలియదు', en: 'Unknown' },
];

interface BatchDetailScreenProps {
  batch: Batch;
  language: Language;
  feedPricePerKg?: number;
  onBack: () => void;
  onOpenVaccines: (batchId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onLogDeath: (batchId: string, count: number, reason: string, date?: string) => void;
  onDeleteDeathLog: (batchId: string, logId: string) => void;
  onLogWeight: (batchId: string, avgGrams: number) => void;
  onDeleteBatch: (batchId: string) => void;
}

export function BatchDetailScreen({
  batch,
  language,
  feedPricePerKg = 38,
  onBack,
  onOpenVaccines,
  onNavigate,
  onLogDeath,
  onDeleteDeathLog,
  onLogWeight,
  onDeleteBatch,
}: BatchDetailScreenProps) {
  const te = language === 'te';
  const [showEditTools, setShowEditTools] = useState(false);
  const [panel, setPanel] = useState<'none' | 'death' | 'weight'>('none');
  const [deathCount, setDeathCount] = useState('1');
  const [deathReason, setDeathReason] = useState('');
  const [deathDate, setDeathDate] = useState(getTodayISO());
  const [weightGrams, setWeightGrams] = useState('');

  const ageDays = getBatchAgeDays(batch.startDate);
  const ageWeeks = Math.max(1, Math.ceil(ageDays / 7));
  const deadCount = Math.max(0, batch.initialCount - batch.aliveCount);
  const alivePct =
    batch.initialCount > 0
      ? ((batch.aliveCount / batch.initialCount) * 100).toFixed(1)
      : '100.0';
  const mortalityPct =
    batch.initialCount > 0
      ? ((deadCount / batch.initialCount) * 100).toFixed(1)
      : '0.0';
  const healthPct = Math.round(Number(alivePct));

  const costPerChick = batch.costPerChick ?? 0;
  const chickCostTotal = Math.round(batch.initialCount * costPerChick);
  const feedUsedKg = getEstimatedTotalFeedKg(batch.initialCount, batch.aliveCount, ageDays);
  const feedCostTotal = Math.round(feedUsedKg * feedPricePerKg);
  const totalCost = chickCostTotal + feedCostTotal;

  const pricePerBird = batch.pricePerBird ?? 350;
  const estSaleValue = Math.round(batch.aliveCount * pricePerBird);
  const estProfitLoss = estSaleValue - totalCost;

  const saleDays = batch.expectedSaleDays ?? getExpectedSaleDays(batch.breed);
  const expectedSaleDate = addDaysISO(batch.startDate, saleDays);
  const daysToSale = daysDiffFromToday(expectedSaleDate);

  const mortalityAlert = getBatchMortalityAlert(batch);

  const schedule = getEffectiveVaccineSchedule(batch);
  const doneVaccines = schedule.filter((v) => batch.completedVaccines.includes(v.day)).length;
  const totalVaccines = schedule.length || 1;
  const vaccinePct = Math.round((doneVaccines / totalVaccines) * 100);

  const nextVaccine = schedule.find((v) => {
    const st = getVaccineItemStatus(batch, v.day);
    return st !== 'done' && st !== 'not-recorded';
  });
  const nextVaccineStatus = nextVaccine
    ? getVaccineItemStatus(batch, nextVaccine.day)
    : 'done';
  const nextVaccineMeta = getVaccineStatusMeta(nextVaccineStatus, language);
  const nextVaccineDue = nextVaccine ? addDaysISO(batch.startDate, nextVaccine.day - 1) : '';
  const nextVaccineDiff = nextVaccineDue ? daysDiffFromToday(nextVaccineDue) : null;

  const bannerPhoto = BREED_IMAGES[batch.breed] || ASSETS.hero;

  const handleDeathSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Number(deathCount) || 0);
    onLogDeath(
      batch.id,
      num,
      deathReason.trim() || (te ? 'తెలియదు' : 'Unknown'),
      deathDate || getTodayISO()
    );
    setDeathCount('1');
    setDeathReason('');
    setDeathDate(getTodayISO());
    setPanel('none');
  };

  const handleWeightSubmit = (e: FormEvent) => {
    e.preventDefault();
    const grams = Math.max(20, Number(weightGrams) || 0);
    if (!grams) return;
    onLogWeight(batch.id, grams);
    setWeightGrams('');
    setPanel('none');
  };

  const sortedWeights = [...batch.weightLogs].sort((a, b) => a.week - b.week);
  const maxW = Math.max(500, ...sortedWeights.map((w) => w.avgGrams));
  const points = sortedWeights.map((w, idx) => {
    const x =
      sortedWeights.length === 1
        ? 185
        : 40 + (idx / (sortedWeights.length - 1)) * 305;
    const y = 132 - (w.avgGrams / maxW) * 102;
    return { ...w, x, y };
  });

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'బ్యాచ్ వివరాలు' : 'Batch Detail'}</span>
        </button>

        <button
          type="button"
          onClick={() => onDeleteBatch(batch.id)}
          aria-label={te ? 'బ్యాచ్ తొలగించు' : 'Delete batch'}
          className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-xs font-bold text-[#B91C1C]"
        >
          <Trash2 className="h-4 w-4" />
          <span>{te ? 'తొలగించు' : 'Delete'}</span>
        </button>
      </div>

      {/* Red High-Mortality Alert Banner */}
      {mortalityAlert && (
        <section className="rounded-[20px] border-2 border-[#DC2626] bg-[#FEF2F2] p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#991B1B]">
                {te ? 'వెంటనే వెట్‌ను సంప్రదించండి (1962)' : 'Contact a vet immediately / Call 1962'}
              </p>
              <p className="mt-1 text-xs font-semibold leading-snug text-[#7F1D1D]">
                {te
                  ? `గత 7 రోజుల్లో ${mortalityAlert.deathsLast7Days} మరణాలు (${mortalityAlert.mortality7DayPct.toFixed(1)}%) నమోదయ్యాయి.`
                  : `${mortalityAlert.deathsLast7Days} deaths (${mortalityAlert.mortality7DayPct.toFixed(1)}%) in the last 7 days.`}
              </p>
              <a
                href="tel:1962"
                className="mt-2.5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#DC2626] px-4 text-xs font-extrabold text-white shadow-xs"
              >
                <PhoneCall className="h-4 w-4" />
                <span>{te ? '1962 కాల్ చేయండి' : 'Call 1962'}</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Photo Banner */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#14532D] shadow-md">
        <div className="relative h-[160px] w-full">
          <img
            src={bannerPhoto}
            alt={batch.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#14532D] via-[#14532D]/70 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-between p-4 text-white">
            <div>
              <h1 className="text-[22px] font-extrabold leading-tight">
                {batch.name}
              </h1>
              <p className="text-sm font-semibold text-[#FFE082]">
                {BREED_LABELS[batch.breed][te ? 'te' : 'en']}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`w-fit rounded-xl px-3 py-1 text-xs font-bold text-white ${
                  healthPct >= 90 ? 'bg-[#16A34A]' : healthPct >= 80 ? 'bg-[#F97316]' : 'bg-[#DC2626]'
                }`}
              >
                {te ? `ఆరోగ్య స్కోర్: ${healthPct}%` : `Health score: ${healthPct}%`}
              </span>
              <span className="w-fit rounded-xl bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white">
                {batch.source === 'own'
                  ? te
                    ? '🏠 సొంత ఫామ్'
                    : '🏠 Own Farm'
                  : te
                    ? '🏭 హ్యాచరీ'
                    : '🏭 Hatchery'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Key Stats Row: Age, Alive %, Mortality %, Feed Used */}
      <section className="ncare-card grid grid-cols-4 divide-x divide-[#F2E9D2] px-1 py-3.5 text-center">
        <div className="px-1">
          <span className="block text-[18px] leading-none" aria-hidden="true">📅</span>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#1A1F1C] tabular-nums">
            {ageDays}d
          </p>
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? `వయసు (${ageWeeks}వా.)` : `Age (${ageWeeks}w)`}
          </p>
        </div>

        <div className="px-1">
          <span className="block text-[18px] leading-none" aria-hidden="true">💚</span>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#14532D] tabular-nums">
            {alivePct}%
          </p>
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'బతికున్నవి %' : 'Alive %'}
          </p>
        </div>

        <div className="px-1">
          <span className="block text-[18px] leading-none" aria-hidden="true">💀</span>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#DC2626] tabular-nums">
            {mortalityPct}%
          </p>
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'మరణాలు %' : 'Mortality %'}
          </p>
        </div>

        <div className="px-1">
          <span className="block text-[18px] leading-none" aria-hidden="true">🌾</span>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#C2410C] tabular-nums">
            {feedUsedKg}
          </p>
          <p className="text-[10px] font-bold text-[#4B5C50]">
            {te ? 'మేత (kg)' : 'Feed (kg)'}
          </p>
        </div>
      </section>

      {/* Flock Record & Cost / Profit Summary */}
      <section className="ncare-card p-4">
        <h2 className="mb-2 text-[15px] font-bold text-[#14532D]">
          {te ? 'బ్యాచ్ లెక్కలు & ఖర్చు' : 'Batch Summary & Economics'}
        </h2>
        <div className="divide-y divide-[#F2E9D2] text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-semibold text-[#4B5C50]">
              <CalendarDays className="h-4 w-4 text-[#14532D]" />
              {te ? 'ప్రారంభ తేదీ' : 'Start Date'}
            </span>
            <span className="font-bold text-[#1A1F1C] tabular-nums">
              {formatShortDate(batch.startDate, language)}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-semibold text-[#4B5C50]">
              <Clock className="h-4 w-4 text-[#FF7A00]" />
              {te ? 'అమ్మకం అంచనా తేదీ' : 'Expected Sale Date'}
            </span>
            <span className="text-right font-bold text-[#14532D] tabular-nums">
              {formatShortDate(expectedSaleDate, language)}
              <span className="block text-[10.5px] font-semibold text-[#4B5C50]">
                {daysToSale > 0
                  ? te
                    ? `${daysToSale} రోజుల్లో`
                    : `in ${daysToSale} days`
                  : te
                    ? 'అమ్మకానికి సిద్ధం'
                    : 'Ready for sale'}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-semibold text-[#4B5C50]">
              <Wheat className="h-4 w-4 text-[#14532D]" />
              {te ? 'అంచనా మేత వాడకం' : 'Feed Used (est.)'}
            </span>
            <span className="font-bold text-[#1A1F1C] tabular-nums">
              {feedUsedKg} kg · ₹{feedCostTotal.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-semibold text-[#4B5C50]">
              <IndianRupee className="h-4 w-4 text-[#FF7A00]" />
              {te ? 'పిల్లల ఖర్చు' : 'Chick Cost'}
            </span>
            <span className="font-bold text-[#1A1F1C] tabular-nums">
              ₹{chickCostTotal.toLocaleString('en-IN')} (₹{costPerChick}/pc)
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-bold text-[#1A1F1C]">
              <IndianRupee className="h-4 w-4 text-[#C2410C]" />
              {te ? 'మొత్తం ఖర్చు (అంచనా)' : 'Total Cost (est.)'}
            </span>
            <span className="font-extrabold text-[#C2410C] tabular-nums">
              ₹{totalCost.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 font-bold text-[#1A1F1C]">
              {estProfitLoss >= 0 ? (
                <TrendingUp className="h-4 w-4 text-[#16A34A]" />
              ) : (
                <TrendingDown className="h-4 w-4 text-[#DC2626]" />
              )}
              {estProfitLoss >= 0
                ? te
                  ? 'అంచనా లాభం'
                  : 'Est. Profit'
                : te
                  ? 'అంచనా నష్టం'
                  : 'Est. Loss'}
            </span>
            <span
              className={`font-extrabold tabular-nums ${
                estProfitLoss >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
              }`}
            >
              {estProfitLoss >= 0 ? '+' : '-'}₹{Math.abs(estProfitLoss).toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('mortality')}
            className="flex w-full items-center justify-between py-2.5 text-left"
          >
            <span className="flex items-center gap-2 font-semibold text-[#4B5C50]">
              <Skull className="h-4 w-4 text-[#C62828]" />
              {te ? 'చనిపోయినవి' : 'Mortality'}
            </span>
            <span className="flex items-center gap-1 font-bold text-[#C62828] tabular-nums">
              {deadCount} / {batch.initialCount} ({mortalityPct}%)
              <ChevronRight className="h-4 w-4 text-[#C62828]" />
            </span>
          </button>
        </div>
        <p className="mt-2 text-[10.5px] font-semibold text-[#4B5C50]">
          {te
            ? `అమ్మకం విలువ అంచనా: ${batch.aliveCount} × ₹${pricePerBird} = ₹${estSaleValue.toLocaleString('en-IN')}`
            : `Est. sale value: ${batch.aliveCount} × ₹${pricePerBird} = ₹${estSaleValue.toLocaleString('en-IN')}`}
        </p>
      </section>

      {/* Upcoming Tasks Card (real next pending vaccine) */}
      <section className="ncare-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#FF7A00]" />
          <h2 className="text-[15px] font-bold text-[#14532D]">
            {te ? 'తదుపరి పనులు' : 'Upcoming Tasks'}
          </h2>
        </div>
        <div className="divide-y divide-[#F2E9D2]">
          <button
            type="button"
            onClick={() => onOpenVaccines(batch.id)}
            className="flex w-full items-center justify-between gap-2 py-2.5 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Syringe className="h-4 w-4 shrink-0 text-[#FF7A00]" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#1A1F1C]">
                  {nextVaccine
                    ? te
                      ? nextVaccine.nameTe
                      : nextVaccine.nameEn
                    : te
                      ? 'అన్ని టీకాలు పూర్తయ్యాయి'
                      : 'All vaccines completed'}
                </p>
                {nextVaccine && nextVaccineDiff !== null && (
                  <p className={`text-[11px] font-bold ${nextVaccineMeta.textClass}`}>
                    {nextVaccineMeta.label} ·{' '}
                    {nextVaccineDiff < 0
                      ? te
                        ? `${Math.abs(nextVaccineDiff)} రోజులు`
                        : `${Math.abs(nextVaccineDiff)} days`
                      : nextVaccineDiff === 0
                        ? formatShortDate(nextVaccineDue, language)
                        : te
                          ? `${nextVaccineDiff} రోజుల్లో (${formatShortDate(nextVaccineDue, language)})`
                          : `In ${nextVaccineDiff} days (${formatShortDate(nextVaccineDue, language)})`}
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#4B5C50]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className="flex w-full items-center justify-between gap-2 py-2.5 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Leaf className="h-4 w-4 shrink-0 text-[#14532D]" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A1F1C]">
                  {te ? 'రోజువారీ దాణా లెక్కించు' : 'Check daily feed ration'}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#4B5C50]" />
          </button>
        </div>
      </section>

      {/* Bottom Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('eggs')}
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-3 text-sm font-bold text-white shadow-sm"
        >
          <Egg className="h-4 w-4 shrink-0" />
          <span>{te ? 'గుడ్లు నమోదు' : 'Log Eggs'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowEditTools((prev) => !prev);
            if (showEditTools) setPanel('none');
          }}
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-[#FF7A00] bg-white px-3 text-sm font-bold text-[#FF7A00]"
        >
          <Pencil className="h-4 w-4 shrink-0" />
          <span>{te ? 'ఎడిట్' : 'Edit'}</span>
        </button>
      </div>

      {/* Expandable Death / Weight Logging Controls */}
      {showEditTools && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPanel(panel === 'death' ? 'none' : 'death')}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#FEE2E2] px-3 text-xs font-bold text-[#B91C1C]"
          >
            <Skull className="h-4 w-4 shrink-0" />
            <span>{te ? 'చనిపోయినవి నమోదు' : 'Log Death'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === 'weight' ? 'none' : 'weight')}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#E8F5E9] px-3 text-xs font-bold text-[#14532D]"
          >
            <Scale className="h-4 w-4 shrink-0" />
            <span>{te ? 'బరువు నమోదు' : 'Log Weight'}</span>
          </button>
        </div>
      )}

      {panel === 'death' && (
        <form onSubmit={handleDeathSubmit} className="ncare-card space-y-3 border-[#FCA5A5] bg-[#FEF2F2] p-4">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="date"
              value={deathDate}
              max={getTodayISO()}
              onChange={(e) => setDeathDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#FCA5A5] bg-white px-2.5 text-xs font-bold"
            />
            <input
              type="number"
              min={1}
              max={batch.aliveCount}
              value={deathCount}
              onChange={(e) => setDeathCount(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#FCA5A5] bg-white px-3 text-base font-bold tabular-nums"
              placeholder={te ? 'సంఖ్య' : 'Count'}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_DEATH_CAUSES.map((chip) => {
              const label = te ? chip.te : chip.en;
              return (
                <button
                  key={chip.en}
                  type="button"
                  onClick={() => setDeathReason(label)}
                  className={`min-h-[32px] rounded-xl px-2.5 text-[11px] font-bold ${
                    deathReason === label
                      ? 'bg-[#C62828] text-white'
                      : 'border border-[#FCA5A5] bg-white text-[#991B1B]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={deathReason}
            onChange={(e) => setDeathReason(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-[#FCA5A5] bg-white px-3 text-sm"
            placeholder={te ? 'కారణం (ఐచ్ఛికం)' : 'Reason'}
          />
          <button type="submit" className="min-h-[48px] w-full rounded-xl bg-[#C62828] font-bold text-white">
            {te ? 'సేవ్ చేయి' : 'Save'}
          </button>
        </form>
      )}

      {panel === 'weight' && (
        <form onSubmit={handleWeightSubmit} className="ncare-card space-y-3 p-4">
          <input
            type="number"
            min={20}
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value)}
            required
            placeholder={te ? 'సగటు బరువు (గ్రా.)' : 'Avg weight (grams)'}
            className="min-h-[48px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-base font-bold tabular-nums"
          />
          <p className="text-[11px] text-[#4B5C50]">{getTodayISO()}</p>
          <button type="submit" className="min-h-[48px] w-full rounded-xl bg-[#14532D] font-bold text-white">
            {te ? 'బరువు సేవ్ చేయి' : 'Save Weight'}
          </button>
        </form>
      )}

      {/* Weekly Weight Chart */}
      <section className="ncare-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#14532D]">
            {te ? '⚖️ వారపు బరువు గ్రాఫ్ (గ్రాములు)' : '⚖️ Weekly Weight Chart (grams)'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('weight')}
            className="inline-flex items-center gap-0.5 rounded-xl bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-extrabold text-[#14532D]"
          >
            <span>{te ? 'పూర్తి గ్రాఫ్' : 'Full Graph'}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        {sortedWeights.length === 0 ? (
          <p className="mt-3 text-xs text-[#4B5C50]">
            {te ? 'ఇంకా బరువు నమోదు కాలేదు.' : 'No weight entries yet.'}
          </p>
        ) : (
          <svg viewBox="0 0 380 165" className="mt-3 h-40 w-full">
            {[0, 0.5, 1].map((t) => {
              const y = 132 - t * 102;
              return (
                <g key={t}>
                  <line x1="36" y1={y} x2="360" y2={y} stroke="#EFE7CE" strokeWidth="1" />
                  <text x="30" y={y + 4} textAnchor="end" fontSize="9.5" fill="#4B5C50">
                    {Math.round(maxW * t)}
                  </text>
                </g>
              );
            })}
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke="#14532D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            )}
            {points.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="5" fill="#FF7A00" stroke="#fff" strokeWidth="2" />
                <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#14532D">
                  {p.avgGrams}g
                </text>
                <text x={p.x} y="152" textAnchor="middle" fontSize="9.5" fill="#4B5C50">
                  {te ? `వా.${p.week}` : `W${p.week}`}
                </text>
              </g>
            ))}
          </svg>
        )}
      </section>

      {/* Vaccination Progress Bar */}
      <button
        type="button"
        onClick={() => onOpenVaccines(batch.id)}
        className="ncare-card block w-full p-4 text-left"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
            <Syringe className="h-4 w-4 text-[#FF7A00]" />
            {te ? 'టీకా పురోగతి' : 'Vaccination Progress'}
          </span>
          <span className="text-sm font-extrabold text-[#14532D] tabular-nums">
            {doneVaccines}/{totalVaccines} ({vaccinePct}%)
          </span>
        </div>
        <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-[#EFE7CE]">
          <div
            className="h-full rounded-full"
            style={{
              width: `${vaccinePct}%`,
              background: 'linear-gradient(90deg, #14532D 0%, #FF7A00 100%)',
            }}
          />
        </div>
      </button>

      {/* Inline Mortality Record Card */}
      <section className="ncare-card p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-[#14532D]">
            <span aria-hidden="true">💀</span>
            {te ? 'మరణాల రికార్డు' : 'Mortality Record'}
          </h2>
          <span className="rounded-xl bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-extrabold text-[#B91C1C] tabular-nums">
            {mortalityPct}%
          </span>
        </div>

        {batch.deathLogs.length === 0 ? (
          <p className="text-xs font-semibold text-[#14532D]">
            {te ? 'ఈ బ్యాచ్‌లో మరణాలు నమోదు కాలేదు.' : 'No deaths recorded in this batch.'}
          </p>
        ) : (
          <ul className="divide-y divide-[#F2E9D2]">
            {batch.deathLogs.slice(0, 3).map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1A1F1C]">
                    {formatShortDate(log.date, language)} ·{' '}
                    <span className="text-[#92400E]">{log.reason}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-lg bg-[#FEE2E2] px-2 py-0.5 text-xs font-extrabold text-[#DC2626] tabular-nums">
                    -{log.count}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteDeathLog(batch.id, log.id)}
                    aria-label={te ? 'తొలగించు' : 'Undo entry'}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE0C8] text-[#6B7280] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => onNavigate('mortality')}
          className="mt-2.5 flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#FEF2F2] px-3.5 text-xs font-extrabold text-[#B91C1C]"
        >
          <span>{te ? 'పూర్తి రికార్డు చూడండి' : 'View Full Mortality Record'}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
