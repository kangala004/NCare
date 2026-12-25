import { useState } from 'react';
import {
  AlertCircle,
  BellOff,
  BellRing,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MessageCircle,
} from 'lucide-react';
import { NCARE_VACCINE_PLAN } from '../../data/ncareData';
import type { Batch, FarmerProfile, Language, VaccineReminder } from '../../types';
import { addDaysISO, daysDiffFromToday, formatShortDate, getTodayISO } from '../../utils/storage';
import {
  buildVaccineWhatsAppReminderUrl,
  downloadVaccineCalendarAlarm,
  formatTime12h,
  makeReminderId,
  requestAndShowTestNotification,
} from '../../utils/vaccineReminders';

interface VaccinationScreenProps {
  batches: Batch[];
  initialBatchId?: string;
  language: Language;
  farmerProfile?: FarmerProfile;
  reminders: VaccineReminder[];
  onSaveReminder: (reminder: VaccineReminder) => void;
  onRemoveReminder: (reminderId: string) => void;
  onToggleVaccine: (batchId: string, day: number) => void;
}

export function VaccinationScreen({
  batches,
  initialBatchId,
  language,
  farmerProfile,
  reminders,
  onSaveReminder,
  onRemoveReminder,
  onToggleVaccine,
}: VaccinationScreenProps) {
  const te = language === 'te';
  const [selectedBatchId, setSelectedBatchId] = useState(
    initialBatchId && batches.some((b) => b.id === initialBatchId)
      ? initialBatchId
      : batches[0]?.id || ''
  );
  const [remindTime, setRemindTime] = useState('08:00');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const batch = batches.find((b) => b.id === selectedBatchId) || batches[0];

  if (!batch) {
    return (
      <div className="ncare-card p-8 text-center">
        <p className="text-base font-bold text-[#4B5C50]">
          {te ? 'ముందుగా ఒక Batch జోడించండి.' : 'Please add a batch first.'}
        </p>
      </div>
    );
  }

  const nextVaccine = NCARE_VACCINE_PLAN.find(
    (v) => !batch.completedVaccines.includes(v.day)
  );
  const nextDueIso = nextVaccine
    ? addDaysISO(batch.startDate, nextVaccine.day - 1)
    : '';
  const nextRemId = nextVaccine ? makeReminderId(batch.id, nextVaccine.day) : '';
  const savedNextRem = reminders.find((r) => r.id === nextRemId && r.enabled);
  const activeTime = savedNextRem?.remindTime || remindTime;

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 3800);
  };

  const handleToggleReminderForVaccine = async (v: (typeof NCARE_VACCINE_PLAN)[number]) => {
    const id = makeReminderId(batch.id, v.day);
    const existing = reminders.find((r) => r.id === id && r.enabled);
    if (existing) {
      onRemoveReminder(id);
      showToast(te ? 'రిమైండర్ తొలగించబడింది.' : 'Reminder removed.');
      return;
    }

    const dueDate = addDaysISO(batch.startDate, v.day - 1);
    const newReminder: VaccineReminder = {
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
    };
    onSaveReminder(newReminder);

    const perm = await requestAndShowTestNotification(
      te ? `SV Farms: రిమైండర్ సేవ్ అయింది` : 'SV Farms: Reminder Saved',
      `${batch.name} · ${te ? v.nameTe : v.nameEn} (${formatShortDate(dueDate, language)} ${formatTime12h(remindTime)})`
    );

    if (perm === 'granted') {
      showToast(
        te
          ? `రిమైండర్ సేవ్ అయింది! యాప్ మూసినా మోగాలంటే "ఫోన్ అలారం (.ics)" నొక్కండి.`
          : 'Saved & notified! Tap "Phone Alarm (.ics)" for offline phone ring.'
      );
    } else {
      showToast(
        te
          ? 'యాప్ లోపల రిమైండర్ సేవ్ అయింది! ఫోన్ అలారం కోసం ".ics" బటన్ నొక్కండి.'
          : 'Saved in app! Use "Phone Alarm (.ics)" so your phone rings offline.'
      );
    }
  };

  const handleAddPhoneAlarm = (v: (typeof NCARE_VACCINE_PLAN)[number], timeStr = activeTime) => {
    const dueDate = addDaysISO(batch.startDate, v.day - 1);
    downloadVaccineCalendarAlarm({
      batchName: batch.name,
      vaccineDay: v.day,
      vaccineNameTe: v.nameTe,
      vaccineNameEn: v.nameEn,
      dueDate,
      remindTime: timeStr,
    });
    // Also persist in-app reminder so both stay in sync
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
        ? 'క్యాలెండర్ అలారం ఫైల్ డౌన్‌లోడ్ అయింది — ఓపెన్ చేసి Save చేయండి!'
        : 'Calendar alarm (.ics) downloaded — open it to add phone alarm!'
    );
  };

  const savedActiveCount = reminders.filter((r) => {
    if (!r.enabled) return false;
    const b = batches.find((item) => item.id === r.batchId);
    return Boolean(b && !b.completedVaccines.includes(r.vaccineDay));
  }).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? 'టీకా షెడ్యూల్' : 'Vaccination Schedule'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te
              ? `సేవ్ చేసిన రిమైండర్లు: ${savedActiveCount} · రోజులు 1–84`
              : `Saved reminders: ${savedActiveCount} · Days 1–84`}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#14532D]">
          <CalendarDays className="h-5 w-5" />
        </div>
      </div>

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

      {feedbackMsg && (
        <div className="rounded-2xl border border-[#16A34A]/40 bg-[#16A34A]/10 px-3.5 py-2.5 text-[12px] font-bold text-[#14532D]">
          {feedbackMsg}
        </div>
      )}

      {/* Top Next Vaccine Highlight Card with REAL Reminder Controls */}
      {nextVaccine && (
        <section className="ncare-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 bg-[#14532D] px-4 py-2.5 text-sm font-bold text-white">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">📅</span>
              <span>{te ? 'తదుపరి టీకా' : 'Next Vaccine'}</span>
            </span>
            {savedNextRem && (
              <span className="rounded-full bg-[#16A34A] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFFDF0]">
                {te ? `రిమైండర్ ఆన్ ✓ ${formatTime12h(savedNextRem.remindTime)}` : `ON ✓ ${formatTime12h(savedNextRem.remindTime)}`}
              </span>
            )}
          </div>

          <div className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {te ? `రోజు ${nextVaccine.day}` : `Day ${nextVaccine.day}`}
                </p>
                <h2 className="mt-0.5 text-[20px] font-bold text-[#14532D]">
                  {nextVaccine.nameTe}
                </h2>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {nextVaccine.nameEn}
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
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E8F5E9] text-3xl">
                <span aria-hidden="true">💉</span>
              </div>
            </div>

            {/* Real Reminder Action Buttons */}
            <div className="grid grid-cols-3 gap-1.5 border-t border-[#F2E9D2] pt-3">
              <button
                type="button"
                onClick={() => void handleToggleReminderForVaccine(nextVaccine)}
                className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[10px] font-extrabold transition-colors ${
                  savedNextRem
                    ? 'bg-[#16A34A] text-[#FFFDF0]'
                    : 'bg-[#F97316] text-[#FFFDF0]'
                }`}
              >
                {savedNextRem ? <BellOff className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
                <span>
                  {savedNextRem
                    ? te ? 'ఆన్ ఉంది (ఆపండి)' : 'Saved (Off)'
                    : te ? 'యాప్ రిమైండర్' : 'Save Alert'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleAddPhoneAlarm(nextVaccine, activeTime)}
                className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#14532D] px-1.5 text-[10px] font-extrabold text-[#FFFDF0]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>{te ? 'ఫోన్ అలారం' : 'Phone Alarm'}</span>
              </button>

              <a
                href={buildVaccineWhatsAppReminderUrl({
                  batchName: batch.name,
                  vaccineDay: nextVaccine.day,
                  vaccineNameTe: nextVaccine.nameTe,
                  vaccineNameEn: nextVaccine.nameEn,
                  dueDate: nextDueIso,
                  remindTime: activeTime,
                  phone: farmerProfile?.mobile,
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

      {/* Vertical Timeline List */}
      <section className="ncare-card p-4">
        <div className="relative">
          <div className="pointer-events-none absolute bottom-6 left-[11px] top-6 w-[2px] bg-[#E6DCBE]" />

          <div className="space-y-1">
            {NCARE_VACCINE_PLAN.map((v) => {
              const isDone = batch.completedVaccines.includes(v.day);
              const dueIso = addDaysISO(batch.startDate, v.day - 1);
              const diff = daysDiffFromToday(dueIso);
              const remId = makeReminderId(batch.id, v.day);
              const rowRem = reminders.find((r) => r.id === remId && r.enabled);

              const status = isDone
                ? 'done'
                : diff === 0
                  ? 'today'
                  : diff < 0
                    ? 'pending'
                    : 'upcoming';

              return (
                <div
                  key={v.day}
                  className="relative flex items-center justify-between gap-2 border-b border-[#F2E9D2] py-3 last:border-b-0"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="relative z-10 mt-0.5 shrink-0 rounded-full bg-white p-0.5">
                      {status === 'done' ? (
                        <CheckCircle2 className="h-5 w-5 text-[#14532D]" />
                      ) : status === 'today' ? (
                        <Clock className="h-5 w-5 animate-due-blink text-[#FF7A00]" />
                      ) : status === 'pending' ? (
                        <AlertCircle className="h-5 w-5 text-[#C62828]" />
                      ) : (
                        <Clock className="h-5 w-5 text-[#FF7A00]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-[16px] font-bold leading-snug text-[#1A1F1C]">
                        {v.nameTe}
                      </p>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {v.nameEn}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B5C50] tabular-nums">
                        <span>
                          {te ? `వయసు: ${v.day} రోజులు` : `Age: ${v.day} days`} ·{' '}
                          {formatShortDate(dueIso, language)}
                        </span>
                        {!isDone && rowRem && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#16A34A]/15 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#14532D]">
                            <BellRing className="h-2.5 w-2.5" />
                            {formatTime12h(rowRem.remindTime)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isDone && (
                      <button
                        type="button"
                        onClick={() => handleAddPhoneAlarm(v, rowRem?.remindTime || remindTime)}
                        title={te ? 'ఫోన్ క్యాలెండర్ అలారం (.ics)' : 'Add Phone Calendar Alarm (.ics)'}
                        aria-label={te ? 'ఫోన్ అలారం జోడించండి' : 'Add Phone Alarm'}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                          rowRem
                            ? 'border-[#16A34A] bg-[#16A34A] text-[#FFFDF0]'
                            : 'border-[#14532D]/20 bg-[#FFFDF0] text-[#14532D]'
                        }`}
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleVaccine(batch.id, v.day)}
                      className={`min-h-[38px] rounded-full px-3 py-1 text-center transition-colors ${
                        status === 'done'
                          ? 'bg-[#DCFCE7] text-[#14532D]'
                          : status === 'pending'
                            ? 'bg-[#F1F5F9] text-[#475569]'
                            : 'bg-[#FFEDD5] text-[#C2410C]'
                      }`}
                    >
                      <span className="block text-[11px] font-bold leading-tight">
                        {status === 'done'
                          ? te ? 'పూర్తయింది' : 'Done'
                          : status === 'today'
                            ? te ? 'ఈరోజు' : 'Today'
                            : status === 'pending'
                              ? te ? 'పెండింగ్' : 'Pending'
                              : te ? 'వస్తుంది' : 'Upcoming'}
                      </span>
                      <span className="block text-[9px] font-semibold opacity-80">
                        {status === 'done'
                          ? 'Completed'
                          : status === 'pending'
                            ? 'Pending'
                            : 'Upcoming'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1] px-4 py-3 text-center text-xs font-semibold text-[#4B5C50]">
        {te
          ? 'యాప్ మూసినా ఫోన్‌లో అలారం రావడానికి "ఫోన్ అలారం" (.ics) నొక్కి మీ క్యాలెండర్‌లో Save చేయండి.'
          : 'Tap "Phone Alarm" (.ics) to save a real calendar alarm that rings even when the app is closed.'}
      </div>
    </div>
  );
}
