import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { buildTelUrl } from '../../data/marketAdsData';
import type {
  AdminDashboardStats,
  Language,
  OwnerListing,
  OwnerRejectReason,
} from '../../types';
import {
  adminApproveListing,
  adminDeleteListing,
  adminRejectListing,
  adminSetListingPlan,
  adminToggleBlockListing,
  AVAILABLE_TIME_LABELS,
  buildOwnerWhatsAppUrl,
  fetchAdminListings,
  fetchAdminStatus,
  formatDateOnly,
  formatDateTimeLabel,
  loginAdmin,
  logoutAdmin,
  REJECT_REASONS,
  setupAdminPin,
} from '../../utils/ownerListingsApi';
import { LocationPinPicker } from './LocationPinPicker';
import { AdminPartnersTab } from './AdminPartnersTab';
import { AdminDoctorsTab } from './AdminDoctorsTab';
import { AdminMarketAdsTab } from './AdminMarketAdsTab';
import { AdminRevenueTab } from './AdminRevenueTab';
import { AdminSellerVerificationTab } from './AdminSellerVerificationTab';
import { AdminDealReceiptsTab } from './AdminDealReceiptsTab';
import { AdminChatReportsTab } from './AdminChatReportsTab';

interface AdminApprovalScreenProps {
  language: Language;
  onBack: () => void;
  onListingsMutated: () => void;
}

type AdminFilter = 'pending' | 'approved' | 'rejected' | 'trial' | 'paid' | 'blocked';

const EMPTY_STATS: AdminDashboardStats = {
  pending: 0,
  approved: 0,
  rejected: 0,
  blocked: 0,
  activeTrial: 0,
  paidOwners: 0,
  total: 0,
};

