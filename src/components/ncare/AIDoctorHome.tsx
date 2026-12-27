import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Image as ImageIcon,
  Lightbulb,
  MessageCircle,
  Stethoscope,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { ASSETS, getRiskMeta } from '../../data/ncareData';
import type { Batch, Language, ScanHistoryRecord, ScanType } from '../../types';
import {
  AI_DOCTOR_DISCLAIMER_EN,
  AI_DOCTOR_DISCLAIMER_TE,
  buildDoctorShareWhatsAppUrl,
  normalizeLegacyScanResult,
} from '../../utils/aiDoctorHelpers';
import { formatShortDate } from '../../utils/storage';

interface AIDoctorHomeProps {
  language: Language;
  batches: Batch[];
  history: ScanHistoryRecord[];
  onStartScan: (type: ScanType) => void;
  onOpenOfflineCheck: () => void;
  onOpenVetLocator?: () => void;
  onOpenHistoryItem: (item: ScanHistoryRecord) => void;
  onDeleteHistoryItem: (id: string) => void;
}

export function AIDoctorHome({
  language,
  batches,
  history,
  onStartScan,
  onOpenOfflineCheck,
  onOpenVetLocator,
  onOpenHistoryItem,
  onDeleteHistoryItem,
}: AIDoctorHomeProps) {
  const te = language === 'te';
  const [batchFilter, setBatchFilter] = useState<string>('all');

  const scanCards: Array<{
    type: ScanType;
    titleTe: string;
    titleEn: string;
    descTe: string;
    descEn: string;
    photo: string;
  }> = [
    {
      type: 'chicken',
      titleTe: 'కోడి స్కాన్',
      titleEn: 'Chicken Scan',
      descTe: 'మొత్తం శరీరం',
      descEn: 'Full body',
      photo: ASSETS.hero,
    },
    {
      type: 'eye-nose',
      titleTe: 'కన్ను స్కాన్',
      titleEn: 'Eye Scan',
      descTe: 'దగ్గరి ఫోటో',
      descEn: 'Close-up',
      photo: ASSETS.henEyeCloseup,
    },
    {
      type: 'droppings',
      titleTe: 'మలం స్కాన్',
      titleEn: 'Droppings',
      descTe: 'వ్యాధి లక్షణాలు',
      descEn: 'Health signs',
      photo: ASSETS.droppingsScan,
    },
  ];

  const filteredHistory =
    batchFilter === 'all'
      ? history
      : history.filter((item) => item.batchId === batchFilter);

  return (
    <div className="space-y-4">
      {/* Dark Green AI Banner */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#14532D] shadow-md">
        <div className="relative h-[160px] w-full">
          <img
            src={ASSETS.rooster}
            alt="Rooster health scan"
            className="h-full w-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#14532D] via-[#14532D]/90 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-between p-4 text-white">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold backdrop-blur-xs">
              <Stethoscope className="h-3.5 w-3.5 text-[#FFE082]" />
              <span>{te ? 'AI డాక్టర్' : 'AI Doctor'}</span>
            </div>
            <div>
              <h1 className="max-w-[78%] text-[20px] font-extrabold leading-snug">
                {te
                  ? 'ఫోటో తీసి ప్రాథమిక తనిఖీ చేయండి'
                  : 'Photo triage for your flock'}
              </h1>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Photo Scan Cards side by side */}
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
              <p className="text-[12.5px] font-bold leading-tight text-[#14532D]">
                {te ? card.titleTe : card.titleEn}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
                {te ? card.descTe : card.descEn}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Quick Camera Launch Row */}
      <div className="flex flex-col items-center gap-2 py-1">
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => onStartScan('chicken')}
            aria-label={te ? 'గ్యాలరీ ఫోటో' : 'Choose photo from gallery'}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-sm"
          >
            <ImageIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => onStartScan('chicken')}
            aria-label={te ? 'కెమెరా స్కాన్' : 'Open AI camera scan'}
            className="flex h-18 w-18 items-center justify-center rounded-full border-4 border-white bg-[#F97316] text-white shadow-[0_8px_22px_rgba(249,115,22,0.4)] transition-transform active:scale-95"
          >
            <Camera className="h-8 w-8" />
          </button>

          <button
            type="button"
            onClick={() => onStartScan('eye-nose')}
            aria-label={te ? 'కన్ను దగ్గరి ఫోటో' : 'Close-up eye scan'}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#F97316] shadow-sm"
          >
            <Lightbulb className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs font-bold text-[#14532D]">
          {te ? 'కోడిని మంచి వెలుగులో స్పష్టంగా ఫోటో తీయండి' : 'Take a clear photo in good light'}
        </p>
      </div>

      {/* Offline Symptom Check Link */}
      <button
        type="button"
        onClick={onOpenOfflineCheck}
        className="ncare-card flex w-full items-center justify-between gap-3 border-[#F97316]/40 bg-[#FFF3E0] p-4 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F97316] text-white">
            <WifiOff className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#14532D]">
              {te ? 'ఇంటర్నెట్ లేదా? Offline వ్యాధి చెక్' : 'Offline Disease Check'}
            </p>
            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te ? 'లక్షణాలు ఎంచుకుని తక్షణ సలహా పొందండి' : 'Select multiple symptoms offline'}
            </p>
          </div>
        </div>
        <Stethoscope className="h-5 w-5 shrink-0 text-[#F97316]" />
      </button>

      {onOpenVetLocator && (
        <button
          type="button"
          onClick={onOpenVetLocator}
          className="ncare-card flex w-full items-center justify-between gap-3 border-[#86EFAC] bg-[#F0FDF4] p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#14532D] text-white">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-bold text-[#14532D]">
                {te ? 'డాక్టర్‌ను అడగండి & సమీప వెట్ మ్యాప్' : 'Ask a Doctor & Nearby Vets'}
              </p>
              <p className="text-[11px] font-semibold text-[#4B5C50]">
                {te ? 'కేసు పంపండి, ఫీజు చూడండి, 1962 హెల్ప్‌లైన్' : 'Send case, view fee, map & 1962 helpline'}
              </p>
            </div>
          </div>
          <MessageCircle className="h-5 w-5 shrink-0 text-[#16A34A]" />
        </button>
      )}

      {/* Mandatory Disclaimer in Telugu & English */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF8E1] p-3 text-[11px] font-bold text-[#7A4400]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
        <div className="space-y-0.5">
          <p>{AI_DOCTOR_DISCLAIMER_TE}</p>
          <p className="text-[10.5px] font-semibold opacity-90">{AI_DOCTOR_DISCLAIMER_EN}</p>
        </div>
      </div>

      {/* Scan History filtered per batch */}
      <section className="ncare-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#14532D]">
            {te ? 'స్కాన్ చరిత్ర' : 'Scan History'}
          </h2>
          {batches.length > 0 && (
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              aria-label={te ? 'బ్యాచ్ ఫిల్టర్' : 'Filter by batch'}
              className="rounded-lg border border-[#EAE0C8] bg-[#FFFDF7] px-2 py-1 text-[11px] font-bold text-[#14532D]"
            >
              <option value="all">{te ? 'అన్ని బ్యాచ్‌లు' : 'All batches'}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {filteredHistory.length === 0 ? (
          <p className="mt-2.5 text-xs font-semibold text-[#4B5C50]">
            {te ? 'ఇంకా స్కాన్ రికార్డులు లేవు.' : 'No scan records saved yet.'}
          </p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#F2E9D2]">
            {filteredHistory.map((item) => {
              const risk = getRiskMeta(item.result.riskLevel);
              const normalized = normalizeLegacyScanResult(item.result, language);
              const shareUrl = buildDoctorShareWhatsAppUrl({
                scanType: item.scanType,
                batchName: item.batchName,
                date: item.date,
                symptoms: item.symptoms,
                symptomNotes: item.symptomNotes,
                isEmergency: normalized.isEmergency,
                conditions: normalized.possibleConditions.map((c) => ({
                  name: c.name,
                  confidence: c.confidence,
                })),
                summary: normalized.summary,
                language,
              });
              return (
                <li key={item.id} className="flex items-center gap-2.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenHistoryItem(item)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <img
                      src={item.photoDataUrl}
                      alt={normalized.summary}
                      className="h-14 w-14 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-extrabold text-[#1A1F1C]">
                        {normalized.possibleConditions[0]?.name || normalized.summary}
                      </p>
                      <p className="truncate text-[10.5px] font-semibold text-[#4B5C50] tabular-nums">
                        {formatShortDate(item.date, language)}
                        {item.batchName ? ` · ${item.batchName}` : ''}
                      </p>
                      <p className="text-[10.5px] font-bold">
                        <span className={risk.text}>
                          {te ? risk.labelTe : risk.labelEn}
                        </span>
                      </p>
                    </div>
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={te ? 'డాక్టర్‌తో షేర్ చేయండి' : 'Share with doctor'}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.id)}
                    aria-label={te ? 'తొలగించు' : 'Delete'}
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
