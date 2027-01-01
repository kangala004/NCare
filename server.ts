import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createOwnerListingsRouter } from './server/ownerListingsRouter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Allow reasonably sized compressed base64 images from mobile phones
app.use(express.json({ limit: '8mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BIRD_FLU_KEYWORDS = [
  'sudden mass death',
  'mass death',
  'many chickens died',
  'swollen blue comb',
  'blue comb',
  'purple comb',
  'bird flu',
  'avian influenza',
  'ఆకస్మికంగా చాలా',
  'అన్ని కోళ్లు చని',
  'చాలా కోళ్లు చని',
  'తల నీలంగా',
  'జట్టు నీలంగా',
  'నీలిరంగు',
  'బర్డ్ ఫ్లూ',
  'గుంపుగా చని',
  'ఒకేసారి చని',
];

function hasBirdFluRedFlag(symptoms: string[], description: string): boolean {
  const combined = [...symptoms, description].join(' ').toLowerCase();
  return BIRD_FLU_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Short, calm 1-2 sentence plain summary of what might be happening.',
    },
    isBirdFluAlert: {
      type: 'boolean',
      description:
        'True ONLY if symptoms strongly suggest avian influenza / bird flu (sudden mass deaths across flock, swollen blue/purple comb or wattles, sudden hemorrhage/neck twisting with high rapid mortality).',
    },
    birdFluAlertMessage: {
      type: 'string',
      description:
        'Urgent red-alert message telling the farmer to stop moving birds, isolate flock, avoid touching dead birds barehanded, and contact the local Animal Husbandry Officer immediately. Empty string if isBirdFluAlert is false.',
    },
    possibleConditions: {
      type: 'array',
      description:
        '2 to 4 possible country chicken conditions such as Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, or Marek’s disease.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Condition name in Telugu with English name in parentheses (or English when requested).',
          },
          likelihood: {
            type: 'string',
            description: 'One of: high, medium, low.',
          },
          reason: {
            type: 'string',
            description: 'Simple 1-sentence reason matching the selected symptoms or photo.',
          },
        },
        required: ['name', 'likelihood', 'reason'],
      },
    },
    firstAidSteps: {
      type: 'array',
      description:
        '4 to 6 simple, practical non-drug first-aid and farm management steps (isolation, clean water, warmth, disinfection, hygiene, electrolytes/ORS without any drug/antibiotic dose).',
      items: { type: 'string' },
    },
    whenToSeeVet: {
      type: 'array',
      description: '3 to 4 clear signs telling the farmer when to urgently consult a licensed veterinary doctor.',
      items: { type: 'string' },
    },
    preventionTips: {
      type: 'array',
      description: '2 to 3 simple preventive tips for the remaining healthy birds.',
      items: { type: 'string' },
    },
  },
  required: [
    'summary',
    'isBirdFluAlert',
    'birdFluAlertMessage',
    'possibleConditions',
    'firstAidSteps',
    'whenToSeeVet',
    'preventionTips',
  ],
};

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', createOwnerListingsRouter());

interface LiveMarketCacheEntry {
  expiresAt: number;
  payload: Record<string, unknown>;
}

