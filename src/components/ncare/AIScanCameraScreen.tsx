import { ChangeEvent, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Mic,
  MicOff,
  PhoneCall,
  RefreshCw,
  ScanSearch,
  Sun,
  WifiOff,
} from 'lucide-react';
import { getBatchAgeDays, OFFLINE_SYMPTOMS } from '../../data/ncareData';
import type { AIScanResultData, Batch, Language, ScanType } from '../../types';
import {
  AI_DOCTOR_DISCLAIMER_EN,
  AI_DOCTOR_DISCLAIMER_TE,
  detectEmergencyFromText,
} from '../../utils/aiDoctorHelpers';
import { compressImageToDataUrl } from '../../utils/storage';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export interface AIScanSubmitMeta {
  batchId?: string;
  batchName?: string;
  symptoms: string[];
  symptomNotes: string;
}

interface AIScanCameraScreenProps {
  scanType: ScanType;
  batches: Batch[];
  defaultBatchId?: string;
  isPremium?: boolean;
  scansUsedThisMonth?: number;
  language: Language;
  onBack: () => void;
  onOfflineCheck: () => void;
  onOpenPlans?: () => void;
  onScanComplete: (
    photoDataUrl: string,
    result: AIScanResultData,
    meta: AIScanSubmitMeta
  ) => void;
}

