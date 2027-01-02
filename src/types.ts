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
  | 'upgrade-plan'
  | 'market'
  | 'ad-detail'
  | 'my-ads'
  | 'my-deal-receipts'
  | 'my-chats'
  | 'listing-chat'
  | 'ad-post'
  | 'owner-sell'
  | 'admin-approval'
  | 'community-chat'
  | 'farm-care'
  | 'poultry-health'
  | 'poultry-health-module'
  | 'partner-register'
  | 'partner-detail'
  | 'my-partner-profile'
  | 'reminder-settings'
  | 'farm-guide'
  | 'settings';

export type BreedKey =
  | 'aseel'
  | 'kadaknath'
  | 'local'
  | 'giriraja'
  | 'vanaraja'
  | 'other'
  | 'sonali'
  | 'naatu-hen'
  | 'chicks'
  | 'duck'
  | 'quail'
  | 'goat'
  | 'sheep';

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

export type BatchSource = 'hatchery' | 'own';

export interface VaccineScheduleItem {
  day: number;
  nameTe: string;
  nameEn: string;
  methodTe: string;
  methodEn: string;
}

export interface VaccineLogEntry {
  day: number;
  date: string; // YYYY-MM-DD
  vaccineName: string;
  doses: number;
  note?: string;
}

export interface VaccineStockItem {
  id: string;
  name: string;
  vials: number;
  dosesPerVial: number;
  dosesAvailable: number;
  expiryDate: string; // YYYY-MM-DD
  coldChainNote: string;
}

export interface Batch {
  id: string;
  name: string;
  breed: BreedKey;
  startDate: string; // YYYY-MM-DD
  initialCount: number;
  aliveCount: number;
  source?: BatchSource;
  costPerChick?: number;
  expectedSaleDays?: number;
  deathLogs: DeathLog[];
  weightLogs: WeightLog[];
  completedVaccines: number[]; // Day numbers: 1, 7, 14, 21, 28, 42, 56, 84
  mareksAtHatchery?: boolean;
  vaccineLogs?: VaccineLogEntry[];
  notRecordedVaccines?: number[];
  customVaccineSchedule?: VaccineScheduleItem[];
  pricePerBird?: number;
}

export interface DailyTaskState {
  date: string; // YYYY-MM-DD
  feedDone: boolean;
  waterDone: boolean;
  eggsDone: boolean;
  cleanDone?: boolean;
}

export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export interface PossibleConditionItem {
  name: string;
  confidence: ConfidenceLevel;
  reason: string;
}

export interface AIScanResultData {
  diseaseNameTe: string;
  diseaseNameEn: string;
  riskLevel: RiskLevel;
  symptomsSeen: string[];
  immediateSteps: string[];
  isolateBird: boolean;
  isDemo?: boolean;
  // Enhanced AI Doctor structured fields
  summary?: string;
  isEmergency?: boolean;
  emergencyReason?: string;
  possibleConditions?: PossibleConditionItem[];
  whatToDoNow?: string[];
  whatNotToDo?: string[];
  whenToCallVet?: string[];
  disclaimerTe?: string;
  disclaimerEn?: string;
}

export interface ScanHistoryRecord {
  id: string;
  date: string; // YYYY-MM-DD
  scanType: ScanType;
  batchId?: string;
  batchName?: string;
  symptoms?: string[];
  symptomNotes?: string;
  photoDataUrl: string;
  result: AIScanResultData;
}

export type MoneyCategory =
  | 'chick-purchase'
  | 'feed'
  | 'medicine'
  | 'vaccine'
  | 'labour'
  | 'electricity'
  | 'transport'
  | 'bird-sale'
  | 'egg-sale'
  | 'other';

export interface MoneyEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
  category: MoneyCategory;
  amount: number;
  note: string;
  batchId?: string;
  batchName?: string;
}

export interface NCareSettings {
  language: Language;
  feedPricePerKg: number;
  eggPriceEach: number;
  layingHensCount?: number;
  farmName?: string;
  farmLocation?: string;
  morningRemindTime?: string; // HH:MM (e.g. '08:00')
  eveningRemindTime?: string; // HH:MM (e.g. '18:00')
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
  createdBatchId?: string;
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
  email?: string;
  village?: string;
  verifiedAt: string; // YYYY-MM-DD
}

export type MarketAdCategory =
  | 'nattu-kodi'
  | 'punju'
  | 'pillalu'
  | 'gudlu'
  | 'breeding'
  | 'ducks'
  | 'quail'
  | 'goats'
  | 'sheep';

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
  gender?: 'Male' | 'Female' | 'Mixed';
  eggType?: 'Table Eggs' | 'Hatching Eggs';
  ageInDays?: number;
  minOrder?: number;
  village: string;
  mandal: string;
  distanceKm: number;
  gpsCoords?: { lat: number; lng: number };
  descriptionTe: string;
  descriptionEn: string;
  healthStatus?: string; // Seller-declared health/vaccination status ("Seller says")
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

