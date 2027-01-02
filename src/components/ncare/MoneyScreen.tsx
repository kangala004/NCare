import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type { Language, MoneyCategory, MoneyEntry, NCareStore, UdharRecord } from '../../types';
import { buildWhatsAppFarmReport, exportFarmExcelCsv } from '../../utils/farmReport';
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

const CATEGORIES: Record<MoneyCategory, { te: string; en: string; kind: 'income' | 'expense' | 'both' }> = {
  'egg-sale': { te: '🥚 గుడ్లు అమ్మకం', en: '🥚 Sale of Eggs', kind: 'income' },
  'bird-sale': { te: '🐓 కోళ్ల అమ్మకం', en: '🐓 Sale of Birds', kind: 'income' },
  'chick-purchase': { te: '🐥 కోడిపిల్లల కొనుగోలు', en: '🐥 Chick Purchase', kind: 'expense' },
  feed: { te: '🌾 మేత (దాణా)', en: '🌾 Feed', kind: 'expense' },
  medicine: { te: '💊 మందులు / టీకాలు', en: '💊 Medicine / Vaccine', kind: 'expense' },
  vaccine: { te: '💊 మందులు / టీకాలు', en: '💊 Medicine / Vaccine', kind: 'expense' },
  labour: { te: '👷 కూలీ ఖర్చు', en: '👷 Labour', kind: 'expense' },
  electricity: { te: '⚡ కరెంటు బిల్లు', en: '⚡ Electricity', kind: 'expense' },
  transport: { te: '🚚 రవాణా ఖర్చు', en: '🚚 Transport', kind: 'expense' },
  other: { te: '📋 ఇతర', en: '📋 Other', kind: 'both' },
};

const FORM_EXPENSE_CATS: MoneyCategory[] = [
  'chick-purchase',
  'feed',
  'medicine',
  'labour',
  'electricity',
  'transport',
  'other',
];
const FORM_INCOME_CATS: MoneyCategory[] = ['bird-sale', 'egg-sale', 'other'];

function formatMonthLabel(monthPrefix: string, te: boolean): string {
  const [yStr, mStr] = monthPrefix.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  const d = new Date(y, m, 1);
  return d.toLocaleDateString(te ? 'te-IN' : 'en-IN', { month: 'long', year: 'numeric' });
}

