import { useEffect, useMemo, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { auth, db, googleProvider } from '../../firebase';
import type { Language, MarketAd } from '../../types';
import {
  deleteMarketAdFromCloud,
  mapDocToMarketAd,
  toggleMarketAdSoldInCloud,
} from '../../utils/marketAdsSync';

interface AdminMarketAdsTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminMarketAdsTab({ language }: AdminMarketAdsTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [ads, setAds] = useState<MarketAd[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'sold'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setFbUser(u));
    return () => unsub();
  }, []);

  const isFirebaseAdmin =
    Boolean(fbUser) &&
    fbUser?.emailVerified === true &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setAds([]);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'marketAds'), orderBy('createdAt', 'desc'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const mapped = snap.docs.map((d) => mapDocToMarketAd(d.id, d.data(), fbUser?.uid || null));
        setAds(mapped);
        setLoading(false);
        setAuthError('');
      },
      () => {
        setLoading(false);
        setAuthError(
          te ? 'మార్కెట్ ప్రకటనలు లోడ్ చేయలేకపోయాము.' : 'Could not load market ads.'
        );
      }
    );
    return () => unsub();
  }, [isFirebaseAdmin, fbUser?.uid, te]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const handleAdminSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : te ? 'లాగిన్ రద్దు అయింది.' : 'Sign-in cancelled.'
      );
    }
  };

  const filteredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ads.filter((ad) => {
      if (filter === 'active' && ad.status !== 'active') return false;
      if (filter === 'sold' && ad.status !== 'sold') return false;
      if (!q) return true;
      return (
        ad.titleTe.toLowerCase().includes(q) ||
        ad.titleEn.toLowerCase().includes(q) ||
        ad.village.toLowerCase().includes(q) ||
        ad.mandal.toLowerCase().includes(q) ||
        ad.ownerName.toLowerCase().includes(q) ||
        ad.ownerPhone.includes(q)
      );
    });
  }, [ads, filter, searchQuery]);

  if (!isFirebaseAdmin || !fbUser) {
    return (
      <div className="mx-auto mt-4 max-w-[380px] rounded-3xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#0B4D2E]" />
        <h2 className="mt-2 text-base font-extrabold text-[#0B4D2E]">
          {te ? 'మార్కెట్ అడ్మిన్ లాగిన్' : 'Market Admin Sign-In'}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'మార్కెట్ ప్రకటనలను నిర్వహించడానికి ధృవీకరించిన అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి.'
            : 'Sign in with the verified admin account to manage and remove market ads.'}
        </p>
        {authError && (
          <p className="mt-2 rounded-xl bg-[#FEF2F2] p-2 text-[11px] font-bold text-[#B91C1C]">
            {authError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleAdminSignIn()}
          className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white"
        >
          {te ? 'అడ్మిన్ ఖాతాతో సైన్ ఇన్ చేయండి' : 'Sign In as Admin'}
        </button>
      </div>
    );
  }

  const activeCount = ads.filter((a) => a.status === 'active').length;
  const soldCount = ads.filter((a) => a.status === 'sold').length;

  const handleToggleStatus = async (ad: MarketAd) => {
    const nextStatus = ad.status === 'sold' ? 'active' : 'sold';
    setBusyId(ad.id);
    try {
      await toggleMarketAdSoldInCloud(ad.id, nextStatus);
      showToast(
        nextStatus === 'sold'
          ? te ? 'అమ్ముడైందిగా గుర్తించబడింది.' : 'Marked as Sold.'
          : te ? 'యాక్టివ్‌గా మార్చబడింది.' : 'Marked as Active.'
      );
    } catch {
      showToast(te ? 'స్థితి మార్చడం విఫలమైంది.' : 'Could not update ad status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (adId: string) => {
    setBusyId(adId);
    try {
      await deleteMarketAdFromCloud(adId);
      setConfirmDeleteId(null);
      showToast(te ? 'ప్రకటన తొలగించబడింది.' : 'Ad deleted.');
    } catch {
      showToast(te ? 'ప్రకటన తొలగించడం విఫలమైంది.' : 'Could not delete ad.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      {toast && (
        <div className="rounded-xl bg-[#0B4D2E] px-3 py-2 text-center text-xs font-extrabold text-white">
          {toast}
        </div>
      )}

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-2xl border p-2.5 text-center shadow-xs ${
            filter === 'all'
              ? 'border-[#0B4D2E] bg-[#0B4D2E] text-white'
              : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
          }`}
        >
          <p className="text-[10.5px] font-bold">{te ? 'మొత్తం' : 'All Ads'}</p>
          <p className="mt-0.5 text-lg font-extrabold leading-none tabular-nums">{ads.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`rounded-2xl border p-2.5 text-center shadow-xs ${
            filter === 'active'
              ? 'border-[#16A34A] bg-[#16A34A] text-white'
              : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
          }`}
        >
          <p className="text-[10.5px] font-bold">{te ? 'యాక్టివ్' : 'Active'}</p>
          <p className="mt-0.5 text-lg font-extrabold leading-none tabular-nums">{activeCount}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter('sold')}
          className={`rounded-2xl border p-2.5 text-center shadow-xs ${
            filter === 'sold'
              ? 'border-[#F97316] bg-[#F97316] text-white'
              : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
          }`}
        >
          <p className="text-[10.5px] font-bold">{te ? 'అమ్ముడైనవి' : 'Sold'}</p>
          <p className="mt-0.5 text-lg font-extrabold leading-none tabular-nums">{soldCount}</p>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B4D2E]/60" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            te
              ? 'శీర్షిక, గ్రామం, పేరు, మొబైల్ వెతకండి...'
              : 'Search title, village, seller, mobile...'
          }
          className="h-11 w-full rounded-xl border border-[#EAE0C8] bg-white pl-9 pr-3 text-xs font-semibold text-[#0B4D2E]"
        />
      </div>

      {authError && (
        <p className="rounded-xl bg-[#FEF2F2] p-2 text-center text-[11px] font-bold text-[#B91C1C]">
          {authError}
        </p>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#0B4D2E]">
          <Loader2 className="mx-auto mb-1.5 h-5 w-5 animate-spin text-[#F97316]" />
          <span>{te ? 'ప్రకటనలు లోడ్ అవుతున్నాయి...' : 'Loading market ads...'}</span>
        </div>
      ) : filteredAds.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center text-xs font-bold text-[#4B5C50]">
          {te ? 'ఈ విభాగంలో ప్రకటనలు లేవు.' : 'No market ads in this filter.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredAds.map((ad) => (
            <article
              key={ad.id}
              className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3 shadow-xs"
            >
              <div className="flex items-start gap-2.5">
                {ad.photos[0] ? (
                  <img
                    src={ad.photos[0]}
                    alt={te ? ad.titleTe : ad.titleEn}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-xl border border-[#EAE0C8] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E]/10 text-[#0B4D2E]">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-[13.5px] font-extrabold text-[#0B4D2E]">
                      {te ? ad.titleTe : ad.titleEn}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                        ad.status === 'sold'
                          ? 'bg-[#FFF3E0] text-[#C2410C]'
                          : 'bg-[#DCFCE7] text-[#0B4D2E]'
                      }`}
                    >
                      {ad.status === 'sold'
                        ? te ? 'అమ్ముడైంది' : 'Sold'
                        : te ? 'యాక్టివ్' : 'Active'}
                    </span>
                  </div>
                  <p className="text-[12px] font-extrabold text-[#F97316]">
                    ₹{ad.price} / {ad.priceUnit === 'kg' ? (te ? 'కిలో' : 'kg') : te ? 'కోడికి' : 'bird'} ·{' '}
                    <span className="text-[#4B5C50]">
                      {ad.quantity} {te ? 'ఉన్నాయి' : 'qty'}
                    </span>
                  </p>
                  <p className="flex items-center gap-1 truncate text-[10.5px] font-semibold text-[#4B5C50]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                    <span>
                      {ad.village}
                      {ad.mandal ? `, ${ad.mandal}` : ''} · {ad.createdAt}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 text-[10.5px] font-bold text-[#0B4D2E]">
                    <span className="truncate">{ad.ownerName}</span>
                    {ad.ownerPhone && (
                      <a
                        href={`tel:${ad.ownerPhone}`}
                        className="inline-flex items-center gap-0.5 text-[#16A34A]"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{ad.ownerPhone}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 border-t border-[#F2E9D2] pt-2">
                <button
                  type="button"
                  disabled={busyId === ad.id}
                  onClick={() => void handleToggleStatus(ad)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#EAE0C8] bg-[#FFFDF0] text-[11px] font-extrabold text-[#0B4D2E] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {ad.status === 'sold'
                      ? te ? 'యాక్టివ్ చేయండి' : 'Mark Active'
                      : te ? 'అమ్ముడైందిగా మార్చండి' : 'Mark Sold'}
                  </span>
                </button>

                {confirmDeleteId === ad.id ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      disabled={busyId === ad.id}
                      onClick={() => void handleDelete(ad.id)}
                      className="min-h-[36px] rounded-xl bg-[#DC2626] text-[10.5px] font-extrabold text-white disabled:opacity-50"
                    >
                      {te ? 'అవును' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[36px] rounded-xl border border-[#EAE0C8] bg-white text-[10.5px] font-extrabold text-[#4B5C50]"
                    >
                      {te ? 'వద్దు' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === ad.id}
                    onClick={() => setConfirmDeleteId(ad.id)}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#FEF2F2] text-[11px] font-extrabold text-[#B91C1C] disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{te ? 'తొలగించు' : 'Delete'}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
