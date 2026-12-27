import { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BookmarkCheck,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import type { AIScanResultData, Language, ScanType } from '../../types';
import {
  AI_DOCTOR_DISCLAIMER_EN,
  AI_DOCTOR_DISCLAIMER_TE,
  buildDoctorShareWhatsAppUrl,
  getConfidenceMeta,
  NO_CLEAR_SIGNS_EN,
  NO_CLEAR_SIGNS_TE,
  normalizeLegacyScanResult,
} from '../../utils/aiDoctorHelpers';
import { formatShortDate, getTodayISO } from '../../utils/storage';

interface AIScanResultScreenProps {
  photoDataUrl: string;
  result: AIScanResultData;
  scanType?: ScanType;
  batchName?: string;
  scanDate?: string;
  symptoms?: string[];
  symptomNotes?: string;
  alreadySaved?: boolean;
  language: Language;
  onSave: () => void;
  onScanAgain: () => void;
  onOpenVetLocator?: () => void;
}

export function AIScanResultScreen({
  photoDataUrl,
  result,
  scanType = 'chicken',
  batchName,
  scanDate,
  symptoms = [],
  symptomNotes = '',
  alreadySaved = false,
  language,
  onSave,
  onScanAgain,
  onOpenVetLocator,
}: AIScanResultScreenProps) {
  const te = language === 'te';
  const [saved, setSaved] = useState(alreadySaved);

  const normalized = normalizeLegacyScanResult(result, language);
  const displayDate = scanDate || getTodayISO();

  const handleSave = () => {
    if (saved) return;
    onSave();
    setSaved(true);
  };

  const shareUrl = buildDoctorShareWhatsAppUrl({
    scanType,
    batchName,
    date: displayDate,
    symptoms,
    symptomNotes,
    isEmergency: normalized.isEmergency,
    conditions: normalized.possibleConditions.map((c) => ({
      name: c.name,
      confidence: c.confidence,
    })),
    summary: normalized.summary,
    language,
  });

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#14532D]">
            {te ? 'స్కాన్ ఫలితం' : 'Scan Result'}
          </h1>
          <p className="text-[11px] font-semibold text-[#4B5C50]">
            {formatShortDate(displayDate, language)}
            {batchName ? ` · ${batchName}` : ''}
          </p>
        </div>
      </div>

      {/* Red Emergency Card for urgent warning signs */}
      {normalized.isEmergency && (
        <section className="rounded-[20px] border-2 border-[#DC2626] bg-[#FEF2F2] p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-sm font-extrabold text-[#991B1B]">
                {te
                  ? 'అత్యవసర హెచ్చరిక — వెంటనే చర్య తీసుకోండి'
                  : 'EMERGENCY — Immediate Action Required'}
              </h2>
              <p className="text-xs font-semibold leading-snug text-[#7F1D1D]">
                {result.emergencyReason ||
                  (te
                    ? 'జబ్బు కోళ్లను వెంటనే వేరు చేయండి. వెట్‌ను సంప్రదించండి లేదా 1962 కు కాల్ చేయండి.'
                    : 'Isolate sick birds immediately. Contact a vet or call 1962 right away.')}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:1962"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-extrabold text-white shadow-xs"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{te ? '1962 కాల్ చేయండి' : 'Call 1962'}</span>
                </a>
                {onOpenVetLocator && (
                  <button
                    type="button"
                    onClick={onOpenVetLocator}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DC2626] bg-white px-3.5 text-xs font-extrabold text-[#B91C1C]"
                  >
                    <MapPin className="h-4 w-4" />
                    <span>{te ? 'దగ్గరి వెట్' : 'Find Vet'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Photo + Summary Card */}
      <section className="ncare-card overflow-hidden">
        <div className="relative h-[180px] w-full bg-[#14532D]">
          <img
            src={photoDataUrl}
            alt="Scan preview"
            className="h-full w-full object-contain"
          />
          <div className="pointer-events-none absolute left-3 top-3 h-5 w-5 rounded-tl border-l-3 border-t-3 border-[#F97316]" />
          <div className="pointer-events-none absolute right-3 top-3 h-5 w-5 rounded-tr border-r-3 border-t-3 border-[#F97316]" />
          <div className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl border-b-3 border-l-3 border-[#F97316]" />
          <div className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br border-b-3 border-r-3 border-[#F97316]" />
        </div>
        <div className="p-4 space-y-2">
          <p className="text-sm font-extrabold text-[#14532D]">
            {normalized.summary || (te ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN)}
          </p>
          {(symptoms.length > 0 || symptomNotes) && (
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te ? 'నమోదు చేసిన లక్షణాలు: ' : 'Reported symptoms: '}
              {[...symptoms, symptomNotes].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </section>

      {/* Top 3 Possible Conditions with Low / Medium / High confidence */}
      <section className="ncare-card space-y-2.5 p-4">
        <div className="flex items-center gap-2">
          <Stethoscope className="h-4.5 w-4.5 text-[#14532D]" />
          <h2 className="text-sm font-extrabold text-[#14532D]">
            {te ? 'సందేహించదగిన సమస్యలు (టాప్ 3)' : 'Possible Conditions (Top 3)'}
          </h2>
        </div>

        {normalized.possibleConditions.length === 0 ? (
          <p className="rounded-xl bg-[#F0FDF4] p-3 text-xs font-bold text-[#14532D]">
            {te ? NO_CLEAR_SIGNS_TE : NO_CLEAR_SIGNS_EN}
          </p>
        ) : (
          <div className="space-y-2">
            {normalized.possibleConditions.slice(0, 3).map((cond, idx) => {
              const conf = getConfidenceMeta(cond.confidence, language);
              return (
                <div
                  key={`${cond.name}-${idx}`}
                  className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#1A1F1C]">
                      {idx + 1}. {cond.name}
                    </p>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-[10.5px] font-extrabold ${conf.badgeClass}`}
                    >
                      {conf.label}
                    </span>
                  </div>
                  {cond.reason && (
                    <p className="mt-1 text-xs font-semibold text-[#4B5C50]">{cond.reason}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* What to do now */}
      <section className="ncare-card space-y-2 p-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4.5 w-4.5 text-[#16A34A]" />
          <h2 className="text-sm font-extrabold text-[#14532D]">
            {te ? 'ఇప్పుడు ఏమి చేయాలి' : 'What to Do Now'}
          </h2>
        </div>
        <ol className="space-y-1.5 text-xs font-semibold text-[#1A1F1C]">
          {normalized.whatToDoNow.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#14532D] text-[10px] font-bold text-white tabular-nums">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* What NOT to do */}
      <section className="ncare-card space-y-2 border-[#FCA5A5] bg-[#FEF2F2]/60 p-4">
        <div className="flex items-center gap-2">
          <Ban className="h-4.5 w-4.5 text-[#DC2626]" />
          <h2 className="text-sm font-extrabold text-[#991B1B]">
            {te ? 'ఏమి చేయకూడదు' : 'What NOT to Do'}
          </h2>
        </div>
        <ul className="space-y-1.5 text-xs font-semibold text-[#7F1D1D]">
          {normalized.whatNotToDo.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* When to call a vet */}
      <section className="ncare-card space-y-2 p-4">
        <div className="flex items-center gap-2">
          <PhoneCall className="h-4.5 w-4.5 text-[#F97316]" />
          <h2 className="text-sm font-extrabold text-[#14532D]">
            {te ? 'ఎప్పుడు వెట్‌కు కాల్ చేయాలి' : 'When to Call a Vet'}
          </h2>
        </div>
        <ul className="space-y-1.5 text-xs font-semibold text-[#1A1F1C]">
          {normalized.whenToCallVet.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Mandatory Disclaimer in BOTH Telugu and English */}
      <section className="flex items-start gap-2.5 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3.5 text-xs font-bold text-[#7A4400]">
        <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#F97316]" />
        <div className="space-y-1">
          <p>{AI_DOCTOR_DISCLAIMER_TE}</p>
          <p className="text-[11px] font-semibold opacity-90">{AI_DOCTOR_DISCLAIMER_EN}</p>
        </div>
      </section>

      {/* Action Buttons: Save, Share with Doctor, Scan Again */}
      <div className="space-y-2.5">
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-sm font-extrabold text-white shadow-sm"
        >
          <MessageCircle className="h-5 w-5" />
          <span>{te ? 'డాక్టర్‌తో షేర్ చేయండి (WhatsApp)' : 'Share with Doctor (WhatsApp)'}</span>
        </a>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            disabled={saved}
            className={`inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-sm font-bold ${
              saved ? 'bg-[#DCFCE7] text-[#14532D]' : 'bg-[#14532D] text-white'
            }`}
          >
            <BookmarkCheck className="h-4.5 w-4.5" />
            <span>{saved ? (te ? 'సేవ్ అయింది' : 'Saved') : te ? 'సేవ్ చేయి' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onScanAgain}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-bold text-white"
          >
            <RefreshCw className="h-4.5 w-4.5" />
            <span>{te ? 'మళ్ళీ స్కాన్' : 'Scan Again'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
