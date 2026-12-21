export type Language = 'te' | 'en';

export type ScreenId =
  | 'home'
  | 'symptoms'
  | 'vaccines'
  | 'chick-care'
  | 'feed'
  | 'tracker'
  | 'ask-vet';

export interface SymptomOption {
  id: string;
  labelTe: string;
  labelEn: string;
  hintTe: string;
  hintEn: string;
  isEmergency?: boolean;
}

export interface PossibleCondition {
  name: string;
  likelihood: 'high' | 'medium' | 'low' | string;
  reason: string;
}

export interface SymptomCheckResult {
  summary: string;
  isBirdFluAlert: boolean;
  birdFluAlertMessage: string;
  possibleConditions: PossibleCondition[];
  firstAidSteps: string[];
  whenToSeeVet: string[];
  preventionTips: string[];
  disclaimer: string;
  disclaimerEn: string;
}

export interface SymptomHistoryItem {
  id: string;
  createdAt: string;
  language: Language;
  symptoms: string[];
  description: string;
  hasPhoto: boolean;
  result: SymptomCheckResult;
}

export interface VaccineTemplate {
  id: string;
  dayStart: number;
  dayEnd: number;
  nameTe: string;
  nameEn: string;
  routeTe: string;
  routeEn: string;
  diseaseTe: string;
  diseaseEn: string;
  noteTe: string;
  noteEn: string;
  isBooster?: boolean;
}

export interface VaccineState {
  hatchDate: string; // YYYY-MM-DD
  batchName: string;
  birdCount: number;
  completedIds: string[];
  remindersEnabled: boolean;
}

export interface FarmEntry {
  id: string;
  date: string; // YYYY-MM-DD
  eggs: number;
  deaths: number;
  feedCost: number;
  sales: number;
  note: string;
}

export interface VetRequest {
  id: string;
  createdAt: string;
  farmerName: string;
  village: string;
  phone: string;
  affectedCount: number;
  description: string;
  photoDataUrl?: string;
  status: 'pending' | 'reviewed';
}
