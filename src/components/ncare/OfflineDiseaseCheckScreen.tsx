import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CheckSquare,
  Droplets,
  Eye,
  Feather,
  Footprints,
  MapPin,
  MessageCircle,
  MoonStar,
  PhoneCall,
  ShieldAlert,
  Skull,
  Square,
  Stethoscope,
  UtensilsCrossed,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  diagnoseOfflineSymptomsMulti,
  OFFLINE_SYMPTOMS,
  type OfflineMultiRuleResult,
} from '../../data/ncareData';
import type { Language } from '../../types';
import {
  AI_DOCTOR_DISCLAIMER_EN,
  AI_DOCTOR_DISCLAIMER_TE,
  buildDoctorShareWhatsAppUrl,
  getConfidenceMeta,
} from '../../utils/aiDoctorHelpers';
import { getTodayISO } from '../../utils/storage';

interface OfflineDiseaseCheckScreenProps {
  language: Language;
  onBack: () => void;
  onOpenVetLocator?: () => void;
}

const SYMPTOM_ICONS: Record<string, typeof Wind> = {
  nasal: Wind,
  gasping: Wind,
  'green-stool': Droplets,
  'blood-stool': AlertTriangle,
  limping: Footprints,
  'no-appetite': UtensilsCrossed,
  'eye-swelling': Eye,
  'droopy-head': MoonStar,
  'twisted-neck': ShieldAlert,
  'sudden-deaths': Skull,
  ruffled: Feather,
};

