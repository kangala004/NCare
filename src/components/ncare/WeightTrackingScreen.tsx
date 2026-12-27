import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Mic,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BREED_IMAGES, BREED_LABELS, getBatchAgeDays } from '../../data/ncareData';
import type { Batch, Language } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';

interface WeightTrackingScreenProps {
  batches: Batch[];
  initialBatchId?: string;
  language: Language;
  onBack: () => void;
  onOpenVoice: () => void;
  onLogWeight: (batchId: string, avgGrams: number, week?: number, date?: string) => void;
  onDeleteWeightLog: (batchId: string, logId: string) => void;
}

// Breed-specific target weight curves (grams) by week for native/dual-purpose breeds
const BREED_WEIGHT_MULTIPLIER: Record<string, number> = {
  aseel: 1.25,
  kadaknath: 0.85,
  local: 1.0,
  giriraja: 1.35,
  vanaraja: 1.3,
  sonali: 1.05,
  'naatu-hen': 0.95,
  chicks: 1.0,
  other: 1.0,
};

function getTargetWeightGrams(week: number, breed?: string): number {
  const milestones: Array<[number, number]> = [
    [0, 35],
    [1, 65],
    [2, 150],
    [4, 380],
    [6, 620],
    [8, 860],
    [10, 1080],
    [12, 1300],
    [16, 1700],
    [20, 2000],
  ];
  const mult = breed ? (BREED_WEIGHT_MULTIPLIER[breed] ?? 1.0) : 1.0;
  let base = 35;
  if (week > 0) {
    base = 2000 + Math.round((week - 20) * 40);
    for (let i = 1; i < milestones.length; i++) {
      const [w1, g1] = milestones[i - 1];
      const [w2, g2] = milestones[i];
      if (week <= w2) {
        const ratio = (week - w1) / (w2 - w1);
        base = g1 + (g2 - g1) * ratio;
        break;
      }
    }
  }
  return Math.round(base * mult);
}

