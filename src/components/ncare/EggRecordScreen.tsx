import { useEffect, useState } from 'react';
import { Check, MessageCircle, Mic, Minus, Plus } from 'lucide-react';
import { EGG_TYPES, splitEggTotal } from '../../data/ncareData';
import type {
  EggBookingRecord,
  EggBreakdown,
  EggTypeKey,
  FarmerProfile,
  IncubatorRecord,
  Language,
} from '../../types';
import { addDaysISO, getTodayISO } from '../../utils/storage';
import { EggsWhatsAppBooking } from './EggsWhatsAppBooking';
import { IncubatorSection } from './IncubatorSection';

interface EggRecordScreenProps {
  eggRecords: Record<string, number>;
  eggBreakdowns: Record<string, EggBreakdown>;
  incubatorRecords: IncubatorRecord[];
  eggPriceEach: number;
  language: Language;
  farmerProfile?: FarmerProfile;
  eggBookings?: EggBookingRecord[];
  bookingWhatsAppNumber?: string;
  onSaveEggBreakdown: (dateISO: string, breakdown: EggBreakdown) => void;
  onAddIncubator: (record: IncubatorRecord) => void;
  onUpdateIncubatorHatched: (id: string, hatchedCount: number) => void;
  onDeleteIncubator: (id: string) => void;
  onSaveEggBooking?: (booking: EggBookingRecord) => void;
  onDeleteEggBooking?: (id: string) => void;
  onChangeBookingWhatsApp?: (phone: string) => void;
  onOpenVoice?: () => void;
}

function getBreakdownForDate(
  dateISO: string,
  eggRecords: Record<string, number>,
  eggBreakdowns: Record<string, EggBreakdown>
): EggBreakdown {
  if (eggBreakdowns[dateISO]) {
    return eggBreakdowns[dateISO];
  }
  const total = eggRecords[dateISO] ?? 0;
  if (total <= 0) return { naatu: 0, kadaknath: 0, other: 0 };
  return splitEggTotal(total);
}

