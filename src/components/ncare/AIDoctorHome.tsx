import { Camera, Stethoscope, Trash2, WifiOff } from 'lucide-react';
import { ASSETS, getRiskMeta } from '../../data/ncareData';
import type { Language, ScanHistoryRecord, ScanType } from '../../types';
import { formatShortDate } from '../../utils/storage';

interface AIDoctorHomeProps {
  language: Language;
  history: ScanHistoryRecord[];
  onStartScan: (type: ScanType) => void;
  onOpenOfflineCheck: () => void;
  onOpenHistoryItem: (item: ScanHistoryRecord) => void;
  onDeleteHistoryItem: (id: string) => void;
}

export function AIDoctorHome({
  language,
  history,
  onStartScan,
  onOpenOfflineCheck,
  onOpenHistoryItem,
  onDeleteHistoryItem,
}: AIDoctorHomeProps) {
  const te = language === 'te';

  const scanCards: Array<{
    type: ScanType;
    titleTe: string;
    titleEn: string;
    descTe: string;
    photo: string;
  }> = [
    {
      type: 'chicken',
      titleTe: 'కోడి స్కాన్',
      titleEn: 'Chicken Scan',
      descTe: 'మొత్తం శరీరం',
      photo: ASSETS.hero,
    },
    {
      type: 'eye-nose',
      titleTe: 'కన్ను స్కాన్',
      titleEn: 'Eye / Nose Scan',
      descTe: 'దగ్గరి ఫోటో',
      photo: ASSETS.rooster,
    },
    {
      type: 'droppings',
      titleTe: 'రెట్ట స్కాన్',
      titleEn: 'Droppings Scan',
      descTe: 'వ్యాధి లక్షణాలు',
      photo: ASSETS.feedGrains,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Dark Green AI Banner matching Phone 7 */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#14532D] shadow-md">
        <div className="relative h-[165px] w-full">
          <img
            src={ASSETS.rooster}
            alt="Rooster health scan"
            className="h-full w-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#14532D] via-[#14532D]/90 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-between p-4 text-white">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#FF7A00] px-2.5 py-1 text-[11px] font-bold">
              <Stethoscope className="h-3.5 w-3.5" />
              <span>AI Scanner Doctor</span>
            </div>
            <div>
              <h1 className="max-w-[66%] text-[21px] font-extrabold leading-snug">
                {te
                  ? 'AI సహాయంతో 2 నిమిషాల్లో రిపోర్ట్!'
                  : 'AI Health Report in 2 Minutes!'}
              </h1>
              <p className="mt-1 text-xs text-white/85">
                {te ? 'Report in 2 minutes with AI help!' : 'Fast photo check'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Photo Scan Cards side by side matching Phone 7 */}
      <div className="grid grid-cols-3 gap-2.5">
        {scanCards.map((card) => (
          <button
            key={card.type}
            type="button"
            onClick={() => onStartScan(card.type)}
            className="ncare-card overflow-hidden p-1.5 text-left transition-transform active:scale-[0.98]"
          >
            <div className="h-20 w-full overflow-hidden rounded-2xl">
              <img
                src={card.photo}
                alt={card.titleEn}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="px-1 py-2 text-center">
              <p className="text-[13px] font-bold leading-tight text-[#14532D]">
                {te ? card.titleTe : card.titleEn}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
                {card.titleEn}
              </p>
              <p className="mt-0.5 text-[10px] text-[#4B5C50]">{card.descTe}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Big Center Orange Camera Button */}
      <div className="flex flex-col items-center py-2">
        <button
          type="button"
          onClick={() => onStartScan('chicken')}
          aria-label="Open AI camera scan"
          className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-[#FF7A00] text-white shadow-[0_8px_22px_rgba(255,122,0,0.4)] transition-transform active:scale-95"
        >
          <Camera className="h-9 w-9" />
        </button>
        <p className="mt-2 text-xs font-bold text-[#14532D]">
          {te ? 'కోడిని ఫ్రేమ్‌లో ఉంచి ఫోటో తీయండి' : 'Tap to scan your chicken'}
        </p>
      </div>

      {/* Offline Symptom Check Link */}
      <button
        type="button"
        onClick={onOpenOfflineCheck}
        className="ncare-card flex w-full items-center justify-between gap-3 border-[#FF7A00]/40 bg-[#FFF3E0] p-4 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF7A00] text-white">
            <WifiOff className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#14532D]">
              {te ? 'ఇంటర్నెట్ లేదా? Offline జబ్బు చెక్' : 'Offline Disease Check'}
            </p>
            <p className="text-[11px] text-[#4B5C50]">
              {te ? 'లక్షణాలు ఎంచుకుని చెక్ చేయండి' : 'Check symptoms offline'}
            </p>
          </div>
        </div>
        <Stethoscope className="h-5 w-5 shrink-0 text-[#FF7A00]" />
      </button>

      {/* Previous Scan History */}
      <section className="ncare-card p-4">
        <h2 className="text-base font-bold text-[#14532D]">
          {te ? 'పాత Scan చరిత్ర' : 'Scan History'}
        </h2>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-[#4B5C50]">
            {te ? 'ఇంకా ఏ ఫోటో స్కాన్ చేయలేదు.' : 'No scans saved yet.'}
          </p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#F2E9D2]">
            {history.map((item) => {
              const risk = getRiskMeta(item.result.riskLevel);
              return (
                <li key={item.id} className="flex items-center gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenHistoryItem(item)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <img
                      src={item.photoDataUrl}
                      alt={item.result.diseaseNameEn}
                      className="h-14 w-14 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#1A1F1C]">
                        {item.result.diseaseNameTe}
                      </p>
                      <p className="text-[11px] text-[#4B5C50] tabular-nums">
                        {formatShortDate(item.date, language)} ·{' '}
                        <span className={`font-bold ${risk.text}`}>
                          {te ? risk.labelTe : risk.labelEn}
                        </span>
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.id)}
                    aria-label="Delete"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#4B5C50]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
