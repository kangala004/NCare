import { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CalendarDays,
  ChevronRight,
  PhoneCall,
  Stethoscope,
  ThermometerSun,
  TrendingUp,
  UserRoundCheck,
} from 'lucide-react';
import { ASSETS, VACCINE_SCHEDULE } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { FarmEntry, Language, ScreenId, VaccineState } from '../types';
import { addDaysISO, daysDiffFromToday, formatShortDate } from '../utils/storage';

interface HomeScreenProps {
  language: Language;
  onNavigate: (screen: ScreenId) => void;
  vaccineState: VaccineState;
  farmEntries: FarmEntry[];
}

export function HomeScreen({
  language,
  onNavigate,
  vaccineState,
  farmEntries,
}: HomeScreenProps) {
  const copy = UI_COPY[language];
  const [heroError, setHeroError] = useState(false);

  const tiles: Array<{
    id: ScreenId;
    title: string;
    desc: string;
    icon: typeof Stethoscope;
    accentBg: string;
    accentText: string;
  }> = [
    {
      id: 'symptoms',
      title: copy.home.tiles.symptoms.title,
      desc: copy.home.tiles.symptoms.desc,
      icon: Stethoscope,
      accentBg: 'bg-[#E6F2EC]',
      accentText: 'text-[#1F6B43]',
    },
    {
      id: 'vaccines',
      title: copy.home.tiles.vaccines.title,
      desc: copy.home.tiles.vaccines.desc,
      icon: CalendarDays,
      accentBg: 'bg-[#EBF1E8]',
      accentText: 'text-[#2D6237]',
    },
    {
      id: 'chick-care',
      title: copy.home.tiles.chickCare.title,
      desc: copy.home.tiles.chickCare.desc,
      icon: ThermometerSun,
      accentBg: 'bg-[#FEF3C7]',
      accentText: 'text-[#9A4E08]',
    },
    {
      id: 'feed',
      title: copy.home.tiles.feed.title,
      desc: copy.home.tiles.feed.desc,
      icon: Calculator,
      accentBg: 'bg-[#EFECE3]',
      accentText: 'text-[#5C4924]',
    },
    {
      id: 'tracker',
      title: copy.home.tiles.tracker.title,
      desc: copy.home.tiles.tracker.desc,
      icon: TrendingUp,
      accentBg: 'bg-[#E6F2EC]',
      accentText: 'text-[#175333]',
    },
    {
      id: 'ask-vet',
      title: copy.home.tiles.askVet.title,
      desc: copy.home.tiles.askVet.desc,
      icon: UserRoundCheck,
      accentBg: 'bg-[#E9EFEA]',
      accentText: 'text-[#1A2B20]',
    },
  ];

  // Compute next pending vaccine if hatch date is set
  const nextVaccine = vaccineState.hatchDate
    ? VACCINE_SCHEDULE.find((v) => !vaccineState.completedIds.includes(v.id))
    : undefined;
  const nextDueIso = nextVaccine
    ? addDaysISO(vaccineState.hatchDate, nextVaccine.dayStart - 1)
    : '';
  const nextDiff = nextDueIso ? daysDiffFromToday(nextDueIso) : null;

  // Compute quick farm summary
  const totalSales = farmEntries.reduce((sum, e) => sum + e.sales, 0);
  const totalCost = farmEntries.reduce((sum, e) => sum + e.feedCost, 0);
  const totalEggs = farmEntries.reduce((sum, e) => sum + e.eggs, 0);
  const netBalance = totalSales - totalCost;

  return (
    <div className="space-y-7">
      {/* Hero Banner */}
      <section className="overflow-hidden rounded-3xl border border-[#E2E7DF] bg-white lg:grid lg:grid-cols-12 lg:items-stretch">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1F6B43] lg:col-span-6 lg:aspect-auto lg:min-h-[300px]">
          {!heroError ? (
            <img
              src={ASSETS.hero}
              alt={language === 'te' ? 'ఆరోగ్యకరమైన నాటు కోళ్లు' : 'Healthy free-range Indian country chickens'}
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1F6B43] to-[#175333] p-6 text-white">
              <Stethoscope className="h-16 w-16 opacity-70" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent lg:hidden" />
          <div className="absolute bottom-3 left-4 right-4 lg:hidden">
            <p className="text-xs font-semibold text-white/95">{copy.appSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-col justify-center p-5 sm:p-7 lg:col-span-6 lg:p-10">
          <p className="hidden text-xs font-semibold text-[#1F6B43] lg:block">
            {copy.appSubtitle}
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-snug tracking-tight text-[#1A2B20] sm:text-3xl lg:mt-2 lg:text-4xl [text-wrap:balance]">
            {copy.home.heroTitle}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#4E6254] sm:text-base">
            {copy.home.heroDesc}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('symptoms')}
              className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-xl bg-[#1F6B43] px-6 py-3 text-base font-bold text-white transition-colors hover:bg-[#175333] active:scale-[0.98]"
            >
              <Stethoscope className="h-5 w-5 shrink-0" />
              <span className="whitespace-nowrap">{copy.home.startCheck}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>

          <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#4E6254]">
            <PhoneCall className="h-4 w-4 shrink-0 text-[#1F6B43]" />
            <span>
              {copy.helplineLabel}{' '}
              <a href="tel:1962" className="text-[#1F6B43] underline underline-offset-2 tabular-nums">
                {copy.helplineValue}
              </a>
            </span>
          </p>
        </div>
      </section>

      {/* Optional Quick Farm Snapshot */}
      {(nextVaccine || farmEntries.length > 0) && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {nextVaccine && (
            <button
              type="button"
              onClick={() => onNavigate('vaccines')}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E7DF] bg-white p-4 text-left transition-colors hover:border-[#1F6B43]/40"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#4E6254]">{copy.home.summaryNextVaccine}</p>
                <p className="mt-1 truncate text-base font-bold text-[#1A2B20]">
                  {language === 'te' ? nextVaccine.nameTe : nextVaccine.nameEn}
                </p>
                <p className="mt-0.5 text-xs text-[#4E6254] tabular-nums">
                  {formatShortDate(nextDueIso, language)}
                  {nextDiff !== null && (
                    <>
                      {' · '}
                      {nextDiff < 0
                        ? `${Math.abs(nextDiff)} ${copy.vaccines.daysAgo}`
                        : nextDiff === 0
                          ? copy.vaccines.statusToday
                          : `${nextDiff} ${copy.vaccines.daysLeft}`}
                    </>
                  )}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#4E6254]" />
            </button>
          )}

          {farmEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E7DF] bg-white p-4 text-left transition-colors hover:border-[#1F6B43]/40"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#4E6254]">
                  {netBalance >= 0 ? copy.home.summaryNetProfit : copy.home.summaryNetLoss}
                </p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    netBalance >= 0 ? 'text-[#1F6B43]' : 'text-[#B91C1C]'
                  }`}
                >
                  ₹{Math.abs(netBalance).toLocaleString('en-IN')}
                </p>
                <p className="mt-0.5 text-xs text-[#4E6254] tabular-nums">
                  {copy.home.summaryEggs}: {totalEggs.toLocaleString('en-IN')}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#4E6254]" />
            </button>
          )}
        </section>
      )}

      {/* 6 Big Tiles */}
      <section aria-labelledby="home-tiles-heading">
        <h2
          id="home-tiles-heading"
          className="mb-4 text-lg font-bold text-[#1A2B20] sm:text-xl"
        >
          {copy.home.tilesHeading}
        </h2>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onNavigate(tile.id)}
                className="group flex min-h-[148px] flex-col items-start justify-between rounded-2xl border border-[#E2E7DF] bg-white p-4 text-left transition-colors hover:border-[#1F6B43]/50 hover:bg-[#FCFDFB] active:scale-[0.98] sm:min-h-[164px] sm:p-6"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl sm:h-14 sm:w-14 ${tile.accentBg} ${tile.accentText}`}
                >
                  <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />
                </div>

                <div className="mt-4 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold leading-snug text-[#1A2B20] sm:text-lg">
                      {tile.title}
                    </h3>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#4E6254] transition-transform group-hover:translate-x-0.5 sm:h-5 sm:w-5" />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#4E6254] sm:text-sm">
                    {tile.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Plain Vet Disclaimer */}
      <p className="text-center text-xs font-semibold text-[#4E6254]">
        {copy.disclaimerShort}
      </p>
    </div>
  );
}
