import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  LogIn,
  MapPin,
  Power,
  Store,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  formatRegionName,
  formatTime12h,
  getPartnerTypeLabel,
  getWeekDayLabel,
  isPartnerOpenNow,
  WEEK_DAYS,
} from '../../data/partnerLocations';
import type { Language, PartnerRecord, WeekDayKey } from '../../types';
import { subscribeMyPartners, updatePartnerTimingsOrStatus } from '../../utils/partnersSync';

interface MyPartnerProfileScreenProps {
  language: Language;
  cloudUser: User | null;
  onBack: () => void;
  onOpenLogin: () => void;
  onRegisterNew: () => void;
  onEditPartner: (partner: PartnerRecord) => void;
}

export function MyPartnerProfileScreen({
  language,
  cloudUser,
  onBack,
  onOpenLogin,
  onRegisterNew,
  onEditPartner,
}: MyPartnerProfileScreenProps) {
  const te = language === 'te';
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(cloudUser));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingTimingsId, setEditingTimingsId] = useState<string | null>(null);
  const [openTimeDraft, setOpenTimeDraft] = useState('09:00');
  const [closeTimeDraft, setCloseTimeDraft] = useState('20:00');
  const [holidayDraft, setHolidayDraft] = useState<WeekDayKey>('sunday');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!cloudUser) {
      setPartners([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeMyPartners(
      cloudUser.uid,
      (list) => {
        setPartners(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, [cloudUser]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const handleToggleOpenClosed = async (partner: PartnerRecord) => {
    setBusyId(partner.id);
    try {
      const nextClosed = !partner.isManuallyClosed;
      await updatePartnerTimingsOrStatus(partner.id, { isManuallyClosed: nextClosed });
      showToast(
        nextClosed
          ? te ? 'దుకాణం మూసి ఉన్నట్లు చూపబడుతుంది.' : 'Shop marked as Closed.'
          : te ? 'దుకాణం తెరిచి ఉన్నట్లు చూపబడుతుంది.' : 'Shop marked as Open.'
      );
    } catch {
      showToast(te ? 'అప్‌డేట్ కాలేదు. మళ్లీ ప్రయత్నించండి.' : 'Update failed. Try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveTimings = async (partnerId: string) => {
    setBusyId(partnerId);
    try {
      await updatePartnerTimingsOrStatus(partnerId, {
        openingTime: openTimeDraft,
        closingTime: closeTimeDraft,
        weeklyHoliday: holidayDraft,
      });
      setEditingTimingsId(null);
      showToast(te ? 'సమయాలు సేవ్ చేయబడ్డాయి.' : 'Timings updated.');
    } catch {
      showToast(te ? 'సేవ్ కాలేదు. మళ్లీ ప్రయత్నించండి.' : 'Could not save timings.');
    } finally {
      setBusyId(null);
    }
  };

  const getStatusLabel = (status: PartnerRecord['status']) => {
    if (te) {
      switch (status) {
        case 'APPROVED':
          return 'ఆమోదించబడింది';
        case 'REJECTED':
          return 'తిరస్కరించబడింది';
        case 'SUSPENDED':
          return 'నిలిపివేయబడింది';
        default:
          return 'ఆమోదం పెండింగ్';
      }
    }
    switch (status) {
      case 'APPROVED':
        return 'Approved';
      case 'REJECTED':
        return 'Rejected';
      case 'SUSPENDED':
        return 'Suspended';
      default:
        return 'Pending Approval';
    }
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        {cloudUser && (
          <button
            type="button"
            onClick={onRegisterNew}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#F97316] px-3 text-xs font-extrabold text-white shadow-xs"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{te ? 'కొత్త నమోదు' : 'Add New'}</span>
          </button>
        )}
      </div>

      <div>
        <h1 className="text-[22px] font-extrabold leading-tight text-[#0B4D2E]">
          {te ? 'నా భాగస్వామి ప్రొఫైల్' : 'My Partner Profile'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'మీ నమోదు స్థితి మరియు దుకాణం సమయాలను నిర్వహించండి'
            : 'Manage your registration status and shop timings'}
        </p>
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#0B4D2E] px-3.5 py-2.5 text-center text-xs font-extrabold text-white shadow-xs">
          {toast}
        </div>
      )}

      {!cloudUser ? (
        <div className="rounded-[22px] border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
          <Store className="mx-auto h-10 w-10 text-[#0B4D2E]/60" />
          <p className="mt-3 text-sm font-extrabold text-[#0B4D2E]">
            {te
              ? 'మీ భాగస్వామి ప్రొఫైల్ చూడటానికి లాగిన్ అవ్వండి.'
              : 'Login to view your partner profile.'}
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#F97316] px-5 text-sm font-extrabold text-white"
          >
            <LogIn className="h-4 w-4" />
            <span>{te ? 'లాగిన్ అవ్వండి' : 'Login Now'}</span>
          </button>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#F97316]" />
          <span>{te ? 'లోడ్ అవుతోంది...' : 'Loading your profile...'}</span>
        </div>
      ) : partners.length === 0 ? (
        <div className="rounded-[22px] border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
          <Store className="mx-auto h-10 w-10 text-[#F97316]" />
          <p className="mt-3 text-sm font-extrabold text-[#0B4D2E]">
            {te
              ? 'మీరు ఇంకా భాగస్వామిగా నమోదు కాలేదు.'
              : 'You have not registered as a partner yet.'}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'మొదటి 3 నెలలు ఉచితం. ఉచిత ట్రయల్ తర్వాత ప్లాట్‌ఫారమ్ రుసుము వర్తిస్తుంది.'
              : 'First 3 months free. After free trial, platform fee applies.'}
          </p>
          <button
            type="button"
            onClick={onRegisterNew}
            className="mt-4 inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#F97316] px-5 text-sm font-extrabold text-white"
          >
            <UserPlus className="h-4 w-4" />
            <span>{te ? 'భాగస్వామిగా నమోదు చేసుకోండి' : 'Register as Partner'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {partners.map((partner) => {
            const openNow = isPartnerOpenNow(partner);
            const isEditingTimings = editingTimingsId === partner.id;

            return (
              <article
                key={partner.id}
                className="space-y-3 rounded-[22px] border border-[#EAE0C8] bg-white p-4 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={partner.shopPhoto || partner.profilePhoto}
                    alt={partner.shopName}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-[#EAE0C8] object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                          partner.status === 'APPROVED'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : partner.status === 'REJECTED' || partner.status === 'SUSPENDED'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#FFF7ED] text-[#C2410C]'
                        }`}
                      >
                        {partner.status === 'APPROVED' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : partner.status === 'REJECTED' ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        <span>{getStatusLabel(partner.status)}</span>
                      </span>

                      <span className="rounded-full bg-[#0B4D2E]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E]">
                        {getPartnerTypeLabel(partner.partnerType, language)}
                      </span>
                    </div>

                    <h2 className="truncate text-[16px] font-extrabold text-[#0B4D2E]">
                      {partner.shopName}
                    </h2>
                    <p className="text-[11px] font-bold text-[#4B5C50]">
                      {te ? 'దరఖాస్తు సంఖ్య: ' : 'Application ID: '}
                      {partner.applicationId}
                    </p>
                  </div>
                </div>

                {/* Live / Pending / Rejected Status Message */}
                {partner.status === 'APPROVED' && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs font-extrabold text-[#0B4D2E]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                    <span>
                      {te
                        ? `మీ ప్రొఫైల్ ${partner.village}, ${formatRegionName(partner.mandal)} లో ప్రత్యక్షంగా ఉంది.`
                        : `Your profile is live in ${partner.village}, ${formatRegionName(partner.mandal)}`}
                    </span>
                  </div>
                )}

                {partner.status === 'PENDING_APPROVAL' && (
                  <div className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3 text-xs font-bold text-[#9A3412]">
                    {te
                      ? 'అడ్మిన్ ఆమోదం తర్వాత మీ భాగస్వామి ప్రొఫైల్ చూపబడుతుంది.'
                      : 'Your partner profile will show after admin approval.'}
                  </div>
                )}

                {partner.status === 'REJECTED' && (
                  <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C]">
                    {te ? 'తిరస్కరణ కారణం: ' : 'Rejection Reason: '}
                    {partner.rejectionReason || (te ? 'వివరాలు సరిచూసుకుని మళ్లీ పంపండి.' : 'Please review and resubmit.')}
                  </div>
                )}

                {/* Open / Closed Toggle (Approved) */}
                {partner.status === 'APPROVED' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] px-3 py-2.5">
                    <div>
                      <p className="text-xs font-extrabold text-[#0B4D2E]">
                        {te ? 'ప్రస్తుత స్థితి' : 'Current Status'}
                      </p>
                      <p
                        className={`text-[11px] font-bold ${
                          openNow ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {partner.isManuallyClosed
                          ? te ? 'మాన్యువల్‌గా మూసి ఉంది' : 'Manually Marked Closed'
                          : openNow
                            ? te ? 'ఇప్పుడు తెరిచి ఉంది' : 'Open Now'
                            : te ? 'సమయాల ప్రకారం మూసి ఉంది' : 'Closed (Outside Timings)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === partner.id}
                      onClick={() => void handleToggleOpenClosed(partner)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-white ${
                        partner.isManuallyClosed ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>
                        {partner.isManuallyClosed
                          ? te ? 'తెరవండి' : 'Set Open'
                          : te ? 'మూయండి' : 'Set Closed'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Timings Summary / Quick Edit */}
                {isEditingTimings ? (
                  <div className="space-y-2.5 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] p-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold text-[#0B4D2E]">
                          {te ? 'తెరిచే సమయం' : 'Opening Time'}
                        </span>
                        <input
                          type="time"
                          value={openTimeDraft}
                          onChange={(e) => setOpenTimeDraft(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2 text-xs font-bold"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold text-[#0B4D2E]">
                          {te ? 'మూసే సమయం' : 'Closing Time'}
                        </span>
                        <input
                          type="time"
                          value={closeTimeDraft}
                          onChange={(e) => setCloseTimeDraft(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2 text-xs font-bold"
                        />
                      </label>
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-[#0B4D2E]">
                        {te ? 'వారపు సెలవు' : 'Weekly Holiday'}
                      </span>
                      <select
                        value={holidayDraft}
                        onChange={(e) => setHolidayDraft(e.target.value as WeekDayKey)}
                        className="min-h-[40px] w-full rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold"
                      >
                        {WEEK_DAYS.map((d) => (
                          <option key={d} value={d}>
                            {getWeekDayLabel(d, language)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTimingsId(null)}
                        className="min-h-[38px] rounded-xl border border-[#EAE0C8] bg-white text-xs font-extrabold text-[#4B5C50]"
                      >
                        {te ? 'రద్దు' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === partner.id}
                        onClick={() => void handleSaveTimings(partner.id)}
                        className="min-h-[38px] rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
                      >
                        {te ? 'సేవ్ చేయండి' : 'Save Timings'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs font-semibold text-[#4B5C50]">
                    <span>
                      {formatTime12h(partner.openingTime)} - {formatTime12h(partner.closingTime)} ·{' '}
                      {getWeekDayLabel(partner.weeklyHoliday, language)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenTimeDraft(partner.openingTime);
                        setCloseTimeDraft(partner.closingTime);
                        setHolidayDraft(partner.weeklyHoliday);
                        setEditingTimingsId(partner.id);
                      }}
                      className="font-extrabold text-[#F97316]"
                    >
                      {te ? 'సమయాలు మార్చండి' : 'Change Timings'}
                    </button>
                  </div>
                )}

                {/* Primary Edit / Resubmit Button */}
                <button
                  type="button"
                  onClick={() => onEditPartner(partner)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>
                    {partner.status === 'REJECTED'
                      ? te ? 'సవరించి మళ్లీ సమర్పించండి' : 'Edit and Resubmit'
                      : te ? 'ప్రొఫైల్ సవరించండి' : 'Edit Profile'}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
