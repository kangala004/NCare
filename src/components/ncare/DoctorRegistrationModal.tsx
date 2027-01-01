import { useRef, useState, type FormEvent } from 'react';
import { Camera, Loader2, Stethoscope, X } from 'lucide-react';
import type { Language } from '../../types';
import {
  cleanMobile10,
  compressCaseImage,
  registerVetDoctor,
  updateVetDoctorProfile,
  type ReplyTimeHours,
  type VetDoctorProfile,
} from '../../utils/doctorBookingSync';

interface DoctorRegistrationModalProps {
  language: Language;
  ownerUid: string;
  existingProfile?: VetDoctorProfile | null;
  defaultMobile?: string;
  onClose: () => void;
  onSaved: (doctorId: string) => void;
}

export function DoctorRegistrationModal({
  language,
  ownerUid,
  existingProfile = null,
  defaultMobile = '',
  onClose,
  onSaved,
}: DoctorRegistrationModalProps) {
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(existingProfile?.name || '');
  const [photo, setPhoto] = useState(existingProfile?.photo || '');
  const [qualification, setQualification] = useState(existingProfile?.qualification || '');
  const [regNumber, setRegNumber] = useState(existingProfile?.regNumber || '');
  const [experienceYears, setExperienceYears] = useState(
    existingProfile ? String(existingProfile.experienceYears) : ''
  );
  const [languages, setLanguages] = useState(
    existingProfile?.languages || (te ? 'తెలుగు' : 'Telugu, English')
  );
  const [clinicName, setClinicName] = useState(existingProfile?.clinicName || '');
  const [village, setVillage] = useState(existingProfile?.village || '');
  const [mandal, setMandal] = useState(existingProfile?.mandal || '');
  const [district, setDistrict] = useState(existingProfile?.district || '');
  const [mobile, setMobile] = useState(
    existingProfile?.mobile || cleanMobile10(defaultMobile)
  );
  const [whatsapp, setWhatsapp] = useState(
    existingProfile?.whatsapp || cleanMobile10(defaultMobile)
  );
  const [feeRs, setFeeRs] = useState(existingProfile ? String(existingProfile.feeRs) : '');
  const [replyTimeHours, setReplyTimeHours] = useState<ReplyTimeHours>(
    existingProfile?.replyTimeHours || 4
  );
  const [isOnline, setIsOnline] = useState<boolean>(existingProfile?.isOnline ?? true);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(Boolean(existingProfile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressCaseImage(file, 360, 0.65);
      setPhoto(dataUrl);
    } catch {
      setError(te ? 'ఫోటో చదవలేకపోయాము.' : 'Could not load photo.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanMob = cleanMobile10(mobile);
    const cleanWa = cleanMobile10(whatsapp || mobile);
    const parsedFee = Math.round(Number(feeRs));
    const parsedExp = Math.round(Number(experienceYears));

    if (name.trim().length < 2) {
      setError(te ? 'డాక్టర్ పేరు నమోదు చేయండి.' : 'Enter doctor name.');
      return;
    }
    if (qualification.trim().length < 2) {
      setError(te ? 'విద్యార్హత నమోదు చేయండి.' : 'Enter qualification.');
      return;
    }
    if (regNumber.trim().length < 2) {
      setError(te ? 'రిజిస్ట్రేషన్ నంబర్ నమోదు చేయండి.' : 'Enter registration number.');
      return;
    }
    if (!Number.isFinite(parsedExp) || parsedExp < 0 || parsedExp > 70) {
      setError(te ? 'సరైన అనుభవ సంవత్సరాలు నమోదు చేయండి.' : 'Enter valid years of experience.');
      return;
    }
    if (languages.trim().length < 2) {
      setError(te ? 'భాషలు నమోదు చేయండి.' : 'Enter languages spoken.');
      return;
    }
    if (clinicName.trim().length < 2) {
      setError(te ? 'క్లినిక్ పేరు నమోదు చేయండి.' : 'Enter clinic name.');
      return;
    }
    if (village.trim().length < 2 || mandal.trim().length < 2 || district.trim().length < 2) {
      setError(
        te ? 'గ్రామం, మండలం మరియు జిల్లా వివరాలు నమోదు చేయండి.' : 'Enter village, mandal, and district.'
      );
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      setError(te ? 'సరైన 10 అంకెల మొబైల్ నంబర్ ఇవ్వండి.' : 'Enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanWa)) {
      setError(te ? 'సరైన 10 అంకెల వాట్సాప్ నంబర్ ఇవ్వండి.' : 'Enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (!Number.isFinite(parsedFee) || parsedFee < 1 || parsedFee > 50000) {
      setError(te ? 'సరైన సంప్రదింపు ఫీజు నమోదు చేయండి.' : 'Enter a valid consultation fee.');
      return;
    }
    if (!termsAccepted) {
      setError(
        te
          ? '10% కమిషన్ నిబంధనలను అంగీకరించి టిక్ చేయండి.'
          : 'Please accept the Terms & Conditions including the 10% commission.'
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        photo,
        qualification: qualification.trim(),
        regNumber: regNumber.trim(),
        experienceYears: parsedExp,
        languages: languages.trim(),
        clinicName: clinicName.trim(),
        village: village.trim(),
        mandal: mandal.trim(),
        district: district.trim(),
        mobile: cleanMob,
        whatsapp: cleanWa,
        feeRs: parsedFee,
        replyTimeHours,
        isOnline,
      };
      if (existingProfile) {
        await updateVetDoctorProfile(existingProfile.id, existingProfile.status, payload);
        onSaved(existingProfile.id);
      } else {
        const newId = await registerVetDoctor(ownerUid, payload);
        onSaved(newId);
      }
    } catch {
      setError(
        te
          ? 'నమోదు సేవ్ చేయడంలో లోపం జరిగింది. మళ్లీ ప్రయత్నించండి.'
          : 'Could not save registration. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-2 sm:items-center sm:p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-[#FFFDF0] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#EAE0C8] pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B4D2E] text-white">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-[16px] font-extrabold text-[#0B4D2E]">
                {existingProfile
                  ? te
                    ? 'డాక్టర్ ప్రొఫైల్ సవరించండి'
                    : 'Edit Doctor Profile'
                  : te
                    ? 'పశువైద్యుల నమోదు'
                    : 'Doctor Registration'}
              </h2>
              <p className="text-[10.5px] font-semibold text-[#4B5C50]">
                {te
                  ? 'అడ్మిన్ ఆమోదం తర్వాతే జాబితాలో కనిపిస్తారు.'
                  : 'Shown in list only after Admin approval.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={te ? 'మూసివేయి' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
          {/* Doctor Photo */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE0C8] bg-white p-3">
            {photo ? (
              <img
                src={photo}
                alt={te ? 'డాక్టర్ ఫోటో' : 'Doctor photo'}
                className="h-14 w-14 shrink-0 rounded-xl border border-[#EAE0C8] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#FFFDF0] text-[#0B4D2E] border border-dashed border-[#0B4D2E]/30">
                <Camera className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#0B4D2E]">
                {te ? 'డాక్టర్ ఫోటో' : 'Doctor Photo'}
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoPick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1 rounded-lg bg-[#0B4D2E] px-3 py-1.5 text-[11px] font-extrabold text-white"
              >
                {photo
                  ? te
                    ? 'ఫోటో మార్చండి'
                    : 'Change Photo'
                  : te
                    ? 'ఫోటో జోడించండి'
                    : 'Upload Photo'}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={te ? 'డాక్టర్ పేరు *' : 'Doctor Name *'}
            className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder={te ? 'విద్యార్హత *' : 'Qualification *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
            <input
              type="text"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              placeholder={te ? 'రిజిస్ట్రేషన్ నంబర్ *' : 'Registration Number *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              max="70"
              inputMode="numeric"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              placeholder={te ? 'అనుభవం (సంవత్సరాలు) *' : 'Experience (Years) *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
            <input
              type="text"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder={te ? 'భాషలు *' : 'Languages *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
          </div>

          <input
            type="text"
            value={clinicName}
            onChange={(e) => setClinicName(e.target.value)}
            placeholder={te ? 'క్లినిక్ పేరు *' : 'Clinic Name *'}
            className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
          />

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={te ? 'గ్రామం *' : 'Village *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
            />
            <input
              type="text"
              value={mandal}
              onChange={(e) => setMandal(e.target.value)}
              placeholder={te ? 'మండలం *' : 'Mandal *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
            />
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder={te ? 'జిల్లా *' : 'District *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
              placeholder={te ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ''))}
              placeholder={te ? 'వాట్సాప్ నంబర్ *' : 'WhatsApp Number *'}
              className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#0B4D2E]">
                {te ? 'సంప్రదింపు ఫీజు (₹) *' : 'Consultation Fee (₹) *'}
              </span>
              <input
                type="number"
                min="1"
                max="50000"
                inputMode="numeric"
                value={feeRs}
                onChange={(e) => setFeeRs(e.target.value)}
                placeholder={te ? 'ఉదా: 250' : 'e.g. 250'}
                className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-3 text-xs font-bold text-[#0B4D2E]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[#0B4D2E]">
                {te ? 'సమాధానం సమయం *' : 'Reply Time *'}
              </span>
              <select
                value={replyTimeHours}
                onChange={(e) => setReplyTimeHours(Number(e.target.value) as ReplyTimeHours)}
                className="min-h-[42px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold text-[#0B4D2E]"
              >
                <option value={2}>{te ? '2 గంటల్లోపు' : '2 hours'}</option>
                <option value={4}>{te ? '4 గంటల్లోపు' : '4 hours'}</option>
                <option value={6}>{te ? '6 గంటల్లోపు' : '6 hours'}</option>
              </select>
            </label>
          </div>

          {/* Initial Online/Offline toggle */}
          <div className="flex items-center justify-between rounded-xl border border-[#EAE0C8] bg-white px-3 py-2.5">
            <span className="text-xs font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రస్తుత లభ్యత' : 'Availability Status'}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setIsOnline(true)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold ${
                  isOnline ? 'bg-[#0B4D2E] text-white' : 'bg-[#FFFDF0] text-[#4B5C50]'
                }`}
              >
                {te ? 'ఆన్‌లైన్' : 'Online'}
              </button>
              <button
                type="button"
                onClick={() => setIsOnline(false)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold ${
                  !isOnline ? 'bg-[#6B7280] text-white' : 'bg-[#FFFDF0] text-[#4B5C50]'
                }`}
              >
                {te ? 'ఆఫ్‌లైన్' : 'Offline'}
              </button>
            </div>
          </div>

          {/* Terms & Conditions (10% Commission) */}
          <div className="space-y-2 rounded-xl border border-[#FACC15] bg-[#FFFBEB] p-3">
            <p className="text-[11.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'నిబంధనలు & షరతులు (10% కమిషన్)' : 'Terms & Conditions (10% Commission)'}
            </p>
            <p className="text-[11px] font-semibold leading-relaxed text-[#4B5C50]">
              {te
                ? 'యాప్ ద్వారా జరిగే ప్రతి కన్ఫర్మ్ డాక్టర్ బుకింగ్ ఫీజుపై 10% ప్లాట్‌ఫామ్ కమిషన్ వర్తిస్తుంది (మిగిలిన 90% మీకు అందుతుంది). ఉదా: ₹250 ఫీజుకు ₹25 కమిషన్, ₹225 మీ ఆదాయం.'
                : 'A 10% platform commission applies to every confirmed doctor booking fee through the app (you receive 90%). Example: For a ₹250 fee, platform commission is ₹25 and your earnings are ₹225.'}
            </p>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#EAE0C8] bg-white p-2">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (e.target.checked) setError('');
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0B4D2E]"
              />
              <span className="text-[11px] font-bold leading-snug text-[#0B4D2E]">
                {te
                  ? '10% ప్లాట్‌ఫామ్ కమిషన్‌తో సహా అన్ని నిబంధనలు & షరతులను చదివి అంగీకరిస్తున్నాను.'
                  : 'I have read and agree to the Terms and Conditions, including the 10% platform commission.'}
              </span>
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[11px] font-bold text-[#B91C1C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white shadow-xs disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {existingProfile
                ? te
                  ? 'మార్పులు సేవ్ చేయండి'
                  : 'Save Changes'
                : te
                  ? 'నమోదు సమర్పించండి'
                  : 'Submit Registration'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
