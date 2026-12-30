import { useEffect, useState } from 'react';
import { Bell, Check, MessageCircle, Mic, Minus, Plus } from 'lucide-react';
import { EGG_TYPES, splitEggTotal } from '../../data/ncareData';
import type {
  EggBookingRecord,
  EggBreakdown,
  EggTypeKey,
  FarmerProfile,
  IncubatorRecord,
  Language,
} from '../../types';
import { addDaysISO, getTodayISO, readStorage } from '../../utils/storage';
import { EggsWhatsAppBooking } from './EggsWhatsAppBooking';
import { IncubatorSection } from './IncubatorSection';
import { LIVE_MARKET_CACHE_KEY, type LiveMarketSnapshot } from './LiveMarketSheet';

interface EggRecordScreenProps {
  eggRecords: Record<string, number>;
  eggBreakdowns: Record<string, EggBreakdown>;
  incubatorRecords: IncubatorRecord[];
  eggPriceEach: number;
  layingHensCount?: number;
  language: Language;
  farmerProfile?: FarmerProfile;
  eggBookings?: EggBookingRecord[];
  bookingWhatsAppNumber?: string;
  onSaveEggBreakdown: (dateISO: string, breakdown: EggBreakdown) => void;
  onChangeLayingHens?: (count: number) => void;
  onAddIncubator: (record: IncubatorRecord) => void;
  onUpdateIncubatorHatched: (id: string, hatchedCount: number) => void;
  onDeleteIncubator: (id: string) => void;
  onCreateBatchFromHatch?: (record: IncubatorRecord) => void;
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

function formatDayMonth(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

export function EggRecordScreen({
  eggRecords,
  eggBreakdowns,
  incubatorRecords,
  eggPriceEach,
  layingHensCount = 0,
  language,
  farmerProfile,
  eggBookings = [],
  bookingWhatsAppNumber = '',
  onSaveEggBreakdown,
  onChangeLayingHens,
  onAddIncubator,
  onUpdateIncubatorHatched,
  onDeleteIncubator,
  onCreateBatchFromHatch,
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
  const [editingHens, setEditingHens] = useState(false);
  const [hensDraft, setHensDraft] = useState(layingHensCount > 0 ? String(layingHensCount) : '');

  useEffect(() => {
    setHensDraft(layingHensCount > 0 ? String(layingHensCount) : '');
  }, [layingHensCount]);

  // Sync draft when user picks another date or when Voice Entry updates the date externally
  useEffect(() => {
    setDraft(getBreakdownForDate(selectedDate, eggRecords, eggBreakdowns));
  }, [selectedDate, eggRecords, eggBreakdowns]);

  // Missing entry check: 2 consecutive days without entry (yesterday AND today),
  // only after the farmer has logged at least one egg entry (matches Alerts bell).
  const yesterday = addDaysISO(today, -1);
  const hasAnyEggHistory = Object.keys(eggRecords).length > 0;
  const missedTwoDays =
    hasAnyEggHistory && (eggRecords[today] ?? 0) <= 0 && (eggRecords[yesterday] ?? 0) <= 0;

  useEffect(() => {
    if (!missedTwoDays) return;
    const guardKey = `sv_egg_missed_notified_${today}`;
    try {
      if (window.sessionStorage.getItem(guardKey)) return;
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('KodiMitra', {
          body: te ? 'ఈరోజు గుడ్ల ఎంట్రీ చేయలేదు' : 'No egg entry logged today',
        });
        window.sessionStorage.setItem(guardKey, '1');
      }
    } catch {
      // ignore Notification/sessionStorage errors
    }
  }, [missedTwoDays, today, te]);

  // Current market egg rate (from live market cache if available, else settings eggPriceEach)
  const liveSnapshot = readStorage<LiveMarketSnapshot | null>(LIVE_MARKET_CACHE_KEY, null);
  const firstMarketRow = liveSnapshot?.markets?.[0];
  const hasLiveRate = Boolean(
    firstMarketRow && ((firstMarketRow.eggTray12 ?? 0) > 0 || (firstMarketRow.eggPer100 ?? 0) > 0)
  );
  const marketEggRate = hasLiveRate
    ? (firstMarketRow!.eggTray12 ?? 0) > 0
      ? Number((firstMarketRow!.eggTray12 / 12).toFixed(2))
      : Number((firstMarketRow!.eggPer100 / 100).toFixed(2))
    : eggPriceEach;
  const displayRate = Number.isInteger(marketEggRate)
    ? marketEggRate
    : marketEggRate.toFixed(1);

  const monthPrefix = today.slice(0, 7);
  const [year, month] = today.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayJs = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  // Convert to Monday-first offset: Mon=0..Sun=6
  const firstDayMondayOffset = firstDayJs === 0 ? 6 : firstDayJs - 1;

  // Monthly totals & daily average ONLY over days that have entries (> 0)
  const monthlyDates = Object.keys(eggRecords).filter((d) => d.startsWith(monthPrefix));
  const monthlyTotals = monthlyDates.reduce(
    (acc, iso) => {
      const b = getBreakdownForDate(iso, eggRecords, eggBreakdowns);
      const daySum = b.naatu + b.kadaknath + b.other;
      acc.naatu += b.naatu;
      acc.kadaknath += b.kadaknath;
      acc.other += b.other;
      acc.total += daySum;
      if (daySum > 0) acc.days += 1;
      return acc;
    },
    { naatu: 0, kadaknath: 0, other: 0, total: 0, days: 0 }
  );
  const avgPerDay =
    monthlyTotals.days > 0 ? Math.round(monthlyTotals.total / monthlyTotals.days) : 0;

  // Weekly bar chart starting on Monday of the current week with real dates
  const monToSunTe = ['సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని', 'ఆది'];
  const monToSunEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const todayJsDay = new Date(`${today}T00:00:00`).getDay();
  const offsetToMonday = todayJsDay === 0 ? -6 : 1 - todayJsDay;
  const mondayISO = addDaysISO(today, offsetToMonday);

  const weekBars = Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysISO(mondayISO, i);
    return {
      iso,
      dayLabel: te ? monToSunTe[i] : monToSunEn[i],
      dateLabel: formatDayMonth(iso),
      count: eggRecords[iso] ?? 0,
      isToday: iso === today,
    };
  });
  const maxBar = Math.max(10, ...weekBars.map((d) => d.count));

