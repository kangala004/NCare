import { useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Info,
  Syringe,
  AlertCircle,
} from 'lucide-react';
import { VACCINE_SCHEDULE } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { Language, VaccineState } from '../types';
import {
  addDaysISO,
  daysDiffFromToday,
  downloadVaccineICS,
  formatShortDate,
  getTodayISO,
} from '../utils/storage';

interface VaccineCalendarScreenProps {
  language: Language;
  state: VaccineState;
  onChange: (next: VaccineState) => void;
}

export function VaccineCalendarScreen({
  language,
  state,
  onChange,
}: VaccineCalendarScreenProps) {
  const copy = UI_COPY[language].vaccines;
  const [reminderFeedback, setReminderFeedback] = useState('');

  const hatchDate = state.hatchDate || getTodayISO();
  const completedCount = state.completedIds.length;
  const totalCount = VACCINE_SCHEDULE.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const toggleDone = (id: string) => {
    const exists = state.completedIds.includes(id);
    const completedIds = exists
      ? state.completedIds.filter((item) => item !== id)
      : [...state.completedIds, id];
    onChange({ ...state, completedIds });
  };

  const handleToggleReminders = async () => {
    if (state.remindersEnabled) {
      onChange({ ...state, remindersEnabled: false });
      setReminderFeedback('');
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          onChange({ ...state, remindersEnabled: true });
          const nextDue = VACCINE_SCHEDULE.find(
            (v) => !state.completedIds.includes(v.id)
          );
          if (nextDue) {
            const dueIso = addDaysISO(hatchDate, nextDue.dayStart - 1);
            new Notification(UI_COPY[language].appName, {
              body: `${language === 'te' ? nextDue.nameTe : nextDue.nameEn} · ${formatShortDate(dueIso, language)}`,
              icon: '/pwa-192x192.png',
            });
          }
          setReminderFeedback(
            language === 'te'
              ? 'రిమైండర్లు ఆన్ చేయబడ్డాయి!'
              : 'Reminders enabled!'
          );
          return;
        }
      } catch {
        // Fallback silently to in-app reminder banner
      }
    }

    onChange({ ...state, remindersEnabled: true });
    setReminderFeedback(
      language === 'te'
        ? 'యాప్ రిమైండర్లు ఆన్ అయ్యాయి. ఫోన్ అలర్ట్ కోసం .ics ఫైల్ డౌన్‌లోడ్ చేయండి.'
        : 'In-app reminders on. Use the .ics button to add phone calendar alerts.'
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1A2B20] sm:text-3xl">{copy.title}</h1>
        <p className="mt-1 text-sm text-[#4E6254] sm:text-base">{copy.subtitle}</p>
      </div>

      {/* Top Controls Card */}
      <section className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="hatch-date"
              className="block text-sm font-bold text-[#1A2B20]"
            >
              {copy.hatchDateLabel}
            </label>
            <input
              id="hatch-date"
              type="date"
              value={hatchDate}
              onChange={(e) => onChange({ ...state, hatchDate: e.target.value })}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base font-semibold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...state, hatchDate: getTodayISO() })}
                className="rounded-lg bg-[#E6F2EC] px-2.5 py-1 text-xs font-semibold text-[#1F6B43] hover:bg-[#D1E8DC]"
              >
                {copy.presetToday}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...state, hatchDate: addDaysISO(getTodayISO(), -7) })
                }
                className="rounded-lg bg-[#EEF2EC] px-2.5 py-1 text-xs font-semibold text-[#4E6254] hover:bg-[#E2E7DF]"
              >
                {copy.presetWeekAgo}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...state, hatchDate: addDaysISO(getTodayISO(), -30) })
                }
                className="rounded-lg bg-[#EEF2EC] px-2.5 py-1 text-xs font-semibold text-[#4E6254] hover:bg-[#E2E7DF]"
              >
                {copy.presetMonthAgo}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="batch-name"
              className="block text-sm font-bold text-[#1A2B20]"
            >
              {copy.batchLabel}
            </label>
            <input
              id="batch-name"
              type="text"
              value={state.batchName}
              onChange={(e) => onChange({ ...state, batchName: e.target.value })}
              placeholder={copy.batchPlaceholder}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base text-[#1A2B20] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="chick-count"
              className="block text-sm font-bold text-[#1A2B20]"
            >
              {copy.countLabel}
            </label>
            <input
              id="chick-count"
              type="number"
              min={1}
              max={10000}
              value={state.birdCount}
              onChange={(e) =>
                onChange({
                  ...state,
                  birdCount: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Progress + Reminder Actions */}
        <div className="mt-5 flex flex-col gap-4 border-t border-[#E2E7DF] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <div className="flex items-center justify-between text-xs font-bold text-[#4E6254]">
              <span>{copy.progressLabel}</span>
              <span className="tabular-nums text-[#1A2B20]">
                {completedCount} / {totalCount} ({progressPct}%)
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF2EC]">
              <div
                className="h-full rounded-full bg-[#1F6B43] transition-transform duration-200 origin-left"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleToggleReminders}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                state.remindersEnabled
                  ? 'bg-[#E6F2EC] text-[#1F6B43] border border-[#1F6B43]/30'
                  : 'bg-[#1F6B43] text-white hover:bg-[#175333]'
              }`}
            >
              {state.remindersEnabled ? (
                <BellRing className="h-4 w-4 shrink-0" />
              ) : (
                <Bell className="h-4 w-4 shrink-0" />
              )}
              <span>
                {state.remindersEnabled ? copy.remindersOn : copy.enableReminders}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadVaccineICS(hatchDate, state.batchName, VACCINE_SCHEDULE, language)
              }
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4DDD1] bg-white px-4 py-2 text-sm font-semibold text-[#1A2B20] transition-colors hover:bg-[#F7F8F5] whitespace-nowrap"
            >
              <CalendarPlus className="h-4 w-4 shrink-0 text-[#1F6B43]" />
              <span>{copy.downloadIcs}</span>
            </button>
          </div>
        </div>

        {reminderFeedback && (
          <p className="mt-3 text-xs font-semibold text-[#1F6B43]">{reminderFeedback}</p>
        )}
      </section>

      {/* Reminder Tip */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#E2E7DF] bg-[#FAFBF9] px-4 py-3 text-xs font-semibold text-[#4E6254] sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1F6B43]" />
        <p>{copy.reminderNote}</p>
      </div>

      {/* Vaccine Schedule List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {VACCINE_SCHEDULE.map((vaccine) => {
          const isDone = state.completedIds.includes(vaccine.id);
          const dueStartIso = addDaysISO(hatchDate, vaccine.dayStart - 1);
          const dueEndIso = addDaysISO(hatchDate, vaccine.dayEnd - 1);
          const diff = daysDiffFromToday(dueStartIso);

          const statusType = isDone
            ? 'done'
            : diff < -2
              ? 'overdue'
              : diff <= 1
                ? 'today'
                : 'upcoming';

          return (
            <article
              key={vaccine.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                isDone
                  ? 'border-[#1F6B43]/30 bg-[#F4F8F5]'
                  : statusType === 'overdue'
                    ? 'border-[#FECACA] bg-[#FEF2F2]/60'
                    : statusType === 'today'
                      ? 'border-[#F59E0B]/50 bg-[#FFFBEB]/70'
                      : 'border-[#E2E7DF] bg-white'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold tabular-nums text-[#4E6254]">
                    <Syringe className="h-4 w-4 text-[#1F6B43] shrink-0" />
                    <span>
                      {copy.dayLabel}{' '}
                      {vaccine.dayStart === vaccine.dayEnd
                        ? vaccine.dayStart
                        : `${vaccine.dayStart}–${vaccine.dayEnd}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {statusType === 'done'
                        ? copy.statusDone
                        : statusType === 'overdue'
                          ? `${copy.statusOverdue} (${Math.abs(diff)} ${copy.daysAgo})`
                          : statusType === 'today'
                            ? copy.statusToday
                            : `${diff} ${copy.daysLeft}`}
                    </span>
                  </div>

                  {statusType === 'done' ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#1F6B43]" />
                  ) : statusType === 'overdue' ? (
                    <AlertCircle className="h-5 w-5 shrink-0 text-[#B91C1C]" />
                  ) : (
                    <Clock className="h-5 w-5 shrink-0 text-[#B45309]" />
                  )}
                </div>

                <h2
                  className={`mt-2 text-lg font-bold ${
                    isDone ? 'text-[#4E6254] line-through' : 'text-[#1A2B20]'
                  }`}
                >
                  {language === 'te' ? vaccine.nameTe : vaccine.nameEn}
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-[#1F6B43]">
                  {language === 'te' ? vaccine.diseaseTe : vaccine.diseaseEn}
                </p>

                <dl className="mt-3 space-y-1.5 text-sm text-[#4E6254]">
                  <div>
                    <span className="font-semibold text-[#1A2B20]">{copy.dueLabel} </span>
                    <span className="tabular-nums">
                      {formatShortDate(dueStartIso, language)}
                      {vaccine.dayStart !== vaccine.dayEnd
                        ? ` – ${formatShortDate(dueEndIso, language)}`
                        : ''}
                    </span>
                  </div>
                  <p>{language === 'te' ? vaccine.routeTe : vaccine.routeEn}</p>
                  <p className="text-xs leading-relaxed">
                    {language === 'te' ? vaccine.noteTe : vaccine.noteEn}
                  </p>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => toggleDone(vaccine.id)}
                className={`mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors ${
                  isDone
                    ? 'border border-[#1F6B43]/30 bg-white text-[#1F6B43] hover:bg-[#E6F2EC]'
                    : 'bg-[#1F6B43] text-white hover:bg-[#175333]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{isDone ? copy.markUndo : copy.markDone}</span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