export interface MarketRateSubmission {
  id: string;
  ownerUid: string;
  area: string;
  date: string; // YYYY-MM-DD
  henPerKg?: number;
  roosterPerKg?: number;
  chickEach?: number;
  eggEach?: number;
  breedingPerBird?: number;
}

export interface SellerRating {
  id: string; // `${sellerUid}_${raterUid}`
  sellerUid: string;
  raterUid: string;
  rating: number; // 1..5
  comment?: string;
  updatedAtDate: string; // YYYY-MM-DD
}

export interface FeedSupplier {
  id: string;
  name: string;
  area: string;
  phone: string;
  feedTypes: string[];
  pricePerKg: number;
  pricePerBag50Kg: number;
  note?: string;
  isCustom?: boolean;
}

export interface ConsultationMessage {
  id: string;
  senderRole: 'farmer' | 'vet';
  senderName: string;
  text: string;
  createdAtDate: string; // YYYY-MM-DD
  createdAtMs: number;
}

export interface ConsultationCase {
  id: string;
  vetId: string;
  vetName: string;
  vetSpecialty: string;
  vetPhone?: string;
  feeRs: number;
  batchId?: string;
  batchName?: string;
  symptoms: string;
  photos: string[];
  status: 'booked' | 'replied' | 'closed';
  createdAt: string; // YYYY-MM-DD
  updatedAtDate: string; // YYYY-MM-DD
}

export interface BuyRequest {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerPhone: string;
  category: MarketAdCategory;
  quantity: number;
  budgetPerUnit: number;
  village: string;
  note: string;
  status: 'open' | 'fulfilled';
  createdAtDate: string; // YYYY-MM-DD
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

export interface UdharPaymentLog {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
}

export interface UdharRecord {
  id: string;
  partyType?: 'customer' | 'supplier';
  customerName: string;
  phone: string; // 10-digit Indian mobile (optional)
  itemNote: string;
  totalAmount: number;
  paidAmount: number;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  payments?: UdharPaymentLog[];
}

export interface EquipmentItem {
  id: string;
  type: 'feeder' | 'drinker';
  count: number;
  location: string;
  lastCleanedDate: string; // YYYY-MM-DD
  cleanEveryDays: number;
  note?: string;
}

export interface BiosecurityState {
  weekStartISO: string; // YYYY-MM-DD (Monday)
  footbath: boolean;
  shedClean: boolean;
  visitorControl: boolean;
  quarantine: boolean;
  updatedAtDate?: string;
}

export type PredatorType = 'fox' | 'eagle' | 'snake' | 'dog' | 'cat' | 'other';

export interface PredatorLossLog {
  id: string;
  date: string; // YYYY-MM-DD
  timeOfDay?: string;
  predatorType: PredatorType;
  count: number;
  location: string;
  actionTaken: string;
  batchId?: string;
}

export interface FeedStockLog {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'add' | 'use';
  kg: number;
  note?: string;
}

export interface FeedStockState {
  currentKg: number;
  dailyUseKg: number;
  lowStockAlertDays: number;
  lastUpdatedDate: string; // YYYY-MM-DD
  logs?: FeedStockLog[];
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
  savedAdIds?: string[];
  reportedAdIds?: string[];
  udharRecords?: UdharRecord[];
  feedStock?: FeedStockState;
  vaccineReminders?: VaccineReminder[];
  vaccineStock?: VaccineStockItem[];
  consultations?: ConsultationCase[];
  equipmentItems?: EquipmentItem[];
  biosecurityChecklist?: BiosecurityState;
  predatorLogs?: PredatorLossLog[];
  moneyEntries: MoneyEntry[];
  scanHistory: ScanHistoryRecord[];
  dailyTasks: DailyTaskState;
  settings: NCareSettings;
}

export interface VaccineReminder {
  id: string; // `${batchId}:${vaccineDay}`
  batchId: string;
  batchName: string;
  vaccineDay: number;
  vaccineNameTe: string;
  vaccineNameEn: string;
  dueDate: string; // YYYY-MM-DD
  remindTime: string; // HH:MM (24h, e.g. '08:00')
  enabled: boolean;
  createdAt: string; // YYYY-MM-DD
}

export type OwnerListingStatus = 'pending' | 'approved' | 'rejected';

export type OwnerAvailableTime = 'morning' | 'evening' | 'full-day';

export type OwnerRejectReason =
  | 'Wrong Mobile Number'
  | 'Wrong Location'
  | 'Photo Clear Ledu'
  | 'Wrong Price'
  | 'Fake Listing'
  | 'Other';

export type OwnerPlanType = 'trial' | 'paid';

export interface OwnerListing {
  id: string;
  ownerKey: string;
  ownerName: string;
  mobile: string;
  whatsapp: string;
  farmName: string;
  village: string;
  town: string;
  district: string;
  locationPin: { lat: number; lng: number };
  photos: string[];
  liveChickenPricePerKg: number;
  eggPricePerPiece: number;
  eggPricePerDozen: number;
  chicksAvailable: boolean;
  chicksPrice: number;
  totalBirds: number;
  availableTime: OwnerAvailableTime;
  status: OwnerListingStatus;
  blocked: boolean;
  planType: OwnerPlanType;
  submittedAt: string; // ISO datetime
  updatedAt?: string; // ISO datetime
  approvedAt?: string; // ISO datetime
  trialStartDate?: string; // YYYY-MM-DD (starts on approve date!)
  trialExpiryDate?: string; // YYYY-MM-DD (+90 days from approve date)
  rejectReason?: OwnerRejectReason | '';
  rejectNote?: string;
  reApprovalRequired?: boolean;
}

export interface AdminDashboardStats {
  pending: number;
  approved: number;
  rejected: number;
  blocked: number;
  activeTrial: number;
  paidOwners: number;
  total: number;
}

// =========================================================================
// PARTNER SHOP & REGISTRATION TYPES
// =========================================================================

export type PartnerType = 'medical_store' | 'vet_doctor' | 'feed_shop' | 'hatchery';

export type PartnerStatus =
  | 'INCOMPLETE'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type WeekDayKey =
  | 'none'
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday';

export interface PartnerMedicalDetails {
  drugLicenseNumber: string;
  medicinesAvailable: string;
  vaccinesAvailable: boolean;
}

export interface PartnerVetDetails {
  qualification: string;
  registrationNumber: string;
  experienceYears: number;
  consultationFee: number;
  animalsTreated: string;
}

export interface PartnerFeedDetails {
  gstNumber?: string;
  feedBrands: string;
  deliveryArea: string;
}

export interface PartnerHatcheryDetails {
  breedsAvailable: string;
  chicksAvailable: string;
  eggCapacity: number;
  advanceBooking: boolean;
}

export interface PartnerRecord {
  id: string;
  applicationId: string;
  ownerUid: string;
  partnerType: PartnerType;
  status: PartnerStatus;
  isComplete: boolean;
  isManuallyClosed: boolean;