export function AdminApprovalScreen({
  language,
  onBack,
  onListingsMutated,
}: AdminApprovalScreenProps) {
  const te = language === 'te';

  // Admin auth status & in-memory token (NEVER saved to localStorage!)
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [pinConfiguredInEnv, setPinConfiguredInEnv] = useState(false);
  const [token, setToken] = useState<string>('');
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [adminSection, setAdminSection] = useState<'owners' | 'partners' | 'doctors' | 'market' | 'sellers' | 'receipts' | 'reports' | 'revenue'>('owners');
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats>(EMPTY_STATS);
  const [filter, setFilter] = useState<AdminFilter>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // Detail & Reject modals
  const [selectedOwner, setSelectedOwner] = useState<OwnerListing | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OwnerListing | null>(null);
  const [rejectReason, setRejectReason] = useState<OwnerRejectReason>('Wrong Mobile Number');
  const [rejectNote, setRejectNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    let active = true;
    fetchAdminStatus()
      .then((s) => {
        if (!active) return;
        setPinConfiguredInEnv(s.pinConfigured);
        setNeedsSetup(!s.pinConfigured && !s.hasFallbackPin);
      })
      .catch(() => {
        if (!active) return;
        setAuthError('Could not connect to Admin server.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshListings = async (activeToken: string) => {
    setLoadingList(true);
    try {
      const data = await fetchAdminListings(activeToken);
      setListings(data.listings);
      setStats(data.stats);
      setSelectedOwner((prev) =>
        prev ? data.listings.find((l) => l.id === prev.id) || null : null
      );
    } catch (err) {
      setToken('');
      setAuthError(err instanceof Error ? err.message : 'Session expired.');
    } finally {
      setLoadingList(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanPin = pinInput.trim();
    if (cleanPin.length < 4) {
      setAuthError(
        te ? 'కనీసం 4 అంకెలు / అక్షరాల PIN నమోదు చేయండి.' : 'Enter a PIN with at least 4 characters.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      if (needsSetup) {
        if (cleanPin !== confirmPinInput.trim()) {
          setAuthError(te ? 'రెండు PIN లు ఒకేలా ఉండాలి.' : 'PINs do not match.');
          setAuthBusy(false);
          return;
        }
        const newToken = await setupAdminPin(cleanPin);
        setToken(newToken);
        setNeedsSetup(false);
        setPinInput('');
        setConfirmPinInput('');
        await refreshListings(newToken);
      } else {
        const newToken = await loginAdmin(cleanPin);
        setToken(newToken);
        setPinInput('');
        await refreshListings(newToken);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    const activeToken = token;
    setToken('');
    setListings([]);
    setSelectedOwner(null);
    setRejectTarget(null);
    if (activeToken) {
      await logoutAdmin(activeToken);
    }
  };

  const handleApprove = async (item: OwnerListing) => {
    if (!token) return;
    setActionBusyId(item.id);
    try {
      const res = await adminApproveListing(token, item.id);
      setListings((prev) => prev.map((l) => (l.id === item.id ? res.listing : l)));
      setStats(res.stats);
      setSelectedOwner(res.listing);
      onListingsMutated();
      showToast(`✅ ${item.farmName} APPROVED! 3-Month Trial started.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!token || !rejectTarget) return;
    setActionBusyId(rejectTarget.id);
    try {
      const res = await adminRejectListing(token, rejectTarget.id, rejectReason, rejectNote.trim());
      setListings((prev) => prev.map((l) => (l.id === rejectTarget.id ? res.listing : l)));
      setStats(res.stats);
      if (selectedOwner?.id === rejectTarget.id) setSelectedOwner(res.listing);
      setRejectTarget(null);
      setRejectNote('');
      onListingsMutated();
      showToast(`❌ ${rejectTarget.farmName} Rejected (${rejectReason})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reject failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleBlock = async (item: OwnerListing) => {
    if (!token) return;
    setActionBusyId(item.id);
    try {
      const nextBlocked = !item.blocked;
      const res = await adminToggleBlockListing(token, item.id, nextBlocked);
      setListings((prev) => prev.map((l) => (l.id === item.id ? res.listing : l)));
      setStats(res.stats);
      setSelectedOwner(res.listing);
      onListingsMutated();
      showToast(
        nextBlocked
          ? `🚫 ${item.farmName} hidden from buyers`
          : `✅ ${item.farmName} visible to buyers again`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTogglePlan = async (item: OwnerListing) => {
    if (!token) return;
    setActionBusyId(item.id);
    try {
      const nextPlan = item.planType === 'paid' ? 'trial' : 'paid';
      const res = await adminSetListingPlan(token, item.id, nextPlan);
      setListings((prev) => prev.map((l) => (l.id === item.id ? res.listing : l)));
      setStats(res.stats);
      setSelectedOwner(res.listing);
      onListingsMutated();
      showToast(nextPlan === 'paid' ? 'Marked as Paid Owner' : 'Moved to Free Trial');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Plan update failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    setActionBusyId(id);
    try {
      const res = await adminDeleteListing(token, id);
      setListings((prev) => prev.filter((l) => l.id !== id));
      setStats(res.stats);
      setSelectedOwner(null);
      setConfirmDeleteId(null);
      onListingsMutated();
      showToast('Listing deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const filteredListings = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const q = searchQuery.trim().toLowerCase();

    return listings.filter((item) => {
      if (filter === 'pending' && item.status !== 'pending') return false;
      if (filter === 'approved' && !(item.status === 'approved' && !item.blocked)) return false;
      if (filter === 'rejected' && item.status !== 'rejected') return false;
      if (filter === 'blocked' && !item.blocked) return false;
      if (
        filter === 'trial' &&
        !(
          item.status === 'approved' &&
          !item.blocked &&
          item.planType === 'trial' &&
          Boolean(item.trialExpiryDate && item.trialExpiryDate >= today)
        )
      ) {
        return false;
      }
      if (filter === 'paid' && !(item.status === 'approved' && item.planType === 'paid')) {
        return false;
      }

      if (!q) return true;
      return (
        item.ownerName.toLowerCase().includes(q) ||
        item.farmName.toLowerCase().includes(q) ||
        item.village.toLowerCase().includes(q) ||
        item.town.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.mobile.includes(q)
      );
    });
  }, [listings, filter, searchQuery]);

  // PIN LOGIN / FIRST-RUN SETUP GATE
  if (!token) {
    return (
      <div className="min-h-screen bg-[#FFFDF0] px-4 pb-24 pt-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={te ? 'వెనుకకు' : 'Back'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#14532D]/20 bg-white text-[#14532D] shadow-xs"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[18px] font-extrabold text-[#14532D]">
              {te ? 'అడ్మిన్ ప్యానెల్' : 'Admin Panel'}
            </h1>
            <p className="text-[11px] font-semibold text-[#16A34A]">
              {te ? 'KodiMitra — అడ్మిన్ మాత్రమే' : 'KodiMitra — Admin Access Only'}
            </p>
          </div>
        </div>

        {/* Section Switcher: Owners | Partners | Doctors | Market | Revenue */}
        <div className="mx-auto mt-4 flex max-w-[430px] gap-1 overflow-x-auto rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setAdminSection('owners')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'owners' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఓనర్లు' : 'Owners'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('partners')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'partners' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'భాగస్వాములు' : 'Partners'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('doctors')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'doctors' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'డాక్టర్లు' : 'Doctors'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('market')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'market' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'మార్కెట్' : 'Market'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('sellers')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'sellers' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'విక్రేతల ధృవీకరణ' : 'Seller Verification'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('receipts')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'receipts' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఒప్పంద రసీదులు' : 'Deal Receipts'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('reports')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'reports' ? 'bg-[#DC2626] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఫిర్యాదులు' : 'Reports'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('revenue')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'revenue' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఆదాయం' : 'Revenue'}
          </button>
        </div>

        {adminSection === 'partners' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminPartnersTab language={language} />
          </div>
        ) : adminSection === 'doctors' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminDoctorsTab language={language} />
          </div>
        ) : adminSection === 'market' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminMarketAdsTab language={language} />
          </div>
        ) : adminSection === 'sellers' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminSellerVerificationTab language={language} />
          </div>
        ) : adminSection === 'receipts' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminDealReceiptsTab language={language} />
          </div>
        ) : adminSection === 'reports' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminChatReportsTab language={language} />
          </div>
        ) : adminSection === 'revenue' ? (
          <div className="mx-auto mt-3 max-w-[430px]">
            <AdminRevenueTab language={language} />
          </div>
        ) : (
        <div className="mx-auto mt-6 max-w-[380px] rounded-3xl border border-[#14532D]/20 bg-white p-5 shadow-md">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#14532D] text-[#FFFDF0]">
            <Lock className="h-7 w-7" />
          </div>

          <h2 className="mt-3 text-center text-[18px] font-extrabold text-[#14532D]">
            {needsSetup
              ? te ? 'రహస్య అడ్మిన్ PIN సెట్ చేయండి' : 'Set Secret Admin PIN'
              : te ? 'అడ్మిన్ రహస్య PIN లాగిన్' : 'Admin Secret PIN Login'}
          </h2>
          <p className="mt-1 text-center text-[12px] font-semibold text-[#14532D]/75">
            {needsSetup
              ? te
                ? 'మొదటి సారి సెటప్: మీ రహస్య PIN ను ఇప్పుడే సెట్ చేయండి.'
                : 'First-run setup: Set your secret PIN now (or set ADMIN_PIN in .env / Secrets anytime).'
              : pinConfiguredInEnv
                ? te
                  ? 'మీ సెట్టింగ్స్‌లో ఉన్న రహస్య ADMIN_PIN నమోదు చేయండి.'
                  : 'Enter the secret ADMIN_PIN configured in your environment.'
                : te
                  ? 'మీ రహస్య అడ్మిన్ PIN నమోదు చేయండి.'
                  : 'Enter your secret Admin PIN.'}
          </p>

          {statusLoading ? (
            <p className="mt-6 text-center text-xs font-bold text-[#16A34A]">
              {te ? 'భద్రత తనిఖీ అవుతోంది...' : 'Checking security...'}
            </p>
          ) : (
            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-bold text-[#14532D]">
                  {needsSetup
                    ? te ? 'కొత్త రహస్య PIN' : 'New Secret PIN'
                    : te ? 'రహస్య PIN' : 'Secret PIN'}
                </span>
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••••"
                  className="h-12 w-full rounded-xl border border-[#14532D]/25 bg-[#FFFDF0] px-3 text-center text-[18px] font-extrabold tracking-[0.25em] text-[#14532D]"
                />
              </label>

              {needsSetup && (
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-bold text-[#14532D]">
                    {te ? 'రహస్య PIN మళ్లీ నమోదు చేయండి' : 'Confirm Secret PIN'}
                  </span>
                  <input
                    type="password"
                    autoComplete="off"
                    required
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value)}
                    placeholder="••••••"
                    className="h-12 w-full rounded-xl border border-[#14532D]/25 bg-[#FFFDF0] px-3 text-center text-[18px] font-extrabold tracking-[0.25em] text-[#14532D]"
                  />
                </label>
              )}

              {authError && (
                <p className="rounded-xl border border-[#F97316] bg-[#F97316]/10 px-3 py-2 text-center text-[11.5px] font-bold text-[#14532D]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] text-[13.5px] font-extrabold text-[#FFFDF0] shadow-xs disabled:opacity-60"
              >
                <ShieldCheck className="h-4.5 w-4.5" />
                <span>
                  {authBusy
                    ? te ? 'తనిఖీ అవుతోంది...' : 'Verifying...'
                    : needsSetup
                      ? te ? 'PIN సేవ్ చేసి తెరవండి' : 'Save PIN & Open Admin'
                      : te ? 'అడ్మిన్ ప్యానెల్ తెరవండి' : 'Unlock Admin Panel'}
                </span>
              </button>
            </form>
          )}
        </div>
        )}
      </div>
    );
  }

  const statCards: Array<{
    id: AdminFilter;
    labelEn: string;
    labelTe: string;
    count: number;
    icon: typeof Clock;
    activeClass: string;
    iconColor: string;
  }> = [
    {
      id: 'pending',
      labelEn: 'Pending Approval',
      labelTe: 'పెండింగ్ ఆమోదం',
      count: stats.pending,
      icon: Clock,
      activeClass: 'border-[#F97316] bg-[#F97316] text-[#FFFDF0]',
      iconColor: 'text-[#F97316]',
    },
    {
      id: 'approved',
      labelEn: 'Approved Owners',
      labelTe: 'ఆమోదించినవి',
      count: stats.approved,
      icon: CheckCircle2,
      activeClass: 'border-[#16A34A] bg-[#16A34A] text-[#FFFDF0]',
      iconColor: 'text-[#16A34A]',
    },
    {
      id: 'rejected',
      labelEn: 'Rejected',
      labelTe: 'తిరస్కరించినవి',
      count: stats.rejected,
      icon: XCircle,
      activeClass: 'border-[#B91C1C] bg-[#B91C1C] text-[#FFFDF0]',
      iconColor: 'text-[#B91C1C]',
    },
    {
      id: 'trial',
      labelEn: 'Active Trial',
      labelTe: 'యాక్టివ్ ట్రయల్',
      count: stats.activeTrial,
      icon: Sparkles,
      activeClass: 'border-[#14532D] bg-[#14532D] text-[#FFFDF0]',
      iconColor: 'text-[#16A34A]',
    },
    {
      id: 'paid',
      labelEn: 'Paid Owners',
      labelTe: 'పెయిడ్ ఓనర్లు',
      count: stats.paidOwners,
      icon: Crown,
      activeClass: 'border-[#F97316] bg-[#14532D] text-[#FFFDF0]',
      iconColor: 'text-[#F97316]',
    },
    {
      id: 'blocked',
      labelEn: 'Hidden / Blocked',
      labelTe: 'దాచినవి',
      count: stats.blocked,
      icon: Ban,
      activeClass: 'border-[#14532D] bg-[#14532D] text-[#FFFDF0]',
      iconColor: 'text-[#14532D]',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFDF0] pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#14532D]/15 bg-[#FFFDF0]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#14532D]/20 bg-white text-[#14532D] shadow-xs"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[16.5px] font-extrabold leading-tight text-[#14532D]">
              {te ? 'అడ్మిన్ ఆమోద ప్యానెల్' : 'Admin Approval'}
            </h1>
            <p className="text-[10.5px] font-semibold text-[#16A34A]">
              {te ? `KodiMitra ఓనర్ ధృవీకరణ (${stats.total})` : `KodiMitra Owner Verification (${stats.total})`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-[#14532D]/25 bg-white px-2.5 text-[11px] font-extrabold text-[#14532D]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{te ? 'లాక్' : 'Lock'}</span>
        </button>
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {/* Section Switcher: Owners | Partners | Doctors | Market | Revenue */}
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setAdminSection('owners')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'owners' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఓనర్లు' : 'Owners'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('partners')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'partners' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'భాగస్వాములు' : 'Partners'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('doctors')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'doctors' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'డాక్టర్లు' : 'Doctors'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('market')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'market' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'మార్కెట్' : 'Market'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('sellers')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'sellers' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'విక్రేతల ధృవీకరణ' : 'Seller Verification'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('receipts')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'receipts' ? 'bg-[#F97316] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఒప్పంద రసీదులు' : 'Deal Receipts'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('reports')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'reports' ? 'bg-[#DC2626] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఫిర్యాదులు' : 'Reports'}
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('revenue')}
            className={`min-h-[38px] shrink-0 rounded-xl px-2.5 text-[10.5px] font-extrabold ${
              adminSection === 'revenue' ? 'bg-[#0B4D2E] text-white' : 'text-[#4B5C50]'
            }`}
          >
            {te ? 'ఆదాయం' : 'Revenue'}
          </button>
        </div>

        {adminSection === 'partners' ? (
          <AdminPartnersTab language={language} />
        ) : adminSection === 'doctors' ? (
          <AdminDoctorsTab language={language} />
        ) : adminSection === 'market' ? (
          <AdminMarketAdsTab language={language} />
        ) : adminSection === 'sellers' ? (
          <AdminSellerVerificationTab language={language} />
        ) : adminSection === 'receipts' ? (
          <AdminDealReceiptsTab language={language} />
        ) : adminSection === 'reports' ? (
          <AdminChatReportsTab language={language} />
        ) : adminSection === 'revenue' ? (
          <AdminRevenueTab language={language} />
        ) : (
        <>
        {toast && (
          <div className="rounded-xl border border-[#16A34A]/40 bg-[#14532D] px-3 py-2 text-center text-[12px] font-bold text-[#FFFDF0] shadow-xs">
            {toast}
          </div>
        )}

        {/* Dashboard Summary Cards */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {statCards.map((card) => {
            const Icon = card.icon;
            const active = filter === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setFilter(card.id)}
                className={`flex items-center justify-between rounded-2xl border p-3 text-left shadow-xs transition-colors ${
                  active ? card.activeClass : 'border-[#14532D]/15 bg-white text-[#14532D]'
                }`}
              >
                <div className="min-w-0 pr-1">
                  <p className="text-[11px] font-extrabold leading-tight">
                    {te ? card.labelTe : card.labelEn}
                  </p>
                  <p className="mt-1 text-[20px] font-extrabold leading-none tabular-nums">
                    {card.count}
                  </p>
                </div>
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#FFFDF0]' : card.iconColor}`} />
              </button>
            );
          })}
        </div>

        {/* Search Bar: Owner Name, Village, Mobile */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14532D]/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              te ? 'పేరు, ఊరు, నంబర్ వెతకండి...' : 'Search Owner Name, Village, Mobile...'
            }
            className="h-11 w-full rounded-xl border border-[#14532D]/20 bg-white pl-9 pr-9 text-[12.5px] font-semibold text-[#14532D]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={te ? 'సెర్చ్ క్లియర్ చేయండి' : 'Clear search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#14532D]/60"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Listings */}
        {loadingList ? (
          <div className="rounded-2xl border border-[#14532D]/15 bg-white p-6 text-center text-[12.5px] font-bold text-[#14532D]">
            {te ? 'ఓనర్ లిస్టింగ్‌లు లోడ్ అవుతున్నాయి...' : 'Loading owner listings...'}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="rounded-2xl border border-[#14532D]/15 bg-white p-6 text-center">
            <p className="text-[13px] font-extrabold text-[#14532D]">
              {te ? 'ఈ విభాగంలో లిస్టింగ్‌లు లేవు' : 'No owner listings in this filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredListings.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-[#14532D]/15 bg-white p-3 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setSelectedOwner(item)}
                  className="flex w-full items-start gap-3 text-left"
                >
                  {item.photos[0] && (
                    <img
                      src={item.photos[0]}
                      alt={item.farmName}
                      className="h-20 w-20 shrink-0 rounded-xl border border-[#14532D]/15 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-[14.5px] font-extrabold text-[#14532D]">
                        {item.ownerName}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold text-[#FFFDF0] ${
                          item.blocked
                            ? 'bg-[#14532D]'
                            : item.status === 'approved'
                              ? 'bg-[#16A34A]'
                              : item.status === 'rejected'
                                ? 'bg-[#B91C1C]'
                                : 'bg-[#F97316]'
                        }`}
                      >
                        {item.blocked
                          ? te ? 'దాచబడింది' : 'BLOCKED'
                          : te
                            ? item.status === 'approved'
                              ? 'ఆమోదం'
                              : item.status === 'rejected'
                                ? 'తిరస్కరణ'
                                : 'పెండింగ్'
                            : item.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="truncate text-[12px] font-bold text-[#16A34A]">
                      {item.farmName}
                    </p>
                    <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-[#14532D]/80">
                      <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                      <span>
                        {item.village}
                        {item.district ? `, ${item.district}` : ''}
                      </span>
                    </p>
                    <p className="text-[11px] font-bold text-[#14532D] tabular-nums">
                      📞 {item.mobile} · WA {item.whatsapp}
                    </p>
                    <p className="text-[11.5px] font-extrabold text-[#F97316] tabular-nums">
                      {te
                        ? `కోడి ₹${item.liveChickenPricePerKg}/కిలో · గుడ్డు ₹${item.eggPricePerPiece}`
                        : `Chicken ₹${item.liveChickenPricePerKg}/kg · Egg ₹${item.eggPricePerPiece}`}
                    </p>
                    <p className="text-[10px] font-semibold text-[#14532D]/65">
                      {te ? 'సమర్పించింది' : 'Submitted'}: {formatDateTimeLabel(item.submittedAt, te)}
                    </p>
                  </div>
                </button>

                {/* Quick Admin Action Row */}
                <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-[#14532D]/10 pt-2.5">
                  <a
                    href={buildTelUrl(item.mobile)}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#14532D]/20 bg-[#FFFDF0] text-[10.5px] font-extrabold text-[#14532D]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </a>
                  <a
                    href={buildOwnerWhatsAppUrl(
                      item.whatsapp,
                      `నమస్కారం ${item.ownerName}, మీ KodiMitra (${item.farmName}) లిస్టింగ్ గురించి.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[10.5px] font-extrabold text-[#14532D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                    <span>WA</span>
                  </a>
                  <button
                    type="button"
                    disabled={actionBusyId === item.id || (item.status === 'approved' && !item.blocked)}
                    onClick={() => void handleApprove(item)}
                    className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#16A34A] text-[10.5px] font-extrabold text-[#FFFDF0] disabled:opacity-45"
                  >
                    APPROVE
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === item.id}
                    onClick={() => {
                      setRejectTarget(item);
                      setRejectReason('Wrong Mobile Number');
                      setRejectNote('');
                    }}
                    className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#DC2626] text-[10.5px] font-extrabold text-[#FFFDF0] disabled:opacity-45"
                  >
                    REJECT
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        </>
        )}
      </div>

      {/* FULL OWNER DETAIL + LOCATION MAP MODAL */}
      {selectedOwner && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
          onClick={() => setSelectedOwner(null)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-[#FFFDF0] p-4 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-[17px] font-extrabold text-[#14532D]">
                  {selectedOwner.farmName}
                </h2>
                <p className="text-[11.5px] font-bold text-[#16A34A]">
                  {selectedOwner.ownerName} · {selectedOwner.status.toUpperCase()}
                  {selectedOwner.blocked ? ' (BLOCKED)' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOwner(null)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#14532D]/20 bg-white text-[#14532D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Photos Grid */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {selectedOwner.photos.map((photo, idx) => (
                <img
                  key={idx}
                  src={photo}
                  alt={`Farm ${idx + 1}`}
                  className="h-32 w-36 shrink-0 rounded-xl border border-[#14532D]/15 object-cover"
                />
              ))}
            </div>

            {/* Full Details Card */}
            <div className="mt-3 space-y-1.5 rounded-2xl border border-[#14532D]/15 bg-white p-3.5 text-[12px] font-semibold text-[#14532D]">
              <p><strong>{te ? 'మొబైల్:' : 'Mobile:'}</strong> {selectedOwner.mobile}</p>
              <p><strong>WhatsApp:</strong> {selectedOwner.whatsapp}</p>
              <p>
                <strong>{te ? 'చిరునామా:' : 'Address:'}</strong> {selectedOwner.village}
                {selectedOwner.town ? `, ${selectedOwner.town}` : ''}, {selectedOwner.district}
              </p>
              <p>
                <strong>{te ? 'లైవ్ కోడి:' : 'Live Chicken:'}</strong> ₹{selectedOwner.liveChickenPricePerKg} / kg
              </p>
              <p>
                <strong>{te ? 'గుడ్డు ధర:' : 'Egg Price:'}</strong> ₹{selectedOwner.eggPricePerPiece}/{te ? 'గుడ్డు' : 'pc'} · ₹
                {selectedOwner.eggPricePerDozen}/{te ? 'డజను' : 'dozen'}
              </p>
              <p>
                <strong>{te ? 'కోడి పిల్లలు:' : 'Chicks:'}</strong>{' '}
                {selectedOwner.chicksAvailable
                  ? te
                    ? `అందుబాటులో ఉన్నాయి (₹${selectedOwner.chicksPrice}/పిల్ల)`
                    : `Yes (₹${selectedOwner.chicksPrice}/chick)`
                  : te
                  ? 'లేవు'
                  : 'No'}
              </p>
              <p><strong>{te ? 'మొత్తం కోళ్లు:' : 'Total Birds:'}</strong> {selectedOwner.totalBirds}</p>
              <p>
                <strong>{te ? 'అందుబాటులో ఉండే సమయం:' : 'Available Time:'}</strong>{' '}
                {te
                  ? AVAILABLE_TIME_LABELS[selectedOwner.availableTime].te
                  : AVAILABLE_TIME_LABELS[selectedOwner.availableTime].en}
              </p>
              <p>
                <strong>{te ? 'సమర్పించింది:' : 'Submitted:'}</strong>{' '}
                {formatDateTimeLabel(selectedOwner.submittedAt, te)}
              </p>
              {selectedOwner.approvedAt && (
                <p>
                  <strong>{te ? 'ఆమోదించింది:' : 'Approved:'}</strong>{' '}
                  {formatDateTimeLabel(selectedOwner.approvedAt, te)}
                </p>
              )}
              {selectedOwner.trialExpiryDate && (
                <p className="text-[#F97316]">
                  <strong>{te ? 'ట్రయల్ గడువు:' : 'Trial Expiry:'}</strong>{' '}
                  {formatDateOnly(selectedOwner.trialExpiryDate, te)} (
                  {selectedOwner.planType.toUpperCase()})
                </p>
              )}
              {selectedOwner.rejectReason && (
                <p className="text-[#B91C1C]">
                  <strong>{te ? 'తిరస్కరణ కారణం:' : 'Reject Reason:'}</strong>{' '}
                  {selectedOwner.rejectReason}{' '}
                  {selectedOwner.rejectNote ? `— ${selectedOwner.rejectNote}` : ''}
                </p>
              )}
            </div>

            {/* Location Map */}
            <div className="mt-3">
              <p className="mb-1.5 text-[12px] font-extrabold text-[#14532D]">
                {te ? 'ఫామ్ లొకేషన్ మ్యాప్' : 'Farm Location Map'}
              </p>
              <LocationPinPicker
                value={selectedOwner.locationPin}
                onChange={() => {}}
                language={language}
                readOnly
                label={selectedOwner.farmName}
                heightClass="h-[190px]"
              />
            </div>

            {/* Full Actions */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                href={buildTelUrl(selectedOwner.mobile)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-white text-[12px] font-extrabold text-[#14532D]"
              >
                <Phone className="h-4 w-4" />
                <span>{te ? 'ఓనర్‌కి కాల్' : 'Call Owner'}</span>
              </a>
              <a
                href={buildOwnerWhatsAppUrl(
                  selectedOwner.whatsapp,
                  te
                    ? `నమస్కారం ${selectedOwner.ownerName}, KodiMitra Admin నుండి.`
                    : `Hello ${selectedOwner.ownerName}, regarding your KodiMitra listing.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A]/15 text-[12px] font-extrabold text-[#14532D]"
              >
                <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                <span>{te ? 'WhatsApp ఓనర్' : 'WhatsApp Owner'}</span>
              </a>

              <button
                type="button"
                disabled={actionBusyId === selectedOwner.id}
                onClick={() => void handleApprove(selectedOwner)}
                className="min-h-[44px] rounded-xl bg-[#16A34A] text-[12.5px] font-extrabold text-[#FFFDF0]"
              >
                {te ? 'ఆమోదించు' : 'APPROVE'}
              </button>
              <button
                type="button"
                disabled={actionBusyId === selectedOwner.id}
                onClick={() => {
                  setRejectTarget(selectedOwner);
                  setRejectReason('Wrong Mobile Number');
                  setRejectNote('');
                }}
                className="min-h-[44px] rounded-xl bg-[#DC2626] text-[12.5px] font-extrabold text-[#FFFDF0]"
              >
                {te ? 'తిరస్కరించు' : 'REJECT'}
              </button>

              {selectedOwner.status === 'approved' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleBlock(selectedOwner)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#14532D]/25 bg-white text-[11.5px] font-extrabold text-[#14532D]"
                  >
                    {selectedOwner.blocked ? <Eye className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                    <span>
                      {selectedOwner.blocked
                        ? te ? 'మళ్లీ చూపించు' : 'Unhide / Show'
                        : te ? 'దాచు / బ్లాక్' : 'Hide / Block'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTogglePlan(selectedOwner)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#F97316] text-[11.5px] font-extrabold text-[#FFFDF0]"
                  >
                    <Crown className="h-4 w-4" />
                    <span>
                      {selectedOwner.planType === 'paid'
                        ? te ? 'ట్రయల్‌లో ఉంచు' : 'Set Trial'
                        : te ? 'పెయిడ్‌గా మార్చు' : 'Mark Paid'}
                    </span>
                  </button>
                </>
              )}
            </div>

            {/* Delete */}
            <div className="mt-3 flex justify-end">
              {confirmDeleteId === selectedOwner.id ? (
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedOwner.id)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#DC2626] px-3 text-[11px] font-extrabold text-[#FFFDF0]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{te ? 'తొలగింపు నిర్ధారించు' : 'Confirm Delete'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedOwner.id)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#B91C1C]/30 bg-white px-3 text-[11px] font-bold text-[#B91C1C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{te ? 'లిస్టింగ్ తొలగించు' : 'Delete Listing'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-[390px] rounded-3xl bg-[#FFFDF0] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-extrabold text-[#14532D]">
              {te ? 'తిరస్కరణ కారణం' : 'Reject Reason'}
            </h3>
            <p className="mt-0.5 text-[11.5px] font-semibold text-[#14532D]/75">
              {rejectTarget.farmName} ({rejectTarget.ownerName})
            </p>

            <div className="mt-3 space-y-1.5">
              {REJECT_REASONS.map((r) => {
                const selected = rejectReason === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setRejectReason(r.value)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[12px] font-bold ${
                      selected
                        ? 'border-[#DC2626] bg-[#DC2626] text-[#FFFDF0]'
                        : 'border-[#14532D]/20 bg-white text-[#14532D]'
                    }`}
                  >
                    <span>{te ? r.te : r.value}</span>
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder={te ? 'అదనపు వివరణ (ఐచ్ఛికం)...' : 'Optional note...'}
              className="mt-3 w-full rounded-xl border border-[#14532D]/20 bg-white p-2.5 text-[12px] font-semibold text-[#14532D]"
            />

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#14532D]/25 bg-white text-[12.5px] font-extrabold text-[#14532D]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReject()}
                className="min-h-[42px] rounded-xl bg-[#DC2626] text-[12.5px] font-extrabold text-[#FFFDF0]"
              >
                {te ? 'తిరస్కరించు' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
