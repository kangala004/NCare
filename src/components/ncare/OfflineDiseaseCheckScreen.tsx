import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Droplets,
  Eye,
  Footprints,
  MoonStar,
  Square,
  Stethoscope,
  UtensilsCrossed,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  diagnoseOfflineSymptoms,
  getRiskMeta,
  OFFLINE_SYMPTOMS,
  type OfflineRuleResult,
} from '../../data/ncareData';
import type { Language } from '../../types';

interface OfflineDiseaseCheckScreenProps {
  language: Language;
  onBack: () => void;
}

const SYMPTOM_ICONS: Record<string, typeof Wind> = {
  nasal: Wind,
  'green-stool': Droplets,
  'blood-stool': AlertTriangle,
  limping: Footprints,
  'no-appetite': UtensilsCrossed,
  'eye-swelling': Eye,
  'droopy-head': MoonStar,
};

export function OfflineDiseaseCheckScreen({
  language,
  onBack,
}: OfflineDiseaseCheckScreenProps) {
  const te = language === 'te';
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<OfflineRuleResult | null>(null);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const risk = result ? getRiskMeta(result.riskLevel) : null;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{te ? 'వెనుకకు' : 'Back'}</span>
      </button>

      <div className="rounded-[22px] bg-[#14532D] p-4 text-white shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FF7A00] text-white">
            <WifiOff className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold">
              {te ? 'వ్యాధి చెక్ (Offline)' : 'Offline Disease Check'}
            </h1>
            <p className="text-xs text-white/85">
              {te ? 'లక్షణాలు ఎంచుకుని తక్షణ సలహా పొందండి' : 'Check symptoms without internet'}
            </p>
          </div>
        </div>
      </div>

      <section className="ncare-card space-y-2.5 p-4">
        {OFFLINE_SYMPTOMS.map((item) => {
          const Icon = SYMPTOM_ICONS[item.id] || Stethoscope;
          const checked = selected.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 px-3.5 text-left transition-colors ${
                checked
                  ? 'border-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                  : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
              }`}
            >
              {checked ? (
                <CheckSquare className="h-5 w-5 shrink-0 text-[#14532D]" />
              ) : (
                <Square className="h-5 w-5 shrink-0 text-[#64746B]" />
              )}
              <Icon className="h-5 w-5 shrink-0 text-[#FF7A00]" />
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-tight">
                  {te ? item.labelTe : item.labelEn}
                </p>
                <p className="text-[10px] text-[#4B5C50]">{item.labelEn}</p>
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selected.length > 0 && setResult(diagnoseOfflineSymptoms(selected))}
          disabled={selected.length === 0}
          className="mt-2 min-h-[54px] w-full rounded-[20px] bg-[#FF7A00] text-base font-bold text-white shadow-sm disabled:opacity-50"
        >
          {te ? 'చెక్ చేయి' : 'Check Now'}
        </button>
      </section>

      {result && risk && (
        <section className="ncare-card space-y-3 p-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#14532D]">{result.diseaseNameTe}</h2>
            <p className="text-xs font-semibold text-[#4B5C50]">{result.diseaseNameEn}</p>
            <span className={`mt-2 inline-block rounded-full border px-3 py-1 text-xs font-bold ${risk.bg} ${risk.text} ${risk.border}`}>
              {te ? 'ప్రమాద స్థాయి:' : 'Risk:'} {risk.labelTe}
            </span>
          </div>

          <ol className="space-y-2 text-sm text-[#1A1F1C]">
            {result.immediateSteps.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14532D] text-xs font-bold text-white tabular-nums">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="rounded-xl bg-[#FFF8E1] p-2.5 text-center text-xs font-bold text-[#7A4400]">
            ఇది AI సూచన మాత్రమే. ఖచ్చితమైన చికిత్స కోసం పశు వైద్యుడిని కలవండి.
          </p>
        </section>
      )}
    </div>
  );
}
