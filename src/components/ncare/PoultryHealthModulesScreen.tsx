import type { ComponentType } from 'react';
import {
  ArrowLeft,
  Calculator,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileSearch,
  HeartPulse,
  Leaf,
  Pill,
  ShieldCheck,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { ASSETS } from '../../data/ncareData';
import type { Batch, Language } from '../../types';
import { DiseaseGuideScreen } from './DiseaseGuideScreen';
import { DosageCalculatorScreen } from './DosageCalculatorScreen';
import { EggMeatSafetyScreen } from './EggMeatSafetyScreen';
import { HealthDashboardScreen } from './HealthDashboardScreen';
import { HealthRemindersScreen } from './HealthRemindersScreen';
import { HomeRemediesScreen } from './HomeRemediesScreen';
import { MedicineGuideScreen } from './MedicineGuideScreen';
import { RoosterLogo } from './RoosterLogo';
import { TreatmentRecordsScreen } from './TreatmentRecordsScreen';
import { VaccinationHealthScreen } from './VaccinationHealthScreen';
import { VetConnectScreen } from './VetConnectScreen';

export type PoultryHealthModuleId =
  | 'health-dashboard'
  | 'home-remedies'
  | 'medicine-guide'
  | 'vaccination'
  | 'disease-guide'
  | 'dosage-calculator'
  | 'health-reminders'
  | 'vet-connect'
  | 'treatment-records'
  | 'egg-meat-safety';

export interface PoultryHealthModuleItem {
  id: PoultryHealthModuleId;
  titleEn: string;
  titleTe: string;
  tone: 'green' | 'orange';
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  comingSoonEn: string;
  comingSoonTe: string;
}

export const POULTRY_HEALTH_MODULES: PoultryHealthModuleItem[] = [
  {
    id: 'health-dashboard',
    titleEn: 'Health Dashboard',
    titleTe: 'ఆరోగ్య వివరాలు',
    tone: 'green',
    icon: HeartPulse,
    comingSoonEn: 'Flock health overview, active alerts & daily wellness summary will appear here.',
    comingSoonTe: 'కోళ్ల మంద ఆరోగ్య స్థితి, అలర్ట్‌లు మరియు రోజువారీ వివరాలు ఇక్కడ కనిపిస్తాయి.',
  },
  {
    id: 'home-remedies',
    titleEn: 'Home Remedies',
    titleTe: 'ఇంటి చిట్కాలు',
    tone: 'orange',
    icon: Leaf,
    comingSoonEn: 'Safe traditional supportive care tips for backyard native chickens are coming soon.',
    comingSoonTe: 'నాటు కోళ్లకు సురక్షితమైన ఇంటి సంరక్షణ చిట్కాలు త్వరలో అందుబాటులోకి వస్తాయి.',
  },
  {
    id: 'medicine-guide',
    titleEn: 'Medicine Guide',
    titleTe: 'మందుల సమాచారం',
    tone: 'green',
    icon: Pill,
    comingSoonEn: 'Structured poultry medicine reference and vet-guidance details are coming soon.',
    comingSoonTe: 'కోళ్ల మందుల సమాచారం మరియు వెట్ సూచనల గైడ్ త్వరలో వస్తుంది.',
  },
  {
    id: 'vaccination',
    titleEn: 'Vaccination',
    titleTe: 'టీకాల షెడ్యూల్',
    tone: 'orange',
    icon: Syringe,
    comingSoonEn: 'Dedicated Poultry Health vaccination planner & records will open here soon.',
    comingSoonTe: 'టీకాల షెడ్యూల్ మరియు పూర్తి వివరాల విభాగం త్వరలో ఇక్కడ వస్తుంది.',
  },
  {
    id: 'disease-guide',
    titleEn: 'Disease Guide',
    titleTe: 'వ్యాధుల గుర్తింపు',
    tone: 'green',
    icon: FileSearch,
    comingSoonEn: 'Visual symptom guide for common naatu kodi diseases is coming soon.',
    comingSoonTe: 'సాధారణ నాటు కోళ్ల వ్యాధులు మరియు లక్షణాల గుర్తింపు గైడ్ త్వరలో వస్తుంది.',
  },
  {
    id: 'dosage-calculator',
    titleEn: 'Dosage Calculator',
    titleTe: 'సురక్షిత మోతాదు',
    tone: 'green',
    icon: Calculator,
    comingSoonEn: 'Vet-guided water and flock-size dosage reference calculator is coming soon.',
    comingSoonTe: 'వెట్ సలహాతో సురక్షిత మోతాదు లెక్కించే టూల్ త్వరలో వస్తుంది.',
  },
  {
    id: 'health-reminders',
    titleEn: 'Health Reminders',
    titleTe: 'రిమైండర్లు',
    tone: 'orange',
    icon: CalendarClock,
    comingSoonEn: 'Deworming, tonic, and follow-up health check reminders are coming soon.',
    comingSoonTe: 'నులిపురుగుల మందు మరియు ఆరోగ్య తనిఖీ రిమైండర్లు త్వరలో వస్తాయి.',
  },
  {
    id: 'vet-connect',
    titleEn: 'Vet Connect',
    titleTe: 'పశువైద్యుల సహాయం',
    tone: 'green',
    icon: Stethoscope,
    comingSoonEn: 'Direct veterinary consultation and local doctor support will be added here soon.',
    comingSoonTe: 'పశువైద్యులతో నేరుగా సంప్రదించే సహాయ సేవ త్వరలో ఇక్కడ వస్తుంది.',
  },
  {
    id: 'treatment-records',
    titleEn: 'Treatment Records',
    titleTe: 'చికిత్స చరిత్ర',
    tone: 'green',
    icon: ClipboardCheck,
    comingSoonEn: 'Batch-wise illness logs, recovery notes & treatment history are coming soon.',
    comingSoonTe: 'బ్యాచ్ వారీగా చికిత్స మరియు కోలుకున్న వివరాలు త్వరలో వస్తాయి.',
  },
  {
    id: 'egg-meat-safety',
    titleEn: 'Egg & Meat Safety',
    titleTe: 'గుడ్డు & మాంసం భద్రత',
    tone: 'orange',
    icon: ShieldCheck,
    comingSoonEn: 'Withdrawal-period tracking and safe food guidance for eggs and meat are coming soon.',
    comingSoonTe: 'గుడ్డు & మాంసం భద్రతా నియమాలు మరియు గడువు వివరాలు త్వరలో వస్తాయి.',
  },
];

interface PoultryHealthModulesScreenProps {
  language: Language;
  onBack: () => void;
  onSelectModule: (moduleId: PoultryHealthModuleId) => void;
}

export function PoultryHealthModulesScreen({
  language,
  onBack,
  onSelectModule,
}: PoultryHealthModulesScreenProps) {
  const te = language === 'te';

  return (
    <div className="relative min-h-[calc(100vh-140px)] overflow-hidden rounded-[24px] bg-[#FFFDF0] px-1 pb-6 pt-1">
      {/* Decorative soft corner washes matching reference image (4-color palette only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#F97316]/12 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-10 top-10 h-36 w-36 rounded-full bg-[#16A34A]/10 blur-2xl"
      />

      {/* Top Row: Back Button on left */}
      <div className="relative z-10 flex items-center justify-between px-1 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#14532D]/15 bg-[#FFFDF0] px-3 text-xs font-extrabold text-[#14532D] shadow-xs active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>
      </div>

      {/* Centered KodiMitra Logo Header */}
      <div className="relative z-10 mt-2 flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-2.5">
          <RoosterLogo size={50} />
          <div className="text-left">
            <p className="text-[28px] font-extrabold leading-none tracking-tight">
              <span className="text-[#0B4D2E]">Kodi</span>
              <span className="text-[#F97316]">Mitra</span>
            </p>
            <p className="mt-1 text-[10px] font-bold tracking-[0.04em] text-[#14532D]/80">
              {te
                ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
                : 'Poultry, Goat & Sheep Farm Companion'}
            </p>
          </div>
        </div>
      </div>

      {/* Title Block with subtle decorative hen peeking from right */}
      <div className="relative z-10 mt-5 px-2">
        <img
          src={ASSETS.watermark}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 bottom-0 h-20 w-20 select-none object-contain opacity-20"
        />
        <h1 className="text-[26px] font-extrabold leading-[1.14] tracking-tight text-[#14532D]">
          {te ? (
            <>
              కోళ్ల ఆరోగ్యం
              <br />
              <span className="text-[#F97316]">&amp;</span> పశువైద్య సంరక్షణ
            </>
          ) : (
            <>
              Poultry Health
              <br />
              <span className="text-[#F97316]">&amp;</span> Veterinary Care
            </>
          )}
        </h1>

        {/* Subtle Leaf Divider */}
        <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
          <span className="h-[1.5px] w-10 rounded-full bg-[#14532D]/35" />
          <Leaf className="h-4 w-4 text-[#F97316]" strokeWidth={2.2} />
          <span className="h-[1.5px] w-12 rounded-full bg-[#F97316]/35" />
        </div>
      </div>

      {/* 10 Module Cards in 2-Column Grid */}
      <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 px-1">
        {POULTRY_HEALTH_MODULES.map((mod) => {
          const Icon = mod.icon;
          const isOrange = mod.tone === 'orange';
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onSelectModule(mod.id)}
              className="flex min-h-[78px] w-full items-center gap-2 rounded-[18px] border border-[#14532D]/10 bg-[#FFFDF0] px-2.5 py-2.5 text-left shadow-[0_3px_12px_rgba(20,83,45,0.07)] transition-all hover:border-[#16A34A]/45 active:scale-[0.98]"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  isOrange
                    ? 'bg-[#F97316]/20 text-[#14532D]'
                    : 'bg-[#16A34A]/18 text-[#14532D]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={2.1} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-extrabold leading-tight text-[#14532D]">
                  {te ? mod.titleTe : mod.titleEn}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#14532D]/35" />
            </button>
          );
        })}
      </div>

      {/* Subtle Brand Footer */}
      <p className="relative z-10 mt-5 text-center text-[10px] font-bold tracking-[0.06em] text-[#14532D]/60">
        {te
          ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
          : 'Poultry, Goat & Sheep Farm Companion'}
      </p>
    </div>
  );
}