const LIVE_MARKET_CACHE_TTL_MS = 30 * 60 * 1000;
const liveMarketCache = new Map<string, LiveMarketCacheEntry>();

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizePriceNumber(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(String(val ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function normalizeDelta(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, 16);
}

const LIVE_MARKET_SCHEMA = {
  type: 'object',
  properties: {
    summaryTe: {
      type: 'string',
      description: '1 short pure Telugu sentence noting these are regional indicative poultry market benchmarks.',
    },
    summaryEn: {
      type: 'string',
      description: '1 short pure English sentence noting these are regional indicative poultry market benchmarks.',
    },
    markets: {
      type: 'array',
      description: 'List of 5 to 6 Telangana and Andhra Pradesh poultry market rows.',
      items: {
        type: 'object',
        properties: {
          cityTe: { type: 'string' },
          cityEn: { type: 'string' },
          state: { type: 'string', description: 'Either TS or AP.' },
          eggPer100: { type: 'number' },
          eggTray12: { type: 'number' },
          naatuKodiPerKg: { type: 'number' },
          broilerPerKg: { type: 'number' },
          feedPerKg: { type: 'number' },
          eggDelta: { type: 'string' },
          chickenDelta: { type: 'string' },
          feedDelta: { type: 'string' },
          trend: { type: 'string', description: 'Either up or down.' },
        },
        required: [
          'cityTe',
          'cityEn',
          'state',
          'eggPer100',
          'eggTray12',
          'naatuKodiPerKg',
          'broilerPerKg',
          'feedPerKg',
          'eggDelta',
          'chickenDelta',
          'feedDelta',
          'trend',
        ],
      },
    },
  },
  required: ['summaryTe', 'summaryEn', 'markets'],
};

app.get('/api/live-market', async (req, res) => {
  try {
    const regionRaw = typeof req.query.region === 'string' ? req.query.region.toLowerCase() : 'all';
    const regionParam: 'all' | 'ts' | 'ap' =
      regionRaw === 'ts' || regionRaw === 'ap' ? regionRaw : 'all';
    const forceRefresh = req.query.force === '1' || req.query.force === 'true';

    const cached = liveMarketCache.get(regionParam);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Live market service key is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const regionLabel =
      regionParam === 'ts'
        ? 'Telangana (Hyderabad, Warangal, Karimnagar, Khammam, Nizamabad)'
        : regionParam === 'ap'
          ? 'Andhra Pradesh (Vijayawada, Guntur, Visakhapatnam, Kurnool, Nellore)'
          : 'Telangana & Andhra Pradesh (Hyderabad, Warangal, Karimnagar, Vijayawada, Guntur, Visakhapatnam)';

    const prompt = `Provide typical indicative regional benchmark poultry market rates (in INR) for ${regionLabel}.
Include for each city:
- cityTe (pure Telugu city name) and cityEn (English city name)
- state ("TS" or "AP")
- eggPer100 (typical wholesale NECC rate per 100 eggs in INR, realistic range 500–620)
- eggTray12 (typical pack of 12 eggs, around 70–95)
- naatuKodiPerKg (typical live native country chicken rate per kg in INR, range 290–380)
- broilerPerKg (typical live broiler chicken rate per kg in INR, range 170–240)
- feedPerKg (typical poultry feed rate per kg in INR, range 34–44)
- eggDelta, chickenDelta, feedDelta (short change string like "+₹5", "-₹3", or "—")
- trend ("up" or "down")
Clearly state in summaryTe (pure Telugu only) and summaryEn (pure English only) that these are indicative regional benchmark rates, not live exchange quotes.`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: prompt,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: LIVE_MARKET_SCHEMA,
          },
          store: false,
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const rawText = interaction.output_text?.trim() || '';
    if (!rawText) {
      throw new Error('Empty response received from market service');
    }

    const parsed = extractJsonObject(rawText);
    if (!parsed) {
      throw new Error('Could not parse market JSON response');
    }

    const markets = Array.isArray(parsed.markets)
      ? parsed.markets
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .map((m) => {
            const eggPer100 = normalizePriceNumber(m.eggPer100);
            const rawTray = normalizePriceNumber(m.eggTray12);
            const eggTray12 = rawTray > 0 ? rawTray : eggPer100 > 0 ? Math.round((eggPer100 / 100) * 12) : 0;
            return {
              cityTe: typeof m.cityTe === 'string' && m.cityTe.trim() ? m.cityTe.trim() : String(m.cityEn ?? 'మార్కెట్'),
              cityEn: typeof m.cityEn === 'string' && m.cityEn.trim() ? m.cityEn.trim() : String(m.cityTe ?? 'Market'),
              state: m.state === 'AP' ? 'AP' : 'TS',
              eggPer100,
              eggTray12,
              naatuKodiPerKg: normalizePriceNumber(m.naatuKodiPerKg),
              broilerPerKg: normalizePriceNumber(m.broilerPerKg),
              feedPerKg: normalizePriceNumber(m.feedPerKg),
              eggDelta: normalizeDelta(m.eggDelta),
              chickenDelta: normalizeDelta(m.chickenDelta),
              feedDelta: normalizeDelta(m.feedDelta),
              trend: m.trend === 'down' ? 'down' : 'up',
            };
          })
          .filter((m) => m.eggPer100 > 0 || m.naatuKodiPerKg > 0 || m.broilerPerKg > 0 || m.feedPerKg > 0)
      : [];

    if (markets.length === 0) {
      throw new Error('No market rate rows returned');
    }

    const payload = {
      updatedAt: new Date().toISOString(),
      region: regionParam,
      isEstimate: true,
      summaryTe: typeof parsed.summaryTe === 'string' ? parsed.summaryTe.trim() : '',
      summaryEn: typeof parsed.summaryEn === 'string' ? parsed.summaryEn.trim() : '',
      markets,
      sources: [],
    };

    liveMarketCache.set(regionParam, {
      expiresAt: Date.now() + LIVE_MARKET_CACHE_TTL_MS,
      payload,
    });

    res.json(payload);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort =
      (err instanceof Error && err.name === 'AbortError') ||
      message.toLowerCase().includes('abort');
    console.error('Live market fetch error:', message);
    const isRateLimit = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isAuthError = message.includes('401') || message.includes('403') || message.includes('API_KEY_INVALID');

    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort
        ? 'మార్కెట్ ధరల లోడ్ సమయం ముగిసింది. మళ్లీ ప్రయత్నించండి.'
        : isRateLimit
          ? 'ప్రస్తుతం ఎక్కువ అభ్యర్థనలు వస్తున్నాయి. కొద్దిసేపు ఆగి మళ్లీ ప్రయత్నించండి.'
          : isAuthError
            ? 'API కీ సమస్య ఉంది. Settings > Secrets లో API కీని తనిఖీ చేయండి.'
            : 'మార్కెట్ ధరలు పొందలేకపోయాము. దయచేసి ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
      details: message,
    });
  }
});

