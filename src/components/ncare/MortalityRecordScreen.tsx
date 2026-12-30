import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Download,
  PhoneCall,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BREED_IMAGES, BREED_LABELS } from '../../data/ncareData';
import type { Batch, Language } from '../../types';
import { getAllMortalityAlerts } from '../../utils/mortalityAlert';
import { formatShortDate, getTodayISO } from '../../utils/storage';

export const MORTALITY_REASON_CHIPS: Array<{ te: string; en: string; emoji: string }> = [
  { te: 'బలహీనత', en: 'Weakness', emoji: '⚠️' },
  { te: 'చలి', en: 'Cold', emoji: '🥶' },
  { te: 'వర్షం', en: 'Rain', emoji: '🌧️' },
  { te: 'వ్యాధి', en: 'Disease', emoji: '🦠' },
  { te: 'వేట జంతువు (నక్క/గ్రద్ద/పాము)', en: 'Predator (fox/eagle/snake)', emoji: '🐍' },
  { te: 'ప్రమాదం', en: 'Accident', emoji: '💥' },
  { te: 'తెలియదు', en: 'Unknown', emoji: '❓' },
];

interface MortalityRecordScreenProps {
  batches: Batch[];
  language: Language;
  initialBatchId?: string;
  onBack: () => void;
  onLogDeath: (batchId: string, count: number, reason: string, date?: string) => void;
  onDeleteDeathLog: (batchId: string, logId: string) => void;
}

interface FlatDeathRow {
  batchId: string;
  batchName: string;
  breed: Batch['breed'];
  logId: string;
  date: string;
  count: number;
  reason: string;
}

