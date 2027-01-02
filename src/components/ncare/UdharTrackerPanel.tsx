import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { Language, UdharRecord } from '../../types';
import { daysDiffFromToday, formatShortDate, getTodayISO } from '../../utils/storage';

interface UdharTrackerPanelProps {
  records: UdharRecord[];
  farmerName?: string;
  language: Language;
  onAddUdhar: (record: UdharRecord) => void;
  onCollectPayment: (id: string, amount: number, addToIncome: boolean) => void;
  onDeleteUdhar: (id: string) => void;
}

const QUICK_ITEMS = [
  { te: 'నాటుకోడి గుడ్లు', en: 'Eggs' },
  { te: 'కోడిపుంజు', en: 'Rooster' },
  { te: 'కోడిపెట్ట', en: 'Hen' },
  { te: 'కోడి పిల్లలు', en: 'Chicks' },
];

export function UdharTrackerPanel({
  records,
  farmerName,
  language,
  onAddUdhar,
  onCollectPayment,
  onDeleteUdhar,
}: UdharTrackerPanelProps) {
  const te = language === 'te';
  const [filter, setFilter] = useState<'pending' | 'paid' | 'all'>('pending');
  const [showAdd, setShowAdd] = useState(false);

  // Add form state
  const [partyType, setPartyType] = useState<'customer' | 'supplier'>('customer');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidNow, setPaidNow] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState('');
  const [formError, setFormError] = useState('');

  // Collect payment inline state
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [addToIncome, setAddToIncome] = useState(true);

  // 2-tap delete confirm state (no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalPending = records.reduce(
    (s, r) => s + Math.max(0, r.totalAmount - r.paidAmount),
    0
  );
  const pendingCount = records.filter((r) => r.totalAmount - r.paidAmount > 0).length;
  const paidCount = records.length - pendingCount;

  const filtered = records
    .filter((r) => {
      const rem = r.totalAmount - r.paidAmount;
      if (filter === 'pending') return rem > 0;
      if (filter === 'paid') return rem <= 0;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleSubmitAdd = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const total = Math.round(Number(totalAmount) || 0);
    const advance = Math.min(total, Math.max(0, Math.round(Number(paidNow) || 0)));

    if (!cleanName) {
      setFormError(te ? 'కస్టమర్ పేరు నమోదు చేయండి.' : 'Enter customer name.');
      return;
    }
    if (total <= 0) {
      setFormError(te ? 'సరైన మొత్తం (₹) నమోదు చేయండి.' : 'Enter a valid due amount.');
      return;
    }
    if (phone.trim() && cleanPhone.length !== 10) {
      setFormError(
        te ? 'సరైన 10 అంకెల ఫోన్ నంబర్ ఇవ్వండి లేదా ఖాళీగా ఉంచండి.' : 'Enter a 10-digit mobile number or leave empty.'
      );
      return;
    }

    onAddUdhar({
      id: `ud-${Date.now()}`,
      partyType,
      customerName: cleanName,
      phone: cleanPhone,
      itemNote: itemNote.trim() || (te ? 'నాటుకోడి / గుడ్లు' : 'Nattu Kodi / Eggs'),
      totalAmount: total,
      paidAmount: advance,
      date: date || getTodayISO(),
      ...(dueDate ? { dueDate } : {}),
      payments: advance > 0 ? [{ id: `pay-${Date.now()}`, date: date || getTodayISO(), amount: advance }] : [],
    });

    setPartyType('customer');
    setCustomerName('');
    setPhone('');
    setTotalAmount('');
    setPaidNow('');
    setItemNote('');
    setDate(getTodayISO());
    setDueDate('');
    setFormError('');
    setShowAdd(false);
    setFilter('pending');
  };

  const openCollect = (record: UdharRecord) => {
    const remaining = Math.max(0, record.totalAmount - record.paidAmount);
    if (collectingId === record.id) {
      setCollectingId(null);
      return;
    }
    setCollectingId(record.id);
    setCollectAmt(String(remaining));
    setAddToIncome(true);
    setConfirmDeleteId(null);
  };

  const handleConfirmCollect = (record: UdharRecord) => {
    const remaining = Math.max(0, record.totalAmount - record.paidAmount);
    const num = Math.min(remaining, Math.max(0, Math.round(Number(collectAmt) || 0)));
    if (num <= 0) return;
    onCollectPayment(record.id, num, addToIncome);
    setCollectingId(null);
    setCollectAmt('');
  };

  const buildReminderHref = (record: UdharRecord): string => {
    const remaining = Math.max(0, record.totalAmount - record.paidAmount);
    const sender = farmerName || 'KodiMitra';
    const msg = te
      ? [
          `నమస్కారం ${record.customerName} గారు 🙏`,
          `${sender} నుండి చిన్న రిమైండర్:`,
          `• వివరాలు: ${record.itemNote}`,
          `• తేదీ: ${record.date}`,
          `• మొత్తం: ₹${record.totalAmount.toLocaleString('en-IN')}`,
          ...(record.paidAmount > 0
            ? [`• చెల్లించినది: ₹${record.paidAmount.toLocaleString('en-IN')}`]
            : []),
          `• *బాకీ మొత్తం: ₹${remaining.toLocaleString('en-IN')}*`,
          ``,
          `దయచేసి వీలైనప్పుడు చెల్లించగలరు. ధన్యవాదాలు!`,
          `_KodiMitra · కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు_`,
        ].join('\n')
      : [
          `Namaskaram ${record.customerName} garu 🙏`,
          `Gentle payment reminder from ${sender}:`,
          `• Item: ${record.itemNote}`,
          `• Date: ${record.date}`,
          `• Total: ₹${record.totalAmount.toLocaleString('en-IN')}`,
          ...(record.paidAmount > 0
            ? [`• Paid: ₹${record.paidAmount.toLocaleString('en-IN')}`]
            : []),
          `• *Balance Due: ₹${remaining.toLocaleString('en-IN')}*`,
          ``,
          `Please settle when convenient. Thank you!`,
          `_KodiMitra · Poultry, Goat & Sheep Farm Companion_`,
        ].join('\n');

    const base = record.phone ? `https://wa.me/91${record.phone}` : 'https://wa.me/';
    return `${base}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-3">
      {/* Pending Balance Summary Card */}
      <section className="ncare-card p-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#9A3412]">
              {te ? 'రావలసిన మొత్తం బాకీ' : 'Total Pending Udhar'}
            </p>
            <p className="mt-0.5 text-[24px] font-extrabold leading-none text-[#C2410C] tabular-nums">
              ₹{totalPending.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? `${pendingCount} బాకీ · ${paidCount} పూర్తయినవి`
                : `${pendingCount} pending · ${paidCount} settled`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAdd((v) => !v);
              setFormError('');
            }}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#FF7A00] px-3.5 text-[12.5px] font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            {showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showAdd ? (te ? 'మూసివేయి' : 'Close') : te ? 'కొత్త ఉధార్' : 'Add Due'}</span>
          </button>
        </div>
      </section>

      {/* Add New Udhar Form */}
      {showAdd && (
        <form onSubmit={handleSubmitAdd} className="ncare-card space-y-2.5 p-3.5">
          <h2 className="text-[14.5px] font-extrabold text-[#14532D]">
            {te ? 'కొత్త ఉధార్ / బాకీ నమోదు' : 'New Udhar / Due'}
          </h2>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'customer' as const, te: 'కస్టమర్ (రావాల్సింది)', en: 'Customer' },
                { id: 'supplier' as const, te: 'సప్లయర్ (ఇవ్వాల్సింది)', en: 'Supplier' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPartyType(opt.id)}
                className={`min-h-[38px] rounded-xl text-[11.5px] font-extrabold ${
                  partyType === opt.id
                    ? 'bg-[#14532D] text-white'
                    : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                }`}
              >
                {te ? opt.te : opt.en}
              </button>
            ))}
          </div>

          {formError && (
            <p className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#991B1B]">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={
                partyType === 'supplier'
                  ? te ? 'సప్లయర్ పేరు *' : 'Supplier Name *'
                  : te ? 'కస్టమర్ పేరు *' : 'Customer Name *'
              }
              className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13.5px] font-semibold"
              required
            />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={te ? 'ఫోన్ నంబర్ (10 అంకెలు)' : 'Mobile (optional)'}
              className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13.5px] font-semibold tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder={te ? 'మొత్తం ₹ *' : 'Total ₹ *'}
              className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[14px] font-extrabold tabular-nums"
              required
            />
            <input
              type="number"
              min={0}
              value={paidNow}
              onChange={(e) => setPaidNow(e.target.value)}
              placeholder={te ? 'అడ్వాన్స్ ₹ (0)' : 'Advance ₹ (0)'}
              className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[13.5px] font-bold tabular-nums"
            />
          </div>

          {/* Quick Item Chips */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ITEMS.map((item) => {
              const label = te ? item.te : item.en;
              const active = itemNote === label;
              return (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => setItemNote(label)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'border-[#14532D] bg-[#14532D] text-white'
                      : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={itemNote}
            onChange={(e) => setItemNote(e.target.value)}
            placeholder={te ? 'వివరాలు (ఉదా: 30 గుడ్లు / 2 బస్తాలు)' : 'Item note (e.g. 30 eggs / 2 bags)'}
            className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-[12.5px]"
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-0.5 block text-[10px] font-bold text-[#4B5C50]">
                {te ? 'నమోదు తేదీ' : 'Date'}
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-[12px] font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="mb-0.5 block text-[10px] font-bold text-[#9A3412]">
                {te ? 'గడువు తేదీ' : 'Due Date (Reminder)'}
              </span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#FDBA74] bg-[#FFFDF7] px-2.5 text-[12px] font-bold tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl bg-[#14532D] text-[14px] font-extrabold text-white shadow-xs"
          >
            {te ? 'ఉధార్ సేవ్ చేయి' : 'Save Credit Entry'}
          </button>
        </form>
      )}

      {/* Filter Bar */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'pending', te: `బాకీ (${pendingCount})`, en: `Pending (${pendingCount})` },
            { id: 'paid', te: `పూర్తి (${paidCount})`, en: `Paid (${paidCount})` },
            { id: 'all', te: `అన్నీ (${records.length})`, en: `All (${records.length})` },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] rounded-xl text-[11.5px] font-extrabold transition-colors ${
                active
                  ? 'bg-[#14532D] text-white shadow-xs'
                  : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
              }`}
            >
              {te ? tab.te : tab.en}
            </button>
          );
        })}
      </div>

      {/* Customer Cards List */}
      {filtered.length === 0 ? (
        <div className="ncare-card px-4 py-8 text-center">
          <Wallet className="mx-auto h-8 w-8 text-[#14532D]/35" />
          <p className="mt-2 text-[13px] font-bold text-[#4B5C50]">
            {filter === 'pending'
              ? te
                ? 'ప్రస్తుతం పెండింగ్ బాకీలు ఏవీ లేవు 🎉'
                : 'No pending customer dues 🎉'
              : te
                ? 'ఇంకా ఉధార్ రికార్డులు లేవు.'
                : 'No credit records yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((rec) => {
            const remaining = Math.max(0, rec.totalAmount - rec.paidAmount);
            const isSettled = remaining <= 0;
            const paidPct = Math.min(
              100,
              Math.round((rec.paidAmount / Math.max(1, rec.totalAmount)) * 100)
            );
            const isCollecting = collectingId === rec.id;
            const isConfirmDelete = confirmDeleteId === rec.id;
            const dueDiff = rec.dueDate ? daysDiffFromToday(rec.dueDate) : null;
            const isOverdue = !isSettled && dueDiff !== null && dueDiff < 0;
            const isDueSoon = !isSettled && dueDiff !== null && dueDiff >= 0 && dueDiff <= 2;

            return (
              <div
                key={rec.id}
                className={`ncare-card p-3.5 ${
                  isSettled
                    ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                    : isOverdue
                      ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                      : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[14.5px] font-extrabold text-[#1A1F1C]">
                        {rec.customerName}
                      </p>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                          rec.partyType === 'supplier'
                            ? 'bg-[#FFF3E0] text-[#9A3412]'
                            : 'bg-[#E8F5E9] text-[#14532D]'
                        }`}
                      >
                        {rec.partyType === 'supplier'
                          ? te ? 'సప్లయర్' : 'Supplier'
                          : te ? 'కస్టమర్' : 'Customer'}
                      </span>
                      {isSettled && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#16A34A] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          {te ? 'పూర్తి' : 'Paid'}
                        </span>
                      )}
                      {isOverdue && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#DC2626] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                          <AlertTriangle className="h-3 w-3" />
                          {te ? 'గడువు ముగిసింది' : 'Overdue'}
                        </span>
                      )}
                      {isDueSoon && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#EA580C] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                          <CalendarClock className="h-3 w-3" />
                          {dueDiff === 0 ? (te ? 'ఈరోజు గడువు' : 'Due today') : `${dueDiff}d`}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11.5px] font-semibold text-[#4B5C50]">
                      {rec.itemNote} · {formatShortDate(rec.date, language)}
                      {rec.dueDate
                        ? ` · ${te ? 'గడువు' : 'Due'}: ${formatShortDate(rec.dueDate, language)}`
                        : ''}
                    </p>
                    {rec.phone && (
                      <p className="mt-0.5 text-[11px] font-semibold text-[#14532D] tabular-nums">
                        +91 {rec.phone}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-[17px] font-extrabold leading-none tabular-nums ${
                        isSettled ? 'text-[#15803D]' : 'text-[#C2410C]'
                      }`}
                    >
                      ₹{remaining.toLocaleString('en-IN')}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold text-[#4B5C50] tabular-nums">
                      {te ? 'మొత్తం' : 'Total'} ₹{rec.totalAmount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                {rec.paidAmount > 0 && (
                  <div className="mt-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0C8]">
                      <div
                        className="h-full rounded-full bg-[#16A34A] transition-all"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-[10px] font-semibold text-[#15803D]">
                      {te
                        ? `వసూలైనది: ₹${rec.paidAmount.toLocaleString('en-IN')} (${paidPct}%)`
                        : `Collected: ₹${rec.paidAmount.toLocaleString('en-IN')} (${paidPct}%)`}
                    </p>
                  </div>
                )}

                {/* Actions Row */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F2E9D2] pt-2.5">
                  {!isSettled && (
                    <>
                      <button
                        type="button"
                        onClick={() => openCollect(rec)}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#14532D] px-2.5 text-[11.5px] font-extrabold text-white"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        <span>{te ? 'వసూలు' : 'Part Pay'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCollectPayment(rec.id, remaining, true)}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#0F766E] px-2.5 text-[11.5px] font-extrabold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{te ? 'పూర్తి చెల్లించారు' : 'Mark Paid'}</span>
                      </button>
                    </>
                  )}

                  {!isSettled && (
                    <a
                      href={buildReminderHref(rec)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#16A34A] px-2.5 text-[11.5px] font-extrabold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  {rec.phone && (
                    <a
                      href={`tel:+91${rec.phone}`}
                      aria-label={te ? 'కాల్ చేయండి' : 'Call customer'}
                      className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isConfirmDelete) {
                        onDeleteUdhar(rec.id);
                        setConfirmDeleteId(null);
                      } else {
                        setConfirmDeleteId(rec.id);
                      }
                    }}
                    aria-label={te ? 'తొలగించు' : 'Delete'}
                    className={`inline-flex h-[34px] shrink-0 items-center justify-center rounded-lg px-2 text-[10.5px] font-extrabold ${
                      isConfirmDelete
                        ? 'bg-[#DC2626] text-white'
                        : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#6B7280]'
                    }`}
                  >
                    {isConfirmDelete ? (te ? 'తొలగించు?' : 'Delete?') : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* Inline Collect Payment Box */}
                {isCollecting && !isSettled && (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-[#14532D]/20 bg-[#F0FDF4] p-2.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={remaining}
                        value={collectAmt}
                        onChange={(e) => setCollectAmt(e.target.value)}
                        className="min-h-[38px] flex-1 rounded-lg border border-[#BBF7D0] bg-white px-2.5 text-[14px] font-extrabold tabular-nums"
                        placeholder="₹"
                      />
                      <button
                        type="button"
                        onClick={() => setCollectAmt(String(remaining))}
                        className="min-h-[38px] rounded-lg border border-[#14532D]/25 bg-white px-2.5 text-[11px] font-extrabold text-[#14532D]"
                      >
                        {te ? 'పూర్తి' : 'Full'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmCollect(rec)}
                        className="min-h-[38px] rounded-lg bg-[#14532D] px-3 text-[11.5px] font-extrabold text-white"
                      >
                        {te ? 'సేవ్' : 'Save'}
                      </button>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-[#14532D]">
                      <input
                        type="checkbox"
                        checked={addToIncome}
                        onChange={(e) => setAddToIncome(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#14532D]"
                      />
                      <span>
                        {te
                          ? 'ఆదాయం లెక్కలో కూడా జమ చేయి'
                          : 'Also record in Money Income'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
