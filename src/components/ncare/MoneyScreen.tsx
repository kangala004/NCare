import { FormEvent, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, MessageCircle, Trash2 } from 'lucide-react';
import type { Language, MoneyEntry, NCareStore, UdharRecord } from '../../types';
import { buildWhatsAppFarmReport } from '../../utils/farmReport';
import { formatShortDate, getTodayISO } from '../../utils/storage';
import { UdharTrackerPanel } from './UdharTrackerPanel';

interface MoneyScreenProps {
  store: NCareStore;
  entries: MoneyEntry[];
  udharRecords: UdharRecord[];
  language: Language;
  onAddEntry: (entry: MoneyEntry) => void;
  onDeleteEntry: (id: string) => void;
  onAddUdhar: (record: UdharRecord) => void;
  onCollectUdhar: (id: string, amount: number, addToIncome: boolean) => void;
  onDeleteUdhar: (id: string) => void;
}

const CATEGORIES: Record<MoneyEntry['category'], { te: string; en: string }> = {
  'egg-sale': { te: '🥚 గుడ్లు అమ్మకం', en: '🥚 Egg Sale' },
  'bird-sale': { te: '🐓 కోడి అమ్మకం', en: '🐓 Chicken Sale' },
  feed: { te: '🌾 మేత కొనుగోలు', en: '🌾 Feed Purchase' },
  vaccine: { te: '💊 మందులు / టీకా', en: '💊 Medicines' },
  other: { te: '📋 ఇతర', en: '📋 Other' },
};