interface PoultryHealthModuleDetailScreenProps {
  language: Language;
  moduleId: PoultryHealthModuleId;
  batches?: Batch[];
  currentUid?: string;
  farmerName?: string;
  farmerMobile?: string;
  farmerArea?: string;
  onRequireLogin?: () => void;
  onBack: () => void;
  onOpenMortality?: () => void;
  onOpenVaccination?: () => void;
  onOpenModule?: (moduleId: PoultryHealthModuleId) => void;
  onOpenScanner?: () => void;
  onOpenReminderSettings?: () => void;
}

export function PoultryHealthModuleDetailScreen({
  language,
  moduleId,
  batches,
  currentUid,
  farmerName,
  farmerMobile,
  farmerArea,
  onRequireLogin,
  onBack,
  onOpenMortality,
  onOpenVaccination,
  onOpenModule,
  onOpenScanner,
  onOpenReminderSettings,
}: PoultryHealthModuleDetailScreenProps) {
  const te = language === 'te';

  if (moduleId === 'health-dashboard') {
    return (
      <HealthDashboardScreen
        language={language}
        onBack={onBack}
        onAddDeathRecord={onOpenMortality}
        onVaccinationDone={onOpenVaccination}
      />
    );
  }

  if (moduleId === 'home-remedies') {
    return <HomeRemediesScreen language={language} onBack={onBack} />;
  }

  if (moduleId === 'medicine-guide') {
    return (
      <MedicineGuideScreen
        language={language}
        onBack={onBack}
        onOpenDosageCalculator={() => onOpenModule?.('dosage-calculator')}
      />
    );
  }

  if (moduleId === 'vaccination') {
    return <VaccinationHealthScreen language={language} onBack={onBack} />;
  }

  if (moduleId === 'disease-guide') {
    return (
      <DiseaseGuideScreen
        language={language}
        onBack={onBack}
        onOpenMedicineGuide={() => onOpenModule?.('medicine-guide')}
        onOpenHomeRemedies={() => onOpenModule?.('home-remedies')}
        onOpenVaccination={() => onOpenModule?.('vaccination')}
        onOpenScanner={onOpenScanner}
      />
    );
  }

  if (moduleId === 'dosage-calculator') {
    return <DosageCalculatorScreen language={language} onBack={onBack} />;
  }

  if (moduleId === 'health-reminders') {
    return (
      <HealthRemindersScreen
        language={language}
        onBack={onBack}
        onOpenSettings={onOpenReminderSettings}
      />
    );
  }

  if (moduleId === 'vet-connect') {
    return (
      <VetConnectScreen
        language={language}
        batches={batches}
        currentUid={currentUid}
        farmerName={farmerName}
        farmerMobile={farmerMobile}
        farmerArea={farmerArea}
        onRequireLogin={onRequireLogin}
        onBack={onBack}
      />
    );
  }

  if (moduleId === 'treatment-records') {
    return <TreatmentRecordsScreen language={language} onBack={onBack} />;
  }

  if (moduleId === 'egg-meat-safety') {
    return (
      <EggMeatSafetyScreen
        language={language}
        onBack={onBack}
        onOpenMedicineGuide={() => onOpenModule?.('medicine-guide')}
      />
    );
  }

  const mod =
    POULTRY_HEALTH_MODULES.find((m) => m.id === moduleId) || POULTRY_HEALTH_MODULES[0];
  const Icon = mod.icon;
  const isOrange = mod.tone === 'orange';

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-4 rounded-[24px] bg-[#FFFDF0] px-2 pb-8 pt-2">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#14532D]/15 bg-[#FFFDF0] px-3 text-xs font-extrabold text-[#14532D] shadow-xs active:scale-[0.98]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
        <span>{te ? 'వెనుకకు' : 'Back'}</span>
      </button>

      <section className="rounded-[24px] border border-[#14532D]/12 bg-[#FFFDF0] p-6 text-center shadow-[0_6px_20px_rgba(20,83,45,0.08)]">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            isOrange ? 'bg-[#F97316]/20 text-[#F97316]' : 'bg-[#16A34A]/18 text-[#14532D]'
          }`}
        >
          <Icon className="h-8 w-8" strokeWidth={2.2} />
        </div>

        <h1 className="mt-4 text-[22px] font-extrabold leading-tight text-[#14532D]">
          {te ? mod.titleTe : mod.titleEn}
        </h1>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F97316] px-4 py-1.5 text-xs font-extrabold text-[#FFFDF0] shadow-xs">
          <Clock className="h-4 w-4" />
          <span>{te ? 'త్వరలో వస్తుంది' : 'Coming Soon'}</span>
        </div>

        <p className="mt-4 text-sm font-semibold leading-relaxed text-[#14532D]">
          {te ? mod.comingSoonTe : mod.comingSoonEn}
        </p>

        <button
          type="button"
          onClick={onBack}
          className="mt-6 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-xs font-extrabold text-[#FFFDF0] shadow-sm active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'అన్ని ఆరోగ్య మాడ్యూల్స్' : 'All Health Modules'}</span>
        </button>
      </section>
    </div>
  );
}
