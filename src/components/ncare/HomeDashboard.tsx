import { useState } from 'react';
import {
  ArrowRight,
  Bird,
  CheckSquare,
  ChevronRight,
  Egg,
  Square,
  Stethoscope,
  Syringe,
  TrendingUp,
} from 'lucide-react';
import {
  ASSETS,
  getBatchAgeDays,
  NCARE_VACCINE_PLAN,
} from '../../data/ncareData';
import type { Language, NCareStore, ScreenId } from '../../types';
import { addDaysISO, daysDiffFromToday, getTodayISO } from '../../utils/storage';

interface HomeDashboardProps {
  store: NCareStore;
  language: Language;
  onNavigate: (screen: ScreenId) => void;
  onToggleTask: (task: 'feedDone' | 'waterDone' | 'eggsDone') => void;
}

export function HomeDashboard({
  store,
  language,
  onNavigate,
  onToggleTask,
}: HomeDashboardProps) {
  const te = language === 'te';
  const [heroErr, setHeroErr] = useState(false);

  const today = getTodayISO();
  const monthPrefix = today.slice(0, 7);

  const totalAlive = store.batches.reduce((sum, b) => sum + b.aliveCount, 0);
  const todayEggs = store.eggRecords[today] ?? 0;

  let nextDiff: number | null = null;
  let nextName = 'Ranikhet';
  store.batches.forEach((b) => {
    NCARE_VACCINE_PLAN.forEach((v) => {
      if (b.completedVaccines.includes(v.day)) return;
      const diff = daysDiffFromToday(addDaysISO(b.startDate, v.day - 1));
      if (nextDiff === null || diff < nextDiff) {
        nextDiff = diff;
        nextName = te ? v.nameTe.split(' ')[0] : v.nameEn;
      }
    });
  });

  const nextValue =
    nextDiff === null
      ? '0'
      : nextDiff < 0
        ? `${Math.abs(nextDiff)}`
        : nextDiff === 0
          ? te
            ? 'ఈరోజు'
            : 'Today'
          : `${nextDiff}`;

  const nextSub =
    nextDiff === null
      ? te
        ? 'పూర్తి'
        : 'Done'
      : nextDiff < 0
        ? te
          ? 'పెండింగ్'
          : 'Overdue'
        : nextDiff === 0
          ? nextName
          : te
            ? `రోజుల్లో`
            : `days`;

  const monthIncome = store.moneyEntries
    .filter((e) => e.date.startsWith(monthPrefix) && e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const monthExpense = store.moneyEntries
    .filter((e) => e.date.startsWith(monthPrefix) && e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const monthProfit = monthIncome - monthExpense;

  const avgAgeWeeks =
    store.batches.length > 0
      ? Math.round(
          store.batches.reduce((s, b) => s + getBatchAgeDays(b.startDate) / 7, 0) /
            store.batches.length
        )
      : 6;

  const tasks = [
    {
      key: 'feedDone' as const,
      label: te ? 'దాణా వేయి' : 'Give feed',
      sub: te ? 'ఉదయం & సాయంత్రం' : 'Morning & evening',
      done: store.dailyTasks.date === today ? store.dailyTasks.feedDone : false,
    },
    {
      key: 'waterDone' as const,
      label: te ? 'నీళ్ళు మార్చు' : 'Change water',
      sub: te ? 'శుభ్రమైన తాగునీరు' : 'Fresh clean water',
      done: store.dailyTasks.date === today ? store.dailyTasks.waterDone : false,
    },
    {
      key: 'eggsDone' as const,
      label: te ? 'గుడ్లు తీయి' : 'Collect eggs',
      sub: te ? 'గుడ్ల రికార్డు సేవ్ చేయండి' : 'Log daily count',
      done: store.dailyTasks.date === today ? store.dailyTasks.eggsDone : false,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Greeting Row with Farmer Circle Photo */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? 'నమస్కారం, రైతు గారు!' : 'Namaskaram, Farmer!'}
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-[#4B5C50]">
            {te ? 'తెలంగాణ · వరంగల్' : 'Telangana · Warangal'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Farmer profile & settings"
          className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#14532D] bg-[#14532D]/10 shadow-sm"
        >
          {/* Friendly village farmer portrait badge */}
          <svg viewBox="0 0 64 64" className="h-full w-full">
            <rect width="64" height="64" fill="#D9EAD3" />
            <circle cx="32" cy="27" r="11" fill="#8D5524" />
            <path d="M18 22c0-7 6-12 14-12s14 5 14 12H18z" fill="#FFF8E1" stroke="#14532D" strokeWidth="1.5" />
            <path d="M14 58c2-11 9-17 18-17s16 6 18 17" fill="#14532D" />
            <path d="M27 31c2.5 2 7.5 2 10 0" stroke="#FFF8E1" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </svg>
        </button>
      </div>

      {/* Green Farm Hero Banner matching left reference phone */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#14532D] shadow-[0_6px_18px_rgba(20,83,45,0.18)]">
        <div className="relative h-[160px] w-full">
          {!heroErr ? (
            <img
              src={ASSETS.hero}
              alt="Native country chicken farm"
              referrerPolicy="no-referrer"
              onError={() => setHeroErr(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-end bg-[#14532D] pr-6">
              <Bird className="h-16 w-16 text-white/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#14532D] via-[#14532D]/82 to-[#14532D]/15" />

          <div className="absolute inset-0 flex flex-col justify-between p-4">
            <h2 className="max-w-[68%] text-[20px] font-bold leading-snug text-white drop-shadow-sm">
              {te
                ? 'మీ నాటు కోళ్లు ఆరోగ్యంగా, లాభదాయకంగా!'
                : 'Healthy Flock, Better Farm Profit!'}
            </h2>

            <div className="inline-flex w-fit max-w-full items-center rounded-xl bg-[#FFF8E1]/95 px-3 py-1.5 text-[11px] font-bold text-[#14532D] shadow-xs">
              {te
                ? 'ఈ రోజు సూచన: నీరు శుభ్రంగా ఉంచండి'
                : "Today's Tip: Keep drinking water clean"}
            </div>
          </div>
        </div>
      </section>

      {/* 3 Small Stat Cards in a Single Row */}
      <section className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('batches')}
          className="ncare-card flex flex-col items-center px-2 py-3 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF3E0] text-[#FF7A00]">
            <Bird className="h-5 w-5" />
          </div>
          <p className="mt-1.5 text-[11px] font-bold leading-tight text-[#14532D]">
            {te ? 'మొత్తం కోళ్లు' : 'Total Birds'}
          </p>
          <p className="mt-0.5 text-[24px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {totalAlive}
          </p>
          <p className="mt-1 text-[10px] font-bold text-[#14532D]">
            ▲ {store.batches.length} {te ? 'బ్యాచ్‌లు' : 'batches'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('eggs')}
          className="ncare-card flex flex-col items-center px-2 py-3 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF8E1] text-[#D97706]">
            <Egg className="h-5 w-5" />
          </div>
          <p className="mt-1.5 text-[11px] font-bold leading-tight text-[#14532D]">
            {te ? 'ఈ రోజు గుడ్లు' : "Today's Eggs"}
          </p>
          <p className="mt-0.5 text-[24px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {todayEggs}
          </p>
          <p className="mt-1 text-[10px] font-bold text-[#14532D]">
            ▲ {te ? 'సేకరణ' : 'Collected'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vaccines')}
          className="ncare-card flex flex-col items-center px-2 py-3 text-center transition-transform active:scale-[0.98]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8F5E9] text-[#14532D]">
            <Syringe className="h-5 w-5" />
          </div>
          <p className="mt-1.5 text-[11px] font-bold leading-tight text-[#14532D]">
            {te ? 'తదుపరి టీకా' : 'Next Vaccine'}
          </p>
          <p className="mt-0.5 text-[22px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
            {nextValue}
          </p>
          <p className="mt-1 truncate max-w-full text-[10px] font-bold text-[#FF7A00]">
            {nextSub} · {nextName}
          </p>
        </button>
      </section>

      {/* Big Orange Full-Width AI Doctor Button */}
      <button
        type="button"
        onClick={() => onNavigate('ai-doctor')}
        className="flex min-h-[76px] w-full items-center justify-between gap-3 rounded-[22px] bg-[#FF7A00] px-4 py-3.5 text-left text-white shadow-[0_6px_18px_rgba(255,122,0,0.3)] transition-transform hover:bg-[#F57200] active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
            <Stethoscope className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <p className="text-[19px] font-extrabold leading-tight">
              {te ? 'AI డాక్టర్' : 'AI Doctor'}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white/95 leading-snug">
              {te
                ? 'కోడిని స్కాన్ చేసి వ్యాధి తెలుసుకోండి'
                : 'Scan chicken photo to check disease'}
            </p>
          </div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#FF7A00]">
          <ArrowRight className="h-5 w-5" strokeWidth={2.8} />
        </div>
      </button>

      {/* Feed Calculator Card matching reference */}
      <button
        type="button"
        onClick={() => onNavigate('feed')}
        className="ncare-card flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:border-[#14532D]/40"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-bold text-[#14532D]">
            {te ? 'మేత కాలిక్యులేటర్' : 'Feed Calculator'}
          </p>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te
              ? `Feed Calculator · సగటు ${avgAgeWeeks} వారాలు`
              : `Avg age ${avgAgeWeeks} wks · Daily grains & cost`}
          </p>
        </div>
        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#EAE0C8]">
          <img
            src={ASSETS.feedGrains}
            alt="Feed grains"
            className="h-full w-full object-cover"
          />
        </div>
      </button>

      {/* Disease Check Offline Card */}
      <button
        type="button"
        onClick={() => onNavigate('offline-check')}
        className="ncare-card flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:border-[#FF7A00]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3E0] text-[#FF7A00]">
            <Stethoscope className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[17px] font-bold text-[#14532D]">
              {te ? 'వ్యాధి చెక్ (Offline)' : 'Disease Check (Offline)'}
            </p>
            <p className="text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'లక్షణాలు ఎంచుకుని తక్షణ సలహా పొందండి'
                : 'Select symptoms without internet'}
            </p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#4B5C50]" />
      </button>

      {/* Monthly Profit Strip */}
      <button
        type="button"
        onClick={() => onNavigate('money')}
        className="flex w-full items-center justify-between gap-3 rounded-[20px] bg-[#14532D] px-5 py-4 text-left text-white shadow-sm"
      >
        <div>
          <p className="text-xs font-semibold text-[#FFE082]">
            {monthProfit >= 0
              ? te ? 'ఈ నెల లాభం · Monthly Profit' : 'This Month Profit'
              : te ? 'ఈ నెల నష్టం · Monthly Loss' : 'This Month Loss'}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
            Rs. {Math.abs(monthProfit).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-[#FFE082]">
          <TrendingUp className="h-6 w-6" />
        </div>
      </button>

      {/* Today's Tasks Checklist */}
      <section className="ncare-card p-4">
        <h2 className="text-[16px] font-bold text-[#14532D]">
          {te ? 'ఈ రోజు పనులు' : "Today's Tasks"}
          <span className="ml-1.5 text-xs font-normal text-[#4B5C50]">
            {te ? 'Daily checklist' : ''}
          </span>
        </h2>
        <div className="mt-3 space-y-2">
          {tasks.map((task) => (
            <button
              key={task.key}
              type="button"
              onClick={() => onToggleTask(task.key)}
              aria-pressed={task.done}
              className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                task.done
                  ? 'border-[#14532D]/25 bg-[#E8F5E9] text-[#14532D]'
                  : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
              }`}
            >
              {task.done ? (
                <CheckSquare className="h-5 w-5 shrink-0 text-[#14532D]" />
              ) : (
                <Square className="h-5 w-5 shrink-0 text-[#FF7A00]" />
              )}
              <div className="min-w-0">
                <p className={`text-[15px] font-bold ${task.done ? 'line-through' : ''}`}>
                  {task.label}
                </p>
                <p className="text-[11px] text-[#4B5C50]">{task.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
