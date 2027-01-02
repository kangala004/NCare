export type WeatherStressLevel =
  | 'severe-heat'
  | 'heat'
  | 'rain'
  | 'cold'
  | 'wind'
  | 'normal';

export interface WeatherLocationPreset {
  id: string;
  nameTe: string;
  nameEn: string;
  state: 'TS' | 'AP';
  lat: number;
  lng: number;
}

export const WEATHER_LOCATIONS: WeatherLocationPreset[] = [
  { id: 'warangal', nameTe: 'వరంగల్', nameEn: 'Warangal', state: 'TS', lat: 17.9689, lng: 79.5941 },
  { id: 'hyderabad', nameTe: 'హైదరాబాద్', nameEn: 'Hyderabad', state: 'TS', lat: 17.385, lng: 78.4867 },
  { id: 'karimnagar', nameTe: 'కరీంనగర్', nameEn: 'Karimnagar', state: 'TS', lat: 18.4386, lng: 79.1288 },
  { id: 'khammam', nameTe: 'ఖమ్మం', nameEn: 'Khammam', state: 'TS', lat: 17.2473, lng: 80.1514 },
  { id: 'nalgonda', nameTe: 'నల్గొండ', nameEn: 'Nalgonda', state: 'TS', lat: 17.0575, lng: 79.2684 },
  { id: 'nizamabad', nameTe: 'నిజామాబాద్', nameEn: 'Nizamabad', state: 'TS', lat: 18.6725, lng: 78.0941 },
  { id: 'mahbubnagar', nameTe: 'మహబూబ్‌నగర్', nameEn: 'Mahbubnagar', state: 'TS', lat: 16.7488, lng: 78.0035 },
  { id: 'vijayawada', nameTe: 'విజయవాడ', nameEn: 'Vijayawada', state: 'AP', lat: 16.5062, lng: 80.648 },
  { id: 'guntur', nameTe: 'గుంటూరు', nameEn: 'Guntur', state: 'AP', lat: 16.3067, lng: 80.4365 },
  { id: 'kurnool', nameTe: 'కర్నూలు', nameEn: 'Kurnool', state: 'AP', lat: 15.8281, lng: 78.0373 },
  { id: 'rajahmundry', nameTe: 'రాజమండ్రి', nameEn: 'Rajahmundry', state: 'AP', lat: 17.0005, lng: 81.804 },
  { id: 'tirupati', nameTe: 'తిరుపతి', nameEn: 'Tirupati', state: 'AP', lat: 13.6288, lng: 79.4192 },
];

export interface DailyForecastItem {
  date: string;
  maxC: number;
  minC: number;
  rainProb: number;
  weatherCode: number;
}

export interface LiveWeatherData {
  lat: number;
  lng: number;
  locationTe: string;
  locationEn: string;
  isGps: boolean;
  tempC: number;
  apparentC: number;
  humidity: number;
  precipitationMm: number;
  windKmh: number;
  weatherCode: number;
  rainProbToday: number;
  forecast: DailyForecastItem[];
  fetchedAt: number;
}

export interface WeatherCareAdvice {
  level: WeatherStressLevel;
  badgeTe: string;
  badgeEn: string;
  titleTe: string;
  titleEn: string;
  summaryTe: string;
  summaryEn: string;
  tipsTe: string[];
  tipsEn: string[];
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeBgClass: string;
}

const CACHE_KEY = 'sv_farms_weather_cache_v1';
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

