import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  Minus,
  PackagePlus,
  Plus,
} from 'lucide-react';
import type { FeedStockState, Language } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';

export function getFeedStockSummary(stock: FeedStockState | undefined, aliveBirds: number) {
  const defaultDaily = Math.max(1, Number(((aliveBirds || 50) * 0.095).toFixed(1)));
  if (!stock) {
    return {
      isSet: false,
      currentKg: 0,
      dailyUseKg: defaultDaily,
      lowStockAlertDays: 5,
      daysLeft: 0,
      bagsLeft: 0,
      level: 'unset' as const,
    };
  }
  const safeDaily = Math.max(0.5, stock.dailyUseKg || defaultDaily);
  const currentKg = Math.max(0, stock.currentKg);
  const daysLeft = Math.floor(currentKg / safeDaily);
  const bagsLeft = Number((currentKg / 50).toFixed(1));
  const alertDays = Math.max(1, stock.lowStockAlertDays || 5);
  const level =
    currentKg <= 0 || daysLeft <= 2
      ? ('critical' as const)
      : daysLeft <= alertDays
        ? ('low' as const)
        : ('ok' as const);

  return {
    isSet: true,
    currentKg,
    dailyUseKg: safeDaily,
    lowStockAlertDays: alertDays,
    daysLeft,
    bagsLeft,
    level,
  };
}

interface FeedStockTrackerPanelProps {
  feedStock: FeedStockState | undefined;
  aliveBirds: number;
  defaultPricePerKg: number;
  language: Language;
  onAddStock: (kg: number, costRs: number, addExpense: boolean, note: string) => void;
  onUseStock: (kg: number, note: string) => void;
  onUpdateSettings: (dailyUseKg: number, lowStockAlertDays: number) => void;
}

