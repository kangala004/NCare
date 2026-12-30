import { FormEvent, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  MessageCircle,
  Minus,
  Plus,
  Thermometer,
  Trash2,
  X,
} from 'lucide-react';
import { EGG_TYPES } from '../../data/ncareData';
import type { EggTypeKey, IncubatorRecord, Language } from '../../types';
import { BROODING_GUIDE_WEEKS, getIncubatorStage } from '../../utils/broodingAlerts';
import { addDaysISO, getTodayISO } from '../../utils/storage';

interface IncubatorSectionProps {
  records: IncubatorRecord[];
  language: Language;
  onAddRecord: (record: IncubatorRecord) => void;
  onUpdateHatched: (id: string, hatchedCount: number) => void;
  onDeleteRecord: (id: string) => void;
  onCreateBatchFromHatch?: (record: IncubatorRecord) => void;
}

function formatDayMonthText(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

function formatResultDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function IncubatorSection({
  records,
  language,
  onAddRecord,
  onUpdateHatched,
  onDeleteRecord,
  onCreateBatchFromHatch,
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

  const formStage = getIncubatorStage(startDate || getTodayISO());
  const isFormHatchReady = formStage.isHatchReady;
  const placedNum = Math.max(0, Math.round(Number(eggsPlaced) || 0));
  const hatchedNum = isFormHatchReady
    ? Math.min(placedNum, Math.max(0, Math.round(Number(hatchedCount) || 0)))
    : 0;
  const notHatchedAuto = Math.max(0, placedNum - hatchedNum);
  const expectedHatchDate = addDaysISO(startDate || getTodayISO(), 21);

  // Only include batches that have reached Day 21+ when computing overall hatch rate
  const completedRecords = records.filter((r) => getIncubatorStage(r.startDate).isHatchReady);
  const completedTotals = completedRecords.reduce(
    (acc, r) => {
      acc.placed += r.eggsPlaced;
      acc.hatched += r.hatchedCount;
      return acc;
    },
    { placed: 0, hatched: 0 }
  );
  const overallRate =
    completedTotals.placed > 0
      ? Math.round((completedTotals.hatched / completedTotals.placed) * 100)
      : null;

  const nextPendingHatchDate = records
    .filter((r) => !getIncubatorStage(r.startDate).isHatchReady)
    .map((r) => addDaysISO(r.startDate, 21))
    .sort()[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (placedNum <= 0) return;
    onAddRecord({
      id: `inc-${Date.now()}`,
      startDate: startDate || getTodayISO(),
      eggType,
      eggsPlaced: placedNum,
      hatchedCount: isFormHatchReady ? hatchedNum : 0,
      notHatchedCount: isFormHatchReady ? notHatchedAuto : 0,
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
              ? 'Day 1–21 తేమ, టార్చ్ చెక్ & హ్యాచింగ్ ట్రాకర్'
              : 'Day 1–21 humidity, candling & hatching tracker'}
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

      {/* Overall Hatch Rate ONLY after at least one batch reaches Day 21 */}
      {records.length > 0 && overallRate !== null && (
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#4B5C50]">
              {te ? 'మొత్తం హ్యాచింగ్ రేటు (Day 21+)' : 'Overall Hatch Rate (Day 21+)'}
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
      )}

      {/* Before any batch reaches Day 21, show clean waiting notice (no 0% / no Hatched / Not Hatched) */}
      {records.length > 0 && overallRate === null && nextPendingHatchDate && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2.5 text-[11.5px] font-bold text-[#9A3412]">
          <Clock className="h-4 w-4 shrink-0 text-[#F97316]" />
          <span>{`Hatching result after ${formatResultDate(nextPendingHatchDate)}`}</span>
        </div>
      )}

      {/* Clear Temperature & Humidity Guidance Strip */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-2.5">
          <p className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#14532D]">
            <Thermometer className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>{te ? 'Day 1–18' : 'Day 1–18'}</span>
          </p>
          <p className="mt-0.5 text-[11px] font-bold text-[#166534]">
            {te ? '37.5°C · తేమ 50–55%' : '37.5°C · 50–55% humidity'}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
            {te ? 'రోజుకు 3× తిప్పండి' : 'Turn eggs 3× daily'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] p-2.5">
          <p className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#9A3412]">
            <Droplets className="h-3.5 w-3.5 text-[#F97316]" />
            <span>{te ? 'Day 18–21 (లాక్‌డౌన్)' : 'Day 18–21 (Lockdown)'}</span>
          </p>
          <p className="mt-0.5 text-[11px] font-bold text-[#C2410C]">
            {te ? 'తేమ 65–70%' : 'Humidity 65–70%'}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-[#9A3412]">
            {te ? 'తిప్పడం ఆపేయండి' : 'Stop turning eggs'}
          </p>
        </div>
      </div>

      {/* Collapsible Reminders & Brooding Temperature Guide */}
      <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB]">
        <button
          type="button"
          onClick={() => setShowBroodingGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
        >
          <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#92400E]">
            <BellRing className="h-4 w-4 text-[#D97706]" />
            {te
              ? 'Day 1–21 రిమైండర్లు & బ్రూడింగ్ గైడ్'
              : 'Day 1–21 Reminders & Brooding Guide'}
          </span>
          {showBroodingGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#92400E]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#92400E]" />
          )}
        </button>
        {showBroodingGuide && (
          <div className="space-y-2 border-t border-[#FDE68A] px-3 py-2.5">
            <div className="grid grid-cols-2 gap-1.5 text-center text-[10px]">
              <div className="rounded-lg border border-[#FDE68A] bg-white px-2 py-1.5">
                <p className="font-extrabold text-[#CA8A04]">
                  {te ? '7వ & 14వ రోజు' : 'Day 7 & Day 14'}
                </p>
                <p className="font-semibold text-[#4B5C50]">
                  {te ? 'టార్చ్ పరీక్ష' : 'Candling check'}
                </p>
              </div>
              <div className="rounded-lg border border-[#FDBA74] bg-white px-2 py-1.5">
                <p className="font-extrabold text-[#EA580C]">
                  {te ? '18వ రోజు' : 'Day 18'}
                </p>
                <p className="font-semibold text-[#4B5C50]">
                  {te ? 'లాక్‌డౌన్ · తేమ 65–70%' : 'Lockdown · 65–70%'}
                </p>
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
                {te ? 'పెట్టిన తేదీ' : 'Set Date'}
              </label>
              <input
                type="date"
                value={startDate}
                max={getTodayISO()}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold"
              />
            </div>

            <div className="flex flex-col justify-end rounded-xl border border-[#EAE0C8] bg-white px-2.5 py-2">
              <span className="text-[10px] font-bold text-[#4B5C50]">
                {te ? 'అంచనా హ్యాచింగ్ (+21 రో.):' : 'Expected Hatch (+21d):'}
              </span>
              <span className="text-xs font-extrabold text-[#FF7A00] tabular-nums">
                {formatResultDate(expectedHatchDate)}
              </span>
            </div>
          </div>

          <div className={isFormHatchReady ? 'grid grid-cols-2 gap-2.5' : ''}>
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

            {isFormHatchReady && (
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
            )}
          </div>

          {!isFormHatchReady ? (
            <div className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2 text-[11.5px] font-bold text-[#9A3412]">
              {`Hatching result after ${formatResultDate(expectedHatchDate)}`}
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2">
              <span className="text-xs font-bold text-[#B91C1C]">
                {te ? 'పిల్లలు కాలేదు:' : 'Not Hatched:'}
              </span>
              <span className="text-base font-extrabold text-[#DC2626] tabular-nums">
                {notHatchedAuto}
              </span>
            </div>
          )}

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
            ? 'ఇంకా ఇంక్యుబేటర్ బ్యాచ్‌లు లేవు. పైన జోడించండి నొక్కండి.'
            : 'No incubator batches yet. Tap Add above.'}
        </p>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => {
            const meta = EGG_TYPES.find((t) => t.key === rec.eggType) || EGG_TYPES[0];
            const stage = getIncubatorStage(rec.startDate);
            const hatchDate = stage.hatchDate; // setDate + 21 days
            const isHatchReady = stage.isHatchReady;
            const notHatched = Math.max(0, rec.eggsPlaced - rec.hatchedCount);
            const rate =
              rec.eggsPlaced > 0 ? Math.round((rec.hatchedCount / rec.eggsPlaced) * 100) : 0;
            const confirming = confirmDeleteId === rec.id;
            const hatchDateLabel = formatResultDate(hatchDate);

            const waText = te
              ? `🐣 *KodiMitra ఇంక్యుబేటర్ అలర్ట్*\n` +
                `• రకం: ${meta.te}\n` +
                `• పెట్టిన గుడ్లు: ${rec.eggsPlaced}\n` +
                `• దశ: ${stage.badgeTe}\n` +
                `• టార్చ్ చెక్: Day 7 (${formatDayMonthText(stage.candlingDate)}), Day 14 (${formatDayMonthText(stage.candlingDate14)})\n` +
                `• లాక్‌డౌన్ (Day 18): ${formatDayMonthText(stage.lockdownDate)} — తేమ 65–70%\n` +
                `• హ్యాచింగ్ (Day 21): ${hatchDateLabel}`
              : `🐣 *KodiMitra Incubator Alert*\n` +
                `• Type: ${meta.en}\n` +
                `• Eggs Placed: ${rec.eggsPlaced}\n` +
                `• Stage: ${stage.badgeEn}\n` +
                `• Candling: Day 7 (${formatDayMonthText(stage.candlingDate)}), Day 14 (${formatDayMonthText(stage.candlingDate14)})\n` +
                `• Lockdown (Day 18): ${formatDayMonthText(stage.lockdownDate)} — Humidity 65–70%\n` +
                `• Hatch Day (Day 21): ${hatchDateLabel}`;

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
                      <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                        {formatDayMonthText(rec.startDate)} →{' '}
                        <span className="font-bold text-[#FF7A00]">
                          {hatchDateLabel}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isHatchReady && (
                      <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5 text-xs font-extrabold text-[#14532D] tabular-nums">
                        {rate}%
                      </span>
                    )}
                    {!confirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rec.id)}
                        aria-label={te ? 'తొలగించు' : 'Delete incubator record'}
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

                {/* Live Stage, Temperature/Humidity & Key Milestone Reminders */}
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

                  {/* 4 Key Milestone Dates formatted cleanly like "27 Dec" */}
                  <div className="mt-2 grid grid-cols-4 gap-1 border-t border-black/5 pt-2 text-center text-[9.5px]">
                    <div className="rounded-lg bg-white/85 px-1 py-1">
                      <span className="block font-extrabold text-[#CA8A04]">D7</span>
                      <span className="font-bold text-[#374151]">
                        {formatDayMonthText(stage.candlingDate)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/85 px-1 py-1">
                      <span className="block font-extrabold text-[#CA8A04]">D14</span>
                      <span className="font-bold text-[#374151]">
                        {formatDayMonthText(stage.candlingDate14)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/85 px-1 py-1">
                      <span className="block font-extrabold text-[#EA580C]">D18</span>
                      <span className="font-bold text-[#374151]">
                        {formatDayMonthText(stage.lockdownDate)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/85 px-1 py-1">
                      <span className="block font-extrabold text-[#16A34A]">D21</span>
                      <span className="font-bold text-[#374151]">
                        {formatDayMonthText(hatchDate)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 text-[9.5px] font-bold text-[#4B5C50]">
                    <span>
                      {stage.dayNumber <= 18
                        ? te
                          ? '🔄 రోజుకు 3× తిప్పండి'
                          : '🔄 Turn eggs 3× daily'
                        : te
                          ? '🛑 తిప్పడం ఆపేయండి'
                          : '🛑 Stop turning eggs'}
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

                {/* SINGLE Counts Section (NO duplicates, Hatched/Not Hatched/Rate hidden before Day 21) */}
                {!isHatchReady ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#EAE0C8] bg-white px-3 py-2.5">
                    <div>
                      <span className="block text-[10px] font-bold text-[#4B5C50]">
                        {te ? 'పెట్టిన గుడ్లు' : 'Placed'}
                      </span>
                      <span className="text-[18px] font-extrabold text-[#14532D] tabular-nums">
                        {rec.eggsPlaced}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2 text-[11px] font-extrabold text-[#9A3412]">
                      {`Hatching result after ${hatchDateLabel}`}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                      <div className="rounded-xl border border-[#F2E9D2] bg-white py-1.5">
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

                    {/* Update Hatched Count (ONLY enabled from Day 21) */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[10.5px] font-bold text-[#4B5C50]">
                        {te ? 'పిల్లల సంఖ్య అప్‌డేట్:' : 'Update hatched:'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHatched(rec.id, Math.max(0, rec.hatchedCount - 1))
                          }
                          aria-label="Decrease hatched chicks"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#14532D]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={rec.eggsPlaced}
                          value={rec.hatchedCount}
                          onChange={(e) => {
                            const val = Math.min(
                              rec.eggsPlaced,
                              Math.max(0, Math.round(Number(e.target.value) || 0))
                            );
                            onUpdateHatched(rec.id, val);
                          }}
                          aria-label="Hatched count"
                          className="h-8 w-14 rounded-lg border border-[#16A34A] bg-white text-center text-xs font-extrabold text-[#14532D] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHatched(
                              rec.id,
                              Math.min(rec.eggsPlaced, rec.hatchedCount + 1)
                            )
                          }
                          aria-label="Add 1 hatched chick"
                          className="inline-flex h-8 items-center gap-0.5 rounded-lg bg-[#14532D] px-2 text-[10.5px] font-extrabold text-white"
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
                          className="inline-flex h-8 items-center gap-0.5 rounded-lg bg-[#FF7A00] px-2 text-[10.5px] font-extrabold text-white"
                        >
                          <Plus className="h-3 w-3" />5
                        </button>
                      </div>
                    </div>

                    {/* Create batch from hatched chicks button */}
                    {rec.hatchedCount > 0 && onCreateBatchFromHatch && (
                      <div className="mt-2.5">
                        {rec.createdBatchId ? (
                          <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#DCFCE7] py-2 text-xs font-extrabold text-[#14532D]">
                            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                            <span>
                              {te
                                ? 'బ్యాచ్‌గా జోడించబడింది'
                                : 'Batch created from hatched chicks'}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onCreateBatchFromHatch(rec)}
                            className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white shadow-xs"
                          >
                            <Plus className="h-4 w-4" />
                            <span>
                              {te
                                ? `ఈ ${rec.hatchedCount} పిల్లలతో కొత్త బ్యాచ్ సృష్టించు`
                                : `Create batch from hatched chicks (${rec.hatchedCount})`}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
