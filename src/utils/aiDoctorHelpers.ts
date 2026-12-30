import type { AIScanResultData, ConfidenceLevel, Language, ScanType } from '../types';

export const AI_DOCTOR_DISCLAIMER_TE =
  'ఇది అంచనా మాత్రమే, నిర్ధారణ కాదు. సందేహం ఉంటే వెట్‌ను సంప్రదించండి లేదా 1962 కు కాల్ చేయండి.';
export const AI_DOCTOR_DISCLAIMER_EN =
  'This is an estimate only, not a confirmed diagnosis. If unsure, consult a vet or call 1962.';

export const NO_CLEAR_SIGNS_TE = 'ఈ ఫోటోలో స్పష్టమైన లక్షణాలు కనిపించలేదు';
export const NO_CLEAR_SIGNS_EN = 'No clear signs seen in this photo';

const EMERGENCY_ID_SET = new Set([
  'blood-stool',
  'eye-swelling',
  'droopy-head',
  'twisted-neck',
  'sudden-deaths',
  'gasping',
]);

const EMERGENCY_KEYWORDS = [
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

export function isEmergencySymptomId(id: string): boolean {
  return EMERGENCY_ID_SET.has(id);
}

export function detectEmergencyFromText(symptoms: string[], notes = ''): boolean {
  const combined = [...symptoms, notes].join(' ').toLowerCase();
  if (!combined.trim()) return false;
  return EMERGENCY_KEYWORDS.some((kw) => combined.includes(kw.toLowerCase()));
}

export function sanitizeNoDiagnosisText(text: string, te: boolean): string {
  if (!text) return '';
  const cleaned = text
    .replace(/\bdiagnosis\s+confirmed\b/gi, te ? 'ప్రాథమిక అంచనా మాత్రమే' : 'Preliminary estimate only')
    .replace(/\bconfirmed\s+diagnosis\b/gi, te ? 'ప్రాథమిక అంచనా మాత్రమే' : 'Preliminary estimate only')
    .replace(/\bappears?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\blooks?\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\bbird\s+is\s+healthy\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/\bhealthy\s+chicken\b/gi, NO_CLEAR_SIGNS_EN)
    .replace(/^\s*healthy\s*$/gi, NO_CLEAR_SIGNS_EN)
    .replace(/ఆరోగ్యంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE)
    .replace(/ఆరోగ్యవంతంగా\s+ఉంది/g, NO_CLEAR_SIGNS_TE)
    .replace(/నిర్ధారణ\s+అయింది/g, 'అంచనా మాత్రమే')
    .replace(/ఖచ్చితమైన\s+నిర్ధారణ/g, 'ప్రాథమిక అంచనా');
  return cleaned.trim();
}

export function getConfidenceMeta(
  confidence: ConfidenceLevel | string,
  language: Language
): { label: string; badgeClass: string } {
  const te = language === 'te';
  const norm = String(confidence || 'Low').toLowerCase();
  if (norm === 'high') {
    return {
      label: te ? 'అధికం' : 'High',
      badgeClass: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]',
    };
  }
  if (norm === 'medium') {
    return {
      label: te ? 'మధ్యస్థం' : 'Medium',
      badgeClass: 'bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D]',
    };
  }
  return {
    label: te ? 'తక్కువ' : 'Low',
    badgeClass: 'bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]',
  };
}