export function MoneyScreen({
  store,
  entries,
  udharRecords,
  language,
  onAddEntry,
  onDeleteEntry,
  onAddUdhar,
  onCollectUdhar,
  onDeleteUdhar,
}: MoneyScreenProps) {
  const te = language === 'te';
  const monthPrefix = getTodayISO().slice(0, 7);

  const [activeTab, setActiveTab] = useState<'ledger' | 'udhar'>('ledger');
  const [formOpen, setFormOpen] = useState<'none' | 'income' | 'expense'>('none');
  const [category, setCategory] = useState<MoneyEntry['category']>('egg-sale');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayISO());

  const pendingUdharTotal = udharRecords.reduce(
    (sum, u) => sum + Math.max(0, u.totalAmount - u.paidAmount),
    0
  );

  const monthEntries = entries.filter((e) => e.date.startsWith(monthPrefix));
  const income = monthEntries
    .filter((e) => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const expense = monthEntries
    .filter((e) => e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const profit = income - expense;

  const totalFlow = Math.max(1, income + expense);
  const incomePct = Math.round((income / totalFlow) * 100);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const incomeDash = (income / totalFlow) * circumference;

  const openForm = (type: 'income' | 'expense') => {
    setFormOpen(formOpen === type ? 'none' : type);
    setCategory(type === 'income' ? 'egg-sale' : 'feed');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formOpen === 'none') return;
    const num = Math.max(1, Number(amount) || 0);
    if (!num) return;

    onAddEntry({
      id: `m-${Date.now()}`,
      date: date || getTodayISO(),
      type: formOpen,
      category,
      amount: num,
      note: note.trim(),
    });
    setAmount('');
    setNote('');
    setFormOpen('none');
  };

  const exportCsv = () => {
    const header = ['Date', 'Type', 'Category', 'Amount_INR', 'Note'];
    const rows = entries.map((item) => [
      item.date,
      item.type,
      item.category,
      item.amount,
      `"${item.note.replace(/"/g, '""')}"`,
    ]);
    const csv = `\uFEFF${[header.join(','), ...rows.map((r) => r.join(','))].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sv-farms-money-${getTodayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const whatsappReportUrl = `https://wa.me/?text=${encodeURIComponent(
    buildWhatsAppFarmReport(store, te)
  )}`;

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-[18px] font-bold leading-tight text-[#14532D]">
            {te ? 'డబ్బు & లాభనష్టాలు' : 'Income & Expense'}
          </h1>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {te ? 'Money · ఈ నెల లెక్క' : 'Monthly summary'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={whatsappReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FF7A00] px-2.5 text-[11px] font-extrabold text-white shadow-xs"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{te ? 'షేర్' : 'Share'}</span>
          </a>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAE0C8] bg-white px-2.5 text-[11px] font-bold text-[#14532D]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Money Ledger / Udhar Credit Tab Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`min-h-[38px] rounded-xl text-[12.5px] font-extrabold transition-colors ${
            activeTab === 'ledger'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'లెక్కలు (లాభనష్టాలు)' : 'Income & Expense'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('udhar')}
          className={`min-h-[38px] rounded-xl text-[12.5px] font-extrabold transition-colors ${
            activeTab === 'udhar'
              ? 'bg-[#FF7A00] text-white shadow-xs'
              : 'text-[#9A3412]'
          }`}
        >
          {te ? 'ఉధార్ / బాకీ' : 'Udhar / Due'}
          {pendingUdharTotal > 0 && (
            <span
              className={`ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                activeTab === 'udhar'
                  ? 'bg-white/25 text-white'
                  : 'bg-[#FFEDD5] text-[#C2410C]'
              }`}
            >
              ₹{pendingUdharTotal.toLocaleString('en-IN')}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'udhar' ? (
        <UdharTrackerPanel
          records={udharRecords}
          farmerName={store.farmerProfile?.name}
          language={language}
          onAddUdhar={onAddUdhar}
          onCollectPayment={onCollectUdhar}
          onDeleteUdhar={onDeleteUdhar}
        />
      ) : (
        <>
      {/* Green-Orange Donut Chart Card matching reference Phone 8 */}
      <section className="ncare-card p-4">
        <div className="flex items-center gap-4">
          <div className="relative h-32 w-32 shrink-0">
            <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
              {/* Expense base (Orange) */}
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#FF7A00"
                strokeWidth="22"
              />
              {/* Income overlay (Dark Green) */}
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#14532D"
                strokeWidth="22"
                strokeDasharray={`${incomeDash} ${circumference}`}
                strokeLinecap="butt"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-bold text-[#4B5C50]">
                {profit >= 0 ? (te ? 'లాభం' : 'Profit') : te ? 'నష్టం' : 'Loss'}
              </span>
              <span className="text-sm font-extrabold text-[#14532D] tabular-nums">
                {incomePct}%
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-bold text-[#1A1F1C]">
                <span className="h-3 w-3 rounded-full bg-[#14532D]" />
                {te ? 'ఆదాయం' : 'Income'}
              </span>
              <span className="font-extrabold text-[#14532D] tabular-nums">
                ₹{income.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-bold text-[#1A1F1C]">
                <span className="h-3 w-3 rounded-full bg-[#FF7A00]" />
                {te ? 'ఖర్చు' : 'Expense'}
              </span>
              <span className="font-extrabold text-[#C2410C] tabular-nums">
                ₹{expense.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="border-t border-[#F2E9D2] pt-2 flex items-center justify-between gap-2">
              <span className="font-bold text-[#4B5C50]">
                {profit >= 0 ? (te ? 'నికర లాభం' : 'Net') : te ? 'నికర నష్టం' : 'Loss'}
              </span>
              <span
                className={`text-base font-extrabold tabular-nums ${
                  profit >= 0 ? 'text-[#14532D]' : 'text-[#C62828]'
                }`}
              >
                ₹{Math.abs(profit).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* + Income / - Expense Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openForm('income')}
            className="min-h-[48px] rounded-2xl bg-[#DCFCE7] px-3 text-sm font-bold text-[#14532D]"
          >
            {te ? '+ ఆదాయం జోడించండి' : '+ Add Income'}
          </button>
          <button
            type="button"
            onClick={() => openForm('expense')}
            className="min-h-[48px] rounded-2xl bg-[#FFEDD5] px-3 text-sm font-bold text-[#C2410C]"
          >
            {te ? '- ఖర్చు జోడించండి' : '- Add Expense'}
          </button>
        </div>
      </section>

      {formOpen !== 'none' && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-3 p-4">
          <h2 className="text-base font-bold text-[#14532D]">
            {formOpen === 'income'
              ? te ? 'కొత్త ఆదాయం' : 'New Income'
              : te ? 'కొత్త ఖర్చు' : 'New Expense'}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="₹"
              className="min-h-[48px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-lg font-bold tabular-nums"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MoneyEntry['category'])}
              className="min-h-[48px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-sm font-bold"
            >
              {Object.entries(CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {te ? v.te : v.en}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[46px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-bold tabular-nums"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={te ? 'గమనిక' : 'Note'}
              className="min-h-[46px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className={`min-h-[50px] w-full rounded-2xl text-base font-bold text-white ${
              formOpen === 'income' ? 'bg-[#14532D]' : 'bg-[#FF7A00]'
            }`}
          >
            {te ? 'సేవ్ చేయి' : 'Save'}
          </button>
        </form>
      )}

      {/* Transactions List matching Phone 8 */}
      <section className="ncare-card divide-y divide-[#F2E9D2] px-4 py-1">
        {sorted.map((item) => {
          const isInc = item.type === 'income';
          return (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isInc ? 'bg-[#DCFCE7] text-[#14532D]' : 'bg-[#FFEDD5] text-[#C62828]'
                  }`}
                >
                  {isInc ? (
                    <ArrowUpRight className="h-5 w-5" />
                  ) : (
                    <ArrowDownLeft className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-[#1A1F1C]">
                    {CATEGORIES[item.category][te ? 'te' : 'en']}
                  </p>
                  <p className="text-[11px] text-[#4B5C50] tabular-nums">
                    {formatShortDate(item.date, language)}
                    {item.note ? ` · ${item.note}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[15px] font-extrabold tabular-nums ${
                    isInc ? 'text-[#15803D]' : 'text-[#C62828]'
                  }`}
                >
                  {isInc ? '+' : '-'}₹{item.amount.toLocaleString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(item.id)}
                  aria-label="Delete"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5C50]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </section>
        </>
      )}
    </div>
  );
}
