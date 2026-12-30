import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellOff,
  BellRing,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MessageCircle,
  Minus,
  Package,
  Pencil,
  Plus,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { NCARE_VACCINE_PLAN } from '../../data/ncareData';
import type {
  Batch,
  FarmerProfile,
  Language,
  VaccineLogEntry,
  VaccineReminder,
  VaccineScheduleItem,
  VaccineStockItem,
} from '../../types';
import { addDaysISO, daysDiffFromToday, formatShortDate, getTodayISO } from '../../utils/storage';
import {
  buildVaccineWhatsAppReminderUrl,
  downloadVaccineCalendarAlarm,
  formatTime12h,
  makeReminderId,
  requestAndShowTestNotification,
} from '../../utils/vaccineReminders';
import {
  getEffectiveVaccineSchedule,
  getVaccineItemStatus,
  getVaccineStatusMeta,
} from '../../utils/vaccineSchedule';

interface VaccinationScreenProps {
  batches: Batch[];
  initialBatchId?: string;
  language: Language;
  farmerProfile?: FarmerProfile;
  reminders: VaccineReminder[];
  vaccineStock?: VaccineStockItem[];
  onSaveReminder: (reminder: VaccineReminder) => void;
  onRemoveReminder: (reminderId: string) => void;
  onToggleVaccine: (batchId: string, day: number) => void;
  onMarkVaccineDone: (batchId: string, entry: VaccineLogEntry) => void;
  onAnswerMareksHatchery: (batchId: string, givenAtHatchery: boolean) => void;
  onUpdateBatchSchedule: (batchId: string, schedule: VaccineScheduleItem[] | undefined) => void;
  onSaveVaccineStock: (item: VaccineStockItem) => void;
  onDeleteVaccineStock: (stockId: string) => void;
}