export function buildDoctorShareWhatsAppUrl(params: {
  scanType?: ScanType | 'offline';
  batchName?: string;
  date: string;
  symptoms?: string[];
  symptomNotes?: string;
  isEmergency?: boolean;
  conditions: Array<{ name: string; confidence: string }>;
  summary?: string;
  language: Language;
}): string {
  const te = params.language === 'te';
  const typeLabel =
    params.scanType === 'droppings'
      ? te ? 'మలం స్కాన్' : 'Droppings Scan'
      : params.scanType === 'eye-nose'
        ? te ? 'కన్ను స్కాన్' : 'Eye Scan'
        : params.scanType === 'offline'
          ? te ? 'Offline వ్యాధి చెక్' : 'Offline Disease Check'
          : te ? 'కోడి స్కాన్' : 'Chicken Scan';

  const lines: string[] = [
    `🩺 *KodiMitra — AI Doctor Report*`,
    `• ${te ? 'రకం' : 'Type'}: ${typeLabel}`,
    `• ${te ? 'తేదీ' : 'Date'}: ${params.date}`,
  ];
  if (params.batchName) {
    lines.push(`• ${te ? 'బ్యాచ్' : 'Batch'}: ${params.batchName}`);
  }
  if (params.isEmergency) {
    lines.push(`🚨 *${te ? 'అత్యవసర హెచ్చరిక — వెంటనే వెట్ / 1962' : 'EMERGENCY ALERT — Call Vet / 1962'}*`);
  }
  if (params.symptoms && params.symptoms.length > 0) {
    lines.push(`• ${te ? 'లక్షణాలు' : 'Symptoms'}: ${params.symptoms.join(', ')}`);
  }
  if (params.symptomNotes?.trim()) {
    lines.push(`• ${te ? 'వివరణ' : 'Notes'}: ${params.symptomNotes.trim()}`);
  }
  if (params.conditions.length > 0) {
    lines.push('');
    lines.push(`*${te ? 'సందేహించదగిన సమస్యలు' : 'Possible conditions'}:*`);
    params.conditions.slice(0, 3).forEach((c, idx) => {
      lines.push(`${idx + 1}. ${c.name} (${c.confidence})`);
    });
  } else if (params.summary) {
    lines.push(`• ${params.summary}`);
  }
  lines.push('');
  lines.push(AI_DOCTOR_DISCLAIMER_TE);
  lines.push(AI_DOCTOR_DISCLAIMER_EN);

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function normalizeLegacyScanResult(
  result: AIScanResultData,
  language: Language
): {
  isEmergency: boolean;
  summary: string;
  possibleConditions: Array<{ name: string; confidence: ConfidenceLevel; reason: string }>;
  whatToDoNow: string[];
  whatNotToDo: string[];
  whenToCallVet: string[];
} {
  const te = language === 'te';
  const rawName = te ? result.diseaseNameTe : result.diseaseNameEn;
  const safeName = sanitizeNoDiagnosisText(rawName || '', te);
  const rawLower = `${result.diseaseNameEn} ${result.diseaseNameTe}`.toLowerCase();
  const looksEmpty =
    rawLower.includes('healthy') ||
    rawLower.includes('ఆరోగ్యంగా') ||
    rawLower.includes('no clear signs');

  const summary =
    result.summary && result.summary.trim()
      ? sanitizeNoDiagnosisText(result.summary, te)
      : looksEmpty
        ? te
          ? NO_CLEAR_SIGNS_TE
          : NO_CLEAR_SIGNS_EN
        : safeName;

  const fallbackConfidence: ConfidenceLevel =
    result.riskLevel === 'high' ? 'High' : result.riskLevel === 'medium' ? 'Medium' : 'Low';

  const possibleConditions =
    result.possibleConditions && result.possibleConditions.length > 0
      ? result.possibleConditions.slice(0, 3).map((c) => ({
          name: sanitizeNoDiagnosisText(c.name, te),
          confidence:
            c.confidence === 'High' || c.confidence === 'Medium' ? c.confidence : ('Low' as ConfidenceLevel),
          reason: sanitizeNoDiagnosisText(c.reason, te),
        }))
      : looksEmpty
        ? []
        : [
            {
              name: safeName,
              confidence: fallbackConfidence,
              reason: (result.symptomsSeen || []).slice(0, 2).join(' · ') || (te ? 'ఫోటో ఆధారిత అంచనా' : 'Based on photo signs'),
            },
          ];

  const whatToDoNow =
    result.whatToDoNow && result.whatToDoNow.length > 0
      ? result.whatToDoNow
      : result.immediateSteps && result.immediateSteps.length > 0
        ? result.immediateSteps
        : te
          ? [
              'జబ్బు అనుమానం ఉన్న కోడిని వెంటనే వేరే చోట ఉంచండి.',
              'శుభ్రమైన తాగునీరు మరియు ఎలక్ట్రోలైట్స్ / ORS అందించండి.',
              'షెడ్‌లో పొడి వరిపొట్టు, మంచి గాలి వెలుతురు ఉండేలా చూడండి.',
            ]
          : [
              'Isolate any weak or symptomatic bird away from the flock.',
              'Provide fresh clean drinking water with oral electrolytes / ORS.',
              'Keep bedding dry and ensure good ventilation in the shed.',
            ];

  const whatNotToDo =
    result.whatNotToDo && result.whatNotToDo.length > 0
      ? result.whatNotToDo
      : te
        ? [
            'వెట్ సలహా లేకుండా యాంటీబయాటిక్స్ లేదా మందుల మోతాదులు ఇవ్వకండి.',
            'జబ్బు పడిన కోడిని ఇతర కోళ్లతో కలపకండి లేదా అమ్మకండి.',
            'చనిపోయిన కోళ్లను ఒట్టి చేతులతో తాకకండి.',
          ]
        : [
            'Do not give antibiotics or guess medicine dosages without a vet.',
            'Do not mix sick birds with other flock birds or sell them.',
            'Do not touch dead birds barehanded.',
          ];

  const whenToCallVet =
    result.whenToCallVet && result.whenToCallVet.length > 0
      ? result.whenToCallVet
      : te
        ? [
            'రక్త విరేచనాలు, కన్ను వాపు, మెడ తిరగడం లేదా ఆయాసం కనిపిస్తే వెంటనే కాల్ చేయండి.',
            'ఒకే రోజు 2–3 కంటే ఎక్కువ కోళ్లు చనిపోతే తక్షణమే 1962 కు కాల్ చేయండి.',
            '24 గంటల్లో కోడి తినడం లేదా నీరు తాగడం మెరుగుపడకపోతే వెట్‌ను చూపండి.',
          ]
        : [
            'Call immediately for bloody droppings, swollen eyes, twisted neck, or gasping.',
            'Call 1962 right away if multiple birds die suddenly in one day.',
            'Visit a vet if appetite and drinking do not improve within 24 hours.',
          ];

  const isEmergency = Boolean(
    result.isEmergency ||
      result.riskLevel === 'high' && detectEmergencyFromText(result.symptomsSeen || [], result.diseaseNameEn)
  );

  return {
    isEmergency,
    summary,
    possibleConditions,
    whatToDoNow,
    whatNotToDo,
    whenToCallVet,
  };
}