function csvCell(val: string | number): string {
  let s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function WeightTrackingScreen({
  batches,
  initialBatchId,
  language,
  onBack,
  onOpenVoice,
  onLogWeight,
  onDeleteWeightLog,
}: WeightTrackingScreenProps) {
  const te = language === 'te';
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    batches.find((b) => b.id === initialBatchId)?.id || batches[0]?.id || ''
  );
  const activeBatch =
    batches.find((b) => b.id === selectedBatchId) || batches[0];

  const sortedWeights = useMemo(() => {
    if (!activeBatch) return [];
    return [...activeBatch.weightLogs].sort((a, b) => a.week - b.week);
  }, [activeBatch]);

  const suggestedWeek = useMemo(() => {
    if (!activeBatch) return 1;
    const ageWeeks = Math.max(1, Math.ceil(getBatchAgeDays(activeBatch.startDate) / 7));
    if (sortedWeights.length === 0) return ageWeeks;
    return Math.max(ageWeeks, Math.max(...sortedWeights.map((w) => w.week)) + 1);
  }, [activeBatch, sortedWeights]);

  const [showForm, setShowForm] = useState(false);
  const [formWeek, setFormWeek] = useState(String(suggestedWeek));
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formGrams, setFormGrams] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!activeBatch) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>
        <div className="ncare-card p-6 text-center text-sm font-bold text-[#4B5C50]">
          {te ? 'ముందుగా ఒక బ్యాచ్ జోడించండి.' : 'Add a batch first to track weights.'}
        </div>
      </div>
    );
  }

  const latest = sortedWeights[sortedWeights.length - 1];
  const prev = sortedWeights.length >= 2 ? sortedWeights[sortedWeights.length - 2] : null;
  const weeklyGain =
    latest && prev
      ? Math.round((latest.avgGrams - prev.avgGrams) / Math.max(1, latest.week - prev.week))
      : 0;
  const latestTarget = latest
    ? getTargetWeightGrams(latest.week, activeBatch.breed)
    : getTargetWeightGrams(suggestedWeek, activeBatch.breed);
  const targetPct =
    latest && latestTarget > 0
      ? Math.round((latest.avgGrams / latestTarget) * 100)
      : 0;

  // Chart calculations (Actual solid green vs Breed-specific Target dashed orange)
  const maxWeek = Math.max(
    4,
    ...sortedWeights.map((w) => w.week)
  );
  const minWeek = sortedWeights.length > 0 ? Math.min(1, sortedWeights[0].week) : 1;
  const weekSpan = Math.max(1, maxWeek - minWeek);
  const maxGrams = Math.max(
    500,
    ...sortedWeights.map((w) => w.avgGrams),
    getTargetWeightGrams(maxWeek, activeBatch.breed)
  );

  const toX = (week: number) => 42 + ((week - minWeek) / weekSpan) * 304;
  const toY = (grams: number) => 148 - (grams / maxGrams) * 118;

  const actualPoints = sortedWeights.map((w) => ({
    ...w,
    x: toX(w.week),
    y: toY(w.avgGrams),
  }));

  const targetWeeks = Array.from(
    { length: Math.min(10, Math.max(2, maxWeek)) },
    (_, i) => minWeek + (i / Math.max(1, Math.min(10, Math.max(2, maxWeek)) - 1)) * weekSpan
  );
  const targetPolyline = targetWeeks
    .map((w) => `${toX(w)},${toY(getTargetWeightGrams(w, activeBatch.breed))}`)
    .join(' ');

  const openNewForm = () => {
    setFormWeek(String(suggestedWeek));
    setFormDate(getTodayISO());
    setFormGrams(latest ? String(latest.avgGrams + 150) : String(getTargetWeightGrams(suggestedWeek, activeBatch.breed)));
    setShowForm((p) => !p);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const grams = Math.max(20, Math.round(Number(formGrams) || 0));
    const week = Math.max(1, Math.round(Number(formWeek) || suggestedWeek));
    if (!grams) return;
    onLogWeight(activeBatch.id, grams, week, formDate || getTodayISO());
    setShowForm(false);
    setFormGrams('');
  };

  const handleExportCSV = () => {
    const header = [
      csvCell(te ? 'బ్యాచ్' : 'Batch'),
      csvCell(te ? 'వారం' : 'Week'),
      csvCell(te ? 'తేదీ' : 'Date'),
      csvCell(te ? 'సగటు బరువు (గ్రా.)' : 'Avg Weight (g)'),
      csvCell(te ? 'లక్ష్యం (గ్రా.)' : 'Target (g)'),
    ].join(',');
    const rows = sortedWeights.map((w) =>
      [
        csvCell(activeBatch.name),
        csvCell(w.week),
        csvCell(w.date),
        csvCell(w.avgGrams),
        csvCell(getTargetWeightGrams(w.week, activeBatch.breed)),
      ].join(',')
    );
    const csv = `\uFEFF${[header, ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sv-farms-weight-${activeBatch.id}-${getTodayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenVoice}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-[#FF7A00] px-3 text-xs font-extrabold text-white shadow-xs"
          >
            <Mic className="h-4 w-4" />
            <span>{te ? 'వాయిస్' : 'Voice'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={sortedWeights.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#14532D]/25 bg-white px-2.5 text-xs font-extrabold text-[#14532D] disabled:opacity-45"
          >
            <Download className="h-4 w-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#14532D]">
          {te ? '⚖️ బరువు ట్రాకింగ్' : '⚖️ Weight Tracking'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'వారం వారం సగటు బరువు & పెరుగుదల గ్రాఫ్'
            : 'Weekly average weight log & growth curve'}
        </p>
      </div>

      {/* Batch Selector Chips with Real Breed Photos */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {batches.map((b) => {
          const active = b.id === activeBatch.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setSelectedBatchId(b.id);
                setShowForm(false);
                setConfirmDeleteId(null);
              }}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl px-3 py-1.5 text-left transition-colors ${
                active
                  ? 'bg-[#14532D] text-white shadow-sm'
                  : 'border border-[#EAE0C8] bg-white text-[#1A1F1C]'
              }`}
            >
              <img
                src={BREED_IMAGES[b.breed]}
                alt={b.name}
                className="h-7 w-7 rounded-lg object-cover"
              />
              <div className="leading-tight">
                <p className="text-xs font-extrabold">{b.name}</p>
                <p className={`text-[10px] font-semibold ${active ? 'text-[#FFE082]' : 'text-[#4B5C50]'}`}>
                  {BREED_LABELS[b.breed][te ? 'te' : 'en']}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3 Key Weight Stat Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">⚖️</span>
          <p className="mt-1.5 text-[10.5px] font-bold text-[#14532D]">
            {te ? 'ప్రస్తుత బరువు' : 'Current Avg'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {latest
              ? latest.avgGrams >= 1000
                ? `${(latest.avgGrams / 1000).toFixed(2)}kg`
                : `${latest.avgGrams}g`
              : '—'}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#4B5C50]">
            {latest ? (te ? `వారం ${latest.week}` : `Week ${latest.week}`) : te ? 'డేటా లేదు' : 'No log'}
          </p>
        </div>

        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">📈</span>
          <p className="mt-1.5 text-[10.5px] font-bold text-[#15803D]">
            {te ? 'వారపు పెరుగుదల' : 'Weekly Gain'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#15803D] tabular-nums">
            {prev ? `${weeklyGain >= 0 ? '+' : ''}${weeklyGain}g` : '—'}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#4B5C50]">
            {te ? 'సగటు/వారం' : 'avg / week'}
          </p>
        </div>

        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">🎯</span>
          <p className="mt-1.5 text-[10.5px] font-bold text-[#C2410C]">
            {te ? 'లక్ష్యం (Target)' : 'vs Target'}
          </p>
          <p
            className={`mt-0.5 text-[20px] font-extrabold leading-none tabular-nums ${
              targetPct >= 95 ? 'text-[#14532D]' : 'text-[#FF7A00]'
            }`}
          >
            {latest ? `${targetPct}%` : '—'}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#4B5C50] tabular-nums">
            {latestTarget}g
          </p>
        </div>
      </section>

      {/* Dual Growth Curve Graph (Actual vs Benchmark) */}
      <section className="ncare-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? '📊 పెరుగుదల గ్రాఫ్ (గ్రాములు)' : '📊 Growth Curve (grams)'}
          </h2>
          <div className="flex items-center gap-3 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 text-[#14532D]">
              <span className="h-2 w-3 rounded-full bg-[#14532D]" />
              {te ? 'మీ బ్యాచ్' : 'Actual'}
            </span>
            <span className="inline-flex items-center gap-1 text-[#FF7A00]">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-[#FF7A00]" />
              {te ? 'లక్ష్యం' : 'Target'}
            </span>
          </div>
        </div>

        {sortedWeights.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#FFF8E1] p-4 text-center text-xs font-bold text-[#4B5C50]">
            {te
              ? 'ఇంకా బరువు నమోదు కాలేదు. క్రింద + బరువు నమోదు నొక్కండి.'
              : 'No weight logs yet. Tap below to add your first reading.'}
          </p>
        ) : (
          <svg viewBox="0 0 375 182" className="mt-3 h-44 w-full">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 148 - t * 118;
              return (
                <g key={t}>
                  <line x1="40" y1={y} x2="352" y2={y} stroke="#EFE7CE" strokeWidth="1" />
                  <text x="36" y={y + 3.5} textAnchor="end" fontSize="9.5" fill="#4B5C50">
                    {Math.round(maxGrams * t)}
                  </text>
                </g>
              );
            })}

            {/* Target Benchmark Dashed Line */}
            <polyline
              fill="none"
              stroke="#FF7A00"
              strokeWidth="2"
              strokeDasharray="5 4"
              points={targetPolyline}
            />

            {/* Actual Growth Solid Line */}
            {actualPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="#14532D"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={actualPoints.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            )}

            {/* Data Dots & Labels */}
            {actualPoints.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="5.5" fill="#14532D" stroke="#fff" strokeWidth="2" />
                <text
                  x={p.x}
                  y={Math.max(12, p.y - 9)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill="#14532D"
                >
                  {p.avgGrams}g
                </text>
                <text
                  x={p.x}
                  y="168"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#4B5C50"
                >
                  {te ? `వా.${p.week}` : `W${p.week}`}
                </text>
              </g>
            ))}
          </svg>
        )}
      </section>

      {/* Primary Add Weekly Weight Button */}
      <button
        type="button"
        onClick={openNewForm}
        className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#14532D] px-4 text-sm font-extrabold text-white shadow-[0_6px_16px_rgba(20,83,45,0.22)]"
      >
        {showForm ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        <span>
          {showForm
            ? te ? 'ఫారమ్ మూసివేయి' : 'Close Form'
            : te ? '+ వారం సగటు బరువు నమోదు చేయండి' : '+ Log Weekly Avg Weight'}
        </span>
      </button>

      {/* Add Weekly Weight Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-3 border-[#86EFAC] p-4">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {activeBatch.name} — {te ? 'కొత్త బరువు నమోదు' : 'New Weight Reading'}
          </h2>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'వారం సంఖ్య' : 'Week #'}
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={formWeek}
                onChange={(e) => setFormWeek(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-base font-extrabold text-[#14532D] tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'తేదీ' : 'Date'}
              </label>
              <input
                type="date"
                value={formDate}
                max={getTodayISO()}
                onChange={(e) => setFormDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-sm font-bold text-[#1A1F1C]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
              {te ? 'సగటు బరువు (గ్రాములలో)' : 'Average Weight (grams)'}
            </label>
            <input
              type="number"
              min={20}
              max={8000}
              required
              value={formGrams}
              onChange={(e) => setFormGrams(e.target.value)}
              placeholder={te ? 'ఉదా: 1250' : 'e.g. 1250'}
              className="min-h-[54px] w-full rounded-2xl border-2 border-[#14532D] bg-[#FFFDF7] text-center text-3xl font-extrabold text-[#14532D] tabular-nums"
            />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[100, 250, 500].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setFormGrams(String((Number(formGrams) || 0) + inc))}
                  className="min-h-[38px] rounded-xl bg-[#E8F5E9] text-xs font-extrabold text-[#14532D]"
                >
                  +{inc}g
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[50px] w-full rounded-2xl bg-[#FF7A00] text-sm font-extrabold text-white shadow-sm"
          >
            {te ? 'బరువు సేవ్ చేయండి' : 'Save Weight Reading'}
          </button>
        </form>
      )}

      {/* Weekly Log History List */}
      <section className="ncare-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? '📝 వారపు బరువు రికార్డులు' : '📝 Weekly Weight History'}
          </h2>
          <span className="text-[11px] font-bold text-[#4B5C50]">
            {sortedWeights.length} {te ? 'నమోదులు' : 'entries'}
          </span>
        </div>

        {sortedWeights.length === 0 ? (
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'ఇంకా నమోదులు లేవు.' : 'No weight readings logged yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-[#F2E9D2]">
            {[...sortedWeights].reverse().map((w) => {
              const prevEntry = sortedWeights
                .slice(0, sortedWeights.findIndex((x) => x.id === w.id))
                .pop();
              const diff = prevEntry ? w.avgGrams - prevEntry.avgGrams : null;
              const target = getTargetWeightGrams(w.week, activeBatch.breed);
              const onTrack = w.avgGrams >= target * 0.92;
              const confirming = confirmDeleteId === w.id;

              return (
                <li key={w.id} className="flex items-center justify-between gap-2.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1A1F1C]">
                      {te ? `వారం ${w.week}` : `Week ${w.week}`} ·{' '}
                      <span className="text-[#14532D] tabular-nums">{w.avgGrams}g</span>
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-[#4B5C50] tabular-nums">
                        {formatShortDate(w.date, language)}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          onTrack
                            ? 'bg-[#DCFCE7] text-[#14532D]'
                            : 'bg-[#FFF3C4] text-[#92400E]'
                        }`}
                      >
                        {te ? `లక్ష్యం: ${target}g` : `Target: ${target}g`}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {diff !== null && (
                      <span
                        className={`rounded-xl px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                          diff >= 0
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {diff >= 0 ? `+${diff}g` : `${diff}g`}
                      </span>
                    )}

                    {!confirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(w.id)}
                        aria-label="Delete weight entry"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] text-[#6B7280] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteWeightLog(activeBatch.id, w.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[34px] rounded-xl bg-[#DC2626] px-2.5 text-[11px] font-extrabold text-white"
                      >
                        {te ? 'తొలగించు' : 'Delete'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