  // Common required fields
  ownerName: string;
  shopName: string;
  mobile: string; // 10-digit Indian mobile
  whatsapp: string; // 10-digit Indian mobile
  profilePhoto: string; // compressed JPEG data URL (<= 140KB)
  shopPhoto: string; // compressed JPEG data URL (<= 140KB)
  state: string;
  district: string;
  mandal: string;
  village: string;
  fullAddress: string;
  pincode: string; // 6-digit
  gpsLat: number;
  gpsLng: number;
  openingTime: string; // HH:MM
  closingTime: string; // HH:MM
  weeklyHoliday: WeekDayKey;
  homeServiceAvailable: boolean;

  // Rating (optional, defaults to 0 / none)
  ratingAvg?: number;
  ratingCount?: number;

  // Type-specific non-sensitive public details
  medicalDetails?: PartnerMedicalDetails;
  vetDetails?: PartnerVetDetails;
  feedDetails?: PartnerFeedDetails;
  hatcheryDetails?: PartnerHatcheryDetails;

  // Review metadata (rejection reason shown only to owner & admin)
  rejectionReason?: string;
  createdAtDate: string; // YYYY-MM-DD
  updatedAtDate?: string; // YYYY-MM-DD
}

export interface PartnerPrivateDocs {
  partnerId: string;
  ownerUid: string;
  partnerType: PartnerType;
  licensePhoto?: string; // Medical Store Drug License photo (<= 140KB)
  certificatePhoto?: string; // Vet Doctor registration certificate photo (<= 140KB)
  drugLicenseNumber?: string;
  vetRegistrationNumber?: string;
  gstNumber?: string;
  rejectionReason?: string;
}

export interface PartnerRegistrationInput {
  existingPartnerId?: string;
  existingApplicationId?: string;
  existingStatus?: PartnerStatus;
  partnerType: PartnerType;
  ownerName: string;
  shopName: string;
  mobile: string;
  whatsapp: string;
  profilePhoto: string;
  shopPhoto: string;
  state: string;
  district: string;
  mandal: string;
  village: string;
  fullAddress: string;
  pincode: string;
  gpsLat: number;
  gpsLng: number;
  openingTime: string;
  closingTime: string;
  weeklyHoliday: WeekDayKey;
  homeServiceAvailable: boolean;
  medicalDetails?: PartnerMedicalDetails;
  vetDetails?: PartnerVetDetails;
  feedDetails?: PartnerFeedDetails;
  hatcheryDetails?: PartnerHatcheryDetails;
  licensePhoto?: string;
  certificatePhoto?: string;
}

// =========================================================================
// VERIFIED SELLER BADGE SYSTEM (No Aadhaar fields allowed anywhere)
// =========================================================================

export type SellerVerificationStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export interface SellerVerificationRecord {
  uid: string;
  fullName: string;
  mobile: string; // 10-digit Indian mobile
  whatsapp: string; // 10-digit Indian mobile
  village: string;
  mandal: string;
  district: string;
  state: string;
  farmName?: string;
  yearsOfExperience: number;
  mainBreeds: string[];
  confirmedDetails: boolean;
  status: SellerVerificationStatus;
  rejectionReason?: string;
  removedReason?: string;
  appliedAtDate: string; // YYYY-MM-DD
  appliedAtMs: number;
  verifiedAtDate?: string; // YYYY-MM-DD
  updatedAtDate?: string; // YYYY-MM-DD
}

export interface SellerVerificationInput {
  fullName: string;
  mobile: string;
  whatsapp: string;
  village: string;
  mandal: string;
  district: string;
  state: string;
  farmName?: string;
  yearsOfExperience: number;
  mainBreeds: string[];
  confirmedDetails: boolean;
}

export interface VerifiedSellerPublic {
  uid: string;
  verifiedAtDate: string; // YYYY-MM-DD
  memberSinceDate: string; // YYYY-MM-DD
}

// =========================================================================
// DEAL RECEIPT SYSTEM (Direct Buyer-Seller Proof, No In-App Payment)
// =========================================================================

export type DealReceiptPaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer';

export type DealReceiptStatus =
  | 'requested'
  | 'confirmed'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export interface DealReceiptRecord {
  id: string;
  adId: string;
  status: DealReceiptStatus;
  receiptNumber?: string; // e.g. KM-2027-0001 (set ONLY when confirmed by seller)

  // Buyer snapshot
  buyerUid: string;
  buyerName: string;
  buyerMobile: string;
  buyerVillage: string;

  // Seller snapshot
  sellerUid: string;
  sellerName: string;
  sellerMobile: string;
  sellerVillage: string;
  sellerMandal: string;
  sellerDistrict: string;
  sellerVerified: boolean;

  // Listing snapshot
  adTitleEn: string;
  adTitleTe: string;
  adPhoto: string;
  adBreed: string;
  adAge: string;

  // Agreed deal terms (immutable once confirmed)
  agreedPrice: number;
  quantity: number;
  handoverDate: string; // YYYY-MM-DD
  paymentMethod: DealReceiptPaymentMethod;
  note?: string;

  // Review / cancellation metadata
  rejectionReason?: string;
  cancelReason?: string;

  // Timestamps
  requestedAtDate: string; // YYYY-MM-DD
  requestedAtMs: number;
  expiresAtMs: number; // requestedAtMs + 3 days
  confirmedAtDate?: string; // YYYY-MM-DD
  confirmedAtMs?: number;
  cancelledAtDate?: string; // YYYY-MM-DD
  updatedAtDate: string; // YYYY-MM-DD
}

export interface DealReceiptRequestInput {
  ad: MarketAd;
  buyerUid: string;
  buyerName: string;
  buyerMobile: string;
  buyerVillage: string;
  agreedPrice: number;
  quantity: number;
  handoverDate: string;
  paymentMethod: DealReceiptPaymentMethod;
  note?: string;
}

// =========================================================================
// LISTING CHAT SYSTEM (Per-Ad Buyer-Seller Chat: Text, Photo, Voice Note)
// =========================================================================

export type ListingChatMessageType = 'text' | 'photo' | 'voice' | 'system';

export interface ListingChatThread {
  id: string; // `${adId}__${buyerUid}`
  adId: string;
  adTitleEn: string;
  adTitleTe: string;
  adPhoto: string;
  adPrice: number;
  adStatus: 'active' | 'sold';
  buyerUid: string;
  buyerName: string;
  sellerUid: string;
  sellerName: string;
  sellerVerified: boolean;
  lastMessageText: string;
  lastMessageAtMs: number;
  lastSenderUid: string;
  unreadByBuyer: number;
  unreadBySeller: number;
  blockedByUids: string[];
  hiddenForUids: string[];
  reported: boolean;
}

export interface ListingChatMessage {
  id: string;
  senderUid: string;
  msgType: ListingChatMessageType;
  text: string;
  mediaDataUrl?: string;
  audioDurationSec?: number;
  hiddenForUids: string[];
  createdAtMs: number;
}

export interface ListingChatReport {
  id: string;
  chatId: string;
  adId: string;
  reportedByUid: string;
  reportedUserUid: string;
  reportedUserName: string;
  reason: string;
  status: 'open' | 'reviewed';
  createdAtDate: string;
  createdAtMs: number;
}
