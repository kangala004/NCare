export type Language = 'te' | 'en';

export type ScreenId =
  | 'home'
  | 'batches'
  | 'batch-detail'
  | 'vaccines'
  | 'feed'
  | 'ai-doctor'
  | 'ai-scan-camera'
  | 'ai-scan-result'
  | 'offline-check'
  | 'eggs'
  | 'money'
  | 'mortality'
  | 'weight'
  | 'settings';

export type BreedKey =
  | 'aseel'
  | 'kadaknath'
  | 'sonali'
  | 'local'
  | 'naatu-hen'
  | 'chicks';

export type ScanType = 'chicken' | 'eye-nose' | 'droppings';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface DeathLog {
  id: string;
  date: string;
  count: number;
  reason: string;
}

export interface WeightLog {
  id: string;
  week: number;
  date: string;
  avgGrams: number;
}

export interface Batch {
  id: string;
  name: string;
  breed: BreedKey;
  startDate: string; // YYYY-MM-DD
  initialCount: number;
  aliveCount: number;
  deathLogs: DeathLog[];
  weightLogs: WeightLog[];
  completedVaccines: number[]; // Day numbers: 1, 7, 14, 21, 28, 42, 56, 84
  pricePerBird?: number;
}

export interface DailyTaskState {
  date: string; // YYYY-MM-DD
  feedDone: boolean;
  waterDone: boolean;
  eggsDone: boolean;
}

export interface AIScanResultData {
  diseaseNameTe: string;
  diseaseNameEn: string;
  riskLevel: RiskLevel;
  symptomsSeen: string[];
  immediateSteps: string[];
  isolateBird: boolean;
  isDemo?: boolean;
}

export interface ScanHistoryRecord {
  id: string;
  date: string; // YYYY-MM-DD
  scanType: ScanType;
  photoDataUrl: string;
  result: AIScanResultData;
}

export interface MoneyEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
  category: 'egg-sale' | 'bird-sale' | 'feed' | 'vaccine' | 'other';
  amount: number;
  note: string;
}

export interface NCareSettings {
  language: Language;
  feedPricePerKg: number;
  eggPriceEach: number;
}

export interface NCareStore {
  batches: Batch[];
  eggRecords: Record<string, number>; // YYYY-MM-DD -> count
  moneyEntries: MoneyEntry[];
  scanHistory: ScanHistoryRecord[];
  dailyTasks: DailyTaskState;
  settings: NCareSettings;
}
