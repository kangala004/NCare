import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  IndianRupee,
  MessageCircle,
  PhoneCall,
  Send,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import type { Batch, ConsultationCase, ConsultationMessage, Language } from '../../types';
import { formatShortDate, getTodayISO } from '../../utils/storage';
import { saveConsultationMessage, subscribeConsultationMessages } from '../../utils/userStoreSync';

interface VetOption {
  id: string;
  name: string;
  specialtyTe: string;
  specialtyEn: string;
  area: string;
  feeRs: number;
  responseTe: string;
  responseEn: string;
  phone?: string;
}

const REGISTERED_VETS: VetOption[] = [
  {
    id: 'vet-poultry-general',
    name: 'Poultry Health Desk (Telangana)',
    specialtyTe: 'నాటుకోడి సాధారణ వైద్యం & టీకాలు',
    specialtyEn: 'Native Chicken General Care & Vaccines',
    area: 'Online Consultation',
    feeRs: 199,
    responseTe: 'సాధారణంగా 2–4 గంటల్లో స్పందన',
    responseEn: 'Usually replies in 2–4 hours',
  },
  {
    id: 'vet-poultry-urgent',
    name: 'Emergency Poultry Specialist',
    specialtyTe: 'అత్యవసర వ్యాధులు & మరణాల నియంత్రణ',
    specialtyEn: 'Urgent Outbreak & Mortality Triage',
    area: 'Priority Online Review',
    feeRs: 299,
    responseTe: 'సాధారణంగా 30–60 నిమిషాల్లో స్పందన',
    responseEn: 'Priority reply in 30–60 mins',
  },
  {
    id: 'vet-hatchery-care',
    name: 'Chicks & Hatching Advisor',
    specialtyTe: 'కోడిపిల్లల పెంపకం, దాణా & ఇన్క్యుబేషన్',
    specialtyEn: 'Brooding, Nutrition & Hatching Care',
    area: 'Online Consultation',
    feeRs: 149,
    responseTe: 'సాధారణంగా 4 గంటల్లో స్పందన',
    responseEn: 'Usually replies in 4 hours',
  },
];

async function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

interface AskDoctorPanelProps {
  language: Language;
  batches: Batch[];
  consultations: ConsultationCase[];
  nearbyVets?: Array<{ id: string; name: string; address: string; phone?: string; distanceKm: number }>;
  currentUid?: string;
  farmerName?: string;
  onRequireLogin?: () => void;
  onCreateConsultation: (record: ConsultationCase, initialMessage: ConsultationMessage) => void;
  onDeleteConsultation: (id: string) => void;
}

