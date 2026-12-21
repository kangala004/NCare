import { ChangeEvent, useRef, useState } from 'react';
import { ArrowLeft, Camera, RefreshCw, ScanSearch, Sun, WifiOff } from 'lucide-react';
import { getDemoScanResult } from '../../data/ncareData';
import type { AIScanResultData, Language, ScanType } from '../../types';
import { compressImageToDataUrl } from '../../utils/storage';

interface AIScanCameraScreenProps {
  scanType: ScanType;
  language: Language;
  onBack: () => void;
  onOfflineCheck: () => void;
  onScanComplete: (photoDataUrl: string, result: AIScanResultData) => void;
}

export function AIScanCameraScreen({
  scanType,
  language,
  onBack,
  onOfflineCheck,
  onScanComplete,
}: AIScanCameraScreenProps) {
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBase64, setPhotoBase64] = useState('');
  const [photoMimeType, setPhotoMimeType] = useState('image/jpeg');
  const [isScanning, setIsScanning] = useState(false);

  const typeLabel =
    scanType === 'droppings'
      ? te ? 'రెట్ట స్కాన్' : 'Droppings Scan'
      : scanType === 'eye-nose'
        ? te ? 'కన్ను స్కాన్' : 'Eye / Nose Scan'
        : te ? 'కోడి స్కాన్' : 'Chicken Scan';

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 900, 0.72);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMimeType(compressed.mimeType);
    } catch {
      // Ignore
    } finally {
      e.target.value = '';
    }
  };

  const handleStartScan = async () => {
    if (!photoDataUrl || !photoBase64) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      onOfflineCheck();
      return;
    }

    setIsScanning(true);
    const minDelay = new Promise<void>((resolve) => setTimeout(resolve, 3000));
    const apiPromise = fetch('/api/ai-scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scanType, imageBase64: photoBase64, imageMimeType: photoMimeType }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('API unavailable');
        return (await res.json()) as AIScanResultData;
      })
      .catch(() => getDemoScanResult(scanType));

    const [, scanResult] = await Promise.all([minDelay, apiPromise]);
    setIsScanning(false);
    onScanComplete(photoDataUrl, scanResult);
  };

  return (
    <div className="space-y-4">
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
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FFF3E0] px-3 text-xs font-bold text-[#FF7A00]"
        >
          <WifiOff className="h-4 w-4" />
          <span>{te ? 'Offline చెక్' : 'Offline'}</span>
        </button>
      </div>

      <div className="ncare-card space-y-4 p-4">
        <h1 className="text-xl font-bold text-[#14532D]">{typeLabel}</h1>

        <div className="flex items-center gap-2 rounded-2xl bg-[#FFF8E1] px-3.5 py-2.5 text-xs font-bold text-[#14532D]">
          <Sun className="h-4 w-4 shrink-0 text-[#FF7A00]" />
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

        {/* Scanner Frame with Orange Corner Brackets */}
        <div className="relative overflow-hidden rounded-[22px] bg-[#14532D]/95 p-3">
          <div className="relative flex h-[260px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black/20">
            {/* Corner brackets */}
            <div className="pointer-events-none absolute left-3 top-3 h-7 w-7 rounded-tl-lg border-l-4 border-t-4 border-[#FF7A00]" />
            <div className="pointer-events-none absolute right-3 top-3 h-7 w-7 rounded-tr-lg border-r-4 border-t-4 border-[#FF7A00]" />
            <div className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 rounded-bl-lg border-b-4 border-l-4 border-[#FF7A00]" />
            <div className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 rounded-br-lg border-b-4 border-r-4 border-[#FF7A00]" />

            {!photoDataUrl ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center gap-3 text-white"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-lg">
                  <Camera className="h-9 w-9" />
                </div>
                <span className="text-base font-bold">
                  {te ? 'కోడిని ఫ్రేమ్‌లో ఉంచండి' : 'Tap to Open Camera'}
                </span>
              </button>
            ) : (
              <>
                <img src={photoDataUrl} alt="Preview" className="h-full w-full object-contain" />
                {isScanning && (
                  <div className="absolute inset-0 bg-[#14532D]/35">
                    <div className="h-1.5 w-full bg-[#FF7A00] shadow-md animate-scan-line" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="rounded-2xl bg-[#14532D]/95 px-5 py-3 text-center text-white shadow-xl">
                        <ScanSearch className="mx-auto h-8 w-8 text-[#FF7A00]" />
                        <p className="mt-1.5 text-base font-bold">
                          {te ? 'స్కాన్ చేస్తోంది...' : 'Scanning...'}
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
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 border-[#EAE0C8] bg-white text-sm font-bold text-[#14532D]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{te ? 'మళ్ళీ తీయి' : 'Retake'}</span>
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={handleStartScan}
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-sm font-bold text-white shadow-md"
            >
              <ScanSearch className="h-4 w-4" />
              <span>{te ? 'Scan చేయి' : 'Scan Now'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
