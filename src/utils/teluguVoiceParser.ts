import type { Batch, EggTypeKey, MoneyEntry } from '../types';
import { addDaysISO, getTodayISO } from './storage';

export type ParsedVoiceCommand =
  | {
      kind: 'eggs';
      date: string;
      count: number;
      eggType?: EggTypeKey;
      rawText: string;
      summaryTe: string;
      summaryEn: string;
    }
  | {
      kind: 'death';
      date: string;
      batchId: string;
      batchName: string;
      count: number;
      reason: string;
      rawText: string;
      summaryTe: string;
      summaryEn: string;
    }
  | {
      kind: 'weight';
      date: string;
      batchId: string;
      batchName: string;
      avgGrams: number;
      rawText: string;
      summaryTe: string;
      summaryEn: string;
    }
  | {
      kind: 'money';
      date: string;
      entryType: 'income' | 'expense';
      category: MoneyEntry['category'];
      amount: number;
      note: string;
      rawText: string;
      summaryTe: string;
      summaryEn: string;
    };

const TELUGU_DIGITS_MAP: Record<string, string> = {
  '౦': '0',
  '౧': '1',
  '౨': '2',
  '౩': '3',
  '౪': '4',
  '౫': '5',
  '౬': '6',
  '౭': '7',
  '౮': '8',
  '౯': '9',
};

const TELUGU_WORD_NUMBERS: Array<[string, number]> = [
  ['వెయ్యి', 1000],
  ['రెండు వందల', 200],
  ['వంద', 100],
  ['తొంబై', 90],
  ['ఎనభై', 80],
  ['డెబ్బై', 70],
  ['అరవై', 60],
  ['యాభై', 50],
  ['నలభై', 40],
  ['ముప్పై', 30],
  ['ఇరవై', 20],
  ['పంతొమ్మిది', 19],
  ['పద్దెనిమిది', 18],
  ['పదిహేడు', 17],
  ['పదహారు', 16],
  ['పదిహేను', 15],
  ['పద్నాలుగు', 14],
  ['పదమూడు', 13],
  ['పన్నెండు', 12],
  ['పదకొండు', 11],
  ['పది', 10],
  ['తొమ్మిది', 9],
  ['ఎనిమిది', 8],
  ['ఏడు', 7],
  ['ఆరు', 6],
  ['ఐదు', 5],
  ['నాలుగు', 4],
  ['మూడు', 3],
  ['రెండు', 2],
  ['ఒకటి', 1],
  ['ఒక', 1],
];

function normalizeTeluguDigits(input: string): string {
  return input.replace(/[౦-౯]/g, (ch) => TELUGU_DIGITS_MAP[ch] ?? ch);
}

function extractFirstNumber(raw: string): number | null {
  const normalized = normalizeTeluguDigits(raw).replace(/,/g, '');
  const numericMatch = normalized.match(/(\d+(?:\.\d+)?)/);
  if (numericMatch) {
    const val = Number(numericMatch[1]);
    return Number.isFinite(val) && val > 0 ? val : null;
  }

  // Fallback: sum basic Telugu number words (e.g., "నలభై ఐదు" -> 45)
  let total = 0;
  let found = false;
  let remaining = normalized;
  for (const [word, value] of TELUGU_WORD_NUMBERS) {
    if (remaining.includes(word)) {
      total += value;
      remaining = remaining.replace(word, ' ');
      found = true;
    }
  }
  return found && total > 0 ? total : null;
}

function detectDateISO(text: string): { date: string; labelTe: string; labelEn: string } {
  const lower = text.toLowerCase();
  const today = getTodayISO();

  if (lower.includes('మొన్న') || lower.includes('day before')) {
    return { date: addDaysISO(today, -2), labelTe: 'మొన్న', labelEn: 'Day before' };
  }
  if (lower.includes('నిన్న') || lower.includes('yesterday')) {
    return { date: addDaysISO(today, -1), labelTe: 'నిన్న', labelEn: 'Yesterday' };
  }
  return { date: today, labelTe: 'ఈ రోజు', labelEn: 'Today' };
}

function detectBatch(text: string, batches: Batch[]): Batch | undefined {
  const lower = text.toLowerCase();
  for (const b of batches) {
    const nameLower = b.name.toLowerCase();
    if (lower.includes(nameLower)) return b;
    // Match "batch a", "బ్యాచ్ a", "బ్యాచ్ ఎ", "బి", "సి"
    if (nameLower.endsWith('a') && (lower.includes('బ్యాచ్ ఎ') || lower.includes('batch a'))) {
      return b;
    }
    if (nameLower.endsWith('b') && (lower.includes('బ్యాచ్ బి') || lower.includes('batch b'))) {
      return b;
    }
    if (nameLower.endsWith('c') && (lower.includes('బ్యాచ్ సి') || lower.includes('batch c'))) {
      return b;
    }
  }
  return batches[0];
}

