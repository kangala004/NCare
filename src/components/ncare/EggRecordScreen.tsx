import { useEffect, useState } from 'react';
import { Check, Mic, Plus } from 'lucide-react';
import type { Language } from '../../types';
import { addDaysISO, getTodayISO } from '../../utils/storage';

interface EggRecordScreenProps {
  eggRecords: Record<string, number>;
  eggPriceEach: number;
  language: Language;
  onSaveEggs: (dateISO: string, count: number) => void;
  onOpenVoice?: () => void;
}

export function EggRecordScreen({
  eggRecords,
  eggPriceEach,
  language,
  onSaveEggs,
  onOpenVoice,
}: EggRecordScreenProps) {
  const te = language === 'te';
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [inputValue, setInputValue] = useState(String(eggRecords[today] ?? 0));
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setInputValue(String(eggRecords[selectedDate] ?? 0));
  }, [eggRecords, selectedDate]);

  const monthPrefix = today.slice(0, 7);
  const [year, month] = today.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayWeekday = new Date(year, month - 1, 1).getDay();

  const monthlyEntries = Object.entries(eggRecords).filter(([d]) =>
    d.startsWith(monthPrefix)
  );
  const monthlyTotal = monthlyEntries.reduce((sum, [, val]) => sum + val, 0);
  const daysLogged = monthlyEntries.filter(([, val]) => val > 0).length;
  const avgPerDay = daysLogged > 0 ? Math.round(monthlyTotal / daysLogged) : 0;

  // Last 7 days bar chart data
  const dayNamesTe = ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'];
  const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysISO(today, -(6 - i));
    const dObj = new Date(`${iso}T00:00:00`);
    const dayIdx = dObj.getDay();
    return {
      iso,
      label: te ? dayNamesTe[dayIdx] : dayNamesEn[dayIdx],
      count: eggRecords[iso] ?? 0,
    };
  });
  const maxBar = Math.max(20, ...last7.map((d) => d.count));

  const handleSelectDate = (dateISO: string) => {
    setSelectedDate(dateISO);
    setInputValue(String(eggRecords[dateISO] ?? 0));
    setSavedFlag(false);
  };

  const handleSave = () => {
    const count = Math.max(0, Number(inputValue) || 0);
    onSaveEggs(selectedDate, count);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const adjust = (delta: number) => {
    setInputValue(String(Math.max(0, (Number(inputValue) || 0) + delta)));
    setSavedFlag(false);
  };

  const weekLabels = te ? dayNamesTe : dayNamesEn;
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
          {te ? 'గుడ్ల రికార్డు' : 'Egg Record'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te ? 'Eggs · ప్రతి రోజు గుడ్ల లెక్క' : 'Daily egg log & 7-day trend'}
        </p>
      </div>

      {/* Dark Green Card on Top with Yellow-Green 7-Day Bar Chart */}
      <section className="rounded-[22px] bg-[#14532D] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FFE082]">
              <span aria-hidden="true" className="text-sm">🥚</span>
              <span>{te ? 'ఈ నెల మొత్తం' : 'This Month Total'}</span>
            </p>
            <p className="mt-1 text-[34px] font-extrabold leading-none tabular-nums">
              {monthlyTotal.toLocaleString('en-IN')}{' '}
              <span className="text-lg font-bold">{te ? 'గుడ్లు' : 'eggs'}</span>
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="text-white/80">
              {te ? `సగటు: ${avgPerDay} / రోజు` : `Avg: ${avgPerDay} / day`}
            </p>
            <p className="mt-0.5 font-bold text-[#FFE082] tabular-nums">
              ₹{(monthlyTotal * eggPriceEach).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* 7-Day Yellow-Green Bar Chart */}
        <div className="mt-5 grid grid-cols-7 items-end gap-2 pt-2">
          {last7.map((d, idx) => {
            const pct = Math.max(12, Math.round((d.count / maxBar) * 100));
            const isYellow = idx % 2 === 1;
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-bold text-[#FFE082] tabular-nums">
                  {d.count}
                </span>
                <div className="flex h-24 w-full items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-lg transition-all ${
                      isYellow ? 'bg-[#FACC15]' : 'bg-[#4ADE80]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-white/90">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent 3-Day Egg Comparison Rows matching reference Phone 6 */}
      <section className="ncare-card divide-y divide-[#F2E9D2] px-4 py-1">
        {[
          { iso: today, labelTe: 'ఈరోజు', labelEn: 'Today', prevIso: addDaysISO(today, -1) },
          { iso: addDaysISO(today, -1), labelTe: 'నిన్న', labelEn: 'Yesterday', prevIso: addDaysISO(today, -2) },
          { iso: addDaysISO(today, -2), labelTe: 'మొన్న', labelEn: 'Day before', prevIso: addDaysISO(today, -3) },
        ].map((row) => {
          const val = eggRecords[row.iso] ?? 0;
          const prev = eggRecords[row.prevIso] ?? val;
          const diff = val - prev;
          const isPositive = diff >= 0;
          return (
            <button
              key={row.iso}
              type="button"
              onClick={() => handleSelectDate(row.iso)}
              className="flex w-full items-center justify-between gap-2 py-3 text-left"
            >
              <span className="text-sm font-bold text-[#1A1F1C]">
                {te ? row.labelTe : row.labelEn}
              </span>
              <span className="text-sm font-extrabold text-[#14532D] tabular-nums">
                {val} {te ? 'గుడ్లు' : 'Eggs'}
              </span>
              <span
                className={`min-w-[44px] rounded-full px-2.5 py-0.5 text-center text-xs font-extrabold tabular-nums text-white ${
                  isPositive ? 'bg-[#22C55E]' : 'bg-[#FF7A00]'
                }`}
              >
                {diff > 0 ? `+${diff}` : diff}
              </span>
            </button>
          );
        })}
      </section>

      {/* Today Input Card */}
      <section className="ncare-card p-4">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="egg-today-input" className="block text-sm font-bold text-[#14532D]">
            {selectedDate === today
              ? te ? 'ఈ రోజు గుడ్లు ఎన్ని?' : "Today's Eggs?"
              : `${selectedDate} — ${te ? 'గుడ్లు' : 'Eggs'}`}
          </label>
          {onOpenVoice && (
            <button
              type="button"
              onClick={onOpenVoice}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#FF7A00] px-2.5 text-[11px] font-extrabold text-white shadow-xs"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{te ? 'వాయిస్ ఎంట్రీ' : 'Voice'}</span>
            </button>
          )}
        </div>

        <input
          id="egg-today-input"
          type="number"
          min={0}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setSavedFlag(false);
          }}
          className="mt-2 min-h-[62px] w-full rounded-2xl border-2 border-[#FF7A00] bg-[#FFFDF7] text-center text-4xl font-extrabold text-[#14532D] tabular-nums"
        />

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {[1, 5, 10].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => adjust(d)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#FFF3E0] text-sm font-bold text-[#FF7A00]"
            >
              <Plus className="h-4 w-4" />
              <span>{d}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="mt-3 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#FF7A00] text-base font-bold text-white shadow-sm"
        >
          {savedFlag ? (
            <>
              <Check className="h-5 w-5" />
              <span>{te ? 'సేవ్ అయింది!' : 'Saved!'}</span>
            </>
          ) : (
            <span>{te ? '+ గుడ్లు జోడించండి' : '+ Save Eggs'}</span>
          )}
        </button>
      </section>

      {/* Monthly Calendar */}
      <section className="ncare-card p-3.5">
        <h2 className="mb-2 text-sm font-bold text-[#14532D]">
          {te ? 'ఈ నెల క్యాలెండర్' : 'Monthly Calendar'} ({monthPrefix})
        </h2>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#4B5C50]">
          {weekLabels.map((w, i) => (
            <div key={i} className="py-1">{w}</div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {calendarCells.map((day, idx) => {
            if (day === null) return <div key={`e-${idx}`} />;
            const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
            const count = eggRecords[iso];
            const isSelected = iso === selectedDate;
            const isToday = iso === today;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => handleSelectDate(iso)}
                className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border text-center ${
                  isSelected
                    ? 'border-[#14532D] bg-[#14532D] text-white'
                    : isToday
                      ? 'border-[#FF7A00] bg-[#FFF3E0] text-[#1A1F1C]'
                      : count
                        ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]'
                        : 'border-[#EFE7CE] bg-[#FFFDF7] text-[#4B5C50]'
                }`}
              >
                <span className="text-[10px] font-bold tabular-nums">{day}</span>
                {count !== undefined && count > 0 && (
                  <span className={`text-[11px] font-extrabold tabular-nums ${isSelected ? 'text-[#FFE082]' : 'text-[#14532D]'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
