import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  PhoneCall,
  Send,
  Trash2,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/poultryData';
import { UI_COPY } from '../data/translations';
import type { Language, VetRequest } from '../types';
import { compressImageToDataUrl, formatShortDate } from '../utils/storage';
import { VoiceInputButton } from './VoiceInputButton';

interface AskDoctorScreenProps {
  language: Language;
  requests: VetRequest[];
  onAddRequest: (req: VetRequest) => void;
  onDeleteRequest: (id: string) => void;
}

export function AskDoctorScreen({
  language,
  requests,
  onAddRequest,
  onDeleteRequest,
}: AskDoctorScreenProps) {
  const copy = UI_COPY[language].askVet;
  const symptomCopy = UI_COPY[language].symptoms;
  const globalCopy = UI_COPY[language];
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [imgError, setImgError] = useState(false);
  const [farmerName, setFarmerName] = useState('');
  const [village, setVillage] = useState('');
  const [phone, setPhone] = useState('');
  const [affectedCount, setAffectedCount] = useState('1');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [feedback, setFeedback] = useState('');

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.65);
      setPhotoDataUrl(compressed.dataUrl);
    } catch {
      // Ignore invalid image read
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim() && !photoDataUrl) return;

    const req: VetRequest = {
      id: `${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      farmerName: farmerName.trim() || (language === 'te' ? 'రైతు' : 'Farmer'),
      village: village.trim(),
      phone: phone.trim(),
      affectedCount: Math.max(1, Number(affectedCount) || 1),
      description: description.trim(),
      photoDataUrl: photoDataUrl || undefined,
      status: 'pending',
    };

    onAddRequest(req);
    setDescription('');
    setPhotoDataUrl('');
    setAffectedCount('1');
    setFeedback(copy.savedSuccess);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-3xl border border-[#E2E7DF] bg-white lg:grid lg:grid-cols-12 lg:items-stretch">
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9EFEA] lg:col-span-5 lg:aspect-auto lg:min-h-[200px]">
          {!imgError ? (
            <img
              src={ASSETS.healthyRooster}
              alt={language === 'te' ? 'ఆరోగ్యకరమైన నాటు కోడి పుంజు' : 'Healthy Indian country rooster'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#E6F2EC] text-[#1F6B43]">
              <UserRoundCheck className="h-14 w-14" />
            </div>
          )}
        </div>
        <div className="flex flex-col justify-center p-5 sm:p-6 lg:col-span-7">
          <h1 className="text-2xl font-bold text-[#1A2B20] sm:text-3xl">{copy.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4E6254] sm:text-base">
            {copy.subtitle}
          </p>
        </div>
      </section>

      {/* Emergency Toll Free Box */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1F6B43]/30 bg-[#E6F2EC] p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-[#175333]">{copy.helplineCardTitle}</h2>
          <p className="mt-0.5 text-sm text-[#1A2B20]">{copy.helplineCardDesc}</p>
        </div>
        <a
          href="tel:1962"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1F6B43] px-5 py-2.5 text-base font-bold text-white hover:bg-[#175333] whitespace-nowrap shrink-0 tabular-nums"
        >
          <PhoneCall className="h-5 w-5" />
          <span>1962</span>
        </a>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6 lg:col-span-6"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="vet-name" className="block text-sm font-bold text-[#1A2B20]">
                {copy.nameLabel}
              </label>
              <input
                id="vet-name"
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={copy.namePlaceholder}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base text-[#1A2B20] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vet-village" className="block text-sm font-bold text-[#1A2B20]">
                {copy.villageLabel}
              </label>
              <input
                id="vet-village"
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder={copy.villagePlaceholder}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base text-[#1A2B20] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vet-phone" className="block text-sm font-bold text-[#1A2B20]">
                {copy.phoneLabel}
              </label>
              <input
                id="vet-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={copy.phonePlaceholder}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vet-count" className="block text-sm font-bold text-[#1A2B20]">
                {copy.countLabel}
              </label>
              <input
                id="vet-count"
                type="number"
                min={1}
                value={affectedCount}
                onChange={(e) => setAffectedCount(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DDD1] bg-[#FAFBF9] px-3.5 text-base font-bold text-[#1A2B20] tabular-nums focus:border-[#1F6B43] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="vet-desc" className="text-sm font-bold text-[#1A2B20]">
                {copy.descLabel}
              </label>
              <VoiceInputButton
                language={language}
                label={symptomCopy.speakBtn}
                listeningLabel={symptomCopy.listeningBtn}
                unsupportedLabel={symptomCopy.voiceUnsupported}
                onTranscript={(text) =>
                  setDescription((prev) => (prev ? `${prev} ${text}` : text))
                }
              />
            </div>
            <textarea
              id="vet-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.descPlaceholder}
              required={!photoDataUrl}
              className="w-full rounded-2xl border border-[#D4DDD1] bg-[#FAFBF9] p-3.5 text-base text-[#1A2B20] placeholder:text-[#6B7F71] focus:border-[#1F6B43] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold text-[#1A2B20]">{copy.photoLabel}</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhoto}
              className="hidden"
            />
            {!photoDataUrl ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#1F6B43]/50 bg-[#F4F8F5] text-sm font-bold text-[#1F6B43] hover:bg-[#E6F2EC]"
              >
                <Camera className="h-5 w-5" />
                <span>{symptomCopy.addPhoto}</span>
              </button>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border border-[#E2E7DF]">
                <img
                  src={photoDataUrl}
                  alt={language === 'te' ? 'అప్‌లోడ్ చేసిన ఫోటో' : 'Attached vet request photo'}
                  className="max-h-52 w-full object-contain bg-[#F7F8F5]"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  className="absolute right-2 top-2 inline-flex h-9 items-center gap-1 rounded-lg bg-black/75 px-2.5 text-xs font-semibold text-white"
                >
                  <X className="h-4 w-4" />
                  <span>{symptomCopy.removePhoto}</span>
                </button>
              </div>
            )}
          </div>

          {feedback && (
            <div className="flex items-start gap-2 rounded-xl border border-[#1F6B43]/30 bg-[#E6F2EC] p-3 text-sm font-semibold text-[#175333]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1F6B43] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#175333]"
          >
            <Send className="h-5 w-5" />
            <span>{copy.submitBtn}</span>
          </button>

          <p className="text-center text-xs font-semibold text-[#4E6254]">
            {globalCopy.disclaimerShort}
          </p>
        </form>

        {/* Submitted Requests List */}
        <section className="rounded-3xl border border-[#E2E7DF] bg-white p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-[#1A2B20]">{copy.listTitle}</h2>

          {requests.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-dashed border-[#D4DDD1] bg-[#FAFBF9] p-8 text-center text-sm text-[#4E6254]">
              {copy.emptyList}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EEF2EC]">
              {requests.map((req) => (
                <li key={req.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1A2B20]">
                        {req.farmerName}
                        {req.village ? ` · ${req.village}` : ''}
                      </p>
                      <p className="text-xs text-[#4E6254] tabular-nums">
                        {formatShortDate(req.createdAt, language)} · {copy.countLabel}:{' '}
                        {req.affectedCount} · {copy.statusPending}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest(req.id)}
                      aria-label={UI_COPY[language].tracker.deleteEntry}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#4E6254] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {req.description && (
                    <p className="text-sm leading-relaxed text-[#2D3E32]">{req.description}</p>
                  )}

                  {req.photoDataUrl && (
                    <img
                      src={req.photoDataUrl}
                      alt={language === 'te' ? 'పంపిన కోడి ఫోటో' : 'Submitted bird photo'}
                      className="max-h-44 rounded-xl border border-[#E2E7DF] object-cover"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