function csvCell(val: string | number): string {
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

export function MortalityRecordScreen({
  batches,
  language,
  initialBatchId,
  onBack,
  onLogDeath,
  onDeleteDeathLog,
}: MortalityRecordScreenProps) {
  const te = language === 'te';
  const [filterBatchId, setFilterBatchId] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [showBatchMenu, setShowBatchMenu] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const firstAvailableBatch =
    batches.find((b) => b.id === initialBatchId && b.aliveCount > 0) ||
    batches.find((b) => b.aliveCount > 0) ||
    batches[0];

  const [formBatchId, setFormBatchId] = useState<string>(firstAvailableBatch?.id || '');
  const [formDate, setFormDate] = useState<string>(getTodayISO());
  const [formCount, setFormCount] = useState<string>('1');
  const [formReason, setFormReason] = useState<string>(te ? 'బలహీనత' : 'Weakness');

  const selectedFormBatch =
    batches.find((b) => b.id === formBatchId) || batches[0];

  const allLogs = useMemo<FlatDeathRow[]>(() => {
    return batches
      .flatMap((b) =>
        b.deathLogs.map((log) => ({
          batchId: b.id,
          batchName: b.name,
          breed: b.breed,
          logId: log.id,
          date: log.date,
          count: log.count,
          reason: log.reason || (te ? 'కారణం తెలియదు' : 'Unknown'),
        }))
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.logId.localeCompare(a.logId));
  }, [batches, te]);

  const filteredLogs = useMemo(() => {
    if (filterBatchId === 'all') return allLogs;
    return allLogs.filter((row) => row.batchId === filterBatchId);
  }, [allLogs, filterBatchId]);

  const scopedBatches =
    filterBatchId === 'all' ? batches : batches.filter((b) => b.id === filterBatchId);

  const totalInitial = scopedBatches.reduce((sum, b) => sum + b.initialCount, 0);
  const totalAlive = scopedBatches.reduce((sum, b) => sum + b.aliveCount, 0);
  const totalDeaths = filteredLogs.reduce((sum, row) => sum + row.count, 0);
  const mortalityPct =
    totalInitial > 0 ? ((totalDeaths / totalInitial) * 100).toFixed(1) : '0.0';

  // Red emergency alert: >3% mortality in 7 days OR 3+ deaths in a single day per batch
  const mortalityAlerts = useMemo(() => getAllMortalityAlerts(batches), [batches]);
  const showEmergencyAlert = mortalityAlerts.length > 0;

  // Cause Breakdown sorted descending
  const causeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filteredLogs.forEach((row) => {
      const key = row.reason.trim() || (te ? 'ఇతర' : 'Other');
      map.set(key, (map.get(key) || 0) + row.count);
    });
    return [...map.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredLogs, te]);

  const maxCauseCount = Math.max(1, ...causeBreakdown.map((c) => c.count));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFormBatch || selectedFormBatch.aliveCount <= 0) return;
    const clamped = Math.min(
      selectedFormBatch.aliveCount,
      Math.max(1, Number(formCount) || 1)
    );
    const reasonText = formReason.trim() || (te ? 'కారణం తెలియదు' : 'Unknown');
    onLogDeath(selectedFormBatch.id, clamped, reasonText, formDate || getTodayISO());
    setFormCount('1');
    setFormReason(te ? 'బలహీనత' : 'Weakness');
    setFormDate(getTodayISO());
    setShowForm(false);
    setShowBatchMenu(false);
  };

  const handleExportCSV = () => {
    const header = [
      csvCell(te ? 'తేదీ' : 'Date'),
      csvCell(te ? 'బ్యాచ్' : 'Batch'),
      csvCell(te ? 'రకం' : 'Breed'),
      csvCell(te ? 'సంఖ్య' : 'Count'),
      csvCell(te ? 'కారణం' : 'Reason'),
    ].join(',');
    const lines = filteredLogs.map((row) =>
      [
        csvCell(row.date),
        csvCell(row.batchName),
        csvCell(BREED_LABELS[row.breed][te ? 'te' : 'en']),
        csvCell(row.count),
        csvCell(row.reason),
      ].join(',')
    );
    const csvContent = `\uFEFF${[header, ...lines].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kodimitra-mortality-${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={filteredLogs.length === 0}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-white px-3 text-xs font-extrabold text-[#14532D] disabled:opacity-45"
        >
          <Download className="h-4 w-4" />
          <span>CSV</span>
        </button>
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#14532D]">
          {te ? '💀 మరణాల రికార్డు' : '💀 Mortality Record'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'చనిపోయిన కోళ్ల కారణాలు & మరణాల రేటు'
            : 'Track losses, causes & flock survival rate'}
        </p>
      </div>

      {/* Automatic Red Emergency Alert (>3% in 7 days or 3+ deaths in one day) */}
      {showEmergencyAlert && (
        <section className="rounded-[20px] border-2 border-[#DC2626] bg-[#FEF2F2] p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#991B1B]">
                {te ? 'వెంటనే వెట్‌ను సంప్రదించండి (1962)' : 'Contact a vet immediately / Call 1962'}
              </p>
              <ul className="mt-1 space-y-1 text-xs font-semibold leading-snug text-[#7F1D1D]">
                {mortalityAlerts.map((alert) => (
                  <li key={alert.batchId}>
                    • <strong>{alert.batchName}</strong>:{' '}
                    {te
                      ? `7 రోజుల్లో ${alert.deathsLast7Days} మరణాలు (${alert.mortality7DayPct.toFixed(1)}%)`
                      : `${alert.deathsLast7Days} deaths in 7 days (${alert.mortality7DayPct.toFixed(1)}%)`}
                    {alert.triggeredBySingleDay
                      ? te
                        ? ` · ఒకే రోజు ${alert.maxSingleDayDeaths}`
                        : ` · ${alert.maxSingleDayDeaths} in one day`
                      : ''}
                  </li>
                ))}
              </ul>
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

      {/* 3 Top Stat Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">💀</span>
          <p className="mt-1.5 text-[10.5px] font-bold leading-tight text-[#B91C1C]">
            {te ? 'మొత్తం మరణాలు' : 'Total Deaths'}
          </p>
          <p className="mt-0.5 text-[24px] font-extrabold leading-none text-[#DC2626] tabular-nums">
            {totalDeaths}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#4B5C50]">
            {filteredLogs.length} {te ? 'నమోదులు' : 'logs'}
          </p>
        </div>

        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">📉</span>
          <p className="mt-1.5 text-[10.5px] font-bold leading-tight text-[#C2410C]">
            {te ? 'మరణాల రేటు' : 'Mortality %'}
          </p>
          <p className="mt-0.5 text-[22px] font-extrabold leading-none text-[#FF7A00] tabular-nums">
            {mortalityPct}%
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#4B5C50]">
            {totalInitial} {te ? 'మొత్తం' : 'initial'}
          </p>
        </div>

        <div className="ncare-card flex flex-col items-center px-2 py-3 text-center">
          <span className="text-xl leading-none" aria-hidden="true">🐓</span>
          <p className="mt-1.5 text-[10.5px] font-bold leading-tight text-[#14532D]">
            {te ? 'బతికున్న కోళ్లు' : 'Alive Birds'}
          </p>
          <p className="mt-0.5 text-[24px] font-extrabold leading-none text-[#14532D] tabular-nums">
            {totalAlive}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-[#14532D]">
            {totalInitial > 0
              ? `${Math.round((totalAlive / totalInitial) * 100)}% ${te ? 'సురక్షితం' : 'safe'}`
              : '0%'}
          </p>
        </div>
      </section>

      {/* Primary Add Mortality Button */}
      <button
        type="button"
        onClick={() => {
          if (!showForm && selectedFormBatch) {
            setFormBatchId(selectedFormBatch.id);
          }
          setShowForm((prev) => !prev);
          setShowBatchMenu(false);
        }}
        disabled={batches.every((b) => b.aliveCount <= 0)}
        className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#14532D] px-4 text-sm font-extrabold text-white shadow-[0_6px_16px_rgba(20,83,45,0.22)] disabled:opacity-45"
      >
        {showForm ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        <span>
          {showForm
            ? te ? 'ఫారమ్ మూసివేయి' : 'Close Form'
            : te ? '+ మరణం నమోదు చేయండి' : '+ Add Mortality Record'}
        </span>
      </button>

      {/* Add Mortality Form */}
      {showForm && selectedFormBatch && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-3.5 border-[#FCA5A5] p-4">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? 'కొత్త మరణం నమోదు' : 'New Mortality Entry'}
          </h2>

          {/* Custom Visual Batch Selector with Real Breed Thumbnail */}
          <div className="relative">
            <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
              {te ? 'బ్యాచ్ ఎంచుకోండి' : 'Select Batch'}
            </label>
            <button
              type="button"
              onClick={() => setShowBatchMenu((prev) => !prev)}
              className="flex min-h-[56px] w-full items-center justify-between gap-2.5 rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 py-2 text-left"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={BREED_IMAGES[selectedFormBatch.breed]}
                  alt={selectedFormBatch.name}
                  className="h-10 w-10 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#1A1F1C]">
                    {selectedFormBatch.name} · {BREED_LABELS[selectedFormBatch.breed][te ? 'te' : 'en']}
                  </p>
                  <p className="text-[11px] font-semibold text-[#14532D]">
                    {te
                      ? `బతికున్నవి: ${selectedFormBatch.aliveCount} కోళ్లు`
                      : `Alive: ${selectedFormBatch.aliveCount} birds`}
                  </p>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#4B5C50]" />
            </button>

            {showBatchMenu && (
              <div className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-[#EAE0C8] bg-white p-1.5 shadow-xl">
                {batches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    disabled={b.aliveCount <= 0}
                    onClick={() => {
                      setFormBatchId(b.id);
                      setShowBatchMenu(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left disabled:opacity-40 ${
                      b.id === selectedFormBatch.id ? 'bg-[#FFF3C4]' : 'hover:bg-[#FFFBF0]'
                    }`}
                  >
                    <img
                      src={BREED_IMAGES[b.breed]}
                      alt={b.name}
                      className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#1A1F1C]">
                        {b.name} · {BREED_LABELS[b.breed][te ? 'te' : 'en']}
                      </p>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {b.aliveCount} {te ? 'బతికున్నవి' : 'alive'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date & Count */}
          <div className="grid grid-cols-2 gap-2.5">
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

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'సంఖ్య' : 'Count'}
              </label>
              <input
                type="number"
                min={1}
                max={selectedFormBatch.aliveCount}
                value={formCount}
                onChange={(e) => setFormCount(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-base font-extrabold text-[#991B1B] tabular-nums"
              />
            </div>
          </div>

          {/* Quick +1 / +2 / +5 chips */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#4B5C50]">
              {te ? 'త్వరగా:' : 'Quick:'}
            </span>
            {[1, 2, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() =>
                  setFormCount(String(Math.min(selectedFormBatch.aliveCount, n)))
                }
                className={`min-h-[34px] rounded-xl px-3 text-xs font-extrabold tabular-nums ${
                  Number(formCount) === n
                    ? 'bg-[#DC2626] text-white'
                    : 'border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                +{n}
              </button>
            ))}
          </div>

          {/* Quick Telugu Reason Chips */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#4B5C50]">
              {te ? 'కారణం ఎంచుకోండి' : 'Select Reason'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MORTALITY_REASON_CHIPS.map((chip) => {
                const value = te ? chip.te : chip.en;
                const active = formReason === value || formReason === chip.te;
                return (
                  <button
                    key={chip.en}
                    type="button"
                    onClick={() => setFormReason(value)}
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[#FF7A00] text-white shadow-xs'
                        : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                    }`}
                  >
                    <span aria-hidden="true">{chip.emoji}</span>
                    <span>{te ? chip.te : chip.en}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
              placeholder={te ? 'లేదా కారణం రాయండి...' : 'Or type custom reason...'}
              className="mt-2 min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-medium text-[#1A1F1C]"
            />
          </div>

          <button
            type="submit"
            className="min-h-[50px] w-full rounded-2xl bg-[#C62828] text-sm font-extrabold text-white shadow-sm"
          >
            {te ? 'మరణాల రికార్డులో సేవ్ చేయి' : 'Save Mortality Entry'}
          </button>
        </form>
      )}

      {/* Batch Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterBatchId('all')}
          className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-extrabold ${
            filterBatchId === 'all'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
          }`}
        >
          {te ? 'అన్ని బ్యాచ్‌లు' : 'All Batches'}
        </button>
        {batches.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setFilterBatchId(b.id)}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold ${
              filterBatchId === b.id
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
            }`}
          >
            <img
              src={BREED_IMAGES[b.breed]}
              alt=""
              className="h-5 w-5 rounded-md object-cover"
            />
            <span>{b.name}</span>
          </button>
        ))}
      </div>

      {/* Cause Breakdown Horizontal Bar Chart */}
      {causeBreakdown.length > 0 && (
        <section className="ncare-card p-4">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? '📊 కారణాల వారీగా వివరము' : '📊 Cause Breakdown'}
          </h2>
          <div className="mt-3 space-y-2.5">
            {causeBreakdown.map((item) => {
              const pct = totalDeaths > 0 ? Math.round((item.count / totalDeaths) * 100) : 0;
              const width = Math.max(8, Math.round((item.count / maxCauseCount) * 100));
              return (
                <div key={item.reason}>
                  <div className="mb-1 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#1A1F1C]">{item.reason}</span>
                    <span className="text-[#B91C1C] tabular-nums">
                      {item.count} {te ? 'కోళ్లు' : 'birds'} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#FEE2E2]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${width}%`,
                        background: 'linear-gradient(90deg, #DC2626 0%, #FF7A00 100%)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Chronological Death Log List */}
      <section className="ncare-card p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold text-[#14532D]">
            {te ? '📝 నమోదైన మరణాల జాబితా' : '📝 Mortality History'}
          </h2>
          <span className="text-[11px] font-bold text-[#4B5C50]">
            {filteredLogs.length} {te ? 'రికార్డులు' : 'records'}
          </span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="rounded-2xl bg-[#E8F5E9] p-4 text-center">
            <p className="text-2xl" aria-hidden="true">✅</p>
            <p className="mt-1 text-sm font-bold text-[#14532D]">
              {te ? 'మరణాలు నమోదు కాలేదు!' : 'No mortality records yet!'}
            </p>
            <p className="text-xs text-[#4B5C50]">
              {te ? 'మీ కోళ్ల బ్యాచ్ ఆరోగ్యంగా ఉంది.' : 'Your flock looks safe and healthy.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F2E9D2]">
            {filteredLogs.map((row) => {
              const delKey = `${row.batchId}:${row.logId}`;
              const confirming = confirmDeleteKey === delKey;
              return (
                <li
                  key={delKey}
                  className="flex items-center justify-between gap-2.5 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <img
                      src={BREED_IMAGES[row.breed]}
                      alt={row.batchName}
                      className="h-11 w-11 shrink-0 rounded-xl border border-[#EAE0C8] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#1A1F1C]">
                        {row.batchName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-[#4B5C50] tabular-nums">
                          {formatShortDate(row.date, language)}
                        </span>
                        <span className="rounded-lg bg-[#FFF3C4] px-2 py-0.5 text-[10.5px] font-bold text-[#92400E]">
                          {row.reason}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-xl bg-[#FEE2E2] px-2.5 py-1 text-sm font-extrabold text-[#DC2626] tabular-nums">
                      -{row.count}
                    </span>

                    {!confirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(delKey)}
                        aria-label={te ? 'తొలగించి కోడి సంఖ్య తిరిగి చేర్చు' : 'Undo death log'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] text-[#6B7280] hover:border-[#FCA5A5] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDeathLog(row.batchId, row.logId);
                          setConfirmDeleteKey(null);
                        }}
                        className="min-h-[36px] rounded-xl bg-[#14532D] px-2.5 text-[11px] font-extrabold text-white"
                      >
                        {te ? 'తిరిగి చేర్చు' : 'Undo'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="rounded-2xl bg-[#FFF8E1] px-3.5 py-2.5 text-center text-[11px] font-semibold text-[#4B5C50]">
        {te
          ? '💡 రికార్డు తొలగిస్తే ఆ కోళ్ల సంఖ్య తిరిగి బ్యాచ్‌లో చేర్చబడుతుంది.'
          : '💡 Deleting a record restores those birds back to the batch alive count.'}
      </p>
    </div>
  );
}