app.post('/api/symptom-check', async (req, res) => {
  try {
    const body = req.body ?? {};
    const symptoms: string[] = Array.isArray(body.symptoms)
      ? body.symptoms.filter((s: unknown): s is string => typeof s === 'string').slice(0, 20)
      : [];
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
    const language: 'te' | 'en' = body.language === 'en' ? 'en' : 'te';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const imageMimeType = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim() : '';

    if (symptoms.length === 0 && !description && !imageBase64) {
      res.status(400).json({
        error:
          language === 'te'
            ? 'దయచేసి కనీసం ఒక లక్షణం ఎంచుకోండి లేదా సమస్యను రాయండి / ఫోటో పెట్టండి.'
            : 'Please select at least one symptom, describe the issue, or attach a photo.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          language === 'te'
            ? 'AI సేవకు కీ అందుబాటులో లేదు. Settings > Secrets లో GEMINI_API_KEY తనిఖీ చేయండి.'
            : 'AI service key is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const allowedMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    const safeMimeType = imageMimeType === 'image/jpg' ? 'image/jpeg' : imageMimeType;
    const hasValidImage = Boolean(imageBase64 && allowedMimeTypes.has(safeMimeType));

    const systemInstruction =
      language === 'te'
        ? `You are a poultry health assistant for country chicken farmers in India. Reply only in simple Telugu. Never prescribe drug doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (నాటు కోళ్లు) conditions: రాణికెట్ (Ranikhet / Newcastle), కోడి అమ్మవారు (Fowl Pox), కాక్సిడియోసిస్ / రక్త విరేచనాలు (Coccidiosis), సీఆర్‌డీ / శ్వాసకోశ ఇబ్బంది (CRD), గంబోరో (Gumboro), మారెక్స్ (Marek's).
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean water, shade/warmth, dry clean litter, lime powder around shed, separating feeders/drinkers).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and very easy to read for rural farmers.`
        : `You are a poultry health assistant for country chicken farmers in India. Reply only in simple, clear English suitable for rural farmers. Never prescribe drug or antibiotic doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (Naatu Kollu) conditions: Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, Marek's disease.
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean drinking water, warmth/shade, clean dry bedding, biosecurity).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and easy to understand.`;

    const promptText = [
      `Selected symptoms: ${symptoms.length > 0 ? symptoms.join(', ') : 'None selected'}`,
      `Farmer description: ${description || 'Not provided'}`,
      hasValidImage
        ? 'An image of the chicken, comb, feathers, or droppings is attached. Examine visual signs carefully without guessing wildly.'
        : 'No photo attached.',
      'Return structured JSON matching the requested schema.',
    ].join('\n');

    const input: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    if (hasValidImage) {
      input.push({
        type: 'image',
        mime_type: safeMimeType,
        data: imageBase64,
      });
    }
    input.push({ type: 'text', text: promptText });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: 'gemini-helium',
          input,
          system_instruction: systemInstruction,
          store: false,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RESPONSE_SCHEMA,
          },
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Empty response received from Gemini');
    }

    const parsed = JSON.parse(rawText);
    const localRedFlag = hasBirdFluRedFlag(symptoms, description);
    const isBirdFluAlert = Boolean(parsed.isBirdFluAlert || localRedFlag);

    const defaultAlertMsg =
      language === 'te'
        ? 'హెచ్చరిక! ఈ లక్షణాలు బర్డ్ ఫ్లూ (ఏవియన్ ఇన్ఫ్లుయెంజా) కావచ్చనే అనుమానం ఉంది. వెంటనే స్థానిక పశుసంవర్ధక అధికారి / వెటర్నరీ డాక్టర్‌ను సంప్రదించండి (హెల్ప్‌లైన్: 1962). చనిపోయిన కోళ్లను చేతులతో తాకకండి మరియు కోళ్లను ఇతర ప్రాంతాలకు పంపకండి.'
        : 'URGENT ALERT: These symptoms may indicate Bird Flu (Avian Influenza). Contact your local Animal Husbandry Officer / Veterinary Doctor immediately (Helpline: 1962). Do not touch dead birds barehanded and do not move or sell any birds.';

    res.json({
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      isBirdFluAlert,
      birdFluAlertMessage: isBirdFluAlert
        ? (typeof parsed.birdFluAlertMessage === 'string' && parsed.birdFluAlertMessage.trim()) || defaultAlertMsg
        : '',
      possibleConditions: Array.isArray(parsed.possibleConditions) ? parsed.possibleConditions : [],
      firstAidSteps: Array.isArray(parsed.firstAidSteps) ? parsed.firstAidSteps : [],
      whenToSeeVet: Array.isArray(parsed.whenToSeeVet) ? parsed.whenToSeeVet : [],
      preventionTips: Array.isArray(parsed.preventionTips) ? parsed.preventionTips : [],
      disclaimer: 'ఇది సూచన మాత్రమే. వెటర్నరీ డాక్టర్‌ను సంప్రదించండి.',
      disclaimerEn: 'This is guidance only. Please consult a licensed veterinary doctor.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort =
      (err instanceof Error && err.name === 'AbortError') ||
      message.toLowerCase().includes('abort');
    console.error('Symptom check error:', message);
    const isRateLimit = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isAuthError = message.includes('401') || message.includes('403') || message.includes('API_KEY_INVALID');

    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort
        ? 'విశ్లేషణకు సమయం ఎక్కువగా పడుతోంది. దయచేసి మళ్లీ ప్రయత్నించండి.'
        : isRateLimit
          ? 'ప్రస్తుతం ఎక్కువ అభ్యర్థనలు వస్తున్నాయి. కొద్దిసేపు ఆగి మళ్లీ ప్రయత్నించండి.'
          : isAuthError
            ? 'API కీ సమస్య ఉంది. Settings > Secrets లో API కీని తనిఖీ చేయండి.'
            : 'సమాచారం విశ్లేషించలేకపోయాము. దయచేసి ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
      details: message,
    });
  }
});

const EMERGENCY_RED_FLAG_KEYWORDS = [
  'bloody dropping',
  'blood in stool',
  'bloody stool',
  'blood stool',
  'swollen eye',
  'eye swelling',
  'droopy head',
  'droopy neck',
  'drooping neck',
  'twisted neck',
  'torticollis',
  'sudden many death',
  'sudden death',
  'many deaths',
  'mass death',
  'many birds died',
  'gasping',
  'open mouth breathing',
  'struggling to breathe',
  'రక్తం రెట్ట',
  'రక్త విరేచన',
  'రక్తం',
  'కన్ను వాపు',
  'కంటి వాపు',
  'తల వాలి',
  'మెడ వాలి',
  'మెడ తిరగ',
  'మెడ వంకర',
  'ఆకస్మికంగా చాలా',
  'చాలా మరణాలు',
  'చాలా కోళ్లు చని',
  'ఒక్కసారిగా చని',
  'నోరు తెరిచి శ్వాస',
  'ఊపిరి ఆడ',
  'ఆయాసం',
];

const AI_DOCTOR_DISCLAIMER_TE =
  'ఇది అంచనా మాత్రమే, నిర్ధారణ కాదు. సందేహం ఉంటే వెట్‌ను సంప్రదించండి లేదా 1962 కు కాల్ చేయండి.';
const AI_DOCTOR_DISCLAIMER_EN =
  'This is an estimate only, not a confirmed diagnosis. If unsure, consult a vet or call 1962.';
const NO_CLEAR_SIGNS_TE = 'ఈ ఫోటోలో స్పష్టమైన లక్షణాలు కనిపించలేదు';
const NO_CLEAR_SIGNS_EN = 'No clear signs seen in this photo';

function hasEmergencyRedFlag(symptoms: string[], notes: string): boolean {
  const combined = [...symptoms, notes].join(' ').toLowerCase();
  if (!combined.trim()) return false;
  return EMERGENCY_RED_FLAG_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}

function sanitizeScanText(text: string, isTe: boolean): string {
  if (!text) return '';
  return text
    .replace(/\bdiagnosis\s+confirmed\b/gi, isTe ? 'ప్రాథమిక అంచనా మాత్రమే' : 'Preliminary estimate only')
    .replace(/\bconfirmed\s+diagnosis\b/gi, isTe ? 'ప్రాథమిక అంచనా మాత్రమే' : 'Preliminary estimate only')
    .replace(/\bappears?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\blooks?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\bbird\s+is\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\bhealthy\s+chicken\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/^\s*healthy\s*$/gi, NO_CLEAR_SIGNS_EN)
    .replace(/ఆరోగ్యంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE)
    .replace(/ఆరోగ్యవంతంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE)
    .replace(/నిర్ధారణ\s+అయింది/g, 'అంచనా మాత్రమే')
    .replace(/ఖచ్చితమైన\s+నిర్ధారణ/g, 'ప్రాథమిక అంచనా')
    .trim();
}

const AI_SCAN_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description:
        'Short 1-2 sentence visual summary. If no clear signs are visible, write exactly "No clear signs seen in this photo" (English) or "ఈ ఫోటోలో స్పష్టమైన లక్షణాలు కనిపించలేదు" (Telugu). NEVER say "healthy" or "diagnosis confirmed".',
    },
    riskLevel: {
      type: 'string',
      description: 'One of: low, medium, high.',
    },
    isEmergency: {
      type: 'boolean',
      description:
        'True if bloody droppings, swollen eye, droopy head/neck, twisted neck, sudden many deaths, or gasping are visible or reported.',
    },
    emergencyReason: {
      type: 'string',
      description: 'Short urgent reason if isEmergency is true; empty string otherwise.',
    },
    possibleConditions: {
      type: 'array',
      description:
        'Up to 3 possible poultry conditions (never say "Healthy"). Ranked highest to lowest likelihood.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Simple poultry condition name (e.g., Coccidiosis, Ranikhet, CRD, Coryza, Fowl Pox, Gumboro, Worms).',
          },
          confidence: {
            type: 'string',
            description: 'Strictly one of: Low, Medium, High.',
          },
          reason: {
            type: 'string',
            description: 'Short 1-sentence reason matching visual signs or farmer-reported symptoms.',
          },
        },
        required: ['name', 'confidence', 'reason'],
      },
    },
    symptomsSeen: {
      type: 'array',
      description: 'Up to 3 short visible signs observed in the photo or reported symptoms.',
      items: { type: 'string' },
    },
    whatToDoNow: {
      type: 'array',
      description:
        '3 to 5 simple supportive care steps ONLY (isolation, clean water, electrolytes/ORS, dry bedding, shed hygiene). NEVER name antibiotics or give mg/ml drug doses.',
      items: { type: 'string' },
    },
    whatNotToDo: {
      type: 'array',
      description:
        '3 to 4 things NOT to do (do not give random antibiotics/dosages, do not mix or sell sick birds, do not touch dead birds barehanded, do not ignore worsening signs).',
      items: { type: 'string' },
    },
    whenToCallVet: {
      type: 'array',
      description: '2 to 4 clear red-flag reasons to call a licensed vet or 1962.',
      items: { type: 'string' },
    },
    isolateBird: {
      type: 'boolean',
      description: 'True if the bird should be separated from the rest of the flock.',
    },
  },
  required: [
    'summary',
    'riskLevel',
    'isEmergency',
    'emergencyReason',
    'possibleConditions',
    'symptomsSeen',
    'whatToDoNow',
    'whatNotToDo',
    'whenToCallVet',
    'isolateBird',
  ],
};

