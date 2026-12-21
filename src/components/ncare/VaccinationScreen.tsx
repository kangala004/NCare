import { useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  Syringe,
} from 'lucide-react';
import { NCARE_VACCINE_PLAN } from '../../data/ncareData';
import type { Batch, Language } from '../../types';
import { addDaysISO, daysDiffFromToday, formatShortDate } from '../../utils/storage';

interface VaccinationScreenProps {
  batches: Batch[];
  initialBatchId?: string;
  language: Language;
  onToggleVaccine: (batchId: string, day: number) => void;
}

export function VaccinationScreen({
  batches,
  initialBatchId,
  language,
  onToggleVaccine,
}: VaccinationScreenProps) {
  const te = language === 'te';
  const [selectedBatchId, setSelectedBatchId] = useState(
    initialBatchId && batches.some((b) => b.id === initialBatchId)
      ? initialBatchId
      : batches[0]?.id || ''
  );
  const [reminderSaved, setReminderSaved] = useState(false);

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

  const handleSetReminder = async () => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
      }
    } catch {
      // Fallback gracefully inside restricted webviews
    }
    setReminderSaved(true);
    setTimeout(() => setReminderSaved(false), 3000);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? 'టీకా షెడ్యూల్' : 'Vaccination Schedule'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'Vaccination Schedule · షెడ్యూల్' : 'Days 1, 7, 14, 21, 28, 42, 56, 84'}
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
                setReminderSaved(false);
              }}
              className={`min-h-[42px] rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0 ${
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

      {/* Top Next Vaccine Highlight Card matching Phone 4 */}
      {nextVaccine && (
        <section className="ncare-card overflow-hidden">
          <div className="flex items-center gap-2 bg-[#14532D] px-4 py-2.5 text-sm font-bold text-white">
            <CalendarDays className="h-4 w-4 text-[#FFE082]" />
            <span>{te ? 'తదుపరి టీకా' : 'Next Vaccine'}</span>
          </div>
          <div className="flex items-center justify-between gap-3 p-4">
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

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-xl border border-[#EAE0C8] bg-[#FFF8E1] px-3 py-1.5 text-xs font-bold text-[#1A1F1C] tabular-nums">
                  {formatShortDate(nextDueIso, language)}
                </span>
                <button
                  type="button"
                  onClick={handleSetReminder}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7A00] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#E56D00]"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>
                    {reminderSaved
                      ? te ? 'రిమైండర్ సెట్ అయింది ✓' : 'Reminder Set ✓'
                      : te ? 'రిమైండర్ పెట్టండి' : 'Set Reminder'}
                  </span>
                </button>
              </div>
            </div>
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E8F5E9] text-[#14532D]">
              <Syringe className="h-9 w-9 -rotate-45" />
            </div>
          </div>
        </section>
      )}

      {/* Vertical Timeline List matching Phone 4 */}
      <section className="ncare-card p-4">
        <div className="relative">
          {/* Continuous vertical timeline line */}
          <div className="pointer-events-none absolute bottom-6 left-[11px] top-6 w-[2px] bg-[#E6DCBE]" />

          <div className="space-y-1">
            {NCARE_VACCINE_PLAN.map((v) => {
              const isDone = batch.completedVaccines.includes(v.day);
              const dueIso = addDaysISO(batch.startDate, v.day - 1);
              const diff = daysDiffFromToday(dueIso);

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
                  className="relative flex items-center justify-between gap-3 py-3 border-b border-[#F2E9D2] last:border-b-0"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="relative z-10 mt-0.5 shrink-0 rounded-full bg-white p-0.5">
                      {status === 'done' ? (
                        <CheckCircle2 className="h-5 w-5 text-[#14532D]" />
                      ) : status === 'today' ? (
                        <Clock className="h-5 w-5 text-[#FF7A00] animate-due-blink" />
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
                      <p className="mt-0.5 text-[11px] text-[#4B5C50] tabular-nums">
                        {te ? `వయసు: ${v.day} రోజులు` : `Age: ${v.day} days`} ·{' '}
                        {formatShortDate(dueIso, language)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleVaccine(batch.id, v.day)}
                    className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1 text-center transition-colors ${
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
              );
            })}
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1] px-4 py-3 text-center text-xs font-semibold text-[#4B5C50]">
        {te
          ? 'టీకా వేసిన తేదీ నమోదు చేయండి, రిమైండర్ వస్తుంది.'
          : 'Tap any status pill to record completion and update reminders.'}
      </div>
    </div>
  );
}
