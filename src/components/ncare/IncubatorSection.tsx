import { FormEvent, useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { EGG_TYPES } from '../../data/ncareData';
import type { EggTypeKey, IncubatorRecord, Language } from '../../types';
import { BROODING_GUIDE_WEEKS, getIncubatorStage } from '../../utils/broodingAlerts';
import { addDaysISO, formatShortDate, getTodayISO } from '../../utils/storage';

interface IncubatorSectionProps {
  records: IncubatorRecord[];
  language: Language;
  onAddRecord: (record: IncubatorRecord) => void;
  onUpdateHatched: (id: string, hatchedCount: number) => void;
  onDeleteRecord: (id: string) => void;
}

export function IncubatorSection({
  records,
  language,
  onAddRecord,
  onUpdateHatched,
  onDeleteRecord,
}: IncubatorSectionProps) {
  const te = language === 'te';
  const [showForm, setShowForm] = useState(false);
  const [showBroodingGuide, setShowBroodingGuide] = useState(false);
  const [eggType, setEggType] = useState<EggTypeKey>('naatu');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [eggsPlaced, setEggsPlaced] = useState('50');
  const [hatchedCount, setHatchedCount] = useState('0');
  const [note, setNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const placedNum = Math.max(0, Math.round(Number(eggsPlaced) || 0));
  const hatchedNum = Math.min(placedNum, Math.max(0, Math.round(Number(hatchedCount) || 0)));
  const notHatchedAuto = Math.max(0, placedNum - hatchedNum);
  const expectedHatchDate = addDaysISO(startDate || getTodayISO(), 20);

  const totals = records.reduce(
    (acc, r) => {
      acc.placed += r.eggsPlaced;
      acc.hatched += r.hatchedCount;
      acc.notHatched += Math.max(0, r.eggsPlaced - r.hatchedCount);
      return acc;
    },
    { placed: 0, hatched: 0, notHatched: 0 }
  );
  const overallRate =
    totals.placed > 0 ? Math.round((totals.hatched / totals.placed) * 100) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (placedNum <= 0) return;
    onAddRecord({
      id: `inc-${Date.now()}`,
      startDate: startDate || getTodayISO(),
      eggType,
      eggsPlaced: placedNum,
      hatchedCount: hatchedNum,
      notHatchedCount: notHatchedAuto,
      note: note.trim() || undefined,
    });
    setEggsPlaced('50');
    setHatchedCount('0');
    setNote('');
    setStartDate(getTodayISO());
    setShowForm(false);
  };

  return (
    <section className="ncare-card space-y-3.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-extrabold text-[#14532D]">
            {te ? '🐣 ఇంక్యుబేటర్ రికార్డు' : '🐣 Incubator Record'}
          </h2>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {te
              ? 'పెట్టిన గుడ్లు · పిల్లలు అయినవి · పిల్లలు కాలేదు'
              : 'Eggs placed, hatched chicks & unhatched count'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white shadow-xs"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{showForm ? (te ? 'మూసివేయి' : 'Close') : te ? 'జోడించండి' : 'Add'}</span>
        </button>
      </div>

      {/* 3 Total Summary Boxes */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-[#FFF8E1] px-2 py-2.5">
          <span className="text-lg leading-none" aria-hidden="true">🥚</span>
          <p className="mt-1 text-[10px] font-bold text-[#4B5C50]">
            {te ? 'పెట్టిన గుడ్లు' : 'Placed'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {totals.placed}
          </p>
        </div>

        <div className="rounded-2xl bg-[#DCFCE7] px-2 py-2.5">
          <span className="text-lg leading-none" aria-hidden="true">🐣</span>
          <p className="mt-1 text-[10px] font-bold text-[#14532D]">
            {te ? 'పిల్లలు అయినవి' : 'Hatched'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#15803D] tabular-nums">
            {totals.hatched}
          </p>
        </div>

        <div className="rounded-2xl bg-[#FEE2E2] px-2 py-2.5">
          <span className="text-lg leading-none" aria-hidden="true">❌</span>
          <p className="mt-1 text-[10px] font-bold text-[#B91C1C]">
            {te ? 'పిల్లలు కాలేదు' : 'Not Hatched'}
          </p>
          <p className="mt-0.5 text-[20px] font-extrabold leading-none text-[#DC2626] tabular-nums">
            {totals.notHatched}
          </p>
        </div>
      </div>

      {/* Overall Hatch Rate Progress Bar */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
          <span className="text-[#4B5C50]">
            {te ? 'మొత్తం హ్యాచింగ్ సక్సెస్ రేటు' : 'Overall Hatch Rate'}
          </span>
          <span className="font-extrabold text-[#14532D] tabular-nums">
            {overallRate}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7CE]">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${overallRate}%`,
              background: 'linear-gradient(90deg, #14532D 0%, #22C55E 65%, #FF7A00 100%)',
            }}
          />
        </div>
      </div>

      {/* Collapsible Brooding & Day 1-21 Temperature Guide */}
      <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB]">
        <button
          type="button"
          onClick={() => setShowBroodingGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
        >
          <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#92400E]">
            <BellRing className="h-4 w-4 text-[#D97706]" />
            {te
              ? 'Day 1–21 అలర్ట్ & పిల్లల బ్రూడింగ్ గైడ్'
              : 'Day 1–21 Alerts & Brooding Temp Guide'}
          </span>
          {showBroodingGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#92400E]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#92400E]" />
          )}
        </button>
        {showBroodingGuide && (
          <div className="space-y-2 border-t border-[#FDE68A] px-3 py-2.5">
            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
              <div className="rounded-lg bg-white px-1.5 py-1.5 border border-[#FDE68A]">
                <p className="font-extrabold text-[#CA8A04]">Day 7</p>
                <p className="font-semibold text-[#4B5C50]">{te ? 'టార్చ్ చెక్' : 'Candling'}</p>
              </div>
              <div className="rounded-lg bg-white px-1.5 py-1.5 border border-[#FDBA74]">
                <p className="font-extrabold text-[#EA580C]">Day 18</p>
                <p className="font-semibold text-[#4B5C50]">{te ? '🔒 లాక్‌డౌన్' : '🔒 Lockdown'}</p>
              </div>
              <div className="rounded-lg bg-white px-1.5 py-1.5 border border-[#86EFAC]">
                <p className="font-extrabold text-[#16A34A]">Day 21</p>
                <p className="font-semibold text-[#4B5C50]">{te ? '🐣 హ్యాచింగ్' : '🐣 Hatch Day'}</p>
              </div>
            </div>
            <div className="space-y-1.5 pt-1">
              {BROODING_GUIDE_WEEKS.map((w) => (
                <div
                  key={w.week}
                  className="flex items-start justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-extrabold text-[#14532D]">
                      {te ? `వారం ${w.week} (${w.days} రో.): ` : `Wk ${w.week} (D${w.days}): `}
                    </span>
                    <span className="font-semibold text-[#4B5C50]">
                      {te ? w.tipTe : w.tipEn}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#FFF7ED] px-1.5 py-0.5 text-[10px] font-extrabold text-[#C2410C] tabular-nums">
                    {w.temp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Incubator Batch Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3.5"
        >
          <p className="text-xs font-extrabold text-[#14532D]">
            {te ? 'కొత్త ఇంక్యుబేటర్ బ్యాచ్ నమోదు' : 'New Incubator Batch'}
          </p>

          {/* 3 Egg Type Buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            {EGG_TYPES.map((t) => {
              const active = eggType === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setEggType(t.key)}
                  className={`min-h-[38px] rounded-xl px-1.5 text-[11px] font-extrabold transition-colors ${
                    active
                      ? 'bg-[#14532D] text-white shadow-xs'
                      : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                  }`}
                >
                  {t.emoji} {te ? t.shortTe : t.en.split(' ')[0]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#4B5C50]">
                {te ? 'పెట్టిన తేదీ' : 'Start Date'}
              </label>
              <input
                type="date"
                value={startDate}
                max={getTodayISO()}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold"
              />
            </div>

            <div className="flex flex-col justify-end rounded-xl bg-white px-2.5 py-2 border border-[#EAE0C8]">
              <span className="text-[10px] font-bold text-[#4B5C50]">
                {te ? '21వ రోజు హ్యాచింగ్:' : 'Day 21 Hatch:'}
              </span>
              <span className="text-xs font-extrabold text-[#FF7A00] tabular-nums">
                {formatShortDate(expectedHatchDate, language)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#1A1F1C]">
                {te ? '🥚 పెట్టిన గుడ్లు' : '🥚 Eggs Placed'}
              </label>
              <input
                type="number"
                min={1}
                required
                value={eggsPlaced}
                onChange={(e) => setEggsPlaced(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border-2 border-[#14532D] bg-white px-3 text-lg font-extrabold text-[#14532D] tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#15803D]">
                {te ? '🐣 పిల్లలు అయినవి' : '🐣 Hatched'}
              </label>
              <input
                type="number"
                min={0}
                max={placedNum}
                value={hatchedCount}
                onChange={(e) => setHatchedCount(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border-2 border-[#22C55E] bg-white px-3 text-lg font-extrabold text-[#15803D] tabular-nums"
              />
            </div>
          </div>

          {/* Auto-Calculated Not Hatched Display */}
          <div className="flex items-center justify-between rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2">
            <span className="text-xs font-bold text-[#B91C1C]">
              {te ? '❌ పిల్లలు కాలేదు (ఆటో లెక్క):' : '❌ Not Hatched (auto):'}
            </span>
            <span className="text-base font-extrabold text-[#DC2626] tabular-nums">
              {notHatchedAuto} {te ? 'గుడ్లు' : 'eggs'}
            </span>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={te ? 'గమనిక (ఐచ్ఛికం)' : 'Note (optional)'}
            className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-semibold"
          />

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-2xl bg-[#FF7A00] text-sm font-extrabold text-white shadow-sm"
          >
            {te ? 'ఇంక్యుబేటర్ బ్యాచ్ సేవ్ చేయండి' : 'Save Incubator Batch'}
          </button>
        </form>
      )}

      {/* List of Incubator Batches */}
      {records.length === 0 ? (
        <p className="rounded-xl bg-[#FFFDF7] p-4 text-center text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'ఇంకా ఇంక్యుబేటర్ బ్యాచ్‌లు లేవు. పైన + జోడించండి నొక్కండి.'
            : 'No incubator batches yet. Tap + Add above.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {records.map((rec) => {
            const meta = EGG_TYPES.find((t) => t.key === rec.eggType) || EGG_TYPES[0];
            const notHatched = Math.max(0, rec.eggsPlaced - rec.hatchedCount);
            const rate =
              rec.eggsPlaced > 0 ? Math.round((rec.hatchedCount / rec.eggsPlaced) * 100) : 0;
            const hatchDate = addDaysISO(rec.startDate, 20);
            const stage = getIncubatorStage(rec.startDate);
            const confirming = confirmDeleteId === rec.id;
            const waText = te
              ? `🐣 *SV Farms ఇంక్యుబేటర్ అలర్ట్*\n` +
                `• రకం: ${meta.te}\n` +
                `• గుడ్లు: ${rec.eggsPlaced}\n` +
                `• దశ: ${stage.badgeTe}\n` +
                `• టార్చ్ చెక్ (Day 7): ${stage.candlingDate}\n` +
                `• లాక్‌డౌన్ (Day 18): ${stage.lockdownDate}\n` +
                `• హ్యాచింగ్ (Day 21): ${stage.hatchDate}\n` +
                `• సూచన: ${stage.actionTe}`
              : `🐣 *SV Farms Incubator Alert*\n` +
                `• Type: ${meta.en}\n` +
                `• Eggs: ${rec.eggsPlaced}\n` +
                `• Stage: ${stage.badgeEn}\n` +
                `• Candling (Day 7): ${stage.candlingDate}\n` +
                `• Lockdown (Day 18): ${stage.lockdownDate}\n` +
                `• Hatch Day (Day 21): ${stage.hatchDate}\n` +
                `• Action: ${stage.actionEn}`;

            return (
              <div
                key={rec.id}
                className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={meta.image}
                      alt={meta.en}
                      className="h-10 w-10 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#14532D]">
                        {meta.emoji} {te ? meta.te : meta.en}
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                        {formatShortDate(rec.startDate, language)} →{' '}
                        <span className="text-[#FF7A00] font-bold">
                          {formatShortDate(hatchDate, language)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5 text-xs font-extrabold text-[#14532D] tabular-nums">
                      {rate}%
                    </span>
                    {!confirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rec.id)}
                        aria-label="Delete incubator record"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#6B7280] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRecord(rec.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[28px] rounded-lg bg-[#DC2626] px-2 text-[10px] font-extrabold text-white"
                      >
                        {te ? 'తొలగించు' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Day 1–21 Stage Alert Banner */}
                <div
                  className={`mt-2.5 rounded-xl border p-2.5 ${stage.bgClass} ${stage.borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${stage.badgeClass}`}
                    >
                      {te ? stage.badgeTe : stage.badgeEn}
                    </span>
                    <div className="flex items-center gap-2 text-[10px] font-extrabold text-[#374151] tabular-nums">
                      {stage.tempText !== '—' && <span>🌡 {stage.tempText}</span>}
                      {stage.humidityText !== '—' && <span>💧 {stage.humidityText}</span>}
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className="h-full rounded-full bg-[#14532D] transition-all"
                      style={{ width: `${stage.progressPct}%` }}
                    />
                  </div>
                  <p className={`mt-1.5 text-[11px] font-bold leading-snug ${stage.textClass}`}>
                    {te ? stage.actionTe : stage.actionEn}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/5 pt-1.5 text-[9.5px] font-bold text-[#4B5C50]">
                    <span className="truncate">
                      D7: {stage.candlingDate.slice(5)} · D18: {stage.lockdownDate.slice(5)} · D21: {stage.hatchDate.slice(5)}
                    </span>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#16A34A] px-2 py-0.5 text-[9.5px] font-extrabold text-white"
                    >
                      <MessageCircle className="h-2.5 w-2.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* 3 Inline Counts + Quick Hatched Adjuster */}
                <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-xl bg-white py-1.5 border border-[#F2E9D2]">
                    <span className="block text-[9.5px] font-bold text-[#4B5C50]">
                      {te ? 'పెట్టినవి' : 'Placed'}
                    </span>
                    <span className="text-sm font-extrabold text-[#1A1F1C] tabular-nums">
                      {rec.eggsPlaced}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#DCFCE7] py-1.5">
                    <span className="block text-[9.5px] font-bold text-[#14532D]">
                      {te ? 'పిల్లలు' : 'Hatched'}
                    </span>
                    <span className="text-sm font-extrabold text-[#15803D] tabular-nums">
                      {rec.hatchedCount}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#FEE2E2] py-1.5">
                    <span className="block text-[9.5px] font-bold text-[#B91C1C]">
                      {te ? 'కాలేదు' : 'Not Hatched'}
                    </span>
                    <span className="text-sm font-extrabold text-[#DC2626] tabular-nums">
                      {notHatched}
                    </span>
                  </div>
                </div>

                {/* Quick Update Hatched Chicks Row */}
                <div className="mt-2 flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10.5px] font-bold text-[#4B5C50]">
                    {te ? 'పిల్లల సంఖ్య మార్చండి:' : 'Update hatched:'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateHatched(rec.id, Math.max(0, rec.hatchedCount - 1))
                      }
                      aria-label="Decrease hatched chicks"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#14532D]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateHatched(
                          rec.id,
                          Math.min(rec.eggsPlaced, rec.hatchedCount + 1)
                        )
                      }
                      aria-label="Add 1 hatched chick"
                      className="inline-flex h-7 items-center gap-0.5 rounded-lg bg-[#14532D] px-2 text-[10.5px] font-extrabold text-white"
                    >
                      <Plus className="h-3 w-3" />1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateHatched(
                          rec.id,
                          Math.min(rec.eggsPlaced, rec.hatchedCount + 5)
                        )
                      }
                      aria-label="Add 5 hatched chicks"
                      className="inline-flex h-7 items-center gap-0.5 rounded-lg bg-[#FF7A00] px-2 text-[10.5px] font-extrabold text-white"
                    >
                      <Plus className="h-3 w-3" />5
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