export function OfflineDiseaseCheckScreen({
  language,
  onBack,
  onOpenVetLocator,
}: OfflineDiseaseCheckScreenProps) {
  const te = language === 'te';
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<OfflineMultiRuleResult | null>(null);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedLabels = OFFLINE_SYMPTOMS.filter((s) => selected.includes(s.id)).map((s) =>
    te ? s.labelTe : s.labelEn
  );

  const shareUrl = result
    ? buildDoctorShareWhatsAppUrl({
        scanType: 'offline',
        date: getTodayISO(),
        symptoms: selectedLabels,
        isEmergency: result.isEmergency,
        conditions: result.matches.map((m) => ({
          name: te ? m.nameTe : m.nameEn,
          confidence: m.confidence,
        })),
        language,
      })
    : '';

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
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F97316] text-white">
            <WifiOff className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-[20px] font-extrabold">
              {te ? 'Offline వ్యాధి చెక్' : 'Offline Disease Check'}
            </h1>
            <p className="text-xs text-white/85">
              {te
                ? 'అనేక లక్షణాలు ఎంచుకుని ప్రాథమిక సలహా పొందండి'
                : 'Select multiple symptoms for instant rule-based advice'}
            </p>
          </div>
        </div>
      </div>

      <section className="ncare-card space-y-2 p-4">
        <p className="text-xs font-extrabold text-[#14532D]">
          {te
            ? `కనిపిస్తున్న లక్షణాలు ఎంచుకోండి (${selected.length})`
            : `Select all observed symptoms (${selected.length})`}
        </p>

        {OFFLINE_SYMPTOMS.map((item) => {
          const Icon = SYMPTOM_ICONS[item.id] || Stethoscope;
          const checked = selected.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className={`flex min-h-[54px] w-full items-center gap-3 rounded-2xl border-2 px-3.5 text-left transition-colors ${
                checked
                  ? item.isEmergency
                    ? 'border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]'
                    : 'border-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                  : item.isEmergency
                    ? 'border-[#FCA5A5] bg-[#FEF2F2]/60 text-[#7F1D1D]'
                    : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
              }`}
            >
              {checked ? (
                <CheckSquare
                  className={`h-5 w-5 shrink-0 ${item.isEmergency ? 'text-[#DC2626]' : 'text-[#14532D]'}`}
                />
              ) : (
                <Square className="h-5 w-5 shrink-0 text-[#64746B]" />
              )}
              <Icon
                className={`h-5 w-5 shrink-0 ${item.isEmergency ? 'text-[#DC2626]' : 'text-[#F97316]'}`}
              />
              <span className="flex-1 text-[14px] font-bold leading-tight">
                {te ? item.labelTe : item.labelEn}
              </span>
              {item.isEmergency && (
                <span className="shrink-0 rounded-md bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                  {te ? 'అత్యవసరం' : 'URGENT'}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selected.length > 0 && setResult(diagnoseOfflineSymptomsMulti(selected))}
          disabled={selected.length === 0}
          className="mt-2 min-h-[54px] w-full rounded-[20px] bg-[#F97316] text-base font-extrabold text-white shadow-sm disabled:opacity-45"
        >
          {te ? 'చెక్ చేయి' : 'Check Symptoms'}
        </button>
      </section>

      {result && (
        <div className="space-y-3.5">
          {/* Red Emergency Card */}
          {result.isEmergency && (
            <section className="rounded-[20px] border-2 border-[#DC2626] bg-[#FEF2F2] p-4 shadow-sm">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
                <div className="space-y-2 flex-1">
                  <h2 className="text-sm font-extrabold text-[#991B1B]">
                    {te
                      ? 'అత్యవసర హెచ్చరిక — వెంటనే వేరు చేసి వెట్‌ను పిలవండి'
                      : 'EMERGENCY — Isolate Birds & Call Vet Now'}
                  </h2>
                  <p className="text-xs font-semibold text-[#7F1D1D]">
                    {te
                      ? 'మీరు ఎంచుకున్న లక్షణాలు తీవ్రమైన ప్రమాదాన్ని చూపిస్తున్నాయి. జబ్బు కోళ్లను వెంటనే వేరు చేసి 1962 కు కాల్ చేయండి.'
                      : 'Selected warning signs require immediate isolation and veterinary attention. Call 1962 right away.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href="tel:1962"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-extrabold text-white"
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

          {/* Likely Diseases (Ranked Top 3) */}
          <section className="ncare-card space-y-2.5 p-4">
            <h2 className="text-sm font-extrabold text-[#14532D]">
              {te ? 'సందేహించదగిన వ్యాధులు' : 'Likely Diseases (Rule-Based)'}
            </h2>
            {result.matches.length === 0 ? (
              <p className="text-xs font-semibold text-[#4B5C50]">
                {te ? 'స్పష్టమైన సరిపోలిక లేదు — గమనించి వెట్‌ను సంప్రదించండి.' : 'No strong match — monitor closely and consult a vet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {result.matches.map((m, idx) => {
                  const conf = getConfidenceMeta(m.confidence, language);
                  return (
                    <div
                      key={m.key}
                      className="rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-extrabold text-[#1A1F1C]">
                          {idx + 1}. {te ? m.nameTe : m.nameEn}
                        </p>
                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10.5px] font-extrabold ${conf.badgeClass}`}
                        >
                          {conf.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
                        {te ? m.reasonTe : m.reasonEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* First Aid */}
          <section className="ncare-card space-y-2 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4.5 w-4.5 text-[#16A34A]" />
              <h2 className="text-sm font-extrabold text-[#14532D]">
                {te ? 'ప్రథమ చికిత్స / సహాయక సంరక్షణ' : 'First Aid & Supportive Care'}
              </h2>
            </div>
            <ol className="space-y-1.5 text-xs font-semibold text-[#1A1F1C]">
              {(te ? result.firstAidTe : result.firstAidEn).map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#14532D] text-[10px] font-bold text-white tabular-nums">
                    {i + 1}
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
              {(te ? result.whatNotToDoTe : result.whatNotToDoEn).map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Vet Advice */}
          <section className="ncare-card space-y-2 p-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-4.5 w-4.5 text-[#F97316]" />
              <h2 className="text-sm font-extrabold text-[#14532D]">
                {te ? 'వెట్ సలహా' : 'Vet Advice'}
              </h2>
            </div>
            <ul className="space-y-1.5 text-xs font-semibold text-[#1A1F1C]">
              {(te ? result.vetAdviceTe : result.vetAdviceEn).map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Share with doctor */}
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-sm font-extrabold text-white shadow-sm"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{te ? 'డాక్టర్‌తో షేర్ చేయండి (WhatsApp)' : 'Share with Doctor (WhatsApp)'}</span>
          </a>

          {/* Mandatory Bilingual Disclaimer */}
          <div className="flex items-start gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3 text-xs font-bold text-[#7A4400]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
            <div className="space-y-0.5">
              <p>{AI_DOCTOR_DISCLAIMER_TE}</p>
              <p className="text-[11px] font-semibold opacity-90">{AI_DOCTOR_DISCLAIMER_EN}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