export function FeedStockTrackerPanel({
  feedStock,
  aliveBirds,
  defaultPricePerKg,
  language,
  onAddStock,
  onUseStock,
  onUpdateSettings,
}: FeedStockTrackerPanelProps) {
  const te = language === 'te';
  const summary = getFeedStockSummary(feedStock, aliveBirds);

  const [mode, setMode] = useState<'none' | 'add' | 'use'>('none');
  const [addKg, setAddKg] = useState('50');
  const [addCost, setAddCost] = useState(String(Math.round(50 * (defaultPricePerKg || 32))));
  const [recordExpense, setRecordExpense] = useState(true);
  const [note, setNote] = useState('');
  const [useKg, setUseKg] = useState(String(summary.dailyUseKg));

  const handleQuickAdd = (kg: number) => {
    setAddKg(String(kg));
    setAddCost(String(Math.round(kg * (defaultPricePerKg || 32))));
    setMode('add');
  };

  const handleSubmitAdd = (e: FormEvent) => {
    e.preventDefault();
    const kg = Math.max(0.5, Number(addKg) || 0);
    const cost = Math.max(0, Math.round(Number(addCost) || 0));
    if (!kg) return;
    onAddStock(kg, cost, recordExpense && cost > 0, note.trim() || (te ? 'దాణా కొనుగోలు' : 'Feed restock'));
    setNote('');
    setMode('none');
  };

  const handleSubmitUse = (e: FormEvent) => {
    e.preventDefault();
    const kg = Math.max(0.5, Number(useKg) || 0);
    if (!kg) return;
    onUseStock(kg, note.trim() || (te ? 'రోజువారీ దాణా వాడకం' : 'Daily feeding'));
    setNote('');
    setMode('none');
  };

  const fillPct = Math.min(
    100,
    Math.round((summary.daysLeft / Math.max(15, summary.lowStockAlertDays * 3)) * 100)
  );

  const waOrderText = te
    ? `🌾 *SV Farms దాణా ఆర్డర్*\n` +
      `ప్రస్తుతం మిగిలిన దాణా: ${summary.currentKg.toFixed(1)} kg (~${summary.daysLeft} రోజులు)\n` +
      `దయచేసి 50 kg నాటుకోడి దాణా బస్తా(లు) పంపగలరా? ధర & డెలివరీ సమయం చెప్పండి.`
    : `🌾 *SV Farms Feed Restock Request*\n` +
      `Current feed stock: ${summary.currentKg.toFixed(1)} kg (~${summary.daysLeft} days left)\n` +
      `Please confirm availability and price for 50 kg Nattu Kodi feed bag(s).`;

  const logs = (feedStock?.logs || []).slice(0, 8);

  return (
    <div className="space-y-3">
      {/* Main Remaining Stock Card */}
      <section
        className={`ncare-card border p-4 ${
          summary.level === 'critical'
            ? 'border-[#FCA5A5] bg-[#FEF2F2]'
            : summary.level === 'low'
              ? 'border-[#FDBA74] bg-[#FFF7ED]'
              : 'border-[#BBF7D0] bg-[#F0FDF4]'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <p className="text-[11px] font-bold text-[#4B5C50]">
              {te ? 'మిగిలిన దాణా స్టాక్ (Feed Left)' : 'Remaining Feed Stock'}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`text-[30px] font-extrabold leading-none tabular-nums ${
                  summary.level === 'critical'
                    ? 'text-[#DC2626]'
                    : summary.level === 'low'
                      ? 'text-[#EA580C]'
                      : 'text-[#14532D]'
                }`}
              >
                {summary.currentKg.toFixed(1)}
              </span>
              <span className="text-[15px] font-extrabold text-[#4B5C50]">kg</span>
              <span className="ml-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[10.5px] font-bold text-[#14532D] tabular-nums">
                {summary.bagsLeft} {te ? 'బస్తాలు' : 'bags'}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/95 px-2.5 py-2 text-center shadow-xs">
            <p className="text-[9.5px] font-bold text-[#4B5C50]">
              {te ? 'సరిపోయేది' : 'Lasts'}
            </p>
            <p
              className={`text-[20px] font-extrabold leading-none tabular-nums ${
                summary.level === 'critical'
                  ? 'text-[#DC2626]'
                  : summary.level === 'low'
                    ? 'text-[#EA580C]'
                    : 'text-[#14532D]'
              }`}
            >
              {summary.isSet ? summary.daysLeft : '0'}
            </p>
            <p className="mt-0.5 text-[9.5px] font-bold text-[#4B5C50]">
              {te ? 'రోజులు' : 'days'}
            </p>
          </div>
        </div>

        {/* Stock Level Bar */}
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
          <div
            className={`h-full rounded-full transition-all ${
              summary.level === 'critical'
                ? 'bg-[#DC2626]'
                : summary.level === 'low'
                  ? 'bg-[#FF7A00]'
                  : 'bg-[#16A34A]'
            }`}
            style={{ width: `${summary.isSet ? Math.max(4, fillPct) : 0}%` }}
          />
        </div>

        {/* Status Alert Message */}
        <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-extrabold">
          {summary.level === 'critical' ? (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
              <span className="text-[#991B1B]">
                {te
                  ? 'దాణా అయిపోతోంది! వెంటనే కొత్త బస్తా కొనండి.'
                  : 'Critical stock! Restock feed immediately.'}
              </span>
            </>
          ) : summary.level === 'low' ? (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#EA580C]" />
              <span className="text-[#9A3412]">
                {te
                  ? `లో-స్టాక్ అలర్ట్ — కేవలం ${summary.daysLeft} రోజుల దాణా మాత్రమే ఉంది.`
                  : `Low-stock alert — only ${summary.daysLeft} day(s) remaining.`}
              </span>
            </>
          ) : summary.level === 'ok' ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span className="text-[#14532D]">
                {te
                  ? `సరిపడా దాణా స్టాక్ ఉంది (${summary.daysLeft} రోజులకు).`
                  : `Good stock level (~${summary.daysLeft} days left).`}
              </span>
            </>
          ) : (
            <span className="text-[#4B5C50]">
              {te
                ? 'కింద +25 / +50 kg నొక్కి మీ దాణా స్టాక్ ట్రాకింగ్ మొదలుపెట్టండి.'
                : 'Tap +25 / +50 kg below to start tracking your feed stock.'}
            </span>
          )}
        </div>
      </section>

      {/* Quick Action Row */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleQuickAdd(50)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-[12.5px] font-extrabold text-white shadow-xs"
        >
          <PackagePlus className="h-4 w-4" />
          <span>{te ? '+ దాణా జతచేయి' : '+ Add Feed'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setUseKg(String(summary.dailyUseKg));
            setMode(mode === 'use' ? 'none' : 'use');
          }}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FF7A00] px-3 text-[12.5px] font-extrabold text-white shadow-xs"
        >
          <Minus className="h-4 w-4" />
          <span>
            {te ? `నేటి వాడకం (-${summary.dailyUseKg}kg)` : `Use (-${summary.dailyUseKg}kg)`}
          </span>
        </button>
      </div>

      {/* Quick 1-Tap Bag Preset Chips */}
      <div className="grid grid-cols-3 gap-1.5">
        {[25, 50, 100].map((kg) => (
          <button
            key={kg}
            type="button"
            onClick={() => handleQuickAdd(kg)}
            className="min-h-[34px] rounded-lg border border-[#EAE0C8] bg-white px-2 text-[11px] font-extrabold text-[#14532D]"
          >
            +{kg} kg {kg === 50 ? (te ? '(1 బస్తా)' : '(1 bag)') : kg === 100 ? (te ? '(2 బస్తాలు)' : '(2 bags)') : ''}
          </button>
        ))}
      </div>

      {/* Add Stock Form */}
      {mode === 'add' && (
        <form onSubmit={handleSubmitAdd} className="ncare-card space-y-2.5 border-[#14532D]/30 p-3.5">
          <h3 className="text-[13.5px] font-extrabold text-[#14532D]">
            {te ? 'కొత్త దాణా స్టాక్ జతచేయండి' : 'Add Feed Stock'}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'పరిమాణం (kg)' : 'Quantity (kg)'}
              </label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                required
                value={addKg}
                onChange={(e) => {
                  const val = e.target.value;
                  setAddKg(val);
                  const n = Number(val);
                  if (n > 0) setAddCost(String(Math.round(n * (defaultPricePerKg || 32))));
                }}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                {te ? 'ఖర్చు (₹)' : 'Cost (₹)'}
              </label>
              <input
                type="number"
                min={0}
                value={addCost}
                onChange={(e) => setAddCost(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              />
            </div>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={te ? 'గమనిక (ఉదా: మొక్కజొన్న / గ్రోవర్)' : 'Note (e.g. Grower bag)'}
            className="min-h-[38px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[12.5px]"
          />

          <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-semibold text-[#14532D]">
            <input
              type="checkbox"
              checked={recordExpense}
              onChange={(e) => setRecordExpense(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#14532D]"
            />
            <span>
              {te ? 'ఖర్చు (Expense) లెక్కలో కూడా జమ చేయి' : 'Also add to Money Expense'}
            </span>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('none')}
              className="min-h-[40px] flex-1 rounded-xl border border-[#EAE0C8] bg-white text-[12.5px] font-bold text-[#4B5C50]"
            >
              {te ? 'రద్దు' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="min-h-[40px] flex-1 rounded-xl bg-[#14532D] text-[12.5px] font-extrabold text-white"
            >
              {te ? 'స్టాక్ సేవ్ చేయి' : 'Save Stock'}
            </button>
          </div>
        </form>
      )}

      {/* Use Stock Form */}
      {mode === 'use' && (
        <form onSubmit={handleSubmitUse} className="ncare-card space-y-2.5 border-[#FF7A00]/40 p-3.5">
          <h3 className="text-[13.5px] font-extrabold text-[#9A3412]">
            {te ? 'వాడిన దాణా తగ్గించండి' : 'Deduct Feed Used'}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.5"
              min={0.5}
              required
              value={useKg}
              onChange={(e) => setUseKg(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#FDBA74] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              placeholder="kg"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={te ? 'గమనిక (ఉదయం/సాయంత్రం)' : 'Note (optional)'}
              className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-3 text-[12.5px]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('none')}
              className="min-h-[40px] flex-1 rounded-xl border border-[#EAE0C8] bg-white text-[12.5px] font-bold text-[#4B5C50]"
            >
              {te ? 'రద్దు' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="min-h-[40px] flex-1 rounded-xl bg-[#FF7A00] text-[12.5px] font-extrabold text-white"
            >
              {te ? 'తగ్గించు' : 'Deduct'}
            </button>
          </div>
        </form>
      )}

      {/* Daily Usage & Alert Threshold Settings */}
      <section className="ncare-card space-y-2.5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[12.5px] font-extrabold text-[#14532D]">
              {te ? 'రోజువారీ దాణా వాడకం' : 'Daily Feed Usage'}
            </p>
            <p className="text-[10.5px] font-semibold text-[#4B5C50]">
              {te ? 'రోజులు లెక్కించడానికి' : 'Used to estimate days left'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings(
                  Math.max(0.5, Number((summary.dailyUseKg - 1).toFixed(1))),
                  summary.lowStockAlertDays
                )
              }
              aria-label="Decrease daily usage"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[56px] text-center text-[13.5px] font-extrabold text-[#14532D] tabular-nums">
              {summary.dailyUseKg} kg
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings(
                  Number((summary.dailyUseKg + 1).toFixed(1)),
                  summary.lowStockAlertDays
                )
              }
              aria-label="Increase daily usage"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F2E9D2] pt-2.5">
          <p className="text-[11.5px] font-bold text-[#4B5C50]">
            {te ? 'లో-స్టాక్ అలర్ట్:' : 'Alert when under:'}
          </p>
          <div className="flex gap-1.5">
            {[3, 5, 7].map((d) => {
              const active = summary.lowStockAlertDays === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateSettings(summary.dailyUseKg, d)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    active
                      ? 'bg-[#FF7A00] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                  }`}
                >
                  {d} {te ? 'రో.' : 'days'}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* WhatsApp Feed Restock Order Button */}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(waOrderText)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-3 text-[12.5px] font-extrabold text-white shadow-xs"
      >
        <MessageCircle className="h-4 w-4" />
        <span>
          {te ? 'WhatsApp లో దాణా ఆర్డర్ పంపండి' : 'Order Feed on WhatsApp'}
        </span>
      </a>

      {/* Recent Stock Logs */}
      {logs.length > 0 && (
        <section className="ncare-card divide-y divide-[#F2E9D2] px-3.5 py-1">
          <p className="py-2 text-[11.5px] font-extrabold text-[#14532D]">
            {te ? 'ఇటీవలి స్టాక్ రికార్డులు' : 'Recent Stock History'}
          </p>
          {logs.map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold text-[#1A1F1C]">
                  {log.note || (log.type === 'add' ? (te ? 'జతచేసినది' : 'Added') : te ? 'వాడకం' : 'Used')}
                </p>
                <p className="text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                  {formatShortDate(log.date, language)}
                </p>
              </div>
              <span
                className={`shrink-0 text-[13px] font-extrabold tabular-nums ${
                  log.type === 'add' ? 'text-[#15803D]' : 'text-[#C2410C]'
                }`}
              >
                {log.type === 'add' ? '+' : '-'}{log.kg} kg
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

// Re-export today helper reference to silence unused checks if refactored later
export { getTodayISO };
