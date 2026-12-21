import { useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import type { AIScanResultData, Language } from '../../types';

interface AIScanResultScreenProps {
  photoDataUrl: string;
  result: AIScanResultData;
  alreadySaved?: boolean;
  language: Language;
  onSave: () => void;
  onScanAgain: () => void;
}

export function AIScanResultScreen({
  photoDataUrl,
  result,
  alreadySaved = false,
  language,
  onSave,
  onScanAgain,
}: AIScanResultScreenProps) {
  const te = language === 'te';
  const [saved, setSaved] = useState(alreadySaved);

  const handleSave = () => {
    if (saved) return;
    onSave();
    setSaved(true);
  };

  const trafficRows: Array<{
    level: 'high' | 'medium' | 'low';
    labelTe: string;
    labelEn: string;
    activeDot: string;
    activeBg: string;
  }> = [
    {
      level: 'high',
      labelTe: 'ఎక్కువ',
      labelEn: 'High',
      activeDot: 'bg-[#DC2626] shadow-[0_0_10px_#DC2626]',
      activeBg: 'bg-[#FEE2E2]',
    },
    {
      level: 'medium',
      labelTe: 'మధ్యస్థం',
      labelEn: 'Medium',
      activeDot: 'bg-[#F59E0B] shadow-[0_0_10px_#F59E0B]',
      activeBg: 'bg-[#FEF3C7]',
    },
    {
      level: 'low',
      labelTe: 'తక్కువ',
      labelEn: 'Low',
      activeDot: 'bg-[#16A34A] shadow-[0_0_10px_#16A34A]',
      activeBg: 'bg-[#DCFCE7]',
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-[22px] font-bold text-[#14532D]">
        {te ? 'స్కాన్ ఫలితం' : 'Scan Result'}
      </h1>

      {/* Top Row matching Phone 5 Right: Photo with scan circle + Traffic Light Box */}
      <div className="grid grid-cols-12 gap-3">
        <div className="relative col-span-7 overflow-hidden rounded-[20px] border border-[#EAE0C8] bg-[#14532D] shadow-sm">
          <img
            src={photoDataUrl}
            alt={result.diseaseNameEn}
            className="h-[190px] w-full object-cover"
          />
          {/* Corner brackets + scan circle overlay */}
          <div className="pointer-events-none absolute left-2 top-2 h-5 w-5 rounded-tl border-l-3 border-t-3 border-[#FF7A00]" />
          <div className="pointer-events-none absolute right-2 top-2 h-5 w-5 rounded-tr border-r-3 border-t-3 border-[#FF7A00]" />
          <div className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 rounded-bl border-b-3 border-l-3 border-[#FF7A00]" />
          <div className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 rounded-br border-b-3 border-r-3 border-[#FF7A00]" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-24 w-24 rounded-full border-2 border-[#FF7A00]/90 bg-[#FF7A00]/10" />
          </div>
          <div className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-white shadow">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>

        {/* Traffic Light Risk Box */}
        <div className="ncare-card col-span-5 flex flex-col justify-between p-2.5">
          {trafficRows.map((row) => {
            const active = result.riskLevel === row.level;
            return (
              <div
                key={row.level}
                className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${
                  active ? row.activeBg : 'opacity-45'
                }`}
              >
                <span
                  className={`h-5 w-5 shrink-0 rounded-full border-2 border-white ${
                    active ? row.activeDot : 'bg-[#64748B]'
                  }`}
                />
                <div className="min-w-0 leading-tight">
                  <p className="text-[12px] font-bold text-[#1A1F1C]">
                    {row.labelTe}
                  </p>
                  <p className="text-[10px] font-semibold text-[#4B5C50]">
                    {row.labelEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Result Card */}
      <section className="ncare-card space-y-4 p-4">
        <div>
          <p className="text-xs font-bold text-[#4B5C50]">
            {te ? 'వ్యాధి పేరు' : 'Identified Condition'}
            {result.isDemo ? ' · Demo' : ''}
          </p>
          <h2 className="mt-0.5 text-[24px] font-extrabold text-[#14532D]">
            {result.diseaseNameTe}
          </h2>
          <p className="text-sm font-semibold text-[#4B5C50]">{result.diseaseNameEn}</p>
        </div>

        {/* Isolation Box */}
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl p-3.5 ${
            result.isolateBird
              ? 'bg-[#FEE2E2] text-[#B91C1C]'
              : 'bg-[#DCFCE7] text-[#14532D]'
          }`}
        >
          <span className="text-sm font-bold">
            {te ? 'జబ్బు కోడిని వేరు చేయాలా?' : 'Isolate sick bird?'}
          </span>
          <span className="text-base font-extrabold">
            {result.isolateBird ? (te ? 'అవును' : 'YES') : te ? 'కాదు' : 'NO'}
          </span>
        </div>

        {/* 3 Symptoms */}
        <div>
          <h3 className="text-sm font-bold text-[#14532D]">
            {te ? 'కనిపించిన లక్షణాలు' : 'Observed Signs'}
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-[#1A1F1C]">
            {result.symptomsSeen.map((s, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#FF7A00]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Care Steps */}
        <div>
          <h3 className="text-sm font-bold text-[#14532D]">
            {te ? 'వెంటనే ఏం చేయాలి' : 'Immediate Care Steps'}
          </h3>
          <ol className="mt-2 space-y-2 text-sm text-[#1A1F1C]">
            {result.immediateSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14532D] text-xs font-bold text-white tabular-nums">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#FF7A00]/40 bg-[#FFF8E1] p-3 text-xs font-bold text-[#7A4400]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7A00]" />
          <div>
            <p>ఇది AI సూచన మాత్రమే. ఖచ్చితమైన చికిత్స కోసం పశు వైద్యుడిని కలవండి.</p>
            <a href="tel:1962" className="mt-1 inline-flex items-center gap-1 text-[#14532D] underline">
              <PhoneCall className="h-3.5 w-3.5" />
              <span>1962</span>
            </a>
          </div>
        </div>

        {/* Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={saved}
            className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl text-sm font-bold ${
              saved
                ? 'bg-[#DCFCE7] text-[#14532D]'
                : 'bg-[#14532D] text-white'
            }`}
          >
            <BookmarkCheck className="h-5 w-5" />
            <span>{saved ? (te ? 'సేవ్ అయింది' : 'Saved') : te ? 'Save చేయి' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onScanAgain}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-sm font-bold text-white"
          >
            <RefreshCw className="h-5 w-5" />
            <span>{te ? 'మళ్ళీ Scan' : 'Scan Again'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
