import { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildPartnerTelUrl,
  buildPartnerWhatsAppUrl,
  formatRegionName,
  getPartnerTypeLabel,
} from '../../data/partnerLocations';
import { auth, googleProvider } from '../../firebase';
import type { Language, PartnerPrivateDocs, PartnerRecord } from '../../types';
import {
  adminSetPartnerApproval,
  fetchPartnerPrivateDocs,
  subscribeAllPartnersForAdmin,
} from '../../utils/partnersSync';

interface AdminPartnersTabProps {
  language: Language;
}

type StatusFilter = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminPartnersTab({ language }: AdminPartnersTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('PENDING_APPROVAL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PartnerRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [privateTarget, setPrivateTarget] = useState<PartnerRecord | null>(null);
  const [privateDocs, setPrivateDocs] = useState<PartnerPrivateDocs | null>(null);
  const [privateLoading, setPrivateLoading] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      setFbUser(u);
    });
    return () => unsub();
  }, []);

  const isFirebaseAdmin =
    Boolean(fbUser) &&
    fbUser?.emailVerified === true &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setPartners([]);
      return;
    }
    setLoading(true);
    const unsub = subscribeAllPartnersForAdmin(
      (list) => {
        setPartners(list);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te
            ? 'భాగస్వామి దరఖాస్తులు లోడ్ చేయడంలో అనుమతి లోపం.'
            : 'Permission denied loading partner applications.'
        );
      }
    );
    return () => unsub();
  }, [isFirebaseAdmin, te]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const handleAdminGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleApprove = async (partner: PartnerRecord) => {
    setBusyId(partner.id);
    try {
      await adminSetPartnerApproval(partner.id, 'APPROVED', '');
      showToast(
        te
          ? `${partner.shopName} ఆమోదించబడింది.`
          : `${partner.shopName} Approved.`
      );
    } catch {
      showToast(te ? 'ఆమోదించలేకపోయాము.' : 'Could not approve partner.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      await adminSetPartnerApproval(rejectTarget.id, 'REJECTED', rejectReason.trim());
      showToast(
        te
          ? `${rejectTarget.shopName} తిరస్కరించబడింది.`
          : `${rejectTarget.shopName} Rejected.`
      );
      setRejectTarget(null);
      setRejectReason('');
    } catch {
      showToast(te ? 'తిరస్కరించలేకపోయాము.' : 'Could not reject partner.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspend = async (partner: PartnerRecord) => {
    setBusyId(partner.id);
    try {
      await adminSetPartnerApproval(partner.id, 'SUSPENDED', '');
      showToast(
        te
          ? `${partner.shopName} నిలిపివేయబడింది.`
          : `${partner.shopName} Suspended.`
      );
    } catch {
      showToast(te ? 'చర్య విఫలమైంది.' : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenDocs = async (partner: PartnerRecord) => {
    setPrivateTarget(partner);
    setPrivateDocs(null);
    setPrivateLoading(true);
    const docs = await fetchPartnerPrivateDocs(partner.id);
    setPrivateDocs(docs);
    setPrivateLoading(false);
  };

  if (!isFirebaseAdmin) {
    return (
      <div className="mx-auto mt-4 max-w-[380px] rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#0B4D2E]" />
        <h2 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
          {te ? 'భాగస్వామి అడ్మిన్ లాగిన్' : 'Partner Admin Sign-In'}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'భాగస్వామి దరఖాస్తులను ఆమోదించడానికి ధృవీకరించిన అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి.'
            : 'Sign in with the verified admin account to approve or reject partner applications.'}
        </p>
        {authError && (
          <p className="mt-2 rounded-xl bg-[#FEF2F2] p-2 text-[11px] font-bold text-[#B91C1C]">
            {authError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleAdminGoogleSignIn()}
          className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
        >
          {te ? 'అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి' : 'Sign In as Admin'}
        </button>
      </div>
    );
  }

  const visible = partners.filter((p) => p.status === filter);
  const counts: Record<StatusFilter, number> = {
    PENDING_APPROVAL: partners.filter((p) => p.status === 'PENDING_APPROVAL').length,
    APPROVED: partners.filter((p) => p.status === 'APPROVED').length,
    REJECTED: partners.filter((p) => p.status === 'REJECTED').length,
    SUSPENDED: partners.filter((p) => p.status === 'SUSPENDED').length,
  };

  const tabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'PENDING_APPROVAL', label: te ? 'పెండింగ్' : 'Pending' },
    { id: 'APPROVED', label: te ? 'ఆమోదం' : 'Approved' },
    { id: 'REJECTED', label: te ? 'తిరస్కరణ' : 'Rejected' },
    { id: 'SUSPENDED', label: te ? 'నిలిపివేత' : 'Suspended' },
  ];

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl px-1.5 py-2 text-center text-[10.5px] font-extrabold ${
              filter === tab.id
                ? 'bg-[#0B4D2E] text-white'
                : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
            }`}
          >
            <div>{tab.label}</div>
            <div className="mt-0.5 text-sm tabular-nums">{counts[tab.id]}</div>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
          <Loader2 className="mx-auto mb-1.5 h-5 w-5 animate-spin text-[#F97316]" />
          <span>{te ? 'లోడ్ అవుతోంది...' : 'Loading partners...'}</span>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#4B5C50]">
          {te ? 'ఈ విభాగంలో దరఖాస్తులు లేవు.' : 'No partner applications in this tab.'}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((p) => (
            <article
              key={p.id}
              className="space-y-2.5 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <img
                  src={p.shopPhoto || p.profilePhoto}
                  alt={p.shopName}
                  className="h-16 w-16 shrink-0 rounded-xl border border-[#EAE0C8] object-cover"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#0B4D2E]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#0B4D2E]">
                      {getPartnerTypeLabel(p.partnerType, language)}
                    </span>
                    <span className="text-[10px] font-bold text-[#F97316]">
                      {p.applicationId}
                    </span>
                  </div>
                  <h3 className="truncate text-[14.5px] font-extrabold text-[#0B4D2E]">
                    {p.shopName}
                  </h3>
                  <p className="text-[11px] font-semibold text-[#4B5C50]">
                    {p.ownerName} · {p.mobile}
                  </p>
                  <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-[#4B5C50]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                    <span>
                      {p.village}, {formatRegionName(p.mandal)}, {formatRegionName(p.district)}
                    </span>
                  </p>
                </div>
              </div>

              {p.rejectionReason && p.status === 'REJECTED' && (
                <p className="rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#B91C1C]">
                  {te ? 'కారణం: ' : 'Reason: '}
                  {p.rejectionReason}
                </p>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <a
                  href={buildPartnerTelUrl(p.mobile)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{te ? 'కాల్' : 'Call'}</span>
                </a>
                <a
                  href={buildPartnerWhatsAppUrl(
                    p.whatsapp,
                    te
                      ? `నమస్కారం ${p.ownerName}, మీ KodiMitra భాగస్వామి దరఖాస్తు గురించి.`
                      : `Hello ${p.ownerName}, regarding your KodiMitra partner application.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#DCFCE7] text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                  <span>{te ? 'వాట్సాప్' : 'WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleOpenDocs(p)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#0B4D2E]/20 bg-white text-[11px] font-extrabold text-[#0B4D2E]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{te ? 'పత్రాలు' : 'Docs'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 border-t border-[#F2E9D2] pt-2">
                <button
                  type="button"
                  disabled={busyId === p.id || p.status === 'APPROVED'}
                  onClick={() => void handleApprove(p)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#16A34A] text-[11px] font-extrabold text-white disabled:opacity-45"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{te ? 'ఆమోదం' : 'Approve'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => {
                    setRejectTarget(p);
                    setRejectReason('');
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white disabled:opacity-45"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{te ? 'తిరస్కరణ' : 'Reject'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === p.id || p.status === 'SUSPENDED'}
                  onClick={() => void handleSuspend(p)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[11px] font-extrabold text-white disabled:opacity-45"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{te ? 'నిలిపివేత' : 'Suspend'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-[380px] space-y-3 rounded-3xl bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-[#0B4D2E]">
              {te ? 'తిరస్కరణ కారణం' : 'Rejection Reason'}
            </h3>
            <p className="text-xs font-semibold text-[#4B5C50]">{rejectTarget.shopName}</p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={te ? 'తిరస్కరణ కారణం నమోదు చేయండి...' : 'Enter rejection reason...'}
              className="w-full rounded-xl border border-[#EAE0C8] bg-white p-3 text-sm font-semibold text-[#1A1F1C]"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#EAE0C8] bg-white text-xs font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || busyId === rejectTarget.id}
                onClick={() => void handleConfirmReject()}
                className="min-h-[42px] rounded-xl bg-[#DC2626] text-xs font-extrabold text-white disabled:opacity-50"
              >
                {te ? 'తిరస్కరించు' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Private Documents Modal */}
      {privateTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPrivateTarget(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-[400px] space-y-3 overflow-y-auto rounded-3xl bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0B4D2E]">
                {privateTarget.shopName}
              </h3>
              <button
                type="button"
                onClick={() => setPrivateTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0B4D2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {privateLoading ? (
              <p className="py-6 text-center text-xs font-bold text-[#0B4D2E]">
                {te ? 'పత్రాలు లోడ్ అవుతున్నాయి...' : 'Loading documents...'}
              </p>
            ) : !privateDocs ? (
              <p className="py-6 text-center text-xs font-bold text-[#4B5C50]">
                {te ? 'అదనపు పత్రాలు లేవు.' : 'No private documents found.'}
              </p>
            ) : (
              <div className="space-y-3 text-xs font-semibold text-[#0B4D2E]">
                {privateDocs.drugLicenseNumber && (
                  <p>
                    <strong>{te ? 'డ్రగ్ లైసెన్స్: ' : 'Drug License: '}</strong>
                    {privateDocs.drugLicenseNumber}
                  </p>
                )}
                {privateDocs.vetRegistrationNumber && (
                  <p>
                    <strong>{te ? 'వెట్ రిజిస్ట్రేషన్: ' : 'Vet Reg Number: '}</strong>
                    {privateDocs.vetRegistrationNumber}
                  </p>
                )}
                {privateDocs.gstNumber && (
                  <p>
                    <strong>{te ? 'జీఎస్టీ నంబర్: ' : 'GST Number: '}</strong>
                    {privateDocs.gstNumber}
                  </p>
                )}
                {privateDocs.licensePhoto && (
                  <img
                    src={privateDocs.licensePhoto}
                    alt="License"
                    className="w-full rounded-xl border border-[#EAE0C8] object-contain"
                  />
                )}
                {privateDocs.certificatePhoto && (
                  <img
                    src={privateDocs.certificatePhoto}
                    alt="Certificate"
                    className="w-full rounded-xl border border-[#EAE0C8] object-contain"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
