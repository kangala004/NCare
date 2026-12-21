import { ChangeEvent, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Check,
  Droplets,
  EggOff,
  Feather,
  Footprints,
  Loader2,
  MoonStar,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { EMERGENCY_SYMPTOMS, SYMPTOM_OPTIONS } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { Language, SymptomCheckResult, SymptomHistoryItem } from '../types';
import { compressImageToDataUrl, formatShortDate } from '../utils/storage';
import { VoiceInputButton } from './VoiceInputButton';

interface SymptomCheckerScreenProps {
  language: Language;
  history: SymptomHistoryItem[];
  onSaveHistory: (item: SymptomHistoryItem) => void;
  onClearHistory: () => void;
}

const SYMPTOM_ICONS: Record<string, typeof Activity> = {
  droopy: MoonStar,
  droppings: Droplets,
  nasal: Wind,
  'swollen-legs': Footprints,
  'egg-drop': EggOff,
  breathing: Activity,
  'feather-loss': Feather,
};

export function SymptomCheckerScreen({
  language,
  history,
  onSaveHistory,
  onClearHistory,
}: SymptomCheckerScreenProps) {
  const copy = UI_COPY[language].symptoms;
  const globalCopy = UI_COPY[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [photoMimeType, setPhotoMimeType] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SymptomCheckResult | null>(null);

  const toggleSymptom = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setErrorMsg('');
      const compressed = await compressImageToDataUrl(file, 960, 0.72);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMimeType(compressed.mimeType);
    } catch {
      setErrorMsg(
        language === 'te'
          ? 'ఫోటో లోడ్ కాలేదు. మరొక ఫోటో ప్రయత్నించండి.'
          : 'Could not load photo. Please try another image.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const removePhoto = () => {
    setPhotoDataUrl('');
    setPhotoBase64('');
    setPhotoMimeType('');
  };

  const handleClear = () => {
    setSelectedIds([]);
    setDescription('');
    removePhoto();
    setResult(null);
    setErrorMsg('');
  };

  const handleAnalyze = async () => {
    const allOptions = [...SYMPTOM_OPTIONS, ...EMERGENCY_SYMPTOMS];
    const selectedLabels = selectedIds
      .map((id) => {
        const opt = allOptions.find((o) => o.id === id);
        return opt ? (language === 'te' ? `${opt.labelTe} (${opt.labelEn})` : opt.labelEn) : id;
      });

    if (selectedLabels.length === 0 && !description.trim() && !photoBase64) {
      setErrorMsg(
        language === 'te'
          ? 'దయచేసి కనీసం ఒక లక్షణం ఎంచుకోండి లేదా సమస్య రాయండి / ఫోటో పెట్టండి.'
          : 'Please select at least one symptom, describe the issue, or attach a photo.'
      );
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const response = await fetch('/api/symptom-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms: selectedLabels,
          description: description.trim(),
          imageBase64: photoBase64 || undefined,
          imageMimeType: photoMimeType || undefined,
          language,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }

      const checkedResult = data as SymptomCheckResult;
      setResult(checkedResult);

      onSaveHistory({
        id: `${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
        language,
        symptoms: selectedIds.map((id) => {
          const opt = allOptions.find((o) => o.id === id);
          return opt ? (language === 'te' ? opt.labelTe : opt.labelEn) : id;
        }),
        description: description.trim(),
        hasPhoto: Boolean(photoBase64),
        result: checkedResult,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMsg(
        msg ||
          (language === 'te'
            ? 'ఇంటర్నెట్ కనెక్షన్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
            : 'Unable to analyze right now. Please check your internet connection and try again.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const hasLocalEmergency = selectedIds.some(
    (id) => id === 'mass-death' || id === 'blue-comb'
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1A2B20] sm:text-3xl">{copy.title}</h1>
        <p className="mt-1 text-sm text-[#4E6254] sm:text-base">{copy.subtitle}</p>
      </div>

      {/* Permanent Mandatory Disclaimer Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#B45309]/30 bg-[#FFFBEB] p-4 text-sm font-semibold text-[#92400E]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
        <p>{globalCopy.disclaimerShort}</p>
      </div>

      {/* Live Bird Flu Alert Preview if Emergency Checkboxes Ticked */}
      {hasLocalEmergency && !result?.isBirdFluAlert && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-5 text-[#7F1D1D]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-7 w-7 shrink-0 text-[#B91C1C]" />
            <div>
              <h2 className="text-lg font-bold text-[#991B1B]">{copy.birdFluTitle}</h2>
              <p className="mt-1 text-sm font-semibold leading-relaxed">{copy.birdFluSub}</p>
              <a
                href="tel:1962"
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-bold text-white hover:bg-[#991B1B]"
              >
                <PhoneCall className="h-4 w-4" />
                <span>{globalCopy.helplineValue}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Input Form */}
        <div className="space-y-6 rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6 lg:col-span-6">
          {/* Step 1: Symptoms */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.step1}</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SYMPTOM_OPTIONS.map((symptom) => {
                const Icon = SYMPTOM_ICONS[symptom.id] || Activity;
                const active = selectedIds.includes(symptom.id);
                return (
                  <button
                    key={symptom.id}
                    type="button"
                    onClick={() => toggleSymptom(symptom.id)}
                    aria-pressed={active}
                    className={`flex min-h-[60px] items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[#1F6B43] bg-[#E6F2EC] text-[#1A2B20]'
                        : 'border-[#E2E7DF] bg-[#FAFBF9] text-[#1A2B20] hover:border-[#1F6B43]/40'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-[#1F6B43] text-white' : 'bg-white text-[#1F6B43] border border-[#E2E7DF]'
                      }`}
                    >
                      {active ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug">
                        {language === 'te' ? symptom.labelTe : symptom.labelEn}
                      </p>
                      <p className="text-xs text-[#4E6254]">
                        {language === 'te' ? symptom.hintTe : symptom.hintEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emergency Symptoms */}
          <div className="space-y-2.5 border-t border-[#E2E7DF] pt-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#991B1B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{copy.emergencyHeading}</span>
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {EMERGENCY_SYMPTOMS.map((symptom) => {
                const active = selectedIds.includes(symptom.id);
                return (
                  <button
                    key={symptom.id}
                    type="button"
                    onClick={() => toggleSymptom(symptom.id)}
                    aria-pressed={active}
                    className={`flex min-h-[56px] items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D]'
                        : 'border-[#FECACA] bg-[#FEF2F2]/60 text-[#7F1D1D] hover:bg-[#FEE2E2]/70'
                    }`}
                  >
                    <AlertTriangle
                      className={`h-5 w-5 shrink-0 ${active ? 'text-[#B91C1C]' : 'text-[#DC2626]'}`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug">
                        {language === 'te' ? symptom.labelTe : symptom.labelEn}
                      </p>
                      <p className="text-xs text-[#991B1B]/80">
                        {language === 'te' ? symptom.hintTe : symptom.hintEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Voice + Description */}
          <div className="space-y-3 border-t border-[#E2E7DF] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1A2B20]">{copy.step2}</h2>
              <VoiceInputButton
                language={language}
                label={copy.speakBtn}
                listeningLabel={copy.listeningBtn}
                unsupportedLabel={copy.voiceUnsupported}
                onTranscript={(text) =>
                  setDescription((prev) => (prev ? `${prev} ${text}` : text))
                }
              />
            </div>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={copy.descPlaceholder}
              className="w-full rounded-2xl border border-[#D4DDD1] bg-[#FAFBF9] p-3.5 text-base text-[#1A2B20] placeholder:text-[#6B7F71] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Step 3: Photo Upload */}
          <div className="space-y-3 border-t border-[#E2E7DF] pt-5">
            <h2 className="text-base font-bold text-[#1A2B20]">{copy.step3}</h2>
            <p className="text-xs text-[#4E6254]">{copy.photoHint}</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />

            {!photoDataUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#1F6B43]/50 bg-[#F4F8F5] px-4 py-3 text-sm font-bold text-[#1F6B43] transition-colors hover:bg-[#E6F2EC]"
              >
                <Camera className="h-5 w-5" />
                <span>{copy.addPhoto}</span>
              </button>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border border-[#E2E7DF] bg-[#F7F8F5]">
                <img
                  src={photoDataUrl}
                  alt={language === 'te' ? 'అప్‌లోడ్ చేసిన కోడి ఫోటో' : 'Uploaded bird photo'}
                  className="max-h-60 w-full object-contain"
                />
                <button
                  type="button"
                  onClick={removePhoto}
                  aria-label={copy.removePhoto}
                  className="absolute right-2.5 top-2.5 inline-flex h-10 items-center gap-1 rounded-xl bg-black/75 px-3 text-xs font-semibold text-white hover:bg-black"
                >
                  <X className="h-4 w-4" />
                  <span>{copy.removePhoto}</span>
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isLoading}
              className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#1F6B43] px-6 py-3 text-base font-bold text-white transition-colors hover:bg-[#175333] disabled:opacity-65"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>{copy.analyzing}</span>
                </>
              ) : (
                <>
                  <Stethoscope className="h-5 w-5" />
                  <span>{copy.analyzeBtn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={isLoading}
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border border-[#D4DDD1] bg-white px-4 py-3 text-sm font-semibold text-[#4E6254] transition-colors hover:bg-[#F7F8F5]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{copy.clearBtn}</span>
            </button>
          </div>
        </div>

        {/* Right: Results Panel */}
        <div className="space-y-5 lg:col-span-6">
          {!result && !isLoading && (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#CFD9CC] bg-white/70 p-8 text-center sm:p-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E6F2EC] text-[#1F6B43]">
                <Stethoscope className="h-8 w-8" />
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#4E6254]">
                {copy.emptyResult}
              </p>
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E2E7DF] bg-white p-10 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-[#1F6B43]" />
              <p className="mt-4 text-base font-bold text-[#1A2B20]">{copy.analyzing}</p>
            </div>
          )}

          {result && !isLoading && (
            <div className="space-y-5 rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6">
              {/* Red Bird Flu Alert */}
              {result.isBirdFluAlert && (
                <div
                  role="alert"
                  className="rounded-2xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-5 text-[#7F1D1D]"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-7 w-7 shrink-0 text-[#B91C1C]" />
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold text-[#991B1B]">{copy.birdFluTitle}</h3>
                      <p className="text-sm font-semibold leading-relaxed">
                        {result.birdFluAlertMessage || copy.birdFluSub}
                      </p>
                      <a
                        href="tel:1962"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-bold text-white hover:bg-[#991B1B]"
                      >
                        <PhoneCall className="h-4 w-4" />
                        <span>{globalCopy.helplineValue}</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <h2 className="text-xl font-bold text-[#1A2B20]">{copy.resultTitle}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#2D3E32] sm:text-base">
                  {result.summary}
                </p>
              </div>

              {/* Possible Conditions */}
              {result.possibleConditions.length > 0 && (
                <div className="border-t border-[#E2E7DF] pt-5">
                  <h3 className="text-base font-bold text-[#1A2B20]">{copy.possibleTitle}</h3>
                  <ul className="mt-3 divide-y divide-[#EEF2EC]">
                    {result.possibleConditions.map((cond, idx) => {
                      const key =
                        cond.likelihood === 'high' || cond.likelihood === 'low'
                          ? cond.likelihood
                          : 'medium';
                      return (
                        <li key={idx} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-base font-bold text-[#1A2B20]">
                              {cond.name}
                            </span>
                            <span
                              className={`text-xs font-bold ${
                                key === 'high'
                                  ? 'text-[#B91C1C]'
                                  : key === 'medium'
                                    ? 'text-[#B45309]'
                                    : 'text-[#4E6254]'
                              }`}
                            >
                              {copy.likelihoodLabels[key]}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#4E6254]">{cond.reason}</p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Safe First Aid Steps */}
              {result.firstAidSteps.length > 0 && (
                <div className="border-t border-[#E2E7DF] pt-5">
                  <h3 className="text-base font-bold text-[#1F6B43]">{copy.firstAidTitle}</h3>
                  <p className="mt-1 text-xs font-semibold text-[#B45309]">{copy.noDoseNote}</p>
                  <ol className="mt-3 space-y-2.5">
                    {result.firstAidSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-[#1A2B20]">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#E6F2EC] text-xs font-bold text-[#1F6B43] tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* When to See Vet */}
              {result.whenToSeeVet.length > 0 && (
                <div className="border-t border-[#E2E7DF] pt-5">
                  <h3 className="text-base font-bold text-[#991B1B]">{copy.vetTitle}</h3>
                  <ul className="mt-2.5 space-y-2">
                    {result.whenToSeeVet.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-[#1A2B20]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Prevention Tips */}
              {result.preventionTips.length > 0 && (
                <div className="border-t border-[#E2E7DF] pt-5">
                  <h3 className="text-base font-bold text-[#1A2B20]">{copy.preventionTitle}</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-[#4E6254]">
                    {result.preventionTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span aria-hidden="true">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Always Show Required Telugu Disclaimer */}
              <div className="rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] p-3.5 text-center text-sm font-bold text-[#92400E]">
                ఇది సూచన మాత్రమే. వెటర్నరీ డాక్టర్‌ను సంప్రదించండి.
                {language === 'en' && (
                  <p className="mt-0.5 text-xs font-semibold text-[#92400E]/85">
                    {result.disclaimerEn}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Offline History */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-[#E2E7DF] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#1A2B20]">{copy.recentTitle}</h3>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.clearHistory}</span>
                </button>
              </div>
              <div className="mt-3 divide-y divide-[#EEF2EC]">
                {history.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setResult(item.result)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#FAFBF9]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1A2B20]">
                        {item.symptoms.join(', ') || item.description || 'Photo Check'}
                      </p>
                      <p className="text-xs text-[#4E6254] tabular-nums">
                        {formatShortDate(item.createdAt, language)}
                        {item.result.isBirdFluAlert ? ' · Alert' : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[#1F6B43]">
                      {UI_COPY[language].home.summaryView}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
