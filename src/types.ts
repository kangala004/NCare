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
  | 'vet-locator'
  | 'plans-shop'
  | 'market'
  | 'ad-detail'
  | 'my-ads'
  | 'ad-post'
  | 'community-chat'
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

export type EggTypeKey = 'naatu' | 'kadaknath' | 'other';

export interface EggBreakdown {
  naatu: number;
  kadaknath: number;
  other: number;
}

export interface IncubatorRecord {
  id: string;
  startDate: string; // YYYY-MM-DD
  eggType: EggTypeKey;
  eggsPlaced: number;
  hatchedCount: number;
  notHatchedCount: number;
  note?: string;
}

export interface ShopOrderRecord {
  id: string;
  date: string; // YYYY-MM-DD
  productName: string;
  category: 'feed' | 'medicine' | 'equipment';
  amount: number;
  commissionPct: number;
  commissionRs: number;
  sellerName: string;
}

export interface FarmerProfile {
  name: string;
  mobile: string; // 10-digit Indian mobile number
  verifiedAt: string; // YYYY-MM-DD
}

export type MarketAdCategory = 'nattu-kodi' | 'punju' | 'pillalu' | 'gudlu';

export type MarketPriceUnit = 'piece' | 'kg';

export interface MarketAd {
  id: string;
  titleTe: string;
  titleEn: string;
  category: MarketAdCategory;
  breed?: string;
  pandemType?: string;
  badge: string; // e.g., Free Range, Healthy, Organic, Vaccinated
  price: number;
  priceUnit: MarketPriceUnit;
  age: string;
  weight: string;
  quantity: number;
  village: string;
  mandal: string;
  distanceKm: number;
  gpsCoords?: { lat: number; lng: number };
  descriptionTe: string;
  descriptionEn: string;
  photos: string[];
  ownerName: string;
  ownerPhone: string;
  ownerVillage: string;
  ownerTotalAds: number;
  status: 'active' | 'sold';
  isMine: boolean;
  ownerUid?: string;
  isCloud?: boolean;
  createdAt: string; // YYYY-MM-DD
}

export type EggBookingItemKey = 'eggs' | 'chicks' | 'rooster' | 'hen';

export interface EggBookingRecord {
  id: string;
  createdAt: string; // YYYY-MM-DD
  deliveryDate: string; // YYYY-MM-DD
  customerName: string;
  customerPhone: string;
  village: string;
  note?: string;
  items: Record<EggBookingItemKey, number>;
  totalAmount: number;
  whatsappNumber: string;
}

export interface NCareStore {
  batches: Batch[];
  eggRecords: Record<string, number>; // YYYY-MM-DD -> total count
  eggBreakdowns?: Record<string, EggBreakdown>; // YYYY-MM-DD -> 3 egg types breakdown
  incubatorRecords?: IncubatorRecord[];
  eggBookings?: EggBookingRecord[];
  bookingWhatsAppNumber?: string;
  isPremium?: boolean;
  shopOrders?: ShopOrderRecord[];
  farmerProfile?: FarmerProfile;
  marketAds?: MarketAd[];
  moneyEntries: MoneyEntry[];
  scanHistory: ScanHistoryRecord[];
  dailyTasks: DailyTaskState;
  settings: NCareSettings;
}