export function EggRecordScreen({
  eggRecords,
  eggBreakdowns,
  incubatorRecords,
  eggPriceEach,
  language,
  farmerProfile,
  eggBookings = [],
  bookingWhatsAppNumber = '9848012345',
  onSaveEggBreakdown,
  onAddIncubator,
  onUpdateIncubatorHatched,
  onDeleteIncubator,
  onSaveEggBooking,
  onDeleteEggBooking,
  onChangeBookingWhatsApp,
  onOpenVoice,
}: EggRecordScreenProps) {
  const te = language === 'te';
  const today = getTodayISO();
  const [activeTab, setActiveTab] = useState<'records' | 'booking'>('records');
  const [selectedDate, setSelectedDate] = useState(today);
  const [activeType, setActiveType] = useState<EggTypeKey>('naatu');
  const [draft, setDraft] = useState<EggBreakdown>(() =>
    getBreakdownForDate(today, eggRecords, eggBreakdowns)
  );
  const [savedFlag, setSavedFlag] = useState(false);

  // Sync draft when user picks another date or when Voice Entry updates the date externally
  useEffect(() => {
    setDraft(getBreakdownForDate(selectedDate, eggRecords, eggBreakdowns));
  }, [selectedDate, eggRecords, eggBreakdowns]);

  const monthPrefix = today.slice(0, 7);
  const [year, month] = today.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayWeekday = new Date(year, month - 1, 1).getDay();

  const monthlyDates = Object.keys(eggRecords).filter((d) => d.startsWith(monthPrefix));
  const monthlyTotals = monthlyDates.reduce(
    (acc, iso) => {
      const b = getBreakdownForDate(iso, eggRecords, eggBreakdowns);
      acc.naatu += b.naatu;
      acc.kadaknath += b.kadaknath;
      acc.other += b.other;
      acc.total += b.naatu + b.kadaknath + b.other;
      if (b.naatu + b.kadaknath + b.other > 0) acc.days += 1;
      return acc;
    },
    { naatu: 0, kadaknath: 0, other: 0, total: 0, days: 0 }
  );
  const avgPerDay =
    monthlyTotals.days > 0 ? Math.round(monthlyTotals.total / monthlyTotals.days) : 0;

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

  const draftTotal = draft.naatu + draft.kadaknath + draft.other;
  const activeMeta = EGG_TYPES.find((t) => t.key === activeType) || EGG_TYPES[0];

  const handleSelectDate = (dateISO: string) => {
    setSelectedDate(dateISO);
    setDraft(getBreakdownForDate(dateISO, eggRecords, eggBreakdowns));
    setSavedFlag(false);
  };

  const adjustType = (key: EggTypeKey, delta: number) => {
    setDraft((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] || 0) + delta),
    }));
    setSavedFlag(false);
  };

  const setTypeCount = (key: EggTypeKey, val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setDraft((prev) => ({ ...prev, [key]: num }));
    setSavedFlag(false);
  };

  const handleSave = () => {
    onSaveEggBreakdown(selectedDate, draft);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleQuickAddAndSave = (delta: number) => {
    const next: EggBreakdown = {
      ...draft,
      [activeType]: Math.max(0, (draft[activeType] || 0) + delta),
    };
    setDraft(next);
    onSaveEggBreakdown(selectedDate, next);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1400);
  };

  const weekLabels = te ? dayNamesTe : dayNamesEn;
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const safeMonthDenom = Math.max(1, monthlyTotals.total);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
          {te ? '🥚 గుడ్ల రికార్డు & బుకింగ్' : '🥚 Eggs & Booking'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'నాటు కోడి గుడ్లు, పిల్లలు, కోడిపుంజు, కోడిపెట్ట WhatsApp బుకింగ్'
            : 'Egg records & WhatsApp booking for eggs, chicks, rooster & hen'}
        </p>
      </div>

      {/* 2-Tab Switcher: Egg Records vs WhatsApp Booking */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('records')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
            activeTab === 'records'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          <span>🥚</span>
          <span>{te ? 'గుడ్ల రికార్డు' : 'Egg Records'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('booking')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
            activeTab === 'booking'
              ? 'bg-[#FF7A00] text-white shadow-xs'
              : 'text-[#14532D]'
          }`}
        >
          <MessageCircle className="h-4 w-4" />
          <span>{te ? 'WhatsApp బుకింగ్' : 'WA Booking'}</span>
        </button>
      </div>

      {activeTab === 'booking' ? (
        <EggsWhatsAppBooking
          language={language}
          defaultEggPrice={eggPriceEach}
          farmerProfile={farmerProfile}
          sellerWhatsAppNumber={bookingWhatsAppNumber}
          bookings={eggBookings}
          onChangeSellerPhone={(phone) => onChangeBookingWhatsApp?.(phone)}
          onSaveBooking={(bk) => onSaveEggBooking?.(bk)}
          onDeleteBooking={(id) => onDeleteEggBooking?.(id)}
        />
      ) : (
        <>
          {/* Quick WhatsApp Booking Banner */}
          <button
            type="button"
            onClick={() => setActiveTab('booking')}
            className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#FF7A00]/40 bg-[#FFF8E1] px-3.5 py-2.5 text-left shadow-xs active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold text-[#14532D]">
                💬 {te ? 'గుడ్లు · పిల్లలు · కోడిపుంజు · కోడిపెట్ట' : 'Eggs · Chicks · Rooster · Hen'}
              </p>
              <p className="text-[10.5px] font-semibold text-[#6B7280]">
                {te ? 'నేరుగా WhatsApp లో బుకింగ్ చేయండి' : 'Open WhatsApp Booking page'}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#FF7A00] px-3 py-1.5 text-[11px] font-extrabold text-white">
              {te ? 'బుక్ చేయండి' : 'Book'}
            </span>
          </button>

      {/* Dark Green Card on Top with Monthly Totals + 3-Type Split + 7-Day Bar Chart */}
      <section className="rounded-[22px] bg-[#14532D] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FFE082]">
              <span aria-hidden="true" className="text-sm">🥚</span>
              <span>{te ? 'ఈ నెల మొత్తం' : 'This Month Total'}</span>
            </p>
            <p className="mt-1 text-[34px] font-extrabold leading-none tabular-nums">
              {monthlyTotals.total.toLocaleString('en-IN')}{' '}
              <span className="text-lg font-bold">{te ? 'గుడ్లు' : 'eggs'}</span>
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="text-white/80">
              {te ? `సగటు: ${avgPerDay} / రోజు` : `Avg: ${avgPerDay} / day`}
            </p>
            <p className="mt-0.5 font-bold text-[#FFE082] tabular-nums">
              ₹{(monthlyTotals.total * eggPriceEach).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* 3-Type Monthly Summary Pills */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white/12 px-2 py-2 text-center">
            <p className="truncate text-[10px] font-bold text-[#BBF7D0]">
              🥚 {te ? 'నాటు' : 'Naatu'}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
              {monthlyTotals.naatu}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 px-2 py-2 text-center">
            <p className="truncate text-[10px] font-bold text-[#FED7AA]">
              🖤 {te ? 'కడక్‌నాథ్' : 'Kadaknath'}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
              {monthlyTotals.kadaknath}
            </p>
          </div>
          <div className="rounded-xl bg-white/12 px-2 py-2 text-center">
            <p className="truncate text-[10px] font-bold text-[#FEF08A]">
              🪺 {te ? 'ఇతరులు' : 'Other'}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
              {monthlyTotals.other}
            </p>
          </div>
        </div>

        {/* Stacked 3-Type Proportion Bar */}
        <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full bg-[#4ADE80]"
            style={{ width: `${Math.round((monthlyTotals.naatu / safeMonthDenom) * 100)}%` }}
          />
          <div
            className="h-full bg-[#FF7A00]"
            style={{ width: `${Math.round((monthlyTotals.kadaknath / safeMonthDenom) * 100)}%` }}
          />
          <div
            className="h-full bg-[#FACC15]"
            style={{ width: `${Math.round((monthlyTotals.other / safeMonthDenom) * 100)}%` }}
          />
        </div>

        {/* 7-Day Yellow-Green Bar Chart */}
        <div className="mt-4 grid grid-cols-7 items-end gap-2 pt-1">
          {last7.map((d, idx) => {
            const pct = Math.max(12, Math.round((d.count / maxBar) * 100));
            const isYellow = idx % 2 === 1;
            return (
              <div key={d.iso} className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-bold text-[#FFE082] tabular-nums">
                  {d.count}
                </span>
                <div className="flex h-20 w-full items-end justify-center">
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

      {/* 3-Type Egg Entry Card with Add Options */}
      <section className="ncare-card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-extrabold text-[#14532D]">
              {selectedDate === today
                ? te ? 'ఈ రోజు గుడ్లు నమోదు' : "Today's Egg Entry"
                : `${selectedDate} — ${te ? 'గుడ్లు' : 'Eggs'}`}
            </p>
            <p className="text-[11px] font-bold text-[#4B5C50]">
              {te ? `మొత్తం: ${draftTotal} గుడ్లు` : `Total: ${draftTotal} eggs`}
            </p>
          </div>
          {onOpenVoice && (
            <button
              type="button"
              onClick={onOpenVoice}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FF7A00] px-2.5 text-[11px] font-extrabold text-white shadow-xs"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{te ? 'వాయిస్ ఎంట్రీ' : 'Voice'}</span>
            </button>
          )}
        </div>

        {/* 3 Tappable Egg Type Selector Cards */}
        <div className="grid grid-cols-3 gap-2">
          {EGG_TYPES.map((type) => {
            const active = activeType === type.key;
            const val = draft[type.key] || 0;
            return (
              <button
                key={type.key}
                type="button"
                onClick={() => setActiveType(type.key)}
                className={`flex flex-col items-center rounded-2xl border-2 p-2 text-center transition-all ${
                  active
                    ? 'border-[#14532D] bg-[#F0FDF4] shadow-xs'
                    : 'border-[#EAE0C8] bg-[#FFFDF7]'
                }`}
              >
                <img
                  src={type.image}
                  alt={type.en}
                  className="h-10 w-10 rounded-xl object-cover"
                />
                <p className="mt-1.5 text-[10.5px] font-extrabold leading-tight text-[#14532D]">
                  {te ? type.shortTe : type.en.split(' ')[0]}
                </p>
                <p className="mt-0.5 text-lg font-extrabold leading-none text-[#1A1F1C] tabular-nums">
                  {val}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected Type Detailed Input & Quick Add Controls */}
        <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#14532D]">
              {activeMeta.emoji} {te ? activeMeta.te : activeMeta.en}
            </span>
            <span className="text-[10.5px] font-bold text-[#FF7A00]">
              {te ? 'రకం ఎంచుకుని జోడించండి' : 'Select & Add'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustType(activeType, -1)}
              aria-label="Decrease egg count"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EAE0C8] bg-white text-[#14532D]"
            >
              <Minus className="h-5 w-5" />
            </button>

            <input
              id="egg-active-type-input"
              type="number"
              min={0}
              value={draft[activeType]}
              onChange={(e) => setTypeCount(activeType, e.target.value)}
              className="min-h-[52px] w-full rounded-xl border-2 border-[#FF7A00] bg-white text-center text-3xl font-extrabold text-[#14532D] tabular-nums"
            />

            <button
              type="button"
              onClick={() => adjustType(activeType, 1)}
              aria-label="Increase egg count"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EAE0C8] bg-white text-[#14532D]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {[1, 5, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleQuickAddAndSave(d)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-[#FFF3E0] text-xs font-extrabold text-[#C2410C] active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {d} {te ? 'జోడించు' : 'Add'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Save All 3 Types Button */}
        <button
          type="button"
          onClick={handleSave}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#FF7A00] text-sm font-extrabold text-white shadow-sm"
        >
          {savedFlag ? (
            <>
              <Check className="h-5 w-5" />
              <span>{te ? 'సేవ్ అయింది!' : 'Saved!'}</span>
            </>
          ) : (
            <span>
              {te
                ? `మొత్తం సేవ్ చేయండి (${draftTotal} గుడ్లు)`
                : `Save All (${draftTotal} eggs)`}
            </span>
          )}
        </button>
      </section>

      {/* Recent 3-Day Egg Comparison Rows with 3-Type Mini Breakdown */}
      <section className="ncare-card divide-y divide-[#F2E9D2] px-4 py-1">
        {[
          { iso: today, labelTe: 'ఈరోజు', labelEn: 'Today', prevIso: addDaysISO(today, -1) },
          {
            iso: addDaysISO(today, -1),
            labelTe: 'నిన్న',
            labelEn: 'Yesterday',
            prevIso: addDaysISO(today, -2),
          },
          {
            iso: addDaysISO(today, -2),
            labelTe: 'మొన్న',
            labelEn: 'Day before',
            prevIso: addDaysISO(today, -3),
          },
        ].map((row) => {
          const b = getBreakdownForDate(row.iso, eggRecords, eggBreakdowns);
          const val = b.naatu + b.kadaknath + b.other;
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
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A1F1C]">
                  {te ? row.labelTe : row.labelEn}
                </p>
                <div className="mt-0.5 flex flex-wrap gap-1 text-[10px] font-bold">
                  <span className="rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[#14532D] tabular-nums">
                    {te ? 'నాటు' : 'N'}: {b.naatu}
                  </span>
                  <span className="rounded-md bg-[#FFEDD5] px-1.5 py-0.5 text-[#9A3412] tabular-nums">
                    {te ? 'కడక్' : 'K'}: {b.kadaknath}
                  </span>
                  <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[#92400E] tabular-nums">
                    {te ? 'ఇతర' : 'O'}: {b.other}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-extrabold text-[#14532D] tabular-nums">
                  {val} {te ? 'గుడ్లు' : 'Eggs'}
                </span>
                <span
                  className={`min-w-[42px] rounded-full px-2 py-0.5 text-center text-xs font-extrabold tabular-nums text-white ${
                    isPositive ? 'bg-[#22C55E]' : 'bg-[#FF7A00]'
                  }`}
                >
                  {diff > 0 ? `+${diff}` : diff}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Monthly Calendar */}
      <section className="ncare-card p-3.5">
        <h2 className="mb-2 text-sm font-bold text-[#14532D]">
          {te ? 'ఈ నెల క్యాలెండర్' : 'Monthly Calendar'} ({monthPrefix})
        </h2>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#4B5C50]">
          {weekLabels.map((w, i) => (
            <div key={i} className="py-1">
              {w}
            </div>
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
                  <span
                    className={`text-[11px] font-extrabold tabular-nums ${
                      isSelected ? 'text-[#FFE082]' : 'text-[#14532D]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Incubator Section directly below Egg Records */}
      <IncubatorSection
        records={incubatorRecords}
        language={language}
        onAddRecord={onAddIncubator}
        onUpdateHatched={onUpdateIncubatorHatched}
        onDeleteRecord={onDeleteIncubator}
      />
        </>
      )}
    </div>
  );
}
