import { useState } from 'react';
import { Check, Loader2, ShieldCheck, X } from 'lucide-react';
import type { FarmerProfile, Language, SellerVerificationRecord } from '../../types';
import {
  SELLER_BREED_OPTIONS,
  SELLER_STATE_OPTIONS,
  submitSellerVerification,
} from '../../utils/sellerVerificationSync';

interface SellerVerificationModalProps {
  uid: string;
  language: Language;
  farmerProfile?: FarmerProfile;
  existingRecord?: SellerVerificationRecord | null;
  onClose: () => void;
  onSubmitted: () => void;
}

export function SellerVerificationModal({
  uid,
  language,
  farmerProfile,
  existingRecord,
  onClose,
  onSubmitted,
}: SellerVerificationModalProps) {
  const te = language === 'te';

  const [fullName, setFullName] = useState(
    existingRecord?.fullName || farmerProfile?.name || ''
  );
  const [mobile, setMobile] = useState(
    existingRecord?.mobile || farmerProfile?.mobile || ''
  );
  const [whatsapp, setWhatsapp] = useState(
    existingRecord?.whatsapp || farmerProfile?.mobile || ''
  );
  const [village, setVillage] = useState(
    existingRecord?.village || farmerProfile?.village || ''
  );
  const [mandal, setMandal] = useState(existingRecord?.mandal || '');
  const [district, setDistrict] = useState(existingRecord?.district || '');
  const [stateName, setStateName] = useState(existingRecord?.state || 'Telangana');
  const [farmName, setFarmName] = useState(
    existingRecord?.farmName || ''
  );
  const [experienceYears, setExperienceYears] = useState(
    existingRecord ? String(existingRecord.yearsOfExperience) : ''
  );
  const [mainBreeds, setMainBreeds] = useState<string[]>(
    existingRecord?.mainBreeds || []
  );
  const [confirmed, setConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleBreed = (key: string) => {
    setMainBreeds((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim();
    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanWhatsapp = whatsapp.replace(/\D/g, '');
    const cleanVillage = village.trim();
    const cleanMandal = mandal.trim();
    const cleanDistrict = district.trim();
    const cleanState = stateName.trim();
    const expNum = Number(experienceYears);

    if (cleanName.length < 2) {
      setErrorMsg(
        te ? 'దయచేసి పూర్తి పేరు నమోదు చేయండి.' : 'Please enter your full name.'
      );
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg(
        te
          ? 'సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanWhatsapp)) {
      setErrorMsg(
        te
          ? 'సరైన 10 అంకెల వాట్సాప్ నంబర్ నమోదు చేయండి.'
          : 'Please enter a valid 10-digit WhatsApp number.'
      );
      return;
    }
    if (
      cleanVillage.length < 2 ||
      cleanMandal.length < 2 ||
      cleanDistrict.length < 2 ||
      cleanState.length < 2
    ) {
      setErrorMsg(
        te
          ? 'గ్రామం, మండలం, జిల్లా, రాష్ట్రం పూర్తిగా నమోదు చేయండి.'
          : 'Please fill in village, mandal, district, and state.'
      );
      return;
    }
    if (experienceYears.trim() === '' || Number.isNaN(expNum) || expNum < 0 || expNum > 80) {
      setErrorMsg(
        te
          ? 'దయచేసి సరైన అనుభవ సంవత్సరాలు నమోదు చేయండి.'
          : 'Please enter valid years of experience.'
      );
      return;
    }
    if (mainBreeds.length === 0) {
      setErrorMsg(
        te
          ? 'కనీసం ఒక ప్రధాన జాతిని ఎంచుకోండి.'
          : 'Please select at least one main breed.'
      );
      return;
    }
    if (!confirmed) {
      setErrorMsg(
        te
          ? 'మీ వివరాలు సరైనవని నిర్ధారించే బాక్స్‌ను టిక్ చేయండి.'
          : 'Please confirm that your details are correct.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitSellerVerification(uid, {
        fullName: cleanName,
        mobile: cleanMobile,
        whatsapp: cleanWhatsapp,
        village: cleanVillage,
        mandal: cleanMandal,
        district: cleanDistrict,
        state: cleanState,
        farmName: farmName.trim() || undefined,
        yearsOfExperience: Math.round(expNum),
        mainBreeds,
        confirmedDetails: true,
      });
      onSubmitted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'PENDING_EXISTS') {
        setErrorMsg(
          te
            ? 'మీ ధృవీకరణ ఇప్పటికే పరిశీలనలో ఉంది.'
            : 'Your verification is already under review.'
        );
      } else if (msg === 'ALREADY_VERIFIED') {
        setErrorMsg(
          te
            ? 'మీరు ఇప్పటికే ధృవీకరించిన విక్రేత.'
            : 'You are already a Verified Seller.'
        );
      } else {
        setErrorMsg(
          te
            ? 'సమర్పించడం విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.'
            : 'Failed to submit application. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-[#FFFDF0] p-4 shadow-2xl sm:rounded-3xl">
        <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 flex items-center justify-between border-b border-[#EAE0C8] bg-[#FFFDF0] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B4D2E] text-white">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
              {te ? 'విక్రేత ధృవీకరణ దరఖాస్తు' : 'Seller Verification Form'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={te ? 'మూసివేయి' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 pb-4">
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3.5 space-y-2.5 shadow-xs">
            <div>
              <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'పూర్తి పేరు *' : 'Full Name *'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={te ? 'మీ పూర్తి పేరు' : 'Enter full name'}
                className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={te ? '10 అంకెలు' : '10 digits'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వాట్సాప్ నంబర్ *' : 'WhatsApp Number *'}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={te ? '10 అంకెలు' : '10 digits'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'గ్రామం *' : 'Village *'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={te ? 'గ్రామం పేరు' : 'Village'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'మండలం *' : 'Mandal *'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={mandal}
                  onChange={(e) => setMandal(e.target.value)}
                  placeholder={te ? 'మండలం పేరు' : 'Mandal'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'జిల్లా *' : 'District *'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder={te ? 'జిల్లా పేరు' : 'District'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'రాష్ట్రం *' : 'State *'}
                </label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-2.5 text-[13px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                >
                  {SELLER_STATE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {te ? opt.te : opt.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'ఫారమ్ పేరు (ఐచ్ఛికం)' : 'Farm Name (optional)'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder={te ? 'ఫారమ్ పేరు' : 'Farm name'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'అనుభవం (సంవత్సరాలు) *' : 'Years of Experience *'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder={te ? 'ఉదా: 5' : 'e.g. 5'}
                  className="min-h-[42px] w-full rounded-xl border border-[#D7CCB0] bg-[#FFFDF0] px-3 text-[13.5px] font-semibold text-[#1A1F1C] tabular-nums focus:border-[#0B4D2E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11.5px] font-extrabold text-[#0B4D2E]">
                {te ? 'ప్రధాన జాతులు *' : 'Main Breeds *'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SELLER_BREED_OPTIONS.map((breed) => {
                  const selected = mainBreeds.includes(breed.key);
                  return (
                    <button
                      key={breed.key}
                      type="button"
                      onClick={() => toggleBreed(breed.key)}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[11.5px] font-bold transition-colors ${
                        selected
                          ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
                          : 'border-[#D7CCB0] bg-[#FFFDF0] text-[#0B4D2E]'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                      <span>{te ? breed.te : breed.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4.5 w-4.5 shrink-0 rounded accent-[#0B4D2E]"
              />
              <span className="text-[12.5px] font-bold leading-snug text-[#0B4D2E]">
                {te
                  ? 'నేను ఇచ్చిన వివరాలు సరైనవని నిర్ధారిస్తున్నాను.'
                  : 'I confirm my details are correct.'}
              </span>
            </label>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] font-bold text-[#991B1B]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-4 text-[14.5px] font-extrabold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4.5 w-4.5 animate-spin" />}
            <span>
              {te ? 'ధృవీకరణ కోసం సమర్పించండి' : 'Submit for Verification'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