app.post('/api/ai-scan', async (req, res) => {
  try {
    const body = req.body ?? {};
    const scanTypeRaw = typeof body.scanType === 'string' ? body.scanType : 'chicken';
    const scanType =
      scanTypeRaw === 'eye-nose' || scanTypeRaw === 'droppings' ? scanTypeRaw : 'chicken';
    const language: 'te' | 'en' = body.language === 'en' ? 'en' : 'te';
    const isTe = language === 'te';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const imageMimeType = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim() : 'image/jpeg';
    const batchName = typeof body.batchName === 'string' ? body.batchName.trim().slice(0, 80) : '';
    const batchAgeDaysRaw = Number(body.batchAgeDays);
    const batchAgeDays =
      Number.isFinite(batchAgeDaysRaw) && batchAgeDaysRaw >= 0 && batchAgeDaysRaw <= 1500
        ? Math.round(batchAgeDaysRaw)
        : null;
    const symptoms: string[] = Array.isArray(body.symptoms)
      ? body.symptoms
          .filter((s: unknown): s is string => typeof s === 'string')
          .map((s: string) => s.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 20)
      : [];
    const symptomNotes =
      typeof body.symptomNotes === 'string' ? body.symptomNotes.trim().slice(0, 600) : '';

    if (!imageBase64) {
      res.status(400).json({
        error: isTe ? 'ఫోటో అందుబాటులో లేదు.' : 'Please attach a photo first.',
      });
      return;
    }

    if (imageBase64.length > 6_500_000) {
      res.status(400).json({
        error: isTe ? 'ఫోటో పరిమాణం ఎక్కువగా ఉంది.' : 'Photo size is too large.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: isTe
          ? 'AI స్కాన్ సేవకు API కీ అందుబాటులో లేదు. Settings > Secrets తనిఖీ చేయండి.'
          : 'AI scan service key is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const allowedMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    const safeMimeType = imageMimeType === 'image/jpg' ? 'image/jpeg' : imageMimeType;
    if (!allowedMimeTypes.has(safeMimeType)) {
      res.status(400).json({
        error: isTe ? 'చెల్లని ఫోటో ఫార్మాట్.' : 'Invalid photo format.',
      });
      return;
    }

    const scanTypeMap: Record<string, string> = {
      chicken: 'Full body chicken photo (Chicken Scan)',
      'eye-nose': 'Close-up eye/nose/comb photo (Eye Scan)',
      droppings: 'Chicken droppings photo (Droppings Scan)',
    };

    const langRule = isTe
      ? 'Write ALL text fields in VERY SIMPLE Telugu suitable for rural poultry farmers in Telangana/Andhra Pradesh.'
      : 'Write ALL text fields in simple, plain English suitable for rural poultry farmers.';

    const systemInstruction = `You are a poultry health triage assistant for native country chicken (naatu kodi) farmers in Telangana and Andhra Pradesh, India.
${langRule}

STRICT SAFETY RULES:
1. NEVER say "healthy", "looks healthy", "appears healthy", "ఆరోగ్యంగా ఉంది", "diagnosis confirmed", or "నిర్ధారణ అయింది".
   If no clear abnormalities are visible in the photo and no concerning symptoms are reported, write: "${isTe ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN}" and return an empty or Low-confidence possibleConditions array focused on general observation.
2. NEVER mention antibiotic brand names, exact drug names, mg/kg, ml/liter, or medicine dosages. Only suggest general supportive care (clean water, electrolytes/ORS, isolation, shade/warmth, dry litter, hygiene) and always refer to a licensed vet for any medicines.
3. Return TOP 3 possible conditions (max 3), each with confidence strictly "Low", "Medium", or "High".
4. Set isEmergency = true if ANY of these are visible or reported: bloody droppings, swollen eye, droopy head/neck, twisted neck, sudden many deaths, or gasping.
5. Keep every bullet short, clear, and actionable for low-literacy farmers.`;

    const promptLines = [
      `Scan category: ${scanTypeMap[scanType]}.`,
      batchName
        ? `Batch: ${batchName}${batchAgeDays !== null ? ` (approx. ${batchAgeDays} days old)` : ''}.`
        : 'Batch: Not specified.',
      `Reported symptoms: ${symptoms.length > 0 ? symptoms.join(', ') : 'None selected'}.`,
      `Additional farmer notes / voice input: ${symptomNotes || 'None'}.`,
      'Examine the attached image carefully together with the reported symptoms and return structured JSON matching the schema.',
    ];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          model: 'gemini-helium',
          input: [
            { type: 'image', mime_type: safeMimeType, data: imageBase64 },
            { type: 'text', text: promptLines.join('\n') },
          ],
          system_instruction: systemInstruction,
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: AI_SCAN_SCHEMA,
          },
        },
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const rawText = interaction.output_text?.trim();
    if (!rawText) throw new Error('Empty AI scan response');

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const localEmergency = hasEmergencyRedFlag(symptoms, symptomNotes);
    const isEmergency = Boolean(parsed.isEmergency || localEmergency);

    const normalizeConfidence = (val: unknown): 'Low' | 'Medium' | 'High' => {
      const s = String(val || '').toLowerCase();
      if (s === 'high') return 'High';
      if (s === 'medium') return 'Medium';
      return 'Low';
    };

    const possibleConditions = Array.isArray(parsed.possibleConditions)
      ? parsed.possibleConditions
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .slice(0, 3)
          .map((c) => ({
            name: sanitizeScanText(String(c.name ?? ''), isTe) || (isTe ? 'పరిశీలన అవసరం' : 'Observation needed'),
            confidence: normalizeConfidence(c.confidence),
            reason: sanitizeScanText(String(c.reason ?? ''), isTe),
          }))
          .filter((c) => c.name !== NO_CLEAR_SIGNS_TE && c.name !== NO_CLEAR_SIGNS_EN)
      : [];

    const cleanStringList = (val: unknown, max: number): string[] =>
      Array.isArray(val)
        ? val
            .filter((item): item is string => typeof item === 'string')
            .map((item) => sanitizeScanText(item, isTe))
            .filter(Boolean)
            .slice(0, max)
        : [];

    const rawSummary = typeof parsed.summary === 'string' ? sanitizeScanText(parsed.summary, isTe) : '';
    const summary =
      rawSummary ||
      (possibleConditions.length === 0
        ? isTe
          ? NO_CLEAR_SIGNS_TE
          : NO_CLEAR_SIGNS_EN
        : possibleConditions[0].name);

    const whatToDoNow = cleanStringList(parsed.whatToDoNow, 5);
    const whatNotToDo = cleanStringList(parsed.whatNotToDo, 4);
    const whenToCallVet = cleanStringList(parsed.whenToCallVet, 4);
    const symptomsSeen = cleanStringList(parsed.symptomsSeen, 3);

    const defaultEmergencyReason = isTe
      ? 'అత్యవసర లక్షణాలు కనిపిస్తున్నాయి. జబ్బు కోళ్లను వెంటనే వేరు చేసి వెట్ లేదా 1962 కు కాల్ చేయండి.'
      : 'Emergency warning signs detected. Isolate sick birds immediately and call a vet or 1962.';

    const topConditionName =
      possibleConditions[0]?.name || (isTe ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN);

    const riskLevel: 'low' | 'medium' | 'high' = isEmergency
      ? 'high'
      : parsed.riskLevel === 'high' || parsed.riskLevel === 'low'
        ? parsed.riskLevel
        : 'medium';

    res.json({
      summary,
      isEmergency,
      emergencyReason: isEmergency
        ? (typeof parsed.emergencyReason === 'string' && sanitizeScanText(parsed.emergencyReason, isTe)) ||
          defaultEmergencyReason
        : '',
      possibleConditions,
      whatToDoNow:
        whatToDoNow.length > 0
          ? whatToDoNow
          : isTe
            ? [
                'జబ్బు అనుమానం ఉన్న కోడిని వెంటనే వేరే చోట ఉంచండి.',
                'శుభ్రమైన తాగునీరు మరియు ఎలక్ట్రోలైట్స్ / ORS అందించండి.',
                'షెడ్ శుభ్రంగా, పొడిగా ఉంచి మందుల కోసం వెట్‌ను సంప్రదించండి.',
              ]
            : [
                'Isolate the bird away from the flock immediately.',
                'Provide clean drinking water and oral electrolytes / ORS.',
                'Keep the shed dry and clean; consult a vet for any medicines.',
              ],
      whatNotToDo:
        whatNotToDo.length > 0
          ? whatNotToDo
          : isTe
            ? [
                'వెట్ సలహా లేకుండా యాంటీబయాటిక్స్ లేదా మందుల మోతాదులు ఇవ్వకండి.',
                'జబ్బు కోడిని ఇతర కోళ్లతో కలపకండి లేదా అమ్మకండి.',
                'చనిపోయిన కోళ్లను ఒట్టి చేతులతో తాకకండి.',
              ]
            : [
                'Do not give antibiotics or unverified dosages without a vet.',
                'Do not mix sick birds with the healthy flock or sell them.',
                'Do not handle dead birds barehanded.',
              ],
      whenToCallVet:
        whenToCallVet.length > 0
          ? whenToCallVet
          : isTe
            ? [
                'రక్త విరేచనాలు, కన్ను వాపు, మెడ తిరగడం లేదా ఆయాసం ఉంటే వెంటనే కాల్ చేయండి.',
                'ఒకేసారి చాలా కోళ్లు చనిపోతే తక్షణమే 1962 కు కాల్ చేయండి.',
                '24 గంటల్లో మెరుగుపడకపోతే వెట్‌ను చూపండి.',
              ]
            : [
                'Call immediately for bloody droppings, swollen eye, twisted neck, or gasping.',
                'Call 1962 right away if multiple birds die suddenly.',
                'Consult a vet if there is no improvement within 24 hours.',
              ],
      isolateBird: Boolean(parsed.isolateBird || isEmergency),
      disclaimerTe: AI_DOCTOR_DISCLAIMER_TE,
      disclaimerEn: AI_DOCTOR_DISCLAIMER_EN,
      // Backward-compatible summary fields for existing scan list items
      diseaseNameTe: isTe ? topConditionName : possibleConditions[0]?.name || NO_CLEAR_SIGNS_TE,
      diseaseNameEn: !isTe ? topConditionName : possibleConditions[0]?.name || NO_CLEAR_SIGNS_EN,
      riskLevel,
      symptomsSeen: symptomsSeen.length > 0 ? symptomsSeen : symptoms.slice(0, 3),
      immediateSteps: whatToDoNow,
      isDemo: false,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const isAbort =
      (err instanceof Error && err.name === 'AbortError') ||
      message.toLowerCase().includes('abort');
    console.error('AI scan error:', message);
    const isRateLimit = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isAuthError =
      message.includes('401') || message.includes('403') || message.includes('API_KEY_INVALID');
    const isTe = req.body?.language !== 'en';

    res.status(isAbort ? 504 : isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isAbort
        ? isTe
          ? 'స్కాన్ సమయం ముగిసింది. దయచేసి మళ్లీ ప్రయత్నించండి.'
          : 'AI scan timed out. Please try again.'
        : isRateLimit
          ? isTe
            ? 'ప్రస్తుతం ఎక్కువ అభ్యర్థనలు వస్తున్నాయి. కొద్దిసేపు ఆగి మళ్లీ ప్రయత్నించండి.'
            : 'Too many requests right now. Please wait a moment and try again.'
          : isAuthError
            ? isTe
              ? 'API కీ సమస్య ఉంది. Settings > Secrets లో తనిఖీ చేయండి.'
              : 'API key issue. Please check Settings > Secrets.'
            : isTe
              ? 'స్కాన్ విశ్లేషణ పూర్తి కాలేదు. ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
              : 'Could not complete AI scan. Please check internet and try again.',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.use('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Naatu Kolla Doctor running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