export function getWeatherCache(): LiveWeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveWeatherData;
    if (
      typeof parsed?.tempC !== 'number' ||
      typeof parsed?.lat !== 'number' ||
      !Array.isArray(parsed?.forecast)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isWeatherCacheFresh(data: LiveWeatherData | null): boolean {
  if (!data) return false;
  return Date.now() - data.fetchedAt < CACHE_TTL_MS;
}

export function saveWeatherCache(data: LiveWeatherData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues for weather cache
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestPresetName(
  lat: number,
  lng: number
): { nameTe: string; nameEn: string } {
  let best = WEATHER_LOCATIONS[0];
  let bestKm = Infinity;
  for (const loc of WEATHER_LOCATIONS) {
    const km = haversineKm(lat, lng, loc.lat, loc.lng);
    if (km < bestKm) {
      bestKm = km;
      best = loc;
    }
  }
  if (bestKm <= 25) {
    return { nameTe: `${best.nameTe} (GPS)`, nameEn: `${best.nameEn} (GPS)` };
  }
  return {
    nameTe: `${best.nameTe} దగ్గర`,
    nameEn: `Near ${best.nameEn}`,
  };
}

export function getWeatherCondition(code: number): {
  emoji: string;
  labelTe: string;
  labelEn: string;
  isRain: boolean;
} {
  if (code === 0) return { emoji: '☀️', labelTe: 'ఎండగా ఉంది', labelEn: 'Clear Sky', isRain: false };
  if (code === 1 || code === 2) return { emoji: '⛅', labelTe: 'పాక్షిక మేఘాలు', labelEn: 'Partly Cloudy', isRain: false };
  if (code === 3) return { emoji: '☁️', labelTe: 'మేఘావృతం', labelEn: 'Cloudy', isRain: false };
  if (code === 45 || code === 48) return { emoji: '🌫️', labelTe: 'పొగమంచు', labelEn: 'Foggy', isRain: false };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', labelTe: 'చినుకులు', labelEn: 'Light Drizzle', isRain: true };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { emoji: '🌧️', labelTe: 'వర్షం', labelEn: 'Rain', isRain: true };
  }
  if (code >= 95) return { emoji: '⛈️', labelTe: 'ఉరుములతో వర్షం', labelEn: 'Thunderstorm', isRain: true };
  return { emoji: '🌤️', labelTe: 'సాధారణ వాతావరణం', labelEn: 'Mild Weather', isRain: false };
}

export async function fetchLiveWeather(
  lat: number,
  lng: number,
  locationTe: string,
  locationEn: string,
  isGps: boolean
): Promise<LiveWeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lng.toFixed(4))}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&forecast_days=4&timezone=auto`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Weather API status ${res.status}`);
    }
    const json = await res.json();
    const cur = json.current ?? {};
    const daily = json.daily ?? {};
    const dates: string[] = Array.isArray(daily.time) ? daily.time : [];

    const forecast: DailyForecastItem[] = dates.slice(0, 3).map((d, idx) => ({
      date: d,
      maxC: Math.round(Number(daily.temperature_2m_max?.[idx] ?? cur.temperature_2m ?? 30)),
      minC: Math.round(Number(daily.temperature_2m_min?.[idx] ?? 22)),
      rainProb: Math.round(Number(daily.precipitation_probability_max?.[idx] ?? 0)),
      weatherCode: Number(daily.weather_code?.[idx] ?? cur.weather_code ?? 0),
    }));

    const data: LiveWeatherData = {
      lat,
      lng,
      locationTe,
      locationEn,
      isGps,
      tempC: Math.round(Number(cur.temperature_2m ?? 30)),
      apparentC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m ?? 30)),
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 50)),
      precipitationMm: Number(cur.precipitation ?? 0),
      windKmh: Math.round(Number(cur.wind_speed_10m ?? 10)),
      weatherCode: Number(cur.weather_code ?? 0),
      rainProbToday: forecast[0]?.rainProb ?? 0,
      forecast,
      fetchedAt: Date.now(),
    };

    saveWeatherCache(data);
    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function getNattuKodiWeatherAdvice(weather: LiveWeatherData): WeatherCareAdvice {
  const cond = getWeatherCondition(weather.weatherCode);
  const todayMin = weather.forecast[0]?.minC ?? weather.tempC;
  const todayMax = weather.forecast[0]?.maxC ?? weather.tempC;

  // 1. Severe heat stress
  if (weather.tempC >= 38 || weather.apparentC >= 40 || todayMax >= 40) {
    return {
      level: 'severe-heat',
      badgeTe: 'తీవ్ర వేడి',
      badgeEn: 'High Heat',
      titleTe: 'తీవ్ర వేడి హెచ్చరిక — వెంటనే ORS నీరు ఇవ్వండి!',
      titleEn: 'Severe Heat Stress — Give ORS & Cool Water!',
      summaryTe: 'నాటుకోళ్లకు వడదెబ్బ ప్రమాదం ఉంది. మధ్యాహ్నం దాణా ఆపి చల్లని నీరు పెట్టండి.',
      summaryEn: 'High heat stroke risk for birds. Pause afternoon feeding and keep shade cool.',
      tipsTe: [
        'తాగునీటిలో ORS / ఎలక్ట్రోలైట్స్ + బెల్లం లేదా నిమ్మరసం కలిపి రోజుకు 3 సార్లు మార్చండి.',
        'మధ్యాహ్నం 12–4 గంటల మధ్య దాణా వేయకండి; ఉదయం 6 గం. & సాయంత్రం 5:30 గం.కు ఇవ్వండి.',
        'షెడ్ పైకప్పుపై తడి గోనెసంచులు వేసి, చెట్ల నీడలో మాత్రమే తిరగనివ్వండి.',
        'పక్షులు నోరు తెరిచి ఊపిరి పీలుస్తుంటే విటమిన్-C నీరు వెంటనే అందించండి.',
      ],
      tipsEn: [
        'Mix ORS / electrolytes with jaggery or lemon in cool water; refresh 3 times a day.',
        'Skip feeding from 12–4 PM; feed early morning (6 AM) and evening (5:30 PM).',
        'Place wet gunny bags on the shed roof and ensure tree shade for free-range birds.',
        'If birds pant heavily, provide Vitamin C drops immediately.',
      ],
      bgClass: 'bg-[#FEF2F2]',
      borderClass: 'border-[#FCA5A5]',
      textClass: 'text-[#991B1B]',
      badgeBgClass: 'bg-[#DC2626] text-white',
    };
  }

  // 2. Rain & dampness alert
  if (cond.isRain || weather.precipitationMm > 0.2 || weather.rainProbToday >= 65) {
    return {
      level: 'rain',
      badgeTe: 'వర్షం అలర్ట్',
      badgeEn: 'Rain Alert',
      titleTe: 'వర్షం & తేమ జాగ్రత్త — కోళ్ల షెడ్ పొడిగా ఉంచండి',
      titleEn: 'Rain & Dampness — Keep Shed Litter Dry',
      summaryTe: 'తడి వల్ల కాక్సిడియోసిస్ (రక్త విరేచనాలు) & జలుబు వచ్చే అవకాశం ఉంది.',
      summaryEn: 'Wet litter increases Coccidiosis and cold risk in Nattu Kodi.',
      tipsTe: [
        'చిన్న పిల్లలను వర్షంలో బయటకు పంపకండి; షెడ్ చుట్టూ టార్పాలిన్ పరదాలు కట్టండి.',
        'తడి అయిన నేలపై పొడి వరిపొట్టు మరియు కొంచెం సున్నం చల్లండి.',
        'తడిచిన దాణా వేయకండి — ఫంగస్ వల్ల కోళ్లకు విషప్రభావం కలుగుతుంది.',
        'తాగునీటిలో కొద్దిగా పసుపు లేదా అల్లం/వెల్లుల్లి రసం ఇవ్వడం మంచిది.',
      ],
      tipsEn: [
        'Keep young chicks indoors; shield mesh sides with tarpaulin curtains.',
        'Spread dry paddy husk and light lime over damp litter patches.',
        'Never feed damp grains — mold causes severe digestive illness.',
        'Add a pinch of turmeric or light garlic water for immunity.',
      ],
      bgClass: 'bg-[#EFF6FF]',
      borderClass: 'border-[#93C5FD]',
      textClass: 'text-[#1E3A8A]',
      badgeBgClass: 'bg-[#2563EB] text-white',
    };
  }

  // 3. Moderate heat alert
  if (weather.tempC >= 34 || weather.apparentC >= 36 || todayMax >= 36) {
    return {
      level: 'heat',
      badgeTe: 'వేడి జాగ్రత్త',
      badgeEn: 'Heat Watch',
      titleTe: 'వేడి పెరుగుతోంది — చల్లని తాగునీరు ఉంచండి',
      titleEn: 'Warm Day — Keep Fresh Cool Water Ready',
      summaryTe: 'మధ్యాహ్న ఎండకు గుడ్ల ఉత్పత్తి తగ్గకుండా తగినన్ని నీడ & నీరు ఏర్పాటు చేయండి.',
      summaryEn: 'Protect egg laying and flock comfort with shade and electrolytes.',
      tipsTe: [
        'మధ్యాహ్నం నీటి తొట్లను నీడలో పెట్టి 2 సార్లు చల్లని నీరు మార్చండి.',
        'వారానికి 2–3 రోజులు ఎలక్ట్రోలైట్స్ లేదా బెల్లం నీరు తాగించండి.',
        'తాజా ఆకుకూరలు / అజోల్లా సాయంత్రం వేళలో అదనంగా ఇవ్వండి.',
      ],
      tipsEn: [
        'Keep waterers in full shade and refill with cool water twice daily.',
        'Give electrolyte or light jaggery water 2–3 times this week.',
        'Offer extra greens or azolla during cooler evening hours.',
      ],
      bgClass: 'bg-[#FFF7ED]',
      borderClass: 'border-[#FDBA74]',
      textClass: 'text-[#9A3412]',
      badgeBgClass: 'bg-[#FF7A00] text-white',
    };
  }

  // 4. Cold night / chick brooding alert
  if (weather.tempC <= 18 || todayMin <= 15) {
    return {
      level: 'cold',
      badgeTe: 'చలి జాగ్రత్త',
      badgeEn: 'Cold Alert',
      titleTe: 'చలి ఎక్కువగా ఉంది — చిన్న పిల్లలకు వెచ్చదనం ఇవ్వండి',
      titleEn: 'Cold Weather — Protect Chicks & Close Curtains',
      summaryTe: 'రాత్రి చలి వల్ల నాటుకోడి పిల్లలకు జలుబు, CRD సమస్య రావచ్చు.',
      summaryEn: 'Cool nights can trigger respiratory colds and CRD in young chicks.',
      tipsTe: [
        '1–21 రోజుల కోడి పిల్లల దగ్గర బల్బ్ (బ్రూడింగ్) వేసి వెచ్చగా ఉంచండి.',
        'రాత్రి 7 గం. నుండి ఉదయం 7 గం. వరకు షెడ్ జాలీలకు గోనెసంచుల పరదాలు కట్టండి.',
        'ఉదయం చల్లని నీటికి బదులు సాధారణ/కొద్దిగా వెచ్చని నీరు అందించండి.',
      ],
      tipsEn: [
        'Keep brooding bulbs active for 1–21 day old chicks throughout the night.',
        'Lower gunny/curtain covers on mesh sides from 7 PM to 7 AM.',
        'Offer room-temperature fresh water in the morning instead of cold water.',
      ],
      bgClass: 'bg-[#EEF2FF]',
      borderClass: 'border-[#A5B4FC]',
      textClass: 'text-[#312E81]',
      badgeBgClass: 'bg-[#4338CA] text-white',
    };
  }

  // 5. Strong winds alert
  if (weather.windKmh >= 30) {
    return {
      level: 'wind',
      badgeTe: 'గాలి అలర్ట్',
      badgeEn: 'Windy',
      titleTe: 'బలమైన గాలులు — షెడ్ పైకప్పు & పరదాలు చెక్ చేయండి',
      titleEn: 'Strong Winds — Check Shed Roof & Tarpaulins',
      summaryTe: 'గాలుల వల్ల దుమ్ము & కోళ్ల ఒత్తిడి పెరగవచ్చు.',
      summaryEn: 'High gusts raise dust and stress young flocks.',
      tipsTe: [
        'షెడ్ రేకులు, కర్రలు, పరదాలు గట్టిగా కట్టి ఉన్నాయో లేదో చూడండి.',
        'దుమ్ము లోపలికి రాకుండా గాలి వీచే వైపు పరదాలు దించండి.',
        'నీటి తొట్లను సురక్షితంగా స్థిరంగా ఉంచండి.',
      ],
      tipsEn: [
        'Verify roof sheets, poles, and side curtains are tied down securely.',
        'Lower the windward curtain to block blowing dust.',
        'Keep waterers anchored so birds do not spill them.',
      ],
      bgClass: 'bg-[#FFFBEB]',
      borderClass: 'border-[#FCD34D]',
      textClass: 'text-[#92400E]',
      badgeBgClass: 'bg-[#D97706] text-white',
    };
  }

  // 6. Normal / ideal weather
  return {
    level: 'normal',
    badgeTe: 'అనుకూలం',
    badgeEn: 'Good',
    titleTe: 'నాటుకోళ్లకు అనుకూల వాతావరణం',
    titleEn: 'Comfortable Weather for Nattu Kodi',
    summaryTe: 'సాధారణ దాణా, స్వేచ్ఛగా మేత (Free-range) & శుభ్రమైన నీరు కొనసాగించండి.',
    summaryEn: 'Continue regular feed, free-range grazing, and clean drinking water.',
    tipsTe: [
      'రోజూ ఉదయం & సాయంత్రం శుభ్రమైన తాగునీరు మార్చండి.',
      'ఉదయం 7–11 గం. మధ్య స్వేచ్ఛగా తిరగడానికి అనుకూలం.',
      'షెడ్‌లో గాలి ఆడేలా ఉంచి, వారం వారం సున్నం చల్లి శుభ్రం చేయండి.',
    ],
    tipsEn: [
      'Refresh clean drinking water every morning and evening.',
      'Ideal hours for free-range grazing are 7–11 AM.',
      'Maintain good airflow and weekly lime dusting inside the shed.',
    ],
    bgClass: 'bg-[#F0FDF4]',
    borderClass: 'border-[#BBF7D0]',
    textClass: 'text-[#14532D]',
    badgeBgClass: 'bg-[#14532D] text-white',
  };
}