function shiftMonth(monthPrefix: string, delta: number): string {
  const [yStr, mStr] = monthPrefix.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  const d = new Date(y, m + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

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
  const currentMonth = getTodayISO().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [activeTab, setActiveTab] = useState<'ledger' | 'batch-pl' | 'udhar'>('ledger');
  const [formOpen, setFormOpen] = useState<'none' | 'income' | 'expense'>('none');
  const [category, setCategory] = useState<MoneyCategory>('egg-sale');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [showPrintModal, setShowPrintModal] = useState(false);

  const monthLabel = formatMonthLabel(selectedMonth, te);

  const pendingUdharTotal = udharRecords.reduce(
    (sum, u) => sum + Math.max(0, u.totalAmount - u.paidAmount),
    0
  );

  const monthEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(selectedMonth)),
    [entries, selectedMonth]
  );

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

  const totalEggsAll = useMemo(
    () => Object.values(store.eggRecords || {}).reduce((s, c) => s + (Number(c) || 0), 0),
    [store.eggRecords]
  );

  const batchPLRows = useMemo(() => {
    const totalAliveAll = Math.max(
      1,
      store.batches.reduce((s, b) => s + Math.max(0, b.aliveCount), 0)
    );
    return store.batches.map((b) => {
      const tagged = entries.filter((e) => e.batchId === b.id);
      const taggedIncome = tagged
        .filter((e) => e.type === 'income')
        .reduce((s, e) => s + e.amount, 0);
      const taggedExpense = tagged
        .filter((e) => e.type === 'expense')
        .reduce((s, e) => s + e.amount, 0);
      const hasChickPurchaseEntry = tagged.some((e) => e.category === 'chick-purchase');
      const chickBaseCost = hasChickPurchaseEntry
        ? 0
        : Math.max(0, b.initialCount) * Math.max(0, b.costPerChick || 0);
      const totalExpense = taggedExpense + chickBaseCost;
      const net = taggedIncome - totalExpense;
      const birdDivisor = Math.max(1, b.aliveCount || b.initialCount || 1);
      const costPerBird = Math.round(totalExpense / birdDivisor);
      const estEggsShare =
        totalEggsAll > 0 ? Math.round((totalEggsAll * Math.max(1, b.aliveCount)) / totalAliveAll) : 0;
      const costPerEgg = estEggsShare > 0 ? Number((totalExpense / estEggsShare).toFixed(2)) : null;
      const breakEvenPrice = b.aliveCount > 0 ? Math.ceil(totalExpense / b.aliveCount) : costPerBird;
      return {
        batch: b,
        taggedIncome,
        taggedExpense,
        chickBaseCost,
        totalExpense,
        net,
        costPerBird,
        costPerEgg,
        breakEvenPrice,
      };
    });
  }, [store.batches, entries, totalEggsAll]);

  const openForm = (type: 'income' | 'expense') => {
    setFormOpen(formOpen === type ? 'none' : type);
    setCategory(type === 'income' ? 'egg-sale' : 'feed');
    setDate(
      getTodayISO().startsWith(selectedMonth) ? getTodayISO() : `${selectedMonth}-01`
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formOpen === 'none') return;
    const num = Math.max(1, Number(amount) || 0);
    if (!num) return;

    const batch = store.batches.find((b) => b.id === selectedBatchId);
    onAddEntry({
      id: `m-${Date.now()}`,
      date: date || getTodayISO(),
      type: formOpen,
      category,
      amount: num,
      note: note.trim(),
      ...(batch ? { batchId: batch.id, batchName: batch.name } : {}),
    });
    setAmount('');
    setNote('');
    setSelectedBatchId('');
    setFormOpen('none');
  };

  const whatsappReportUrl = `https://wa.me/?text=${encodeURIComponent(
    buildWhatsAppFarmReport(store, te, selectedMonth)
  )}`;

  const sortedMonthEntries = [...monthEntries].sort((a, b) => b.date.localeCompare(a.date));
  const formCategories = formOpen === 'income' ? FORM_INCOME_CATS : FORM_EXPENSE_CATS;

  return (
    <div className="space-y-3">
      {/* Header & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-[18px] font-bold leading-tight text-[#14532D]">
            {te ? 'డబ్బుల లెక్కలు' : 'Money & Profit'}
          </h1>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {te ? `నెలవారీ సారాంశం · ${monthLabel}` : `Monthly summary · ${monthLabel}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={whatsappReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 text-[11px] font-extrabold text-white shadow-xs"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => exportFarmExcelCsv(store)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#EAE0C8] bg-white px-2.5 text-[11px] font-bold text-[#14532D]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#14532D]/25 bg-[#F0FDF4] px-2.5 text-[11px] font-bold text-[#14532D]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Clear Month Selector */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE0C8] bg-white px-2 py-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
          aria-label={te ? 'గత నెల' : 'Previous month'}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF8E1] text-[#14532D]"
        >
          <ChevronLeft className="h-4.5 w-4.5" />
        </button>

        <div className="flex flex-col items-center">
          <p className="text-[13.5px] font-extrabold text-[#14532D]">{monthLabel}</p>
          <input
            type="month"
            value={selectedMonth}
            max={currentMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            aria-label={te ? 'నెల ఎంచుకోండి' : 'Select month'}
            className="mt-0.5 cursor-pointer bg-transparent text-[10px] font-bold text-[#4B5C50] focus:outline-none"
          />
        </div>

        <button
          type="button"
          disabled={selectedMonth >= currentMonth}
          onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
          aria-label={te ? 'తదుపరి నెల' : 'Next month'}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF8E1] text-[#14532D] disabled:opacity-35"
        >
          <ChevronRight className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* 3-Tab Switcher: Ledger | Batch P/L | Udhar */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`min-h-[38px] rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'ledger'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'లెక్కలు' : 'Ledger'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('batch-pl')}
          className={`min-h-[38px] rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'batch-pl'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'బ్యాచ్ P/L' : 'Batch P/L'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('udhar')}
          className={`min-h-[38px] rounded-xl text-[11.5px] font-extrabold transition-colors ${
            activeTab === 'udhar'
              ? 'bg-[#FF7A00] text-white shadow-xs'
              : 'text-[#9A3412]'
          }`}
        >
          {te ? 'ఉధార్' : 'Due'}
          {pendingUdharTotal > 0 && (
            <span
              className={`ml-1 rounded px-1 py-0.5 text-[9.5px] font-extrabold tabular-nums ${
                activeTab === 'udhar'
                  ? 'bg-white/25 text-white'
                  : 'bg-[#FFEDD5] text-[#C2410C]'
              }`}
            >
              ₹{pendingUdharTotal > 999 ? `${(pendingUdharTotal / 1000).toFixed(1)}k` : pendingUdharTotal}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'udhar' ? (
        <UdharTrackerPanel
          records={udharRecords}
          farmerName={store.settings.farmName || store.farmerProfile?.name}
          language={language}
          onAddUdhar={onAddUdhar}
          onCollectPayment={onCollectUdhar}
          onDeleteUdhar={onDeleteUdhar}
        />
      ) : activeTab === 'batch-pl' ? (
        <div className="space-y-3">
          {batchPLRows.length === 0 ? (
            <div className="ncare-card p-6 text-center">
              <p className="text-sm font-extrabold text-[#14532D]">
                {te ? 'బ్యాచ్‌లు ఇంకా లేవు' : 'No batches yet'}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                {te
                  ? 'లాభనష్టాల విశ్లేషణ కోసం ముందుగా బ్యాచ్ జోడించండి.'
                  : 'Add a batch first to see per-batch profit/loss and break-even price.'}
              </p>
            </div>
          ) : (
            batchPLRows.map((row) => (
              <section key={row.batch.id} className="ncare-card space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[15.5px] font-extrabold text-[#14532D]">
                      {row.batch.name}
                    </h2>
                    <p className="text-[11px] font-semibold text-[#4B5C50]">
                      {te
                        ? `బతికి ఉన్నవి: ${row.batch.aliveCount} / ${row.batch.initialCount}`
                        : `Alive: ${row.batch.aliveCount} / ${row.batch.initialCount}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-[#4B5C50]">
                      {row.net >= 0 ? (te ? 'నికర లాభం' : 'Net Profit') : te ? 'నికర నష్టం' : 'Net Loss'}
                    </span>
                    <p
                      className={`text-lg font-extrabold leading-tight tabular-nums ${
                        row.net >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                      }`}
                    >
                      {row.net >= 0 ? '+' : '-'}₹{Math.abs(row.net).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-[#F0FDF4] p-2.5">
                    <p className="text-[10px] font-bold text-[#15803D]">
                      {te ? 'మొత్తం ఆదాయం' : 'Total Income'}
                    </p>
                    <p className="text-sm font-extrabold text-[#14532D] tabular-nums">
                      ₹{row.taggedIncome.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FFF7ED] p-2.5">
                    <p className="text-[10px] font-bold text-[#C2410C]">
                      {te ? 'మొత్తం ఖర్చు' : 'Total Expense'}
                    </p>
                    <p className="text-sm font-extrabold text-[#9A3412] tabular-nums">
                      ₹{row.totalExpense.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-[#F2E9D2] pt-2.5 text-center">
                  <div className="rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-2">
                    <p className="text-[10px] font-bold text-[#4B5C50]">
                      {te ? 'కోడి ఖర్చు' : 'Cost / Bird'}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#14532D] tabular-nums">
                      ₹{row.costPerBird.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] p-2">
                    <p className="text-[10px] font-bold text-[#4B5C50]">
                      {te ? 'గుడ్డు ఖర్చు' : 'Cost / Egg'}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#14532D] tabular-nums">
                      {row.costPerEgg !== null ? `₹${row.costPerEgg}` : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FDBA74] bg-[#FFF8EB] p-2">
                    <p className="text-[10px] font-bold text-[#9A3412]">
                      {te ? 'బ్రేక్-ఈవెన్ ధర' : 'Break-even'}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-[#C2410C] tabular-nums">
                      ₹{row.breakEvenPrice.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {row.chickBaseCost > 0 && (
                  <p className="text-[10px] font-semibold text-[#6B7280]">
                    {te
                      ? `* కోడిపిల్లల ప్రారంభ ఖర్చు ₹${row.chickBaseCost.toLocaleString('en-IN')} కలిపి లెక్కించబడింది.`
                      : `* Includes initial chick cost ₹${row.chickBaseCost.toLocaleString('en-IN')}.`}
                  </p>
                )}
              </section>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Green-Orange Donut Chart Card */}
          <section className="ncare-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold text-[#14532D]">
                {te ? `నెలవారీ సారాంశం: ${monthLabel}` : `Monthly Summary: ${monthLabel}`}
              </p>
              <span className="text-[10px] font-bold text-[#4B5C50]">
                {monthEntries.length} {te ? 'నమోదులు' : 'entries'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative h-28 w-28 shrink-0">
                <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#FF7A00"
                    strokeWidth="22"
                  />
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
                    {income + expense === 0 ? '0%' : `${incomePct}%`}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-sm">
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

                <div className="flex items-center justify-between gap-2 border-t border-[#F2E9D2] pt-2">
                  <span className="font-bold text-[#4B5C50]">
                    {profit >= 0 ? (te ? 'నికర లాభం' : 'Net Profit') : te ? 'నికర నష్టం' : 'Net Loss'}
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
                  placeholder="₹ Amount"
                  className="min-h-[48px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-lg font-bold tabular-nums"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MoneyCategory)}
                  className="min-h-[48px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-sm font-bold"
                >
                  {formCategories.map((k) => (
                    <option key={k} value={k}>
                      {te ? CATEGORIES[k].te : CATEGORIES[k].en}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-[46px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-bold tabular-nums"
                />
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  aria-label={te ? 'బ్యాచ్ ఎంచుకోండి' : 'Tag batch'}
                  className="min-h-[46px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-xs font-bold"
                >
                  <option value="">{te ? 'సాధారణ (అన్ని బ్యాచ్‌లు)' : 'General (No batch)'}</option>
                  {store.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={te ? 'గమనిక (ఐచ్ఛికం)' : 'Note (optional)'}
                className="min-h-[46px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm"
              />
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

          {/* Transactions List */}
          <section className="ncare-card divide-y divide-[#F2E9D2] px-4 py-1">
            {sortedMonthEntries.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-[#14532D]">
                  {te ? `${monthLabel} లో లెక్కలు లేవు` : `No entries in ${monthLabel}`}
                </p>
                <p className="mt-1 text-xs text-[#4B5C50]">
                  {te
                    ? 'పైన ఉన్న ఆదాయం లేదా ఖర్చు బటన్ నొక్కి మొదటి నమోదు చేయండి.'
                    : 'Tap Add Income or Add Expense above to record your first entry.'}
                </p>
              </div>
            ) : (
              sortedMonthEntries.map((item) => {
                const isInc = item.type === 'income';
                const catMeta = CATEGORIES[item.category] || CATEGORIES.other;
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
                        <p className="truncate text-[14.5px] font-bold text-[#1A1F1C]">
                          {catMeta[te ? 'te' : 'en']}
                        </p>
                        <p className="truncate text-[11px] text-[#4B5C50] tabular-nums">
                          {formatShortDate(item.date, language)}
                          {item.batchName ? ` · ${item.batchName}` : ''}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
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
              })
            )}
          </section>
        </>
      )}

      {/* Printable PDF Report Modal (no window.open) */}
      {showPrintModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 print:static print:bg-white print:p-0"
          onClick={() => setShowPrintModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[430px] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl print:max-h-none print:max-w-none print:rounded-none print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between print:hidden">
              <h2 className="text-base font-extrabold text-[#14532D]">
                {te ? 'PDF రిపోర్ట్ ప్రివ్యూ' : 'PDF Report Preview'}
              </h2>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#1A1F1C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 border-t border-b border-[#EAE0C8] py-3 text-sm text-[#1A1F1C]">
              <div>
                <p className="text-lg font-extrabold text-[#14532D]">
                  {store.settings.farmName ||
                    (te
                      ? 'KodiMitra — కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
                      : 'KodiMitra — Poultry, Goat & Sheep Farm Companion')}
                </p>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {monthLabel} {store.settings.farmLocation ? `· ${store.settings.farmLocation}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FFF8E1] p-2.5 text-center">
                <div>
                  <p className="text-[10px] font-bold text-[#15803D]">{te ? 'ఆదాయం' : 'Income'}</p>
                  <p className="font-extrabold text-[#14532D] tabular-nums">
                    ₹{income.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#C2410C]">{te ? 'ఖర్చు' : 'Expense'}</p>
                  <p className="font-extrabold text-[#9A3412] tabular-nums">
                    ₹{expense.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#4B5C50]">{te ? 'నికర' : 'Net'}</p>
                  <p className="font-extrabold text-[#1A1F1C] tabular-nums">
                    {profit >= 0 ? '+' : '-'}₹{Math.abs(profit).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EAE0C8] text-[#4B5C50]">
                    <th className="py-1.5">{te ? 'తేదీ' : 'Date'}</th>
                    <th className="py-1.5">{te ? 'వివరం' : 'Category'}</th>
                    <th className="py-1.5 text-right">{te ? 'మొత్తం' : 'Amount'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E9D2]">
                  {sortedMonthEntries.map((item) => (
                    <tr key={item.id}>
                      <td className="py-1.5 tabular-nums">{item.date}</td>
                      <td className="py-1.5">
                        {(CATEGORIES[item.category] || CATEGORIES.other)[te ? 'te' : 'en']}
                        {item.batchName ? ` (${item.batchName})` : ''}
                      </td>
                      <td
                        className={`py-1.5 text-right font-bold tabular-nums ${
                          item.type === 'income' ? 'text-[#15803D]' : 'text-[#C62828]'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}₹{item.amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#14532D] text-sm font-extrabold text-white"
              >
                <Printer className="h-4 w-4" />
                <span>{te ? 'PDF సేవ్ / ప్రింట్' : 'Save PDF / Print'}</span>
              </button>
              <a
                href={whatsappReportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#16A34A] px-4 text-sm font-extrabold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
