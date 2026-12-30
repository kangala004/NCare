import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Droplets,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  Batch,
  BiosecurityState,
  EquipmentItem,
  Language,
  PredatorLossLog,
  PredatorType,
} from '../../types';
import { daysDiffFromToday, formatShortDate, getTodayISO } from '../../utils/storage';

type FarmCareTab = 'equipment' | 'biosecurity' | 'predators';

const PREDATOR_META: Record<PredatorType, { te: string; en: string; emoji: string }> = {
  fox: { te: 'నక్క', en: 'Fox', emoji: '🦊' },
  eagle: { te: 'గద్ద / పక్షి', en: 'Eagle / Hawk', emoji: '🦅' },
  snake: { te: 'పాము', en: 'Snake', emoji: '🐍' },
  dog: { te: 'కుక్క', en: 'Dog', emoji: '🐕' },
  cat: { te: 'పిల్లి', en: 'Cat', emoji: '🐈' },
  other: { te: 'ఇతర', en: 'Other', emoji: '⚠️' },
};

export function getMondayISO(isoDate: string = getTodayISO()): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getOverdueEquipmentCount(items: EquipmentItem[]): number {
  return items.filter((item) => {
    const daysSince = -daysDiffFromToday(item.lastCleanedDate);
    return daysSince >= Math.max(1, item.cleanEveryDays || 3);
  }).length;
}

interface FarmCareScreenProps {
  language: Language;
  batches: Batch[];
  equipmentItems: EquipmentItem[];
  biosecurityChecklist?: BiosecurityState;
  predatorLogs: PredatorLossLog[];
  initialTab?: FarmCareTab;
  onBack: () => void;
  onSaveEquipment: (next: EquipmentItem[]) => void;
  onSaveBiosecurity: (next: BiosecurityState) => void;
  onSavePredatorLogs: (next: PredatorLossLog[]) => void;
}