export function buildWeatherWhatsAppText(weather: LiveWeatherData, te: boolean): string {
  const cond = getWeatherCondition(weather.weatherCode);
  const advice = getNattuKodiWeatherAdvice(weather);
  const tips = (te ? advice.tipsTe : advice.tipsEn).map((t) => `• ${t}`).join('\n');

  if (te) {
    return (
      `🐔 *KodiMitra - నాటుకోడి వాతావరణ హెచ్చరిక*\n` +
      `📍 ప్రాంతం: ${weather.locationTe}\n` +
      `${cond.emoji} ఉష్ణోగ్రత: ${weather.tempC}°C (${cond.labelTe})\n` +
      `💧 తేమ: ${weather.humidity}% | 🌧️ వర్షం అవకాశం: ${weather.rainProbToday}%\n\n` +
      `⚠️ *${advice.titleTe}*\n` +
      `${tips}\n\n` +
      `_KodiMitra · కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు_`
    );
  }

  return (
    `🐔 *KodiMitra - Nattu Kodi Weather Alert*\n` +
    `📍 Location: ${weather.locationEn}\n` +
    `${cond.emoji} Temp: ${weather.tempC}°C (${cond.labelEn})\n` +
    `💧 Humidity: ${weather.humidity}% | 🌧️ Rain chance: ${weather.rainProbToday}%\n\n` +
    `⚠️ *${advice.titleEn}*\n` +
    `${tips}\n\n` +
    `_KodiMitra · Poultry, Goat & Sheep Farm Companion_`
  );
}
