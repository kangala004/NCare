// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var app = express();
app.use(express.json({ limit: "8mb" }));
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var BIRD_FLU_KEYWORDS = [
  "sudden mass death",
  "mass death",
  "many chickens died",
  "swollen blue comb",
  "blue comb",
  "purple comb",
  "bird flu",
  "avian influenza",
  "\u0C06\u0C15\u0C38\u0C4D\u0C2E\u0C3F\u0C15\u0C02\u0C17\u0C3E \u0C1A\u0C3E\u0C32\u0C3E",
  "\u0C05\u0C28\u0C4D\u0C28\u0C3F \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F",
  "\u0C1A\u0C3E\u0C32\u0C3E \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41 \u0C1A\u0C28\u0C3F",
  "\u0C24\u0C32 \u0C28\u0C40\u0C32\u0C02\u0C17\u0C3E",
  "\u0C1C\u0C1F\u0C4D\u0C1F\u0C41 \u0C28\u0C40\u0C32\u0C02\u0C17\u0C3E",
  "\u0C28\u0C40\u0C32\u0C3F\u0C30\u0C02\u0C17\u0C41",
  "\u0C2C\u0C30\u0C4D\u0C21\u0C4D \u0C2B\u0C4D\u0C32\u0C42",
  "\u0C17\u0C41\u0C02\u0C2A\u0C41\u0C17\u0C3E \u0C1A\u0C28\u0C3F",
  "\u0C12\u0C15\u0C47\u0C38\u0C3E\u0C30\u0C3F \u0C1A\u0C28\u0C3F"
];
function hasBirdFluRedFlag(symptoms, description) {
  const combined = [...symptoms, description].join(" ").toLowerCase();
  return BIRD_FLU_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}
var RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Short, calm 1-2 sentence plain summary of what might be happening."
    },
    isBirdFluAlert: {
      type: "boolean",
      description: "True ONLY if symptoms strongly suggest avian influenza / bird flu (sudden mass deaths across flock, swollen blue/purple comb or wattles, sudden hemorrhage/neck twisting with high rapid mortality)."
    },
    birdFluAlertMessage: {
      type: "string",
      description: "Urgent red-alert message telling the farmer to stop moving birds, isolate flock, avoid touching dead birds barehanded, and contact the local Animal Husbandry Officer immediately. Empty string if isBirdFluAlert is false."
    },
    possibleConditions: {
      type: "array",
      description: "2 to 4 possible country chicken conditions such as Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, or Marek\u2019s disease.",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Condition name in Telugu with English name in parentheses (or English when requested)."
          },
          likelihood: {
            type: "string",
            description: "One of: high, medium, low."
          },
          reason: {
            type: "string",
            description: "Simple 1-sentence reason matching the selected symptoms or photo."
          }
        },
        required: ["name", "likelihood", "reason"]
      }
    },
    firstAidSteps: {
      type: "array",
      description: "4 to 6 simple, practical non-drug first-aid and farm management steps (isolation, clean water, warmth, disinfection, hygiene, electrolytes/ORS without any drug/antibiotic dose).",
      items: { type: "string" }
    },
    whenToSeeVet: {
      type: "array",
      description: "3 to 4 clear signs telling the farmer when to urgently consult a licensed veterinary doctor.",
      items: { type: "string" }
    },
    preventionTips: {
      type: "array",
      description: "2 to 3 simple preventive tips for the remaining healthy birds.",
      items: { type: "string" }
    }
  },
  required: [
    "summary",
    "isBirdFluAlert",
    "birdFluAlertMessage",
    "possibleConditions",
    "firstAidSteps",
    "whenToSeeVet",
    "preventionTips"
  ]
};
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.get("/api/live-market", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "AI \u0C32\u0C48\u0C35\u0C4D \u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D \u0C38\u0C47\u0C35\u0C15\u0C41 API \u0C15\u0C40 \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41. Settings > Secrets \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F."
      });
      return;
    }
    const regionParam = typeof req.query.region === "string" ? req.query.region : "all";
    const regionLabel = regionParam === "ts" ? "Telangana (Warangal, Hyderabad, Karimnagar, Khammam, Nizamabad)" : regionParam === "ap" ? "Andhra Pradesh (Vijayawada, Guntur, Visakhapatnam, Kurnool, Nellore)" : "Telangana & Andhra Pradesh (Warangal, Hyderabad, Karimnagar, Khammam, Vijayawada, Guntur)";
    const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `Search for the latest poultry, egg (NECC / tray), native country chicken (naatu kodi / desi chicken live weight per kg), broiler chicken (per kg), and poultry feed rates in ${regionLabel} as of ${todayStr}. Return ONLY a raw JSON object (no markdown fences) with this exact shape:
{
  "summaryTe": "1 short Telugu sentence summarizing today's poultry rate trend.",
  "summaryEn": "1 short English sentence summarizing today's poultry rate trend.",
  "markets": [
    {
      "cityTe": "\u0C35\u0C30\u0C02\u0C17\u0C32\u0C4D",
      "cityEn": "Warangal",
      "state": "TS",
      "eggPer100": 560,
      "eggTray12": 96,
      "naatuKodiPerKg": 320,
      "broilerPerKg": 210,
      "feedPerKg": 38,
      "eggDelta": "+\u20B96",
      "chickenDelta": "+\u20B920",
      "feedDelta": "-\u20B92",
      "trend": "up"
    }
  ]
}
Provide 5 to 6 cities with realistic numeric INR values grounded in the search results. If exact live number for feed or naatu kodi isn't explicitly listed for a city, use the closest regional Telangana/AP market benchmark found in search and mention approximate regional rates in summaryEn.`,
      tools: [{ type: "google_search" }],
      generation_config: { thinking_level: "low" },
      store: false
    });
    const rawText = interaction.output_text?.trim() || "";
    if (!rawText) {
      throw new Error("Empty response received from live market search");
    }
    const seenUrls = /* @__PURE__ */ new Set();
    const sources = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                sources.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    let parsed = {};
    try {
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
    } catch {
      parsed = {
        summaryTe: "\u0C32\u0C48\u0C35\u0C4D \u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D \u0C38\u0C2E\u0C3E\u0C1A\u0C3E\u0C30\u0C02 \u0C32\u0C2D\u0C3F\u0C02\u0C1A\u0C3F\u0C02\u0C26\u0C3F. \u0C26\u0C3F\u0C17\u0C41\u0C35 \u0C2E\u0C42\u0C32\u0C3E\u0C32\u0C28\u0C41 \u0C1A\u0C42\u0C21\u0C02\u0C21\u0C3F.",
        summaryEn: rawText.slice(0, 280),
        markets: []
      };
    }
    const markets = Array.isArray(parsed.markets) ? parsed.markets.filter((m) => Boolean(m && typeof m === "object")).map((m) => ({
      cityTe: typeof m.cityTe === "string" ? m.cityTe : String(m.cityEn ?? "\u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D"),
      cityEn: typeof m.cityEn === "string" ? m.cityEn : String(m.cityTe ?? "Market"),
      state: m.state === "AP" ? "AP" : "TS",
      eggPer100: Number(m.eggPer100) || 0,
      eggTray12: Number(m.eggTray12) || 0,
      naatuKodiPerKg: Number(m.naatuKodiPerKg) || 0,
      broilerPerKg: Number(m.broilerPerKg) || 0,
      feedPerKg: Number(m.feedPerKg) || 0,
      eggDelta: typeof m.eggDelta === "string" ? m.eggDelta : "",
      chickenDelta: typeof m.chickenDelta === "string" ? m.chickenDelta : "",
      feedDelta: typeof m.feedDelta === "string" ? m.feedDelta : "",
      trend: m.trend === "down" ? "down" : "up"
    })) : [];
    res.json({
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      region: regionParam,
      summaryTe: typeof parsed.summaryTe === "string" ? parsed.summaryTe : "",
      summaryEn: typeof parsed.summaryEn === "string" ? parsed.summaryEn : "",
      markets,
      sources: sources.slice(0, 6)
    });
  } catch (err) {
    console.error("Live market fetch error:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error";
    const isRateLimit = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
    const isAuthError = message.includes("401") || message.includes("403") || message.includes("API_KEY_INVALID");
    res.status(isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isRateLimit ? "\u0C2A\u0C4D\u0C30\u0C38\u0C4D\u0C24\u0C41\u0C24\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35 \u0C05\u0C2D\u0C4D\u0C2F\u0C30\u0C4D\u0C25\u0C28\u0C32\u0C41 \u0C35\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C15\u0C4A\u0C26\u0C4D\u0C26\u0C3F\u0C38\u0C47\u0C2A\u0C41 \u0C06\u0C17\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isAuthError ? "API \u0C15\u0C40 \u0C38\u0C2E\u0C38\u0C4D\u0C2F \u0C09\u0C02\u0C26\u0C3F. Settings > Secrets \u0C32\u0C4B API \u0C15\u0C40\u0C28\u0C3F \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "\u0C32\u0C48\u0C35\u0C4D \u0C2E\u0C3E\u0C30\u0C4D\u0C15\u0C46\u0C1F\u0C4D \u0C27\u0C30\u0C32\u0C41 \u0C2A\u0C4A\u0C02\u0C26\u0C32\u0C47\u0C15\u0C2A\u0C4B\u0C2F\u0C3E\u0C2E\u0C41. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C07\u0C02\u0C1F\u0C30\u0C4D\u0C28\u0C46\u0C1F\u0C4D \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      details: message
    });
  }
});
app.post("/api/symptom-check", async (req, res) => {
  try {
    const body = req.body ?? {};
    const symptoms = Array.isArray(body.symptoms) ? body.symptoms.filter((s) => typeof s === "string").slice(0, 20) : [];
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 2e3) : "";
    const language = body.language === "en" ? "en" : "te";
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const imageMimeType = typeof body.imageMimeType === "string" ? body.imageMimeType.trim() : "";
    if (symptoms.length === 0 && !description && !imageBase64) {
      res.status(400).json({
        error: language === "te" ? "\u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C15\u0C28\u0C40\u0C38\u0C02 \u0C12\u0C15 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C02 \u0C0E\u0C02\u0C1A\u0C41\u0C15\u0C4B\u0C02\u0C21\u0C3F \u0C32\u0C47\u0C26\u0C3E \u0C38\u0C2E\u0C38\u0C4D\u0C2F\u0C28\u0C41 \u0C30\u0C3E\u0C2F\u0C02\u0C21\u0C3F / \u0C2B\u0C4B\u0C1F\u0C4B \u0C2A\u0C46\u0C1F\u0C4D\u0C1F\u0C02\u0C21\u0C3F." : "Please select at least one symptom, describe the issue, or attach a photo."
      });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: language === "te" ? "AI \u0C38\u0C47\u0C35\u0C15\u0C41 \u0C15\u0C40 \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41. Settings > Secrets \u0C32\u0C4B GEMINI_API_KEY \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "AI service key is not configured. Please check GEMINI_API_KEY in Settings > Secrets."
      });
      return;
    }
    const allowedMimeTypes = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    const safeMimeType = imageMimeType === "image/jpg" ? "image/jpeg" : imageMimeType;
    const hasValidImage = Boolean(imageBase64 && allowedMimeTypes.has(safeMimeType));
    const systemInstruction = language === "te" ? `You are a poultry health assistant for country chicken farmers in India. Reply only in simple Telugu. Never prescribe drug doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (\u0C28\u0C3E\u0C1F\u0C41 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C41) conditions: \u0C30\u0C3E\u0C23\u0C3F\u0C15\u0C46\u0C1F\u0C4D (Ranikhet / Newcastle), \u0C15\u0C4B\u0C21\u0C3F \u0C05\u0C2E\u0C4D\u0C2E\u0C35\u0C3E\u0C30\u0C41 (Fowl Pox), \u0C15\u0C3E\u0C15\u0C4D\u0C38\u0C3F\u0C21\u0C3F\u0C2F\u0C4B\u0C38\u0C3F\u0C38\u0C4D / \u0C30\u0C15\u0C4D\u0C24 \u0C35\u0C3F\u0C30\u0C47\u0C1A\u0C28\u0C3E\u0C32\u0C41 (Coccidiosis), \u0C38\u0C40\u0C06\u0C30\u0C4D\u200C\u0C21\u0C40 / \u0C36\u0C4D\u0C35\u0C3E\u0C38\u0C15\u0C4B\u0C36 \u0C07\u0C2C\u0C4D\u0C2C\u0C02\u0C26\u0C3F (CRD), \u0C17\u0C02\u0C2C\u0C4B\u0C30\u0C4B (Gumboro), \u0C2E\u0C3E\u0C30\u0C46\u0C15\u0C4D\u0C38\u0C4D (Marek's).
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean water, shade/warmth, dry clean litter, lime powder around shed, separating feeders/drinkers).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and very easy to read for rural farmers.` : `You are a poultry health assistant for country chicken farmers in India. Reply only in simple, clear English suitable for rural farmers. Never prescribe drug or antibiotic doses. Always advise consulting a licensed vet for serious cases.
Additional strict rules:
- Focus on common Indian free-range country chicken (Naatu Kollu) conditions: Ranikhet (Newcastle), Fowl Pox, Coccidiosis, CRD, Gumboro, Marek's disease.
- NEVER mention antibiotic names, milligram dosages, ml doses, or medicine prescriptions.
- Only suggest safe farm management and supportive first aid (isolating sick birds, clean drinking water, warmth/shade, clean dry bedding, biosecurity).
- Set isBirdFluAlert to true if sudden mass deaths, swollen blue/purple comb, or suspected bird flu is mentioned or visible.
- Keep sentences short and easy to understand.`;
    const promptText = [
      `Selected symptoms: ${symptoms.length > 0 ? symptoms.join(", ") : "None selected"}`,
      `Farmer description: ${description || "Not provided"}`,
      hasValidImage ? "An image of the chicken, comb, feathers, or droppings is attached. Examine visual signs carefully without guessing wildly." : "No photo attached.",
      "Return structured JSON matching the requested schema."
    ].join("\n");
    const input = [];
    if (hasValidImage) {
      input.push({
        type: "image",
        mime_type: safeMimeType,
        data: imageBase64
      });
    }
    input.push({ type: "text", text: promptText });
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input,
      system_instruction: systemInstruction,
      store: false,
      generation_config: {
        thinking_level: "low"
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: RESPONSE_SCHEMA
      }
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error("Empty response received from Gemini");
    }
    const parsed = JSON.parse(rawText);
    const localRedFlag = hasBirdFluRedFlag(symptoms, description);
    const isBirdFluAlert = Boolean(parsed.isBirdFluAlert || localRedFlag);
    const defaultAlertMsg = language === "te" ? "\u0C39\u0C46\u0C1A\u0C4D\u0C1A\u0C30\u0C3F\u0C15! \u0C08 \u0C32\u0C15\u0C4D\u0C37\u0C23\u0C3E\u0C32\u0C41 \u0C2C\u0C30\u0C4D\u0C21\u0C4D \u0C2B\u0C4D\u0C32\u0C42 (\u0C0F\u0C35\u0C3F\u0C2F\u0C28\u0C4D \u0C07\u0C28\u0C4D\u0C2B\u0C4D\u0C32\u0C41\u0C2F\u0C46\u0C02\u0C1C\u0C3E) \u0C15\u0C3E\u0C35\u0C1A\u0C4D\u0C1A\u0C28\u0C47 \u0C05\u0C28\u0C41\u0C2E\u0C3E\u0C28\u0C02 \u0C09\u0C02\u0C26\u0C3F. \u0C35\u0C46\u0C02\u0C1F\u0C28\u0C47 \u0C38\u0C4D\u0C25\u0C3E\u0C28\u0C3F\u0C15 \u0C2A\u0C36\u0C41\u0C38\u0C02\u0C35\u0C30\u0C4D\u0C27\u0C15 \u0C05\u0C27\u0C3F\u0C15\u0C3E\u0C30\u0C3F / \u0C35\u0C46\u0C1F\u0C30\u0C4D\u0C28\u0C30\u0C40 \u0C21\u0C3E\u0C15\u0C4D\u0C1F\u0C30\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F (\u0C39\u0C46\u0C32\u0C4D\u0C2A\u0C4D\u200C\u0C32\u0C48\u0C28\u0C4D: 1962). \u0C1A\u0C28\u0C3F\u0C2A\u0C4B\u0C2F\u0C3F\u0C28 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C1A\u0C47\u0C24\u0C41\u0C32\u0C24\u0C4B \u0C24\u0C3E\u0C15\u0C15\u0C02\u0C21\u0C3F \u0C2E\u0C30\u0C3F\u0C2F\u0C41 \u0C15\u0C4B\u0C33\u0C4D\u0C32\u0C28\u0C41 \u0C07\u0C24\u0C30 \u0C2A\u0C4D\u0C30\u0C3E\u0C02\u0C24\u0C3E\u0C32\u0C15\u0C41 \u0C2A\u0C02\u0C2A\u0C15\u0C02\u0C21\u0C3F." : "URGENT ALERT: These symptoms may indicate Bird Flu (Avian Influenza). Contact your local Animal Husbandry Officer / Veterinary Doctor immediately (Helpline: 1962). Do not touch dead birds barehanded and do not move or sell any birds.";
    res.json({
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      isBirdFluAlert,
      birdFluAlertMessage: isBirdFluAlert ? typeof parsed.birdFluAlertMessage === "string" && parsed.birdFluAlertMessage.trim() || defaultAlertMsg : "",
      possibleConditions: Array.isArray(parsed.possibleConditions) ? parsed.possibleConditions : [],
      firstAidSteps: Array.isArray(parsed.firstAidSteps) ? parsed.firstAidSteps : [],
      whenToSeeVet: Array.isArray(parsed.whenToSeeVet) ? parsed.whenToSeeVet : [],
      preventionTips: Array.isArray(parsed.preventionTips) ? parsed.preventionTips : [],
      disclaimer: "\u0C07\u0C26\u0C3F \u0C38\u0C42\u0C1A\u0C28 \u0C2E\u0C3E\u0C24\u0C4D\u0C30\u0C2E\u0C47. \u0C35\u0C46\u0C1F\u0C30\u0C4D\u0C28\u0C30\u0C40 \u0C21\u0C3E\u0C15\u0C4D\u0C1F\u0C30\u0C4D\u200C\u0C28\u0C41 \u0C38\u0C02\u0C2A\u0C4D\u0C30\u0C26\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      disclaimerEn: "This is guidance only. Please consult a licensed veterinary doctor."
    });
  } catch (err) {
    console.error("Symptom check error:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error";
    const isRateLimit = message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
    const isAuthError = message.includes("401") || message.includes("403") || message.includes("API_KEY_INVALID");
    res.status(isRateLimit ? 429 : isAuthError ? 403 : 500).json({
      error: isRateLimit ? "\u0C2A\u0C4D\u0C30\u0C38\u0C4D\u0C24\u0C41\u0C24\u0C02 \u0C0E\u0C15\u0C4D\u0C15\u0C41\u0C35 \u0C05\u0C2D\u0C4D\u0C2F\u0C30\u0C4D\u0C25\u0C28\u0C32\u0C41 \u0C35\u0C38\u0C4D\u0C24\u0C41\u0C28\u0C4D\u0C28\u0C3E\u0C2F\u0C3F. \u0C15\u0C4A\u0C26\u0C4D\u0C26\u0C3F\u0C38\u0C47\u0C2A\u0C41 \u0C06\u0C17\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F." : isAuthError ? "API \u0C15\u0C40 \u0C38\u0C2E\u0C38\u0C4D\u0C2F \u0C09\u0C02\u0C26\u0C3F. Settings > Secrets \u0C32\u0C4B API \u0C15\u0C40\u0C28\u0C3F \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C2F\u0C02\u0C21\u0C3F." : "\u0C38\u0C2E\u0C3E\u0C1A\u0C3E\u0C30\u0C02 \u0C35\u0C3F\u0C36\u0C4D\u0C32\u0C47\u0C37\u0C3F\u0C02\u0C1A\u0C32\u0C47\u0C15\u0C2A\u0C4B\u0C2F\u0C3E\u0C2E\u0C41. \u0C26\u0C2F\u0C1A\u0C47\u0C38\u0C3F \u0C07\u0C02\u0C1F\u0C30\u0C4D\u0C28\u0C46\u0C1F\u0C4D \u0C24\u0C28\u0C3F\u0C16\u0C40 \u0C1A\u0C47\u0C38\u0C3F \u0C2E\u0C33\u0C4D\u0C32\u0C40 \u0C2A\u0C4D\u0C30\u0C2F\u0C24\u0C4D\u0C28\u0C3F\u0C02\u0C1A\u0C02\u0C21\u0C3F.",
      details: message
    });
  }
});
var AI_SCAN_SCHEMA = {
  type: "object",
  properties: {
    diseaseNameTe: {
      type: "string",
      description: "Short clear disease name in Telugu (e.g., \u0C15\u0C3E\u0C15\u0C4D\u0C38\u0C3F\u0C21\u0C3F\u0C2F\u0C4B\u0C38\u0C3F\u0C38\u0C4D, \u0C30\u0C3E\u0C23\u0C3F\u0C15\u0C46\u0C1F\u0C4D \u0C35\u0C4D\u0C2F\u0C3E\u0C27\u0C3F, \u0C15\u0C4A\u0C30\u0C48\u0C1C\u0C3E, \u0C15\u0C4B\u0C21\u0C3F \u0C05\u0C2E\u0C4D\u0C2E\u0C35\u0C3E\u0C30\u0C41, \u0C17\u0C02\u0C2C\u0C4B\u0C30\u0C4B, \u0C28\u0C41\u0C32\u0C3F\u0C2A\u0C41\u0C30\u0C41\u0C17\u0C41\u0C32\u0C41, \u0C06\u0C30\u0C4B\u0C17\u0C4D\u0C2F\u0C02\u0C17\u0C3E \u0C09\u0C02\u0C26\u0C3F)."
    },
    diseaseNameEn: {
      type: "string",
      description: "English name: one of Ranikhet, Coccidiosis, Coryza, Fowl Pox, Gumboro, Worms, or Healthy."
    },
    riskLevel: {
      type: "string",
      description: "One of: low, medium, high."
    },
    symptomsSeen: {
      type: "array",
      description: "Exactly 3 short visible signs or matching points in simple Telugu.",
      items: { type: "string" }
    },
    immediateSteps: {
      type: "array",
      description: "3 to 5 clear numbered farm first-aid steps in simple Telugu. NEVER include antibiotic or drug doses.",
      items: { type: "string" }
    },
    isolateBird: {
      type: "boolean",
      description: "True if sick chicken should be separated from the rest of the flock."
    }
  },
  required: [
    "diseaseNameTe",
    "diseaseNameEn",
    "riskLevel",
    "symptomsSeen",
    "immediateSteps",
    "isolateBird"
  ]
};
app.post("/api/ai-scan", async (req, res) => {
  try {
    const body = req.body ?? {};
    const scanType = typeof body.scanType === "string" ? body.scanType : "chicken";
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const imageMimeType = typeof body.imageMimeType === "string" ? body.imageMimeType.trim() : "image/jpeg";
    if (!imageBase64) {
      res.status(400).json({ error: "\u0C2B\u0C4B\u0C1F\u0C4B \u0C05\u0C02\u0C26\u0C41\u0C2C\u0C3E\u0C1F\u0C41\u0C32\u0C4B \u0C32\u0C47\u0C26\u0C41." });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY unavailable"
      });
      return;
    }
    const allowedMimeTypes = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    const safeMimeType = imageMimeType === "image/jpg" ? "image/jpeg" : imageMimeType;
    if (!allowedMimeTypes.has(safeMimeType)) {
      res.status(400).json({ error: "\u0C1A\u0C46\u0C32\u0C4D\u0C32\u0C28\u0C3F \u0C2B\u0C4B\u0C1F\u0C4B \u0C2B\u0C3E\u0C30\u0C4D\u0C2E\u0C3E\u0C1F\u0C4D." });
      return;
    }
    const scanTypeMap = {
      chicken: "Full body chicken photo (\u0C15\u0C4B\u0C21\u0C3F Scan)",
      "eye-nose": "Close-up eye/nose/comb photo (\u0C15\u0C28\u0C4D\u0C28\u0C41 / \u0C2E\u0C41\u0C15\u0C4D\u0C15\u0C41 Scan)",
      droppings: "Chicken droppings photo (\u0C30\u0C46\u0C1F\u0C4D\u0C1F Scan)"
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
      model: "gemini-helium",
      input: [
        { type: "image", mime_type: safeMimeType, data: imageBase64 },
        {
          type: "text",
          text: `Scan category: ${scanTypeMap[scanType] || scanTypeMap.chicken}. Inspect visual signs carefully and return structured JSON matching the schema.`
        }
      ],
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: AI_SCAN_SCHEMA
      }
    });
    const rawText = interaction.output_text?.trim();
    if (!rawText) throw new Error("Empty AI scan response");
    const parsed = JSON.parse(rawText);
    const riskLevel = parsed.riskLevel === "high" || parsed.riskLevel === "low" ? parsed.riskLevel : "medium";
    res.json({
      diseaseNameTe: typeof parsed.diseaseNameTe === "string" ? parsed.diseaseNameTe : "\u0C06\u0C30\u0C4B\u0C17\u0C4D\u0C2F \u0C2A\u0C30\u0C3F\u0C36\u0C40\u0C32\u0C28",
      diseaseNameEn: typeof parsed.diseaseNameEn === "string" ? parsed.diseaseNameEn : "General Check",
      riskLevel,
      symptomsSeen: Array.isArray(parsed.symptomsSeen) ? parsed.symptomsSeen.slice(0, 3) : [],
      immediateSteps: Array.isArray(parsed.immediateSteps) ? parsed.immediateSteps.slice(0, 5) : [],
      isolateBird: Boolean(parsed.isolateBird),
      isDemo: false
    });
  } catch (err) {
    console.error("AI scan error:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error";
    res.status(500).json({ error: message });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.use("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Naatu Kolla Doctor running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