export function VaccinationScreen({
  batches,
  initialBatchId,
  language,
  farmerProfile,
  reminders,
  vaccineStock = [],
  onSaveReminder,
  onRemoveReminder,
  onToggleVaccine,
  onMarkVaccineDone,
  onAnswerMareksHatchery,
  onUpdateBatchSchedule,
  onSaveVaccineStock,
  onDeleteVaccineStock,
}: VaccinationScreenProps) {
  const te = language === 'te';
  const [selectedBatchId, setSelectedBatchId] = useState(
    initialBatchId && batches.some((b) => b.id === initialBatchId)
      ? initialBatchId
      : batches[0]?.id || ''
  );
  const [activeTab, setActiveTab] = useState<'schedule' | 'stock'>('schedule');
  const [remindTime, setRemindTime] = useState('08:00');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Mark as Done modal state
  const [markingItem, setMarkingItem] = useState<VaccineScheduleItem | null>(null);
  const [markDate, setMarkDate] = useState(getTodayISO());
  const [markName, setMarkName] = useState('');
  const [markDoses, setMarkDoses] = useState('');
  const [markNote, setMarkNote] = useState('');

  // Vet editable schedule state
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [newDay, setNewDay] = useState('');
  const [newName, setNewName] = useState('');
  const [newMethod, setNewMethod] = useState('');

  // Vaccine stock form state
  const [showStockForm, setShowStockForm] = useState(false);
  const [stockName, setStockName] = useState('');
  const [stockVials, setStockVials] = useState('1');
  const [stockDosesPerVial, setStockDosesPerVial] = useState('100');
  const [stockExpiry, setStockExpiry] = useState(addDaysISO(getTodayISO(), 90));
  const [stockColdNote, setStockColdNote] = useState(
    te ? '2–8°C ఫ్రిజ్ / ఐస్ ప్యాక్‌లో ఉంచండి' : 'Keep at 2–8°C in fridge / ice pack'
  );

  const batch = batches.find((b) => b.id === selectedBatchId) || batches[0];

  const schedule = useMemo(
    () => (batch ? getEffectiveVaccineSchedule(batch) : NCARE_VACCINE_PLAN),
    [batch]
  );

  if (!batch) {
    return (
      <div className="ncare-card p-8 text-center">
        <p className="text-base font-bold text-[#4B5C50]">
          {te ? 'ముందుగా ఒక బ్యాచ్ జోడించండి.' : 'Please add a batch first.'}
        </p>
      </div>
    );
  }

  const nextCandidate = schedule.find((v) => {
    const st = getVaccineItemStatus(batch, v.day);
    return st === 'overdue' || st === 'due-today' || st === 'upcoming';
  });
  const nextDueIso = nextCandidate
    ? addDaysISO(batch.startDate, nextCandidate.day - 1)
    : '';
  const nextRemId = nextCandidate ? makeReminderId(batch.id, nextCandidate.day) : '';
  const savedNextRem = reminders.find((r) => r.id === nextRemId && r.enabled);
  const activeTime = savedNextRem?.remindTime || remindTime;

  const savedActiveCount = reminders.filter((r) => {
    if (!r.enabled) return false;
    const b = batches.find((item) => item.id === r.batchId);
    if (!b) return false;
    const st = getVaccineItemStatus(b, r.vaccineDay);
    return st === 'overdue' || st === 'due-today' || st === 'upcoming';
  }).length;

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 3800);
  };

  const openMarkModal = (v: VaccineScheduleItem) => {
    setMarkingItem(v);
    setMarkDate(getTodayISO());
    setMarkName(te ? v.nameTe : v.nameEn);
    setMarkDoses(String(Math.max(1, batch.aliveCount)));
    setMarkNote('');
  };

  const handleConfirmMarkDone = (e: FormEvent) => {
    e.preventDefault();
    if (!markingItem) return;
    onMarkVaccineDone(batch.id, {
      day: markingItem.day,
      date: markDate || getTodayISO(),
      vaccineName: markName.trim() || (te ? markingItem.nameTe : markingItem.nameEn),
      doses: Math.max(0, Math.round(Number(markDoses) || batch.aliveCount)),
      note: markNote.trim() || undefined,
    });
    setMarkingItem(null);
    showToast(te ? 'టీకా పూర్తయినట్లు సేవ్ అయింది!' : 'Vaccine marked as Done!');
  };

  const handleToggleReminderForVaccine = async (v: VaccineScheduleItem) => {
    const id = makeReminderId(batch.id, v.day);
    const existing = reminders.find((r) => r.id === id && r.enabled);
    if (existing) {
      onRemoveReminder(id);
      showToast(te ? 'రిమైండర్ తొలగించబడింది.' : 'Reminder removed.');
      return;
    }

    const dueDate = addDaysISO(batch.startDate, v.day - 1);
    onSaveReminder({
      id,
      batchId: batch.id,
      batchName: batch.name,
      vaccineDay: v.day,
      vaccineNameTe: v.nameTe,
      vaccineNameEn: v.nameEn,
      dueDate,
      remindTime,
      enabled: true,
      createdAt: getTodayISO(),
    });

    const perm = await requestAndShowTestNotification(
      te ? 'KodiMitra: టీకా రిమైండర్ సేవ్ అయింది' : 'KodiMitra: Reminder Saved',
      `${batch.name} · ${te ? v.nameTe : v.nameEn} (${formatShortDate(dueDate, language)} ${formatTime12h(remindTime)})`
    );

    if (perm === 'granted') {
      showToast(
        te
          ? 'రిమైండర్ సేవ్ అయింది! ముందు రోజు & ఆ రోజు ఉదయం 8:00 AM అలర్ట్ వస్తుంది.'
          : 'Saved! Alerts 1 day before and on the due day at 8:00 AM.'
      );
    } else {
      showToast(
        te
          ? 'యాప్‌లో రిమైండర్ సేవ్ అయింది! ఆఫ్‌లైన్ అలారం కోసం "ఫోన్ అలారం" (.ics) నొక్కండి.'
          : 'Saved in app! Use "Phone Alarm (.ics)" for offline alarm.'
      );
    }
  };

  const handleAddPhoneAlarm = (v: VaccineScheduleItem, timeStr = activeTime) => {
    const dueDate = addDaysISO(batch.startDate, v.day - 1);
    downloadVaccineCalendarAlarm({
      batchName: batch.name,
      vaccineDay: v.day,
      vaccineNameTe: v.nameTe,
      vaccineNameEn: v.nameEn,
      dueDate,
      remindTime: timeStr,
      te,
    });
    onSaveReminder({
      id: makeReminderId(batch.id, v.day),
      batchId: batch.id,
      batchName: batch.name,
      vaccineDay: v.day,
      vaccineNameTe: v.nameTe,
      vaccineNameEn: v.nameEn,
      dueDate,
      remindTime: timeStr,
      enabled: true,
      createdAt: getTodayISO(),
    });
    showToast(
      te
        ? 'క్యాలెండర్ అలారం డౌన్‌లోడ్ అయింది — Save చేయండి!'
        : 'Calendar alarm (.ics) downloaded — open to save!'
    );
  };

  const handleAddCustomScheduleItem = (e: FormEvent) => {
    e.preventDefault();
    const dayNum = Math.max(1, Math.round(Number(newDay) || 0));
    if (!dayNum || !newName.trim()) return;
    const updated: VaccineScheduleItem[] = [
      ...schedule.filter((s) => s.day !== dayNum),
      {
        day: dayNum,
        nameTe: newName.trim(),
        nameEn: newName.trim(),
        methodTe: newMethod.trim() || 'వెట్ సలహాతో',
        methodEn: newMethod.trim() || 'Vet guided',
      },
    ].sort((a, b) => a.day - b.day);
    onUpdateBatchSchedule(batch.id, updated);
    setNewDay('');
    setNewName('');
    setNewMethod('');
    showToast(te ? 'వెట్ షెడ్యూల్ అప్‌డేట్ అయింది!' : 'Vet schedule updated!');
  };

  const handleRemoveScheduleItem = (day: number) => {
    const updated = schedule.filter((s) => s.day !== day);
    if (updated.length === 0) return;
    onUpdateBatchSchedule(batch.id, updated);
  };

  const handleAddStock = (e: FormEvent) => {
    e.preventDefault();
    if (!stockName.trim()) return;
    const vials = Math.max(0, Math.round(Number(stockVials) || 0));
    const dosesPerVial = Math.max(1, Math.round(Number(stockDosesPerVial) || 100));
    onSaveVaccineStock({
      id: `vax-stock-${Date.now()}`,
      name: stockName.trim(),
      vials,
      dosesPerVial,
      dosesAvailable: vials * dosesPerVial,
      expiryDate: stockExpiry || addDaysISO(getTodayISO(), 90),
      coldChainNote:
        stockColdNote.trim() ||
        (te ? '2–8°C ఫ్రిజ్‌లో ఉంచండి' : 'Keep at 2–8°C'),
    });
    setStockName('');
    setStockVials('1');
    setStockDosesPerVial('100');
    setShowStockForm(false);
    showToast(te ? 'టీకా స్టాక్ సేవ్ అయింది!' : 'Vaccine stock saved!');
  };

  const adjustStockVials = (item: VaccineStockItem, delta: number) => {
    const nextVials = Math.max(0, item.vials + delta);
    onSaveVaccineStock({
      ...item,
      vials: nextVials,
      dosesAvailable: nextVials * Math.max(1, item.dosesPerVial),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? 'టీకా షెడ్యూల్' : 'Vaccination Schedule'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te
              ? `సేవ్ చేసిన రిమైండర్లు: ${savedActiveCount}`
              : `Saved reminders: ${savedActiveCount}`}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#14532D]">
          <CalendarDays className="h-5 w-5" />
        </div>
      </div>

      {/* 2-Tab Switcher: Schedule vs Stock */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
            activeTab === 'schedule' ? 'bg-[#14532D] text-white' : 'text-[#4B5C50]'
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          <span>{te ? 'షెడ్యూల్' : 'Schedule'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
            activeTab === 'stock' ? 'bg-[#14532D] text-white' : 'text-[#4B5C50]'
          }`}
        >
          <Package className="h-4 w-4" />
          <span>
            {te ? `టీకా స్టాక్ (${vaccineStock.length})` : `Vaccine Stock (${vaccineStock.length})`}
          </span>
        </button>
      </div>

      {feedbackMsg && (
        <div className="rounded-2xl border border-[#16A34A]/40 bg-[#16A34A]/10 px-3.5 py-2.5 text-[12px] font-bold text-[#14532D]">
          {feedbackMsg}
        </div>
      )}

      {activeTab === 'stock' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#14532D]">
              {te ? 'టీకా వయల్స్ & గడువు తేదీ' : 'Vials, Doses & Expiry'}
            </h2>
            <button
              type="button"
              onClick={() => setShowStockForm((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white"
            >
              {showStockForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{showStockForm ? (te ? 'మూసివేయి' : 'Close') : te ? 'జోడించు' : 'Add'}</span>
            </button>
          </div>

          {showStockForm && (
            <form onSubmit={handleAddStock} className="ncare-card space-y-2.5 p-3.5">
              <input
                type="text"
                required
                value={stockName}
                onChange={(e) => setStockName(e.target.value)}
                placeholder={te ? 'టీకా పేరు (ఉదా: Lasota F1)' : 'Vaccine name (e.g. Lasota F1)'}
                className="min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#4B5C50]">
                    {te ? 'వయల్స్' : 'Vials'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stockVials}
                    onChange={(e) => setStockVials(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-[#4B5C50]">
                    {te ? 'డోసులు / వయల్' : 'Doses / vial'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={stockDosesPerVial}
                    onChange={(e) => setStockDosesPerVial(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-extrabold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-bold text-[#4B5C50]">
                  {te ? 'గడువు తేదీ' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={stockExpiry}
                  onChange={(e) => setStockExpiry(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold"
                />
              </div>
              <input
                type="text"
                value={stockColdNote}
                onChange={(e) => setStockColdNote(e.target.value)}
                placeholder={te ? 'కోల్డ్-చైన్ గమనిక' : 'Cold-chain note'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <button
                type="submit"
                className="min-h-[46px] w-full rounded-xl bg-[#F97316] text-sm font-extrabold text-white"
              >
                {te ? 'స్టాక్ సేవ్ చేయి' : 'Save Stock'}
              </button>
            </form>
          )}

          {vaccineStock.length === 0 ? (
            <div className="ncare-card p-6 text-center">
              <Snowflake className="mx-auto h-8 w-8 text-[#0EA5E9]" />
              <p className="mt-2 text-sm font-bold text-[#14532D]">
                {te ? 'ఇంకా టీకా స్టాక్ నమోదు కాలేదు' : 'No vaccine stock added yet'}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                {te
                  ? 'టీకాలను 2–8°C వద్ద నిల్వ చేసి, గడువు తేదీలను ట్రాక్ చేయండి.'
                  : 'Keep vaccines at 2–8°C and track vials and expiry dates.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {vaccineStock.map((item) => {
                const expDiff = daysDiffFromToday(item.expiryDate);
                const expired = expDiff < 0;
                const expiringSoon = !expired && expDiff <= 30;
                return (
                  <div key={item.id} className="ncare-card space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-[#14532D]">
                          {item.name}
                        </h3>
                        <p className="text-xs font-bold text-[#1A1F1C] tabular-nums">
                          {item.vials} {te ? 'వయల్స్' : 'vials'} · {item.dosesAvailable}{' '}
                          {te ? 'డోసులు' : 'doses'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteVaccineStock(item.id)}
                        aria-label={te ? 'తొలగించు' : 'Delete stock'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] text-[#6B7280] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span
                        className={`rounded-lg px-2 py-0.5 ${
                          expired
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : expiringSoon
                              ? 'bg-[#FFF3E0] text-[#C2410C]'
                              : 'bg-[#DCFCE7] text-[#14532D]'
                        }`}
                      >
                        {expired
                          ? te ? `గడువు ముగిసింది (${formatShortDate(item.expiryDate, language)})` : `Expired (${formatShortDate(item.expiryDate, language)})`
                          : expiringSoon
                            ? te ? `త్వరలో గడువు (${formatShortDate(item.expiryDate, language)})` : `Expiring (${formatShortDate(item.expiryDate, language)})`
                            : `${te ? 'గడువు:' : 'Exp:'} ${formatShortDate(item.expiryDate, language)}`}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E0F2FE] px-2 py-0.5 text-[#0369A1]">
                        <Snowflake className="h-3 w-3" />
                        <span>{item.coldChainNote}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => adjustStockVials(item, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]"
                        aria-label="Decrease vials"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[40px] text-center text-xs font-extrabold tabular-nums">
                        {item.vials}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustStockVials(item, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14532D] text-white"
                        aria-label="Increase vials"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Batch Selector Chips */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {batches.map((b) => {
              const active = b.id === batch.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBatchId(b.id);
                    setFeedbackMsg('');
                  }}
                  className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl px-4 text-xs font-bold ${
                    active
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>

          {/* Marek's Day 1 Hatchery Question Card */}
          {batch.mareksAtHatchery === undefined && (
            <section className="rounded-2xl border-2 border-[#F97316] bg-[#FFF7ED] p-3.5">
              <p className="text-xs font-extrabold text-[#9A3412]">
                {te
                  ? "మారెక్స్ (Day 1): హ్యాచరీలో ఇచ్చారా?"
                  : "Marek's (Day 1): Given at hatchery?"}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAnswerMareksHatchery(batch.id, true);
                    showToast(
                      te
                        ? 'మారెక్స్ హ్యాచరీలో ఇచ్చినట్లు నమోదు అయింది.'
                        : "Marek's marked as given at hatchery."
                    );
                  }}
                  className="min-h-[40px] rounded-xl bg-[#16A34A] text-xs font-extrabold text-white"
                >
                  {te ? 'అవును (ఇచ్చారు)' : 'Yes (Done)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAnswerMareksHatchery(batch.id, false);
                    showToast(
                      te
                        ? 'మారెక్స్ పెండింగ్‌లో ఉంచబడింది.'
                        : "Marek's kept on schedule."
                    );
                  }}
                  className="min-h-[40px] rounded-xl border border-[#F97316] bg-white text-xs font-extrabold text-[#C2410C]"
                >
                  {te ? 'కాదు' : 'No'}
                </button>
              </div>
            </section>
          )}

          {/* Top Next Vaccine Highlight Card */}
          {nextCandidate && (
            <section className="ncare-card overflow-hidden">
              <div className="flex items-center justify-between gap-2 bg-[#14532D] px-4 py-2.5 text-sm font-bold text-white">
                <span>{te ? 'తదుపరి టీకా' : 'Next Vaccine'}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                    getVaccineItemStatus(batch, nextCandidate.day) === 'overdue'
                      ? 'bg-[#DC2626] text-white'
                      : getVaccineItemStatus(batch, nextCandidate.day) === 'due-today'
                        ? 'bg-[#F97316] text-white'
                        : 'bg-[#16A34A] text-white'
                  }`}
                >
                  {getVaccineStatusMeta(getVaccineItemStatus(batch, nextCandidate.day), language).label}
                </span>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#4B5C50]">
                      {te ? `రోజు ${nextCandidate.day}` : `Day ${nextCandidate.day}`}
                    </p>
                    <h2 className="mt-0.5 text-[19px] font-bold text-[#14532D]">
                      {te ? nextCandidate.nameTe : nextCandidate.nameEn}
                    </h2>
                    <p className="text-xs font-semibold text-[#4B5C50]">
                      {te ? nextCandidate.methodTe : nextCandidate.methodEn}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-xl border border-[#EAE0C8] bg-[#FFF8E1] px-3 py-1 text-xs font-bold text-[#1A1F1C] tabular-nums">
                        {formatShortDate(nextDueIso, language)}
                      </span>
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] px-2.5 py-1 text-[11px] font-bold text-[#14532D]">
                        <Clock className="h-3.5 w-3.5 text-[#F97316]" />
                        <input
                          type="time"
                          value={activeTime}
                          onChange={(e) => {
                            const val = e.target.value || '08:00';
                            setRemindTime(val);
                            if (savedNextRem) {
                              onSaveReminder({ ...savedNextRem, remindTime: val });
                            }
                          }}
                          className="bg-transparent text-[11.5px] font-extrabold text-[#14532D] outline-none tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E8F5E9] text-2xl">
                    <span aria-hidden="true">💉</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 border-t border-[#F2E9D2] pt-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleReminderForVaccine(nextCandidate)}
                    className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[10px] font-extrabold ${
                      savedNextRem ? 'bg-[#16A34A] text-white' : 'bg-[#F97316] text-white'
                    }`}
                  >
                    {savedNextRem ? <BellOff className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
                    <span>
                      {savedNextRem
                        ? te ? 'సేవ్ అయింది' : 'Saved (Off)'
                        : te ? 'రిమైండర్' : 'Alert'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddPhoneAlarm(nextCandidate, activeTime)}
                    className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#14532D] px-1.5 text-[10px] font-extrabold text-white"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>{te ? 'ఫోన్ అలారం' : 'Phone Alarm'}</span>
                  </button>

                  <a
                    href={buildVaccineWhatsAppReminderUrl({
                      batchName: batch.name,
                      vaccineDay: nextCandidate.day,
                      vaccineNameTe: nextCandidate.nameTe,
                      vaccineNameEn: nextCandidate.nameEn,
                      dueDate: nextDueIso,
                      remindTime: activeTime,
                      phone: farmerProfile?.mobile,
                      te,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl border border-[#16A34A]/35 bg-[#16A34A]/10 px-1.5 text-[10px] font-extrabold text-[#14532D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </section>
          )}

          {/* Vet Editable Schedule Toggle */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#14532D]">
              {te ? 'పూర్తి టీకా పట్టిక' : 'Vaccine Timeline'}
            </h2>
            <button
              type="button"
              onClick={() => setEditingSchedule((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#14532D]/25 bg-white px-2.5 text-[11px] font-extrabold text-[#14532D]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{editingSchedule ? (te ? 'పూర్తి' : 'Done') : te ? 'వెట్ ఎడిట్' : 'Edit (Vet)'}</span>
            </button>
          </div>

          {editingSchedule && (
            <form onSubmit={handleAddCustomScheduleItem} className="ncare-card space-y-2.5 p-3.5">
              <p className="text-xs font-bold text-[#14532D]">
                {te ? 'కొత్త / కస్టమ్ టీకా జోడించండి' : 'Add / Edit Custom Vaccine'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={newDay}
                  onChange={(e) => setNewDay(e.target.value)}
                  placeholder={te ? 'రోజు' : 'Day'}
                  className="min-h-[40px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-sm font-bold tabular-nums"
                />
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={te ? 'టీకా పేరు' : 'Vaccine name'}
                  className="col-span-2 min-h-[40px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-sm font-bold"
                />
              </div>
              <input
                type="text"
                value={newMethod}
                onChange={(e) => setNewMethod(e.target.value)}
                placeholder={te ? 'ఇచ్చే విధానం (కంటి చుక్క / నీరు)' : 'Method (eye drop / water)'}
                className="min-h-[40px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-xs font-semibold"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-[42px] flex-1 rounded-xl bg-[#14532D] text-xs font-extrabold text-white"
                >
                  {te ? 'జోడించు' : 'Save Item'}
                </button>
                {batch.customVaccineSchedule && (
                  <button
                    type="button"
                    onClick={() => onUpdateBatchSchedule(batch.id, undefined)}
                    className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-white px-3 text-xs font-bold text-[#4B5C50]"
                  >
                    {te ? 'డిఫాల్ట్' : 'Reset'}
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Vertical Timeline List */}
          <section className="ncare-card p-4">
            <div className="relative">
              <div className="pointer-events-none absolute bottom-6 left-[11px] top-6 w-[2px] bg-[#E6DCBE]" />

              <div className="space-y-1">
                {schedule.map((v) => {
                  const status = getVaccineItemStatus(batch, v.day);
                  const statusMeta = getVaccineStatusMeta(status, language);
                  const isDone = status === 'done';
                  const dueIso = addDaysISO(batch.startDate, v.day - 1);
                  const remId = makeReminderId(batch.id, v.day);
                  const rowRem = reminders.find((r) => r.id === remId && r.enabled);
                  const logEntry = batch.vaccineLogs?.find((l) => l.day === v.day);

                  return (
                    <div
                      key={v.day}
                      className="relative flex items-start justify-between gap-2 border-b border-[#F2E9D2] py-3 last:border-b-0"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="relative z-10 mt-0.5 shrink-0 rounded-full bg-white p-0.5">
                          {status === 'done' ? (
                            <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                          ) : status === 'overdue' ? (
                            <AlertCircle className="h-5 w-5 text-[#DC2626]" />
                          ) : status === 'due-today' ? (
                            <Clock className="h-5 w-5 text-[#F97316]" />
                          ) : (
                            <Clock className={`h-5 w-5 ${statusMeta.textClass}`} />
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="text-[15px] font-bold leading-snug text-[#1A1F1C]">
                            {te ? v.nameTe : v.nameEn}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B5C50] tabular-nums">
                            <span>
                              {te ? `రోజు ${v.day}` : `Day ${v.day}`} ·{' '}
                              {formatShortDate(dueIso, language)}
                            </span>
                            {!isDone && status !== 'not-recorded' && rowRem && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A]/15 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#14532D]">
                                <BellRing className="h-2.5 w-2.5" />
                                {formatTime12h(rowRem.remindTime)}
                              </span>
                            )}
                          </p>
                          {isDone && logEntry && (
                            <p className="mt-0.5 text-[10.5px] font-semibold text-[#15803D]">
                              {formatShortDate(logEntry.date, language)} · {logEntry.doses}{' '}
                              {te ? 'డోసులు' : 'doses'}
                              {logEntry.note ? ` · ${logEntry.note}` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusMeta.pillClass}`}>
                          {statusMeta.label}
                        </span>
                        <div className="flex items-center gap-1">
                          {editingSchedule ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveScheduleItem(v.day)}
                              aria-label="Remove schedule item"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : isDone ? (
                            <button
                              type="button"
                              onClick={() => onToggleVaccine(batch.id, v.day)}
                              className="rounded-lg border border-[#EAE0C8] bg-white px-2 py-1 text-[10px] font-bold text-[#4B5C50]"
                            >
                              {te ? 'మార్చు' : 'Undo'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openMarkModal(v)}
                              className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-[10.5px] font-extrabold text-white"
                            >
                              {te ? 'ఇచ్చాను' : 'Mark as Done'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1] px-4 py-3 text-center text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'ప్రతి టీకాకు ముందు రోజు మరియు ఆ రోజు ఉదయం 8:00 AM వద్ద రిమైండర్ ఆటోమేటిక్‌గా సేవ్ అవుతుంది.'
              : 'Reminders are saved automatically for 1 day before and due day at 8:00 AM.'}
          </div>
        </>
      )}

      {/* Mark as Done / ఇచ్చాను Modal */}
      {markingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setMarkingItem(null)}
        >
          <form
            onSubmit={handleConfirmMarkDone}
            className="w-full max-w-[350px] space-y-3 rounded-[24px] border border-[#EAE0C8] bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#14532D]">
                {te ? 'టీకా ఇచ్చాను' : 'Mark as Done'}
              </h2>
              <button
                type="button"
                onClick={() => setMarkingItem(null)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFE7CE] text-[#14532D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'తేదీ' : 'Date'}
              </label>
              <input
                type="date"
                required
                value={markDate}
                max={getTodayISO()}
                onChange={(e) => setMarkDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'టీకా పేరు' : 'Vaccine name'}
              </label>
              <input
                type="text"
                required
                value={markName}
                onChange={(e) => setMarkName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'డోసుల సంఖ్య' : 'Dose count'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={markDoses}
                onChange={(e) => setMarkDoses(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-sm font-extrabold tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
                {te ? 'గమనిక (ఐచ్ఛికం)' : 'Note (optional)'}
              </label>
              <input
                type="text"
                value={markNote}
                onChange={(e) => setMarkNote(e.target.value)}
                placeholder={te ? 'ఉదా: ఉదయం నీటిలో ఇచ్చాము' : 'e.g. Given in morning water'}
                className="min-h-[44px] w-full rounded-xl border border-[#D7CCB0] bg-white px-3 text-xs font-semibold"
              />
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-2xl bg-[#16A34A] text-sm font-extrabold text-white shadow-sm"
            >
              {te ? 'సేవ్ చేయి' : 'Save'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
