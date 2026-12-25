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

const LIVE_MARKET_SCHEMA = {
  type: 'object',
  properties: {
    summaryTe: {
      type: 'string',
      description: '1 short Telugu sentence explaining typical regional poultry market rates in Telangana/AP.',
    },
    summaryEn: {
      type: 'string',
      description: '1 short English sentence explaining typical regional poultry market rates in Telangana/AP.',
    },
    markets: {
      type: 'array',
      description: 'List of 5 to 6 Telangana and Andhra Pradesh poultry market benchmark rows.',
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
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'AI మార్కెట్ సేవకు API కీ అందుబాటులో లేదు. Settings > Secrets తనిఖీ చేయండి.',
      });
      return;
    }

    const regionParam = typeof req.query.region === 'string' ? req.query.region : 'all';
    const regionLabel =
      regionParam === 'ts'
        ? 'Telangana (Warangal, Hyderabad, Karimnagar, Khammam, Nizamabad)'
        : regionParam === 'ap'
          ? 'Andhra Pradesh (Vijayawada, Guntur, Visakhapatnam, Kurnool, Nellore)'
          : 'Telangana & Andhra Pradesh (Warangal, Hyderabad, Karimnagar, Khammam, Vijayawada, Guntur)';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Provide typical regional benchmark poultry market rates (in INR) for ${regionLabel}.
Include for each city:
- cityTe (Telugu name) and cityEn (English name)
- state ("TS" or "AP")
- eggPer100 (typical NECC wholesale rate per 100 eggs)
- eggTray12 (typical retail/local pack of 12 eggs, around ₹85–₹105)
- naatuKodiPerKg (typical live native country chicken / నాటు కోడి rate per kg, around ₹290–₹360)
- broilerPerKg (typical broiler chicken per kg, around ₹180–₹240)
- feedPerKg (typical poultry feed per kg, around ₹34–₹44)
- eggDelta, chickenDelta, feedDelta (short strings like "+₹6", "+₹20", "-₹2")
- trend ("up" or "down")
Clearly note in summaryTe and summaryEn that these are indicative regional benchmarks, not live exchange quotes.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: LIVE_MARKET_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || '';
    if (!rawText) {
      throw new Error('Empty response received from market benchmark service');
    }

    const parsed = JSON.parse(rawText) as {
      summaryTe?: string;
      summaryEn?: string;
      markets?: Array<Record<string, unknown>>;
    };

    const markets = Array.isArray(parsed.markets)
      ? parsed.markets
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .map((m) => ({
            cityTe: typeof m.cityTe === 'string' ? m.cityTe : String(m.cityEn ?? 'మార్కెట్'),
            cityEn: typeof m.cityEn === 'string' ? m.cityEn : String(m.cityTe ?? 'Market'),
            state: m.state === 'AP' ? 'AP' : 'TS',
            eggPer100: Number(m.eggPer100) || 0,
            eggTray12: Number(m.eggTray12) || 0,
            naatuKodiPerKg: Number(m.naatuKodiPerKg) || 0,
            broilerPerKg: Number(m.broilerPerKg) || 0,
            feedPerKg: Number(m.feedPerKg) || 0,
            eggDelta: typeof m.eggDelta === 'string' ? m.eggDelta : '',
            chickenDelta: typeof m.chickenDelta === 'string' ? m.chickenDelta : '',
            feedDelta: typeof m.feedDelta === 'string' ? m.feedDelta : '',
            trend: m.trend === 'down' ? 'down' : 'up',
          }))
      : [];

    res.json({
      updatedAt: new Date().toISOString(),
      region: regionParam,
      isEstimate: true,
      summaryTe: typeof parsed.summaryTe === 'string' ? parsed.summaryTe : '',
      summaryEn: typeof parsed.summaryEn === 'string' ? parsed.summaryEn : '',
      markets,
      sources: [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Live market fetch error:', message);
    const isRateLimit = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isAuthError = message.includes('401') || message.includes('403') || message.includes('API_KEY_INVALID');

    res.status(isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isRateLimit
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

    const interaction = await ai.interactions.create({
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
    });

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
    console.error('Symptom check error:', message);
    const isRateLimit = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isAuthError = message.includes('401') || message.includes('403') || message.includes('API_KEY_INVALID');

    res.status(isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isRateLimit
        ? 'ప్రస్తుతం ఎక్కువ అభ్యర్థనలు వస్తున్నాయి. కొద్దిసేపు ఆగి మళ్లీ ప్రయత్నించండి.'
        : isAuthError
          ? 'API కీ సమస్య ఉంది. Settings > Secrets లో API కీని తనిఖీ చేయండి.'
          : 'సమాచారం విశ్లేషించలేకపోయాము. దయచేసి ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
      details: message,
    });
  }
});