export function AIScanCameraScreen({
  scanType,
  batches,
  defaultBatchId,
  isPremium = false,
  scansUsedThisMonth = 0,
  language,
  onBack,
  onOfflineCheck,
  onOpenPlans,
  onScanComplete,
}: AIScanCameraScreenProps) {
  const freeLimitReached = !isPremium && scansUsedThisMonth >= 3;
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBase64, setPhotoBase64] = useState('');
  const [photoMimeType, setPhotoMimeType] = useState('image/jpeg');
  const [selectedBatchId, setSelectedBatchId] = useState(
    defaultBatchId && batches.some((b) => b.id === defaultBatchId)
      ? defaultBatchId
      : batches[0]?.id || ''
  );
  const [selectedSymptomIds, setSelectedSymptomIds] = useState<string[]>([]);
  const [symptomNotes, setSymptomNotes] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  const typeLabel =
    scanType === 'droppings'
      ? te ? 'మలం స్కాన్' : 'Droppings Scan'
      : scanType === 'eye-nose'
        ? te ? 'కన్ను స్కాన్' : 'Eye Scan'
        : te ? 'కోడి స్కాన్' : 'Chicken Scan';

  const selectedBatch = batches.find((b) => b.id === selectedBatchId);
  const selectedSymptomLabels = OFFLINE_SYMPTOMS.filter((s) =>
    selectedSymptomIds.includes(s.id)
  ).map((s) => (te ? s.labelTe : s.labelEn));

  const hasEmergency =
    selectedSymptomIds.some((id) =>
      OFFLINE_SYMPTOMS.some((s) => s.id === id && s.isEmergency)
    ) || detectEmergencyFromText(selectedSymptomLabels, symptomNotes);

  const toggleSymptom = (id: string) => {
    setSelectedSymptomIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleVoice = () => {
    setVoiceError('');
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as SpeechWindow;
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceError(
        te
          ? 'ఈ ఫోన్‌లో వాయిస్ ఇన్‌పుట్ సపోర్ట్ లేదు. దయచేసి టైప్ చేయండి.'
          : 'Voice input is not supported on this device. Please type symptoms.'
      );
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = te ? 'te-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim() || '';
        if (transcript) {
          setSymptomNotes((prev) => (prev ? `${prev}, ${transcript}` : transcript).slice(0, 500));
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceError(te ? 'వాయిస్ వినలేకపోయాము. మళ్లీ ప్రయత్నించండి.' : 'Could not hear audio. Try again.');
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceError(te ? 'వాయిస్ మైక్ తెరవలేకపోయాము.' : 'Could not open microphone.');
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.65);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMimeType(compressed.mimeType);
    } catch {
      setScanError(te ? 'ఫోటో లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.' : 'Could not read photo. Try again.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStartScan = async () => {
    if (!photoDataUrl || !photoBase64) return;
    setScanError('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setScanError(
        te
          ? 'ఇంటర్నెట్ లేదు. Offline వ్యాధి చెక్ వాడండి.'
          : 'No internet connection. Please use Offline Disease Check.'
      );
      return;
    }

    setIsScanning(true);
    try {
      const res = await fetch('/api/ai-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scanType,
          imageBase64: photoBase64,
          imageMimeType: photoMimeType,
          batchName: selectedBatch?.name || '',
          batchAgeDays: selectedBatch ? getBatchAgeDays(selectedBatch.startDate) : undefined,
          symptoms: selectedSymptomLabels,
          symptomNotes: symptomNotes.trim(),
          language,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as AIScanResultData & { error?: string };
      if (!res.ok) {
        throw new Error(
          payload?.error ||
            (te
              ? 'స్కాన్ విశ్లేషణ పూర్తి కాలేదు. మళ్లీ ప్రయత్నించండి.'
              : 'Could not complete AI scan. Please try again.')
        );
      }

      const finalResult: AIScanResultData = {
        ...payload,
        isEmergency: Boolean(payload.isEmergency || hasEmergency),
      };

      onScanComplete(photoDataUrl, finalResult, {
        batchId: selectedBatch?.id,
        batchName: selectedBatch?.name,
        symptoms: selectedSymptomLabels,
        symptomNotes: symptomNotes.trim(),
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : te
            ? 'స్కాన్ విశ్లేషణ పూర్తి కాలేదు. ఇంటర్నెట్ తనిఖీ చేయండి.'
            : 'Could not complete AI scan. Check internet and try again.';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isScanning}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <button
          type="button"
          onClick={onOfflineCheck}
          disabled={isScanning}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FFF3E0] px-3 text-xs font-bold text-[#C2410C]"
        >
          <WifiOff className="h-4 w-4" />
          <span>{te ? 'Offline చెక్' : 'Offline'}</span>
        </button>
      </div>

      <div className="ncare-card space-y-4 p-4">
        <h1 className="text-xl font-extrabold text-[#14532D]">{typeLabel}</h1>

        {/* Step 1: Choose Batch */}
        <div className="space-y-1.5">
          <label
            htmlFor="ai-scan-batch"
            className="block text-xs font-extrabold text-[#14532D]"
          >
            {te ? '1. బ్యాచ్ ఎంచుకోండి' : '1. Choose Batch'}
          </label>
          {batches.length === 0 ? (
            <p className="rounded-xl bg-[#FFF8E1] px-3 py-2 text-xs font-semibold text-[#7A4400]">
              {te
                ? 'ఇంకా బ్యాచ్‌లు లేవు — సాధారణ స్కాన్‌గా కొనసాగవచ్చు.'
                : 'No batches yet — continuing as general scan.'}
            </p>
          ) : (
            <select
              id="ai-scan-batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              disabled={isScanning}
              className="min-h-[46px] w-full rounded-xl border-2 border-[#EAE0C8] bg-[#FFFDF7] px-3 text-sm font-bold text-[#14532D]"
            >
              <option value="">{te ? 'సాధారణ / బ్యాచ్ లేదు' : 'General / No batch'}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({getBatchAgeDays(b.startDate)}d · {b.aliveCount})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Step 2: Take or Choose Photo */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[#14532D]">
            {te ? '2. ఫోటో తీయండి' : '2. Take or Select Photo'}
          </p>
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFF8E1] px-3 py-2 text-xs font-bold text-[#14532D]">
            <Sun className="h-4 w-4 shrink-0 text-[#F97316]" />
            <span>
              {te ? 'మంచి వెలుగులో, దగ్గరగా ఫోటో తీయండి' : 'Take a clear close-up photo in daylight'}
            </span>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="relative overflow-hidden rounded-[22px] bg-[#14532D]/95 p-3">
            <div className="relative flex h-[220px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black/20">
              <div className="pointer-events-none absolute left-3 top-3 h-7 w-7 rounded-tl-lg border-l-4 border-t-4 border-[#F97316]" />
              <div className="pointer-events-none absolute right-3 top-3 h-7 w-7 rounded-tr-lg border-r-4 border-t-4 border-[#F97316]" />
              <div className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 rounded-bl-lg border-b-4 border-l-4 border-[#F97316]" />
              <div className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 rounded-br-lg border-b-4 border-r-4 border-[#F97316]" />

              {!photoDataUrl ? (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-col items-center gap-2.5 text-white"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F97316] text-white shadow-lg">
                    <Camera className="h-8 w-8" />
                  </div>
                  <span className="text-sm font-bold">
                    {te ? 'కెమెరా / ఫోటో ఎంచుకోండి' : 'Tap to Open Camera'}
                  </span>
                </button>
              ) : (
                <>
                  <img src={photoDataUrl} alt="Preview" className="h-full w-full object-contain" />
                  {isScanning && (
                    <div className="absolute inset-0 bg-[#14532D]/40">
                      <div className="h-1.5 w-full bg-[#F97316] shadow-md animate-scan-line" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="rounded-2xl bg-[#14532D]/95 px-5 py-3 text-center text-white shadow-xl">
                          <ScanSearch className="mx-auto h-8 w-8 text-[#F97316]" />
                          <p className="mt-1.5 text-sm font-bold">
                            {te ? 'AI విశ్లేషిస్తోంది...' : 'Analyzing photo...'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {photoDataUrl && (
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] text-xs font-bold text-[#14532D]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{te ? 'ఫోటో మార్చండి' : 'Change Photo'}</span>
            </button>
          )}
        </div>

        {/* Step 3: Symptoms (Chips + Voice/Text) */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[#14532D]">
            {te ? '3. కనిపిస్తున్న లక్షణాలు (ఐచ్ఛికం)' : '3. Add Symptoms (Optional)'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {OFFLINE_SYMPTOMS.map((item) => {
              const active = selectedSymptomIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isScanning}
                  onClick={() => toggleSymptom(item.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                    active
                      ? item.isEmergency
                        ? 'border-[#DC2626] bg-[#DC2626] text-white'
                        : 'border-[#14532D] bg-[#14532D] text-white'
                      : item.isEmergency
                        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  <span>{te ? item.labelTe : item.labelEn}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-start gap-2">
            <textarea
              rows={2}
              value={symptomNotes}
              onChange={(e) => setSymptomNotes(e.target.value.slice(0, 500))}
              disabled={isScanning}
              placeholder={
                te
                  ? 'ఇతర లక్షణాలు రాయండి లేదా మైక్ నొక్కి చెప్పండి...'
                  : 'Type extra symptoms or tap mic to speak...'
              }
              className="flex-1 rounded-xl border-2 border-[#EAE0C8] bg-[#FFFDF7] px-3 py-2 text-xs font-semibold text-[#1A1F1C]"
            />
            <button
              type="button"
              onClick={handleToggleVoice}
              disabled={isScanning}
              aria-label={te ? 'వాయిస్ లక్షణాలు' : 'Voice symptoms'}
              className={`flex h-[54px] w-[50px] shrink-0 flex-col items-center justify-center rounded-xl text-[10px] font-bold shadow-xs ${
                listening
                  ? 'bg-[#DC2626] text-white animate-pulse'
                  : 'bg-[#F97316] text-white'
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span>{listening ? (te ? 'ఆపు' : 'Stop') : te ? 'మాట్లాడు' : 'Mic'}</span>
            </button>
          </div>
          {voiceError && <p className="text-[11px] font-bold text-[#B91C1C]">{voiceError}</p>}
        </div>

        {/* Immediate Red Emergency Alert when red-flag symptom selected */}
        {hasEmergency && (
          <div className="rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] p-3.5 text-[#7F1D1D]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-extrabold text-[#991B1B]">
                  {te
                    ? 'అత్యవసర హెచ్చరిక! జబ్బు కోళ్లను వెంటనే వేరు చేయండి.'
                    : 'Emergency Warning! Isolate sick birds immediately.'}
                </p>
                <p className="text-[11px] font-semibold">
                  {te
                    ? 'వెట్‌ను సంప్రదించండి లేదా వెంటనే 1962 కు కాల్ చేయండి.'
                    : 'Please contact a licensed vet or call 1962 immediately.'}
                </p>
                <a
                  href="tel:1962"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 text-xs font-extrabold text-white"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>{te ? '1962 కాల్ చేయండి' : 'Call 1962'}</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {scanError && (
          <div className="space-y-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C]">
            <p>{scanError}</p>
            <button
              type="button"
              onClick={onOfflineCheck}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-xs font-extrabold text-white"
            >
              <WifiOff className="h-4 w-4" />
              <span>{te ? 'Offline వ్యాధి చెక్ తెరవండి' : 'Open Offline Disease Check'}</span>
            </button>
          </div>
        )}

        {freeLimitReached ? (
          <div className="space-y-2.5 rounded-2xl border-2 border-[#FF7A00] bg-[#FFF8EB] p-4 text-center">
            <p className="text-sm font-extrabold text-[#9A3412]">
              {te
                ? 'ఈ నెల 3 ఉచిత AI స్కాన్‌లు పూర్తయ్యాయి'
                : '3 free AI scans used this month'}
            </p>
            <p className="text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'అపరిమిత AI స్కాన్‌లు, వాయిస్ & PDF రిపోర్ట్‌ల కోసం ప్రీమియం ₹99/నెల తీసుకోండి.'
                : 'Upgrade to Premium ₹99/mo for unlimited AI scans, voice & reports.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {onOpenPlans && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="min-h-[44px] rounded-xl bg-[#FF7A00] text-xs font-extrabold text-white"
                >
                  {te ? '⭐ ₹99 ప్రీమియం' : '⭐ Upgrade ₹99'}
                </button>
              )}
              <button
                type="button"
                onClick={onOfflineCheck}
                className="min-h-[44px] rounded-xl border border-[#14532D] bg-white text-xs font-extrabold text-[#14532D]"
              >
                {te ? 'Offline చెక్' : 'Offline Check'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={!photoDataUrl || isScanning}
            onClick={handleStartScan}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] text-base font-extrabold text-white shadow-md disabled:opacity-45"
          >
            <ScanSearch className="h-5 w-5" />
            <span>
              {isScanning
                ? te ? 'స్కాన్ అవుతోంది...' : 'Scanning...'
                : te
                  ? `AI స్కాన్ చేయండి${!isPremium ? ` (${3 - scansUsedThisMonth}/3)` : ''}`
                  : `Scan with AI${!isPremium ? ` (${3 - scansUsedThisMonth} left)` : ''}`}
            </span>
          </button>
        )}

        {/* Required Bilingual Disclaimer */}
        <div className="rounded-xl border border-[#FDBA74] bg-[#FFF8E1] p-2.5 text-[11px] font-bold text-[#7A4400] space-y-0.5">
          <p>{AI_DOCTOR_DISCLAIMER_TE}</p>
          <p className="text-[10.5px] font-semibold opacity-90">{AI_DOCTOR_DISCLAIMER_EN}</p>
        </div>
      </div>
    </div>
  );
}