export function parseTeluguVoiceCommand(
  rawText: string,
  batches: Batch[]
): ParsedVoiceCommand | null {
  const text = rawText.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  const num = extractFirstNumber(text);
  if (num === null) return null;

  const { date, labelTe, labelEn } = detectDateISO(text);
  const batch = detectBatch(text, batches);

  // 1. EGGS: "ఈ రోజు 45 గుడ్లు" / "నిన్న 38 గుడ్లు" / "45 eggs"
  if (
    lower.includes('గుడ్లు') ||
    lower.includes('గుడ్డు') ||
    lower.includes('egg')
  ) {
    // Check if it's actually egg-sale income/money
    const isMoney =
      lower.includes('రూపాయ') ||
      lower.includes('ఆదాయం') ||
      lower.includes('అమ్మకం') ||
      lower.includes('ఖర్చు') ||
      lower.includes('₹') ||
      lower.includes('rs');

    if (!isMoney) {
      const count = Math.round(num);
      const eggType: EggTypeKey =
        lower.includes('కడక్') || lower.includes('కదక్') || lower.includes('kadak')
          ? 'kadaknath'
          : lower.includes('ఇతర') || lower.includes('other')
            ? 'other'
            : 'naatu';
      const typeTe =
        eggType === 'kadaknath'
          ? 'కడక్‌నాథ్ గుడ్లు'
          : eggType === 'other'
            ? 'ఇతర గుడ్లు'
            : 'నాటు కోడి గుడ్లు';
      const typeEn =
        eggType === 'kadaknath'
          ? 'Kadaknath eggs'
          : eggType === 'other'
            ? 'other eggs'
            : 'Naatu Kodi eggs';
      return {
        kind: 'eggs',
        date,
        count,
        eggType,
        rawText: text,
        summaryTe: `${labelTe}: ${count} ${typeTe}`,
        summaryEn: `${labelEn}: Save ${count} ${typeEn}`,
      };
    }
  }

  // 2. MORTALITY: "2 కోళ్లు చనిపోయాయి" / "3 మరణాలు" / "2 died"
  if (
    batch &&
    (lower.includes('చని') ||
      lower.includes('మరణ') ||
      lower.includes('పోయాయి') ||
      lower.includes('died') ||
      lower.includes('death') ||
      lower.includes('mortality'))
  ) {
    const count = Math.max(1, Math.round(num));
    const reason = lower.includes('రాణికెట్')
      ? 'రాణికెట్'
      : lower.includes('చలి')
        ? 'చలిగాలి'
        : lower.includes('వేసవి') || lower.includes('ఎండ')
          ? 'వేసవి ఉక్కపోత'
          : lower.includes('వర్షం')
            ? 'వర్షం/తడి'
            : lower.includes('విరేచన')
              ? 'నీళ్ల విరేచనాలు'
              : 'వాయిస్ నమోదు';

    return {
      kind: 'death',
      date,
      batchId: batch.id,
      batchName: batch.name,
      count,
      reason,
      rawText: text,
      summaryTe: `${batch.name}: ${count} మరణాలు (${reason})`,
      summaryEn: `${batch.name}: ${count} deaths (${reason})`,
    };
  }

  // 3. WEIGHT: "బరువు 1200 గ్రాములు" / "1.2 కిలో బరువు" / "weight 950"
  if (
    batch &&
    (lower.includes('బరువు') ||
      lower.includes('గ్రా') ||
      lower.includes('కిలో') ||
      lower.includes('weight') ||
      lower.includes('gram') ||
      lower.includes('kg'))
  ) {
    const isKg =
      (lower.includes('కిలో') || lower.includes('kg')) && num <= 10;
    const avgGrams = Math.round(isKg ? num * 1000 : num);
    if (avgGrams >= 20 && avgGrams <= 8000) {
      return {
        kind: 'weight',
        date,
        batchId: batch.id,
        batchName: batch.name,
        avgGrams,
        rawText: text,
        summaryTe: `${batch.name}: సగటు బరువు ${avgGrams} గ్రా.`,
        summaryEn: `${batch.name}: Avg weight ${avgGrams} g`,
      };
    }
  }

  // 4. MONEY: "ఖర్చు 500 మేత" / "ఆదాయం 2000 గుడ్లు అమ్మకం"
  const isIncome =
    lower.includes('ఆదాయం') ||
    lower.includes('అమ్మకం') ||
    lower.includes('వచ్చింది') ||
    lower.includes('income') ||
    lower.includes('sale');
  const isExpense =
    lower.includes('ఖర్చు') ||
    lower.includes('కొన్న') ||
    lower.includes('కొనుగోలు') ||
    lower.includes('రూపాయ') ||
    lower.includes('expense') ||
    lower.includes('feed') ||
    lower.includes('₹') ||
    lower.includes('rs');

  if (isIncome || isExpense) {
    const entryType: 'income' | 'expense' = isIncome ? 'income' : 'expense';
    const category: MoneyEntry['category'] =
      lower.includes('గుడ్లు') || lower.includes('egg')
        ? 'egg-sale'
        : lower.includes('కోడి') || lower.includes('bird')
          ? 'bird-sale'
          : lower.includes('టీకా') || lower.includes('మందు') || lower.includes('vaccine')
            ? 'vaccine'
            : lower.includes('మేత') || lower.includes('దాణా') || lower.includes('feed')
              ? 'feed'
              : 'other';

    const amount = Math.round(num);
    return {
      kind: 'money',
      date,
      entryType,
      category,
      amount,
      note: text.slice(0, 40),
      rawText: text,
      summaryTe: `${entryType === 'income' ? 'ఆదాయం' : 'ఖర్చు'}: ₹${amount.toLocaleString('en-IN')}`,
      summaryEn: `${entryType === 'income' ? 'Income' : 'Expense'}: ₹${amount.toLocaleString('en-IN')}`,
    };
  }

  // Smart fallback: if the user only spoke a date + number (e.g., "ఈ రోజు 45"), treat as eggs
  if (num >= 1 && num <= 2000 && (lower.includes('ఈ రోజు') || lower.includes('ఈరోజు') || lower.includes('నిన్న'))) {
    const count = Math.round(num);
    return {
      kind: 'eggs',
      date,
      count,
      rawText: text,
      summaryTe: `${labelTe}: ${count} గుడ్లు నమోదు`,
      summaryEn: `${labelEn}: Save ${count} eggs`,
    };
  }

  return null;
}