  const eggsToday = eggRecords[today] ?? 0;
  const hasHensSet = layingHensCount > 0;
  const layingRatePct = hasHensSet ? Math.round((eggsToday / layingHensCount) * 100) : null;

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

  const handleSaveHens = () => {
    const parsed = Math.max(0, Math.round(Number(hensDraft) || 0));
    onChangeLayingHens?.(parsed);
    setEditingHens(false);
  };

  const weekLabels = te ? monToSunTe : monToSunEn;
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayMondayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const safeMonthDenom = Math.max(1, monthlyTotals.total);
  const estimatedMonthlyIncome = Math.round(monthlyTotals.total * marketEggRate);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
          {te ? '🥚 గుడ్ల రికార్డు & బుకింగ్' : '🥚 Eggs & Booking'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'రోజువారీ గుడ్ల లెక్క & WhatsApp బుకింగ్'
            : 'Daily egg records & WhatsApp booking'}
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
          {/* 2-Consecutive-Day Missing Entry Reminder Banner */}
          {missedTwoDays && (
            <section className="flex items-center gap-2.5 rounded-2xl border-2 border-[#F97316] bg-[#FFF7ED] px-3.5 py-3 shadow-xs">
              <Bell className="h-5 w-5 shrink-0 text-[#EA580C]" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-[#9A3412]">
                  {te ? 'ఈరోజు గుడ్ల ఎంట్రీ చేయలేదు' : 'No egg entry logged today'}
                </p>
                <p className="text-[11px] font-semibold text-[#C2410C]">
                  {te
                    ? 'గత 2 రోజులుగా గుడ్ల లెక్క నమోదు కాలేదు.'
                    : 'No egg entry logged for 2 consecutive days.'}
                </p>
              </div>
            </section>
          )}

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

          {/* Dark Green Card on Top with Monthly Totals + Estimated Income + Monday-First Weekly Chart */}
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
                <p className="text-white/85 tabular-nums">
                  {te
                    ? `సగటు: ${avgPerDay}/రోజు (${monthlyTotals.days} రో.)`
                    : `Avg: ${avgPerDay}/day (${monthlyTotals.days}d)`}
                </p>
                <p className="mt-1 text-[10px] font-semibold text-white/80">
                  {te ? 'అంచనా ఆదాయం' : 'Estimated income'}
                </p>
                <p className="font-extrabold text-[#FFE082] tabular-nums">
                  ₹{estimatedMonthlyIncome.toLocaleString('en-IN')}{' '}
                  <span className="text-[10px] font-semibold text-white/75">
                    (@₹{displayRate})
                  </span>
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

            {/* Monday–Sunday Weekly Bar Chart with Real Dates */}
            <p className="mt-4 text-[10.5px] font-bold text-white/80">
              {te
                ? `ఈ వారం (${weekBars[0].dateLabel} – ${weekBars[6].dateLabel})`
                : `This Week (${weekBars[0].dateLabel} – ${weekBars[6].dateLabel})`}
            </p>
            <div className="mt-1.5 grid grid-cols-7 items-end gap-1.5">
              {weekBars.map((d) => {
                const pct = d.count > 0 ? Math.max(14, Math.round((d.count / maxBar) * 100)) : 8;
                return (
                  <div key={d.iso} className="flex flex-col items-center gap-0.5">
                    <span className="text-[10.5px] font-bold text-[#FFE082] tabular-nums">
                      {d.count}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center">
                      <div
                        className={`w-full max-w-[26px] rounded-t-lg transition-all ${
                          d.isToday
                            ? 'bg-[#FACC15]'
                            : d.count > 0
                              ? 'bg-[#4ADE80]'
                              : 'bg-white/20'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[9.5px] font-bold leading-tight text-white">
                      {d.dayLabel}
                    </span>
                    <span className="text-[8.5px] font-semibold leading-tight text-white/75 tabular-nums">
                      {d.dateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Optional Laying Hens Count & Laying Rate Card */}
          <section className="ncare-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#14532D]">
                  {te ? '🐔 గుడ్లు పెట్టే కోళ్లు (పెట్టలు)' : '🐔 Laying Hens Count'}
                </p>
                {hasHensSet ? (
                  <p className="mt-0.5 text-xs font-bold text-[#1A1F1C] tabular-nums">
                    {te ? 'గుడ్ల రేటు:' : 'Laying rate:'}{' '}
                    <span className="text-[#16A34A]">{layingRatePct}%</span>{' '}
                    <span className="text-[11px] font-semibold text-[#4B5C50]">
                      ({eggsToday} ÷ {layingHensCount})
                    </span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                    {te
                      ? 'గుడ్ల రేటు చూడటానికి పెట్టల సంఖ్య ఇవ్వండి'
                      : 'Set laying hens count to calculate laying rate'}
                  </p>
                )}
              </div>

              {!editingHens ? (
                <button
                  type="button"
                  onClick={() => setEditingHens(true)}
                  className="shrink-0 rounded-xl border border-[#14532D]/25 bg-[#F0FDF4] px-3 py-1.5 text-[11px] font-extrabold text-[#14532D]"
                >
                  {hasHensSet
                    ? te
                      ? `${layingHensCount} మార్చు`
                      : `Edit (${layingHensCount})`
                    : te
                      ? 'సెట్ చేయి'
                      : 'Set count'}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={hensDraft}
                    onChange={(e) => setHensDraft(e.target.value)}
                    placeholder="0"
                    className="min-h-[36px] w-16 rounded-xl border border-[#14532D] bg-white px-2 text-center text-sm font-extrabold text-[#14532D] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleSaveHens}
                    className="min-h-[36px] rounded-xl bg-[#14532D] px-2.5 text-xs font-extrabold text-white"
                  >
                    {te ? 'సేవ్' : 'Save'}
                  </button>
                </div>
              )}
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
                      {te ? row.labelTe : row.labelEn}{' '}
                      <span className="text-[11px] font-semibold text-[#4B5C50] tabular-nums">
                        ({formatDayMonth(row.iso)})
                      </span>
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

          {/* Monthly Calendar (Monday-first) */}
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
            onCreateBatchFromHatch={onCreateBatchFromHatch}
          />
        </>
      )}
    </div>
  );
}