export function AskDoctorPanel({
  language,
  batches,
  consultations,
  nearbyVets = [],
  currentUid,
  farmerName = 'Farmer',
  onRequireLogin,
  onCreateConsultation,
  onDeleteConsultation,
}: AskDoctorPanelProps) {
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [selectedVetId, setSelectedVetId] = useState<string>(REGISTERED_VETS[0].id);
  const [batchId, setBatchId] = useState<string>(batches[0]?.id || '');
  const [symptoms, setSymptoms] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessage[]>([]);
  const [draftMsg, setDraftMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const allVetOptions: VetOption[] = [
    ...REGISTERED_VETS,
    ...nearbyVets.slice(0, 5).map((v) => ({
      id: `map-${v.id}`,
      name: v.name,
      specialtyTe: `దగ్గరి వెట్ (${v.distanceKm.toFixed(1)} km)`,
      specialtyEn: `Nearby Vet (${v.distanceKm.toFixed(1)} km)`,
      area: v.address || 'Nearby clinic',
      feeRs: 250,
      responseTe: 'క్లినిక్ సమయం ప్రకారం స్పందన',
      responseEn: 'Clinic hours response',
      phone: v.phone,
    })),
  ];

  const selectedVet =
    allVetOptions.find((v) => v.id === selectedVetId) || REGISTERED_VETS[0];

  const activeCase = consultations.find((c) => c.id === activeCaseId) || null;

  useEffect(() => {
    if (!activeCase || !currentUid) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConsultationMessages(currentUid, activeCase.id, (items) => {
      setMessages(items);
    });
    return unsub;
  }, [activeCase, currentUid]);

  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = Math.max(0, 2 - photos.length);
    const loaded: string[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        loaded.push(await compressPhoto(file));
      } catch {
        // skip invalid image
      }
    }
    if (loaded.length > 0) {
      setPhotos((prev) => [...prev, ...loaded].slice(0, 2));
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handlePreviewFee = () => {
    if (!currentUid) {
      onRequireLogin?.();
      return;
    }
    if (symptoms.trim().length < 5) {
      setFormErr(
        te ? 'దయచేసి లక్షణాలను క్లుప్తంగా రాయండి.' : 'Please describe the symptoms briefly.'
      );
      return;
    }
    setFormErr('');
    setShowConfirm(true);
  };

  const handleConfirmBook = () => {
    const chosenBatch = batches.find((b) => b.id === batchId);
    const today = getTodayISO();
    const consultId = `cons-${Date.now()}`;
    const caseRecord: ConsultationCase = {
      id: consultId,
      vetId: selectedVet.id,
      vetName: selectedVet.name,
      vetSpecialty: te ? selectedVet.specialtyTe : selectedVet.specialtyEn,
      vetPhone: selectedVet.phone,
      feeRs: selectedVet.feeRs,
      batchId: chosenBatch?.id,
      batchName: chosenBatch?.name,
      symptoms: symptoms.trim().slice(0, 600),
      photos: photos.slice(0, 2),
      status: 'booked',
      createdAt: today,
      updatedAtDate: today,
    };
    const firstMsg: ConsultationMessage = {
      id: `msg-${Date.now()}`,
      senderRole: 'farmer',
      senderName: farmerName,
      text: [
        chosenBatch ? `${te ? 'బ్యాచ్' : 'Batch'}: ${chosenBatch.name}` : '',
        `${te ? 'లక్షణాలు' : 'Symptoms'}: ${symptoms.trim()}`,
      ]
        .filter(Boolean)
        .join('\n'),
      createdAtDate: today,
      createdAtMs: Date.now(),
    };
    onCreateConsultation(caseRecord, firstMsg);
    setSymptoms('');
    setPhotos([]);
    setShowConfirm(false);
    setActiveCaseId(consultId);
  };

  const handleSendFollowUp = async () => {
    const text = draftMsg.trim();
    if (!text || !activeCase || !currentUid || sendingMsg) return;
    setSendingMsg(true);
    try {
      await saveConsultationMessage(currentUid, activeCase.id, {
        id: `msg-${Date.now()}`,
        senderRole: 'farmer',
        senderName: farmerName,
        text,
        createdAtDate: getTodayISO(),
        createdAtMs: Date.now(),
      });
      setDraftMsg('');
    } finally {
      setSendingMsg(false);
    }
  };

  if (activeCase) {
    const shareText = encodeURIComponent(
      `${te ? 'KodiMitra డాక్టర్ కేసు' : 'KodiMitra Vet Case'}\n• ${te ? 'వెట్' : 'Vet'}: ${activeCase.vetName}\n• ${te ? 'ఫీజు' : 'Fee'}: ₹${activeCase.feeRs}\n${activeCase.batchName ? `• Batch: ${activeCase.batchName}\n` : ''}• ${te ? 'లక్షణాలు' : 'Symptoms'}: ${activeCase.symptoms}`
    );
    const digits = (activeCase.vetPhone || '').replace(/\D/g, '').slice(-10);
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setActiveCaseId(null)}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-extrabold text-[#14532D]"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{te ? 'అన్ని కేసులు' : 'All Cases'}</span>
        </button>

        <section className="ncare-card space-y-2 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-extrabold text-[#14532D]">{activeCase.vetName}</h3>
              <p className="text-[11px] font-semibold text-[#4B5C50]">{activeCase.vetSpecialty}</p>
            </div>
            <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#14532D]">
              ₹{activeCase.feeRs}
            </span>
          </div>
          {activeCase.photos.length > 0 && (
            <div className="flex gap-2">
              {activeCase.photos.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`Case photo ${i + 1}`}
                  className="h-16 w-16 rounded-xl border border-[#EAE0C8] object-cover"
                />
              ))}
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <a
              href={digits.length === 10 ? `https://wa.me/91${digits}?text=${shareText}` : `https://wa.me/?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] text-[11px] font-extrabold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{te ? 'WhatsApp లో పంపండి' : 'Share on WhatsApp'}</span>
            </a>
            <a
              href="tel:1962"
              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#14532D] px-3 text-[11px] font-extrabold text-white"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>1962</span>
            </a>
          </div>
        </section>

        {/* Chat History */}
        <section className="ncare-card space-y-2.5 p-3.5">
          <h4 className="text-xs font-extrabold text-[#14532D]">
            {te ? 'చాట్ చరిత్ర' : 'Consultation Chat History'}
          </h4>
          <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="text-xs font-semibold text-[#6B7280]">
                {te ? 'మీ కేసు వివరాలు ఇక్కడ సేవ్ అవుతాయి.' : 'Your case messages appear here.'}
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3 py-2 text-xs ${
                    m.senderRole === 'farmer'
                      ? 'ml-6 bg-[#DCFCE7] text-[#14532D]'
                      : 'mr-6 border border-[#EAE0C8] bg-[#FFFDF7] text-[#1A1F1C]'
                  }`}
                >
                  <p className="text-[10px] font-extrabold opacity-75">
                    {m.senderName} · {formatShortDate(m.createdAtDate, language)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap font-semibold">{m.text}</p>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-[#F0E8D4] pt-2.5">
            <input
              type="text"
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder={te ? 'తదుపరి సందేశం రాయండి...' : 'Write a follow-up message...'}
              className="min-h-[40px] flex-1 rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-semibold"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSendFollowUp();
                }
              }}
            />
            <button
              type="button"
              disabled={!draftMsg.trim() || sendingMsg}
              onClick={() => void handleSendFollowUp()}
              aria-label="Send"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Registered Vets & Consultation Fee List */}
      <section className="space-y-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-extrabold text-[#14532D]">
          <Stethoscope className="h-4.5 w-4.5 text-[#16A34A]" />
          <span>{te ? 'డాక్టర్‌ను ఎంచుకోండి' : 'Choose a Doctor'}</span>
        </h2>

        <div className="space-y-2">
          {allVetOptions.map((vet) => {
            const active = vet.id === selectedVetId;
            return (
              <button
                key={vet.id}
                type="button"
                onClick={() => {
                  setSelectedVetId(vet.id);
                  setShowConfirm(false);
                }}
                className={`ncare-card flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors ${
                  active ? 'border-2 border-[#14532D] bg-[#F0FDF4]' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold text-[#14532D]">{vet.name}</p>
                  <p className="text-[11px] font-semibold text-[#4B5C50]">
                    {te ? vet.specialtyTe : vet.specialtyEn}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold text-[#6B7280]">
                    {te ? vet.responseTe : vet.responseEn}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-[#FFF8E1] px-2.5 py-1.5 text-center">
                  <p className="inline-flex items-center text-[13px] font-extrabold text-[#F97316] tabular-nums">
                    <IndianRupee className="h-3 w-3" />
                    {vet.feeRs}
                  </p>
                  <p className="text-[9px] font-bold text-[#4B5C50]">
                    {te ? 'ఫీజు' : 'Fee'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Send a Case Form */}
      <section className="ncare-card space-y-3 p-4">
        <h3 className="text-[14.5px] font-extrabold text-[#14532D]">
          {te ? 'కేసు పంపండి (ఫోటో + లక్షణాలు)' : 'Send a Case (Photos + Symptoms)'}
        </h3>

        {batches.length > 0 && (
          <div>
            <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
              {te ? 'బ్యాచ్ ఎంచుకోండి' : 'Select Batch'}
            </label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-xs font-bold text-[#14532D]"
            >
              <option value="">{te ? 'బ్యాచ్ లేదు / సాధారణ ప్రశ్న' : 'No specific batch'}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.aliveCount} {te ? 'కోళ్లు' : 'birds'})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold text-[#4B5C50]">
            {te ? 'లక్షణాలు & సమస్య వివరాలు' : 'Symptoms & Problem'}
          </label>
          <textarea
            rows={3}
            maxLength={600}
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            placeholder={
              te
                ? 'ఉదా: 2 రోజులుగా మేత తినట్లేదు, ఆకుపచ్చ మలం, కళ్లు వాచి ఉన్నాయి...'
                : 'e.g., Not eating for 2 days, greenish droppings, swollen eye...'
            }
            className="w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF7] p-3 text-xs font-semibold"
          />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold text-[#4B5C50]">
            {te ? 'ఫోటోలు (గరిష్టం 2)' : 'Photos (up to 2)'}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotos}
            className="hidden"
          />
          <div className="flex gap-2">
            {photos.map((src, idx) => (
              <div
                key={idx}
                className="relative h-16 w-16 overflow-hidden rounded-xl border border-[#EAE0C8]"
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {photos.length < 2 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-[#F97316] bg-[#FFF8EB] text-[#F97316]"
              >
                <Camera className="h-4.5 w-4.5" />
                <span className="text-[9.5px] font-extrabold">{te ? 'ఫోటో' : 'Add'}</span>
              </button>
            )}
          </div>
        </div>

        {formErr && (
          <p className="rounded-xl bg-[#FEE2E2] px-3 py-1.5 text-xs font-bold text-[#B91C1C]">
            {formErr}
          </p>
        )}

        {!showConfirm ? (
          <button
            type="button"
            onClick={handlePreviewFee}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-sm font-extrabold text-white shadow-xs"
          >
            <IndianRupee className="h-4 w-4" />
            <span>
              {te
                ? `ఫీజు చూసి బుక్ చేయండి (₹${selectedVet.feeRs})`
                : `Review Fee & Book (₹${selectedVet.feeRs})`}
            </span>
          </button>
        ) : (
          <div className="space-y-2.5 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3">
            <p className="text-xs font-extrabold text-[#14532D]">
              {te ? 'బుకింగ్ నిర్ధారణ (ఫీజు వివరాలు)' : 'Confirm Consultation Fee'}
            </p>
            <div className="space-y-1 text-xs font-semibold text-[#1A1F1C]">
              <p>
                {te ? 'డాక్టర్:' : 'Doctor:'} <strong>{selectedVet.name}</strong>
              </p>
              <p>
                {te ? 'కన్సల్టేషన్ ఫీజు:' : 'Consultation Fee:'}{' '}
                <strong className="text-[#F97316]">₹{selectedVet.feeRs}</strong>
              </p>
              <p className="text-[10.5px] text-[#4B5C50]">
                {te ? selectedVet.responseTe : selectedVet.responseEn}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmBook}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-xs font-extrabold text-white"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{te ? 'అవును, బుక్ చేయండి' : 'Confirm Booking'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Consultation History */}
      <section className="ncare-card p-4">
        <h3 className="text-[14.5px] font-extrabold text-[#14532D]">
          {te ? 'నా డాక్టర్ కన్సల్టేషన్లు' : 'My Consultations'}
        </h3>
        {consultations.length === 0 ? (
          <p className="mt-2 text-xs font-semibold text-[#6B7280]">
            {te ? 'ఇంకా బుక్ చేసిన కేసులు లేవు.' : 'No consultation cases booked yet.'}
          </p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[#F0E8D4]">
            {consultations.map((c) => (
              <li key={c.id} className="flex items-center gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => setActiveCaseId(c.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-xs font-extrabold text-[#14532D]">
                    {c.vetName}
                    {c.batchName ? ` · ${c.batchName}` : ''}
                  </p>
                  <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                    {c.symptoms}
                  </p>
                  <p className="text-[10px] font-bold text-[#F97316] tabular-nums">
                    {formatShortDate(c.createdAt, language)} · ₹{c.feeRs} · {c.status.toUpperCase()}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteConsultation(c.id)}
                  aria-label="Delete case"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7280]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