export function FarmCareScreen({
  language,
  batches,
  equipmentItems,
  biosecurityChecklist,
  predatorLogs,
  initialTab = 'equipment',
  onBack,
  onSaveEquipment,
  onSaveBiosecurity,
  onSavePredatorLogs,
}: FarmCareScreenProps) {
  const te = language === 'te';
  const today = getTodayISO();
  const weekStart = getMondayISO(today);

  const [tab, setTab] = useState<FarmCareTab>(initialTab);

  // Equipment form
  const [eqType, setEqType] = useState<'feeder' | 'drinker'>('feeder');
  const [eqCount, setEqCount] = useState('4');
  const [eqLocation, setEqLocation] = useState('');
  const [eqEveryDays, setEqEveryDays] = useState('3');
  const [showEqForm, setShowEqForm] = useState(false);

  // Predator form
  const [predType, setPredType] = useState<PredatorType>('fox');
  const [predCount, setPredCount] = useState('1');
  const [predDate, setPredDate] = useState(today);
  const [predLocation, setPredLocation] = useState('');
  const [predAction, setPredAction] = useState('');
  const [predBatchId, setPredBatchId] = useState('');
  const [showPredForm, setShowPredForm] = useState(false);

  const activeBio: BiosecurityState =
    biosecurityChecklist && biosecurityChecklist.weekStartISO === weekStart
      ? biosecurityChecklist
      : {
          weekStartISO: weekStart,
          footbath: false,
          shedClean: false,
          visitorControl: false,
          quarantine: false,
        };

  const bioItems: Array<{
    key: 'footbath' | 'shedClean' | 'visitorControl' | 'quarantine';
    te: string;
    en: string;
    subTe: string;
    subEn: string;
  }> = [
    {
      key: 'footbath',
      te: 'ఫుట్‌బాత్ క్రిమిసంహారకం',
      en: 'Footbath Disinfectant',
      subTe: 'షెడ్ గేట్ దగ్గర సున్నం / క్రిమిసంహారక నీరు పెట్టండి',
      subEn: 'Keep disinfectant dip at shed entrance',
    },
    {
      key: 'shedClean',
      te: 'షెడ్ శుభ్రత & లిట్టర్ మార్పు',
      en: 'Shed Cleaning & Dry Litter',
      subTe: 'తడి పొట్టు తీసి సున్నం చల్లి ఆరనివ్వండి',
      subEn: 'Remove wet litter, apply lime & keep shed dry',
    },
    {
      key: 'visitorControl',
      te: 'సందర్శకుల నియంత్రణ',
      en: 'Visitor Control',
      subTe: 'బయటి వ్యక్తులు, వాహనాలు షెడ్ దగ్గరకు రాకుండా చూడండి',
      subEn: 'Restrict outside visitors and vehicles near flock',
    },
    {
      key: 'quarantine',
      te: 'కొత్త కోళ్ల క్వారంటైన్',
      en: 'New Bird Quarantine',
      subTe: 'కొత్తగా తెచ్చిన కోళ్లను 14 రోజులు వేరుగా ఉంచండి',
      subEn: 'Isolate newly bought birds for 14 days before mixing',
    },
  ];

  const bioDoneCount = bioItems.filter((item) => activeBio[item.key]).length;
  const bioScore = Math.round((bioDoneCount / bioItems.length) * 100);
  const overdueEqCount = getOverdueEquipmentCount(equipmentItems);
  const totalPredatorLost = predatorLogs.reduce((s, p) => s + Math.max(0, p.count), 0);

  const handleAddEquipment = (e: FormEvent) => {
    e.preventDefault();
    const item: EquipmentItem = {
      id: `eq-${Date.now()}`,
      type: eqType,
      count: Math.max(1, Math.round(Number(eqCount) || 1)),
      location: eqLocation.trim() || (te ? 'ప్రధాన షెడ్' : 'Main Shed'),
      lastCleanedDate: today,
      cleanEveryDays: Math.max(1, Math.round(Number(eqEveryDays) || 3)),
    };
    onSaveEquipment([item, ...equipmentItems]);
    setEqLocation('');
    setEqCount('4');
    setShowEqForm(false);
  };

  const handleMarkCleaned = (id: string) => {
    onSaveEquipment(
      equipmentItems.map((it) =>
        it.id === id ? { ...it, lastCleanedDate: today } : it
      )
    );
  };

  const handleDeleteEquipment = (id: string) => {
    onSaveEquipment(equipmentItems.filter((it) => it.id !== id));
  };

  const handleToggleBio = (key: 'footbath' | 'shedClean' | 'visitorControl' | 'quarantine') => {
    onSaveBiosecurity({
      ...activeBio,
      weekStartISO: weekStart,
      [key]: !activeBio[key],
      updatedAtDate: today,
    });
  };

  const handleAddPredator = (e: FormEvent) => {
    e.preventDefault();
    const log: PredatorLossLog = {
      id: `pred-${Date.now()}`,
      date: predDate || today,
      predatorType: predType,
      count: Math.max(1, Math.round(Number(predCount) || 1)),
      location: predLocation.trim() || (te ? 'షెడ్ బయట / ఫామ్' : 'Outdoor / Shed'),
      actionTaken: predAction.trim() || (te ? 'వెదురు / జాలీ సరిచేసాము' : 'Checked & reinforced wire mesh'),
      ...(predBatchId ? { batchId: predBatchId } : {}),
    };
    onSavePredatorLogs([log, ...predatorLogs]);
    setPredCount('1');
    setPredLocation('');
    setPredAction('');
    setShowPredForm(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        {overdueEqCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-1 text-[10.5px] font-extrabold text-white">
            <AlertTriangle className="h-3 w-3" />
            <span>{overdueEqCount} {te ? 'శుభ్రత బాకీ' : 'clean due'}</span>
          </span>
        )}
      </div>

      <div>
        <h1 className="text-[20px] font-extrabold leading-tight text-[#14532D]">
          {te ? 'షెడ్ భద్రత & పరికరాలు' : 'Farm Care & Biosecurity'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'ఫీడర్/డ్రింకర్ · బయోసెక్యూరిటీ · శత్రు జంతువుల నష్టం'
            : 'Feeders & drinkers · Weekly biosecurity · Predator log'}
        </p>
      </div>

      {/* 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/80 p-1">
        <button
          type="button"
          onClick={() => setTab('equipment')}
          className={`min-h-[40px] rounded-xl text-[11px] font-extrabold ${
            tab === 'equipment' ? 'bg-[#14532D] text-white shadow-xs' : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'ఫీడర్/నీరు' : 'Equipment'}
        </button>
        <button
          type="button"
          onClick={() => setTab('biosecurity')}
          className={`min-h-[40px] rounded-xl text-[11px] font-extrabold ${
            tab === 'biosecurity' ? 'bg-[#14532D] text-white shadow-xs' : 'text-[#4B5C50]'
          }`}
        >
          {te ? 'బయోసెక్యూరిటీ' : 'Biosecurity'}
        </button>
        <button
          type="button"
          onClick={() => setTab('predators')}
          className={`min-h-[40px] rounded-xl text-[11px] font-extrabold ${
            tab === 'predators' ? 'bg-[#DC2626] text-white shadow-xs' : 'text-[#991B1B]'
          }`}
        >
          {te ? 'జంతు నష్టం' : 'Predators'}
        </button>
      </div>

      {/* TAB 1: Feeder & Drinker Tracking */}
      {tab === 'equipment' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowEqForm((v) => !v)}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] text-sm font-extrabold text-white shadow-xs"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>{te ? 'ఫీడర్ లేదా డ్రింకర్ జోడించు' : 'Add Feeder or Drinker'}</span>
          </button>

          {showEqForm && (
            <form onSubmit={handleAddEquipment} className="ncare-card space-y-2.5 p-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEqType('feeder')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
                    eqType === 'feeder'
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                  }`}
                >
                  <Utensils className="h-3.5 w-3.5" />
                  <span>{te ? 'ఫీడర్' : 'Feeder'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEqType('drinker')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
                    eqType === 'drinker'
                      ? 'bg-[#0369A1] text-white'
                      : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#4B5C50]'
                  }`}
                >
                  <Droplets className="h-3.5 w-3.5" />
                  <span>{te ? 'డ్రింకర్' : 'Drinker'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                    {te ? 'సంఖ్య' : 'Count'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={eqCount}
                    onChange={(e) => setEqCount(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-extrabold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] font-bold text-[#4B5C50]">
                    {te ? 'ఎన్ని రోజులకోసారి శుభ్రత' : 'Clean every (days)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={eqEveryDays}
                    onChange={(e) => setEqEveryDays(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-extrabold tabular-nums"
                  />
                </label>
              </div>
              <input
                type="text"
                value={eqLocation}
                onChange={(e) => setEqLocation(e.target.value)}
                placeholder={te ? 'షెడ్‌లో స్థలం (ఉదా: తూర్పు వైపు షెడ్ 1)' : 'Location in shed (e.g. Shed 1 East)'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-[#FF7A00] text-sm font-extrabold text-white"
              >
                {te ? 'సేవ్ చేయి' : 'Save Equipment'}
              </button>
            </form>
          )}

          {equipmentItems.length === 0 ? (
            <div className="ncare-card p-6 text-center text-xs font-bold text-[#4B5C50]">
              {te
                ? 'ఇంకా ఫీడర్లు లేదా డ్రింకర్లు నమోదు కాలేదు.'
                : 'No feeders or drinkers added yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {equipmentItems.map((item) => {
                const daysSince = Math.max(0, -daysDiffFromToday(item.lastCleanedDate));
                const isDue = daysSince >= Math.max(1, item.cleanEveryDays || 3);
                return (
                  <div
                    key={item.id}
                    className={`ncare-card p-3.5 ${
                      isDue ? 'border-[#FCA5A5] bg-[#FEF2F2]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                            item.type === 'drinker' ? 'bg-[#0369A1]' : 'bg-[#14532D]'
                          }`}
                        >
                          {item.type === 'drinker' ? (
                            <Droplets className="h-5 w-5" />
                          ) : (
                            <Utensils className="h-5 w-5" />
                          )}
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-[#1A1F1C]">
                            {item.count}× {item.type === 'drinker' ? (te ? 'డ్రింకర్లు' : 'Drinkers') : te ? 'ఫీడర్లు' : 'Feeders'}
                          </p>
                          <p className="text-[11px] font-semibold text-[#4B5C50]">
                            {item.location} · {te ? `చివరి శుభ్రత: ${formatShortDate(item.lastCleanedDate, language)}` : `Cleaned: ${formatShortDate(item.lastCleanedDate, language)}`}
                          </p>
                          <p
                            className={`mt-0.5 text-[10.5px] font-extrabold ${
                              isDue ? 'text-[#DC2626]' : 'text-[#15803D]'
                            }`}
                          >
                            {isDue
                              ? te
                                ? `⚠ శుభ్రత ఆలస్యం (${daysSince} రోజులైంది)`
                                : `⚠ Cleaning overdue (${daysSince}d since last)`
                              : te
                                ? `✓ శుభ్రంగా ఉంది (ప్రతి ${item.cleanEveryDays} రోజులకు)`
                                : `✓ Clean (every ${item.cleanEveryDays}d)`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEquipment(item.id)}
                        aria-label="Delete"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] bg-white text-[#6B7280]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkCleaned(item.id)}
                      className="mt-2.5 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] text-xs font-extrabold text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{te ? 'ఈరోజు శుభ్రం చేసాను' : 'Mark Cleaned Today'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Weekly Biosecurity Checklist */}
      {tab === 'biosecurity' && (
        <div className="space-y-3">
          <section className="ncare-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-6 w-6 text-[#14532D]" />
                <div>
                  <h2 className="text-sm font-extrabold text-[#14532D]">
                    {te ? 'ఈ వారం బయోసెక్యూరిటీ స్కోర్' : 'Weekly Biosecurity Score'}
                  </h2>
                  <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                    {te ? `వారం ప్రారంభం: ${formatShortDate(weekStart, language)}` : `Week of ${formatShortDate(weekStart, language)}`}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-xl px-2.5 py-1 text-base font-extrabold tabular-nums ${
                  bioScore === 100
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : bioScore >= 50
                      ? 'bg-[#FFF3C4] text-[#92400E]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                }`}
              >
                {bioScore}%
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7CE]">
              <div
                className={`h-full rounded-full transition-all ${
                  bioScore === 100 ? 'bg-[#16A34A]' : bioScore >= 50 ? 'bg-[#F59E0B]' : 'bg-[#DC2626]'
                }`}
                style={{ width: `${bioScore}%` }}
              />
            </div>
          </section>

          <div className="space-y-2">
            {bioItems.map((item) => {
              const done = activeBio[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleToggleBio(item.key)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                    done
                      ? 'border-[#86EFAC] bg-[#F0FDF4]'
                      : 'border-[#EAE0C8] bg-white'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      done ? 'text-[#16A34A]' : 'text-[#D1D5DB]'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-sm font-extrabold ${
                        done ? 'text-[#14532D]' : 'text-[#1A1F1C]'
                      }`}
                    >
                      {te ? item.te : item.en}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                      {te ? item.subTe : item.subEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Predator Loss Log */}
      {tab === 'predators' && (
        <div className="space-y-3">
          <section className="ncare-card flex items-center justify-between bg-[#FEF2F2] border-[#FCA5A5] p-3.5">
            <div>
              <p className="text-[11px] font-bold text-[#991B1B]">
                {te ? 'మొత్తం శత్రు జంతువుల నష్టం' : 'Total Predator Losses'}
              </p>
              <p className="text-2xl font-extrabold text-[#DC2626] tabular-nums">
                {totalPredatorLost} {te ? 'కోళ్లు' : 'birds'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPredForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 text-xs font-extrabold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>{te ? 'నమోదు చేయి' : 'Log Loss'}</span>
            </button>
          </section>

          {showPredForm && (
            <form onSubmit={handleAddPredator} className="ncare-card space-y-2.5 p-4">
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(PREDATOR_META) as PredatorType[]).map((key) => {
                  const meta = PREDATOR_META[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPredType(key)}
                      className={`min-h-[38px] rounded-xl text-[11px] font-extrabold ${
                        predType === key
                          ? 'bg-[#DC2626] text-white'
                          : 'border border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                      }`}
                    >
                      {meta.emoji} {te ? meta.te : meta.en}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={predCount}
                  onChange={(e) => setPredCount(e.target.value)}
                  placeholder={te ? 'నష్టం సంఖ్య' : 'Birds lost'}
                  className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-extrabold tabular-nums"
                />
                <input
                  type="date"
                  value={predDate}
                  max={today}
                  onChange={(e) => setPredDate(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-xs font-bold"
                />
              </div>
              {batches.length > 0 && (
                <select
                  value={predBatchId}
                  onChange={(e) => setPredBatchId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-2.5 text-xs font-bold"
                >
                  <option value="">{te ? 'బ్యాచ్ (ఐచ్ఛికం)' : 'Batch (optional)'}</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                value={predLocation}
                onChange={(e) => setPredLocation(e.target.value)}
                placeholder={te ? 'స్థలం (ఉదా: పశ్చిమ కంచె దగ్గర)' : 'Location (e.g. West fence)'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <input
                type="text"
                value={predAction}
                onChange={(e) => setPredAction(e.target.value)}
                placeholder={te ? 'తీసుకున్న చర్య (ఉదా: వల సరిచేసాము)' : 'Action taken (e.g. patched mesh)'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              />
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-[#DC2626] text-sm font-extrabold text-white"
              >
                {te ? 'నష్టం సేవ్ చేయి' : 'Save Predator Log'}
              </button>
            </form>
          )}

          {predatorLogs.length === 0 ? (
            <div className="ncare-card p-6 text-center text-xs font-bold text-[#4B5C50]">
              {te
                ? 'శత్రు జంతువుల నష్టం రికార్డులు లేవు 🎉'
                : 'No predator loss logs recorded 🎉'}
            </div>
          ) : (
            <div className="space-y-2">
              {predatorLogs.map((log) => {
                const meta = PREDATOR_META[log.predatorType] || PREDATOR_META.other;
                return (
                  <div key={log.id} className="ncare-card flex items-start justify-between gap-2 p-3.5">
                    <div>
                      <p className="text-sm font-extrabold text-[#1A1F1C]">
                        {meta.emoji} {te ? meta.te : meta.en} ·{' '}
                        <span className="text-[#DC2626] tabular-nums">-{log.count}</span>
                      </p>
                      <p className="text-[11px] font-semibold text-[#4B5C50]">
                        {formatShortDate(log.date, language)} · {log.location}
                      </p>
                      {log.actionTaken && (
                        <p className="mt-1 text-[11px] font-bold text-[#14532D]">
                          🛡️ {log.actionTaken}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSavePredatorLogs(predatorLogs.filter((p) => p.id !== log.id))}
                      aria-label="Delete"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE0C8] text-[#6B7280]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
