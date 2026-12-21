import { FormEvent, useState } from 'react';
import { Download, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { UI_COPY } from '../data/translations';
import type { FarmEntry, Language } from '../types';
import { addDaysISO, formatShortDate, getTodayISO } from '../utils/storage';

interface FarmTrackerScreenProps {
  language: Language;
  entries: FarmEntry[];
  onAddEntry: (entry: FarmEntry) => void;
  onDeleteEntry: (id: string) => void;
  onReplaceEntries: (entries: FarmEntry[]) => void;
}

export function FarmTrackerScreen({
  language,
  entries,
  onAddEntry,
  onDeleteEntry,
  onReplaceEntries,
}: FarmTrackerScreenProps) {
  const copy = UI_COPY[language].tracker;

  const [date, setDate] = useState(getTodayISO());
  const [eggs, setEggs] = useState('0');
  const [deaths, setDeaths] = useState('0');
  const [feedCost, setFeedCost] = useState('0');
  const [sales, setSales] = useState('0');
  const [note, setNote] = useState('');
  const [chartDays, setChartDays] = useState<7 | 14>(7);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const newEntry: FarmEntry = {
      id: `${Date.now()}`,
      date: date || getTodayISO(),
      eggs: Math.max(0, Number(eggs) || 0),
      deaths: Math.max(0, Number(deaths) || 0),
      feedCost: Math.max(0, Number(feedCost) || 0),
      sales: Math.max(0, Number(sales) || 0),
      note: note.trim(),
    };
    onAddEntry(newEntry);
    setEggs('0');
    setDeaths('0');
    setFeedCost('0');
    setSales('0');
    setNote('');
  };

  const handleLoadSample = () => {
    const today = getTodayISO();
    const sample: FarmEntry[] = [
      { id: 's-1', date: addDaysISO(today, -6), eggs: 22, deaths: 0, feedCost: 210, sales: 330, note: '' },
      { id: 's-2', date: addDaysISO(today, -5), eggs: 25, deaths: 0, feedCost: 210, sales: 375, note: '' },
      { id: 's-3', date: addDaysISO(today, -4), eggs: 24, deaths: 1, feedCost: 220, sales: 360, note: '' },
      { id: 's-4', date: addDaysISO(today, -3), eggs: 26, deaths: 0, feedCost: 210, sales: 790, note: language === 'te' ? '1 పుంజు అమ్మకం' : 'Sold 1 rooster' },
      { id: 's-5', date: addDaysISO(today, -2), eggs: 23, deaths: 0, feedCost: 215, sales: 345, note: '' },
      { id: 's-6', date: addDaysISO(today, -1), eggs: 28, deaths: 0, feedCost: 220, sales: 420, note: '' },
      { id: 's-7', date: today, eggs: 27, deaths: 0, feedCost: 210, sales: 405, note: '' },
    ];
    onReplaceEntries(sample);
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Eggs', 'Deaths', 'FeedCost_INR', 'Sales_INR', 'Profit_INR', 'Note'];
    const rows = sortedEntries.map((item) => [
      item.date,
      item.eggs,
      item.deaths,
      item.feedCost,
      item.sales,
      item.sales - item.feedCost,
      `"${item.note.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `naatu-kolla-tracker-${getTodayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sortedEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  const totalEggs = entries.reduce((sum, e) => sum + e.eggs, 0);
  const totalDeaths = entries.reduce((sum, e) => sum + e.deaths, 0);
  const totalCost = entries.reduce((sum, e) => sum + e.feedCost, 0);
  const totalSales = entries.reduce((sum, e) => sum + e.sales, 0);
  const netBalance = totalSales - totalCost;

  // Aggregate by date for the lightweight SVG profit/loss bar chart
  const byDate = new Map<string, { date: string; sales: number; cost: number }>();
  entries.forEach((e) => {
    const current = byDate.get(e.date) || { date: e.date, sales: 0, cost: 0 };
    current.sales += e.sales;
    current.cost += e.feedCost;
    byDate.set(e.date, current);
  });

  const chartSeries = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-chartDays);

  const maxVal = Math.max(
    100,
    ...chartSeries.flatMap((d) => [d.sales, d.cost])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1A2B20] sm:text-3xl">{copy.title}</h1>
          <p className="mt-1 text-sm text-[#4E6254] sm:text-base">{copy.subtitle}</p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4DDD1] bg-white px-3.5 py-2 text-xs font-bold text-[#1A2B20] hover:bg-[#F7F8F5] whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#1F6B43]" />
            <span>{copy.exportCsv}</span>
          </button>
        )}
      </div>

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E7DF] bg-white p-4">
          <p className="text-xs font-semibold text-[#4E6254]">{copy.totalEggs}</p>
          <p className="mt-1 text-2xl font-bold text-[#1A2B20] tabular-nums">
            {totalEggs.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DF] bg-white p-4">
          <p className="text-xs font-semibold text-[#4E6254]">{copy.totalDeaths}</p>
          <p className={`mt-1 text-2xl font-bold tabular-nums ${totalDeaths > 0 ? 'text-[#B91C1C]' : 'text-[#1A2B20]'}`}>
            {totalDeaths.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DF] bg-white p-4">
          <p className="text-xs font-semibold text-[#4E6254]">{copy.totalSales}</p>
          <p className="mt-1 text-2xl font-bold text-[#1F6B43] tabular-nums">
            ₹{totalSales.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DF] bg-white p-4">
          <p className="flex items-center gap-1 text-xs font-semibold text-[#4E6254]">
            {netBalance >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-[#1F6B43]" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-[#B91C1C]" />
            )}
            <span>{netBalance >= 0 ? copy.netProfit : copy.netLoss}</span>
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              netBalance >= 0 ? 'text-[#1F6B43]' : 'text-[#B91C1C]'
            }`}
          >
            ₹{Math.abs(netBalance).toLocaleString('en-IN')}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6 lg:col-span-5"
        >
          <h2 className="text-base font-bold text-[#1A2B20]">{copy.addEntry}</h2>

          <div>
            <label htmlFor="tracker-date" className="block text-sm font-bold text-[#1A2B20]">
              {copy.dateLabel}
            </label>
            <input
              id="tracker-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-base font-semibold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tracker-eggs" className="block text-sm font-bold text-[#1A2B20]">
                {copy.eggsLabel}
              </label>
              <input
                id="tracker-eggs"
                type="number"
                min={0}
                value={eggs}
                onChange={(e) => setEggs(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tracker-deaths" className="block text-sm font-bold text-[#1A2B20]">
                {copy.deathsLabel}
              </label>
              <input
                id="tracker-deaths"
                type="number"
                min={0}
                value={deaths}
                onChange={(e) => setDeaths(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tracker-cost" className="block text-sm font-bold text-[#1A2B20]">
                {copy.feedCostLabel}
              </label>
              <input
                id="tracker-cost"
                type="number"
                min={0}
                value={feedCost}
                onChange={(e) => setFeedCost(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tracker-sales" className="block text-sm font-bold text-[#1A2B20]">
                {copy.salesLabel}
              </label>
              <input
                id="tracker-sales"
                type="number"
                min={0}
                value={sales}
                onChange={(e) => setSales(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tracker-note" className="block text-sm font-bold text-[#1A2B20]">
              {copy.noteLabel}
            </label>
            <input
              id="tracker-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={copy.notePlaceholder}
              className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3 text-sm text-[#1A2B20] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F6B43] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#175333]"
          >
            <Plus className="h-5 w-5" />
            <span>{copy.saveBtn}</span>
          </button>
        </form>

        {/* Chart + History */}
        <div className="space-y-5 lg:col-span-7">
          {/* Lightweight SVG Chart */}
          <section className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1A2B20]">{copy.chartTitle}</h2>
                <div className="mt-1 flex items-center gap-4 text-xs font-semibold text-[#4E6254]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#1F6B43]" />
                    {copy.incomeLegend}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" />
                    {copy.costLegend}
                  </span>
                </div>
              </div>

              <div className="flex gap-1 rounded-lg bg-[#EEF2EC] p-1">
                {([7, 14] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setChartDays(d)}
                    className={`rounded-md px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                      chartDays === d
                        ? 'bg-white text-[#1A2B20] shadow-xs'
                        : 'text-[#4E6254] hover:text-[#1A2B20]'
                    }`}
                  >
                    {d === 7 ? copy.days7 : copy.days14}
                  </button>
                ))}
              </div>
            </div>

            {chartSeries.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4DDD1] bg-[#FAFBF9] p-8 text-center">
                <p className="text-sm text-[#4E6254]">{copy.emptyState}</p>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="mt-4 inline-flex min-h-[42px] items-center rounded-xl border border-[#1F6B43]/40 bg-white px-4 py-2 text-xs font-bold text-[#1F6B43] hover:bg-[#E6F2EC]"
                >
                  {copy.loadSample}
                </button>
              </div>
            ) : (
              <div className="mt-5">
                {activeIdx !== null && chartSeries[activeIdx] && (
                  <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-bold text-[#1A2B20] tabular-nums">
                    <span>{formatShortDate(chartSeries[activeIdx].date, language)}</span>
                    <span className="text-[#1F6B43]">
                      +₹{chartSeries[activeIdx].sales.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[#B45309]">
                      -₹{chartSeries[activeIdx].cost.toLocaleString('en-IN')}
                    </span>
                    <span
                      className={
                        chartSeries[activeIdx].sales - chartSeries[activeIdx].cost >= 0
                          ? 'text-[#1F6B43]'
                          : 'text-[#B91C1C]'
                      }
                    >
                      = ₹{(chartSeries[activeIdx].sales - chartSeries[activeIdx].cost).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}

                <svg
                  viewBox="0 0 420 190"
                  className="h-48 w-full overflow-visible"
                  role="img"
                  aria-label={copy.chartTitle}
                >
                  {[0, 0.5, 1].map((tick) => {
                    const y = 152 - tick * 124;
                    return (
                      <g key={tick}>
                        <line
                          x1="36"
                          y1={y}
                          x2="412"
                          y2={y}
                          stroke="#E2E7DF"
                          strokeWidth="1"
                        />
                        <text
                          x="30"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#4E6254"
                        >
                          {Math.round(maxVal * tick)}
                        </text>
                      </g>
                    );
                  })}

                  {chartSeries.map((day, idx) => {
                    const slotW = (412 - 42) / chartSeries.length;
                    const centerX = 42 + idx * slotW + slotW / 2;
                    const barW = Math.min(18, Math.max(8, slotW * 0.34));
                    const salesH = Math.max(2, (day.sales / maxVal) * 124);
                    const costH = Math.max(2, (day.cost / maxVal) * 124);
                    const label = day.date.slice(5); // MM-DD

                    return (
                      <g
                        key={day.date}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => setActiveIdx(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={centerX - barW - 1}
                          y={152 - salesH}
                          width={barW}
                          height={salesH}
                          rx="3"
                          fill="#1F6B43"
                          opacity={activeIdx === null || activeIdx === idx ? 1 : 0.45}
                        />
                        <rect
                          x={centerX + 1}
                          y={152 - costH}
                          width={barW}
                          height={costH}
                          rx="3"
                          fill="#D97706"
                          opacity={activeIdx === null || activeIdx === idx ? 1 : 0.45}
                        />
                        <text
                          x={centerX}
                          y="170"
                          textAnchor="middle"
                          fontSize="9.5"
                          fill="#4E6254"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </section>

          {/* Daily Records List */}
          {sortedEntries.length > 0 && (
            <section className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#1A2B20]">{copy.historyTitle}</h2>
                <button
                  type="button"
                  onClick={() => onReplaceEntries([])}
                  className="text-xs font-semibold text-[#B91C1C] hover:underline"
                >
                  {copy.clearAll}
                </button>
              </div>

              <ul className="mt-3 divide-y divide-[#EEF2EC]">
                {sortedEntries.map((item) => {
                  const profit = item.sales - item.feedCost;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1A2B20] tabular-nums">
                          {formatShortDate(item.date, language)}
                        </p>
                        <p className="text-xs text-[#4E6254] tabular-nums">
                          {copy.eggsLabel}: {item.eggs} · {copy.deathsLabel}: {item.deaths}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right tabular-nums">
                          <p
                            className={`text-sm font-bold ${
                              profit >= 0 ? 'text-[#1F6B43]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {profit >= 0 ? '+' : '-'}₹{Math.abs(profit).toLocaleString('en-IN')}
                          </p>
                          <p className="text-[11px] text-[#4E6254]">
                            ₹{item.sales} / -₹{item.feedCost}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(item.id)}
                          aria-label={copy.deleteEntry}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4E6254] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
