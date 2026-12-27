import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Share2,
  Thermometer,
  Umbrella,
  Wind,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { requestCurrentGps } from '../../utils/gps';
import {
  WEATHER_LOCATIONS,
  buildWeatherWhatsAppText,
  fetchLiveWeather,
  findNearestPresetName,
  getNattuKodiWeatherAdvice,
  getWeatherCache,
  getWeatherCondition,
  isWeatherCacheFresh,
  type LiveWeatherData,
  type WeatherLocationPreset,
} from '../../utils/weatherAlert';

interface WeatherAlertCardProps {
  language: Language;
}

function formatDayLabel(isoDate: string, idx: number, te: boolean): string {
  if (idx === 0) return te ? 'ఈరోజు' : 'Today';
  if (idx === 1) return te ? 'రేపు' : 'Tomorrow';
  try {
    const dt = new Date(`${isoDate}T00:00:00`);
    return dt.toLocaleDateString(te ? 'te-IN' : 'en-IN', { weekday: 'short' });
  } catch {
    return isoDate.slice(5);
  }
}

export function WeatherAlertCard({ language }: WeatherAlertCardProps) {
  const te = language === 'te';
  const [weather, setWeather] = useState<LiveWeatherData | null>(() => getWeatherCache());
  const [loading, setLoading] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const [showTownPicker, setShowTownPicker] = useState(false);

  const loadWeather = async (
    lat: number,
    lng: number,
    labelTe: string,
    labelEn: string,
    isGps: boolean
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const fresh = await fetchLiveWeather(lat, lng, labelTe, labelEn, isGps);
      setWeather(fresh);
    } catch {
      setErrorMsg(
        te
          ? 'వాతావరణ వివరాలు రాలేదు. ఇంటర్నెట్ చెక్ చేసి మళ్లీ ప్రయత్నించండి.'
          : 'Could not load live weather. Check internet and retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cached = getWeatherCache();
    if (cached && isWeatherCacheFresh(cached)) {
      setWeather(cached);
      return;
    }
    if (cached) {
      void loadWeather(
        cached.lat,
        cached.lng,
        cached.locationTe,
        cached.locationEn,
        cached.isGps
      );
      return;
    }
    // Try live GPS automatically; never hardcode Warangal
    setGpsBusy(true);
    requestCurrentGps(
      (coords) => {
        const nearest = findNearestPresetName(coords.lat, coords.lng);
        setGpsBusy(false);
        void loadWeather(coords.lat, coords.lng, nearest.nameTe, nearest.nameEn, true);
      },
      () => {
        setGpsBusy(false);
      },
      te,
      { highAccuracy: false }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUseGps = () => {
    setGpsBusy(true);
    setErrorMsg(null);
    requestCurrentGps(
      (coords) => {
        const nearest = findNearestPresetName(coords.lat, coords.lng);
        setGpsBusy(false);
        setShowTownPicker(false);
        void loadWeather(coords.lat, coords.lng, nearest.nameTe, nearest.nameEn, true);
      },
      (message) => {
        setGpsBusy(false);
        setErrorMsg(message);
      },
      te,
      { highAccuracy: false }
    );
  };

  const handleSelectTown = (loc: WeatherLocationPreset) => {
    setShowTownPicker(false);
    void loadWeather(loc.lat, loc.lng, loc.nameTe, loc.nameEn, false);
  };

  const handleRefresh = () => {
    if (weather) {
      void loadWeather(
        weather.lat,
        weather.lng,
        weather.locationTe,
        weather.locationEn,
        weather.isGps
      );
    } else {
      handleUseGps();
    }
  };

  const cond = weather ? getWeatherCondition(weather.weatherCode) : null;
  const advice = weather ? getNattuKodiWeatherAdvice(weather) : null;
  const isUrgent =
    advice?.level === 'severe-heat' ||
    advice?.level === 'rain' ||
    advice?.level === 'cold';

  const whatsappHref = weather
    ? `https://wa.me/?text=${encodeURIComponent(buildWeatherWhatsAppText(weather, te))}`
    : '#';

  return (
    <>
      {/* Compact Home Strip */}
      <button
        type="button"
        onClick={() => setOpenModal(true)}
        className={`flex w-full items-center justify-between gap-2.5 rounded-[16px] border px-3 py-2.5 text-left shadow-[0_2px_10px_rgba(20,83,45,0.06)] transition-transform active:scale-[0.99] ${
          advice ? `${advice.bgClass} ${advice.borderClass}` : 'border-[#EAE0C8] bg-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-[22px] shadow-xs">
            <span aria-hidden="true">{cond ? cond.emoji : '🌤️'}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[16px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
                {weather ? `${weather.tempC}°C` : '--°C'}
              </span>
              {advice && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none ${advice.badgeBgClass}`}
                >
                  {te ? advice.badgeTe : advice.badgeEn}
                </span>
              )}
              {isUrgent && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#DC2626] animate-pulse" />
              )}
            </div>
            <p className="mt-1 truncate text-[11px] font-semibold text-[#4B5C50]">
              {weather
                ? `${te ? weather.locationTe : weather.locationEn} · ${te ? cond?.labelTe : cond?.labelEn}${weather.rainProbToday >= 25 ? ` · 🌧 ${weather.rainProbToday}%` : ''}`
                : loading
                  ? te
                    ? 'వాతావరణం లోడ్ అవుతోంది...'
                    : 'Loading weather...'
                  : te
                    ? 'వాతావరణం & వేడి అలర్ట్ చూడండి'
                    : 'Tap for Weather & Heat Alert'}
            </p>
          </div>
        </div>
        <ChevronRight
          className={`h-4.5 w-4.5 shrink-0 ${advice ? advice.textClass : 'text-[#4B5C50]'}`}
        />
      </button>

      {/* Full Weather & Nattu Kodi Care Bottom Sheet */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setOpenModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={te ? 'వాతావరణం & నాటుకోడి అలర్ట్' : 'Weather & Nattu Kodi Alert'}
        >
          <div
            className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-t-[24px] bg-[#FFFBF0] p-4 shadow-2xl sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[17px] font-extrabold text-[#14532D]">
                  {te ? 'వాతావరణం & వేడి/చలి అలర్ట్' : 'Weather & Heat Stress Alert'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowTownPicker((v) => !v)}
                  className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-bold text-[#FF7A00]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {weather
                      ? te
                        ? weather.locationTe
                        : weather.locationEn
                      : te
                        ? 'ప్రాంతం ఎంచుకోండి'
                        : 'Select Location'}
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#4B5C50] underline">
                    {te ? 'మార్చు' : 'Change'}
                  </span>
                </button>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={gpsBusy || loading}
                  aria-label={te ? 'GPS లొకేషన్' : 'Use GPS location'}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#14532D] px-2.5 text-[11px] font-extrabold text-white disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{gpsBusy ? '...' : 'GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loading}
                  aria-label={te ? 'రీఫ్రెష్' : 'Refresh'}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#14532D] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  aria-label={te ? 'మూసివేయి' : 'Close'}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#4B5C50]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Error Notice */}
            {errorMsg && (
              <div className="mt-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11.5px] font-semibold text-[#991B1B]">
                {errorMsg}
              </div>
            )}

            {/* Quick Town Picker */}
            {showTownPicker && (
              <div className="mt-3 rounded-[16px] border border-[#EAE0C8] bg-white p-2.5">
                <p className="mb-2 text-[11px] font-bold text-[#4B5C50]">
                  {te ? 'మీ దగ్గరి పట్టణం ఎంచుకోండి:' : 'Select your nearest town:'}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {WEATHER_LOCATIONS.map((loc) => {
                    const active =
                      weather &&
                      !weather.isGps &&
                      Math.abs(weather.lat - loc.lat) < 0.05 &&
                      Math.abs(weather.lng - loc.lng) < 0.05;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => handleSelectTown(loc)}
                        className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-bold leading-tight transition-colors ${
                          active
                            ? 'border-[#14532D] bg-[#14532D] text-white'
                            : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#14532D]'
                        }`}
                      >
                        {te ? loc.nameTe : loc.nameEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Main Weather Summary Card */}
            {weather && cond && advice ? (
              <div className="mt-3 space-y-3">
                <div className="rounded-[16px] border border-[#EAE0C8] bg-white p-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-[40px] leading-none" aria-hidden="true">
                        {cond.emoji}
                      </span>
                      <div>
                        <p className="text-[30px] font-extrabold leading-none text-[#1A1F1C] tabular-nums">
                          {weather.tempC}°C
                        </p>
                        <p className="mt-1 text-[12px] font-bold text-[#4B5C50]">
                          {te ? cond.labelTe : cond.labelEn}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${advice.badgeBgClass}`}
                    >
                      {te ? advice.badgeTe : advice.badgeEn}
                    </span>
                  </div>

                  {/* 4-Metric Micro Strip */}
                  <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[#F2E9D2] pt-2.5 text-center">
                    <div className="rounded-lg bg-[#FFFBF0] px-1 py-1.5">
                      <Thermometer className="mx-auto h-3.5 w-3.5 text-[#FF7A00]" />
                      <p className="mt-0.5 text-[9.5px] font-semibold text-[#4B5C50]">
                        {te ? 'అనిపించేది' : 'Feels'}
                      </p>
                      <p className="text-[12px] font-extrabold text-[#1A1F1C] tabular-nums">
                        {weather.apparentC}°C
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFBF0] px-1 py-1.5">
                      <Droplets className="mx-auto h-3.5 w-3.5 text-[#2563EB]" />
                      <p className="mt-0.5 text-[9.5px] font-semibold text-[#4B5C50]">
                        {te ? 'తేమ' : 'Humidity'}
                      </p>
                      <p className="text-[12px] font-extrabold text-[#1A1F1C] tabular-nums">
                        {weather.humidity}%
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFBF0] px-1 py-1.5">
                      <Umbrella className="mx-auto h-3.5 w-3.5 text-[#0284C7]" />
                      <p className="mt-0.5 text-[9.5px] font-semibold text-[#4B5C50]">
                        {te ? 'వర్షం' : 'Rain'}
                      </p>
                      <p className="text-[12px] font-extrabold text-[#1A1F1C] tabular-nums">
                        {weather.rainProbToday}%
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFBF0] px-1 py-1.5">
                      <Wind className="mx-auto h-3.5 w-3.5 text-[#14532D]" />
                      <p className="mt-0.5 text-[9.5px] font-semibold text-[#4B5C50]">
                        {te ? 'గాలి' : 'Wind'}
                      </p>
                      <p className="text-[12px] font-extrabold text-[#1A1F1C] tabular-nums">
                        {weather.windKmh} <span className="text-[9px]">km/h</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nattu Kodi Care Guidance Box */}
                <div
                  className={`rounded-[16px] border p-3 ${advice.bgClass} ${advice.borderClass}`}
                >
                  <p className={`text-[14px] font-extrabold leading-snug ${advice.textClass}`}>
                    {te ? advice.titleTe : advice.titleEn}
                  </p>
                  <p className="mt-1 text-[11.5px] font-semibold text-[#374151]">
                    {te ? advice.summaryTe : advice.summaryEn}
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {(te ? advice.tipsTe : advice.tipsEn).map((tip, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-[12px] font-semibold leading-snug text-[#1A1F1C]"
                      >
                        <span className="mt-0.5 text-[11px] font-extrabold text-[#14532D]">
                          ✓
                        </span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3-Day Forecast */}
                {weather.forecast.length > 0 && (
                  <div className="rounded-[16px] border border-[#EAE0C8] bg-white p-3">
                    <p className="mb-2 text-[12px] font-extrabold text-[#14532D]">
                      {te ? '3 రోజుల వాతావరణం' : '3-Day Forecast'}
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {weather.forecast.map((day, idx) => {
                        const dc = getWeatherCondition(day.weatherCode);
                        return (
                          <div
                            key={day.date}
                            className="rounded-xl border border-[#F2E9D2] bg-[#FFFDF7] px-2 py-2"
                          >
                            <p className="text-[11px] font-bold text-[#4B5C50]">
                              {formatDayLabel(day.date, idx, te)}
                            </p>
                            <p className="my-1 text-[20px] leading-none" aria-hidden="true">
                              {dc.emoji}
                            </p>
                            <p className="text-[12px] font-extrabold text-[#1A1F1C] tabular-nums">
                              {day.maxC}° <span className="font-semibold text-[#6B7280]">/ {day.minC}°</span>
                            </p>
                            <p className="mt-0.5 text-[10px] font-bold text-[#2563EB]">
                              🌧 {day.rainProb}%
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Share on WhatsApp Action */}
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-[13.5px] font-extrabold text-white shadow-sm transition-colors hover:bg-[#15803D]"
                >
                  <Share2 className="h-4 w-4" />
                  <span>
                    {te ? 'WhatsApp లో అలర్ట్ షేర్ చేయండి' : 'Share Alert on WhatsApp'}
                  </span>
                </a>
              </div>
            ) : (
              <div className="mt-4 rounded-[16px] border border-[#EAE0C8] bg-white p-6 text-center">
                <p className="text-[13px] font-bold text-[#4B5C50]">
                  {loading
                    ? te
                      ? 'లైవ్ వాతావరణం తీసుకుంటోంది...'
                      : 'Fetching live weather...'
                    : te
                      ? 'డేటా లేదు. రీఫ్రెష్ నొక్కండి లేదా GPS ఎంచుకోండి.'
                      : 'No data yet. Tap Refresh or GPS.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