const AI_SCAN_SCHEMA = {
  type: 'object',
  properties: {
    diseaseNameTe: {
      type: 'string',
      description: 'Short clear disease name in Telugu (e.g., కాక్సిడియోసిస్, రాణికెట్ వ్యాధి, కొరైజా, కోడి అమ్మవారు, గంబోరో, నులిపురుగులు, ఆరోగ్యంగా ఉంది).',
    },
    diseaseNameEn: {
      type: 'string',
      description: 'English name: one of Ranikhet, Coccidiosis, Coryza, Fowl Pox, Gumboro, Worms, or Healthy.',
    },
    riskLevel: {
      type: 'string',
      description: 'One of: low, medium, high.',
    },
    symptomsSeen: {
      type: 'array',
      description: 'Exactly 3 short visible signs or matching points in simple Telugu.',
      items: { type: 'string' },
    },
    immediateSteps: {
      type: 'array',
      description: '3 to 5 clear numbered farm first-aid steps in simple Telugu. NEVER include antibiotic or drug doses.',
      items: { type: 'string' },
    },
    isolateBird: {
      type: 'boolean',
      description: 'True if sick chicken should be separated from the rest of the flock.',
    },
  },
  required: [
    'diseaseNameTe',
    'diseaseNameEn',
    'riskLevel',
    'symptomsSeen',
    'immediateSteps',
    'isolateBird',
  ],
};

app.post('/api/ai-scan', async (req, res) => {
  try {
    const body = req.body ?? {};
    const scanType: string = typeof body.scanType === 'string' ? body.scanType : 'chicken';
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const imageMimeType = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim() : 'image/jpeg';

    if (!imageBase64) {
      res.status(400).json({ error: 'ఫోటో అందుబాటులో లేదు.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY unavailable',
      });
      return;
    }

    const allowedMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    const safeMimeType = imageMimeType === 'image/jpg' ? 'image/jpeg' : imageMimeType;
    if (!allowedMimeTypes.has(safeMimeType)) {
      res.status(400).json({ error: 'చెల్లని ఫోటో ఫార్మాట్.' });
      return;
    }

    const scanTypeMap: Record<string, string> = {
      chicken: 'Full body chicken photo (కోడి Scan)',
      'eye-nose': 'Close-up eye/nose/comb photo (కన్ను / ముక్కు Scan)',
      droppings: 'Chicken droppings photo (రెట్ట Scan)',
    };

    const systemInstruction = `You are NCare AI Scanner Doctor for native country chicken farmers in Telangana, India.
Analyze the attached poultry image carefully and classify it into ONE of:
Ranikhet, Coccidiosis, Coryza, Fowl Pox, Gumboro, Worms, or Healthy.
STRICT RULES:
- Reply in VERY SIMPLE Telugu for diseaseNameTe, symptomsSeen (3 short points), and immediateSteps (3-5 clear points).
- Never prescribe antibiotic names, mg, or ml drug doses.
- Only suggest safe farm actions (isolation, clean water, warmth/shade, clean litter, disinfecting shed, contacting a licensed vet).
- If the bird looks normal and healthy, set diseaseNameEn to "Healthy", riskLevel to "low", isolateBird to false.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        { type: 'image', mime_type: safeMimeType, data: imageBase64 },
        {
          type: 'text',
          text: `Scan category: ${scanTypeMap[scanType] || scanTypeMap.chicken}. Inspect visual signs carefully and return structured JSON matching the schema.`,
        },
      ],
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: AI_SCAN_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) throw new Error('Empty AI scan response');

    const parsed = JSON.parse(rawText);
    const riskLevel =
      parsed.riskLevel === 'high' || parsed.riskLevel === 'low'
        ? parsed.riskLevel
        : 'medium';

    res.json({
      diseaseNameTe: typeof parsed.diseaseNameTe === 'string' ? parsed.diseaseNameTe : 'ఆరోగ్య పరిశీలన',
      diseaseNameEn: typeof parsed.diseaseNameEn === 'string' ? parsed.diseaseNameEn : 'General Check',
      riskLevel,
      symptomsSeen: Array.isArray(parsed.symptomsSeen) ? parsed.symptomsSeen.slice(0, 3) : [],
      immediateSteps: Array.isArray(parsed.immediateSteps) ? parsed.immediateSteps.slice(0, 5) : [],
      isolateBird: Boolean(parsed.isolateBird),
      isDemo: false,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('AI scan error:', message);
    res.status(500).json({ error: message });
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
