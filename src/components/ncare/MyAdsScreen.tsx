import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatPriceUnit, getCategoryLabel } from '../../data/marketAdsData';
import type { Language, MarketAd } from '../../types';

interface MyAdsScreenProps {
  ads: MarketAd[];
  language: Language;
  onBack: () => void;
  onNewAd: () => void;
  onEditAd: (ad: MarketAd) => void;
  onSelectAd: (adId: string) => void;
  onToggleSold: (adId: string) => void;
  onDeleteAd: (adId: string) => void;
}

export function MyAdsScreen({
  ads,
  language,
  onBack,
  onNewAd,
  onEditAd,
  onSelectAd,
  onToggleSold,
  onDeleteAd,
}: MyAdsScreenProps) {
  const te = language === 'te';
  const [tab, setTab] = useState<'active' | 'sold'>('active');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const myAds = useMemo(() => ads.filter((a) => a.isMine), [ads]);
  const activeCount = useMemo(() => myAds.filter((a) => a.status === 'active').length, [myAds]);
  const soldCount = useMemo(() => myAds.filter((a) => a.status === 'sold').length, [myAds]);
  const visibleAds = useMemo(
    () => myAds.filter((a) => a.status === tab),
    [myAds, tab]
  );

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-36">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={te ? 'వెనుకకు' : 'Back'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#14532D]">
              నా ప్రకటనలు
            </h1>
            <p className="text-[11px] font-semibold text-[#4B5C50]">My Ads</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewAd}
          aria-label="New Ad Post"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-sm"
        >
          <Plus className="h-5 w-5" strokeWidth={3} />
        </button>
      </header>

      <div className="space-y-3 px-3.5 pt-3">
        {/* Active / Sold Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#EAE0C8] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`min-h-[42px] rounded-xl text-[13px] font-extrabold transition-colors ${
              tab === 'active'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'text-[#4B5C50]'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('sold')}
            className={`min-h-[42px] rounded-xl text-[13px] font-extrabold transition-colors ${
              tab === 'sold'
                ? 'bg-[#FF7A00] text-white shadow-xs'
                : 'text-[#4B5C50]'
            }`}
          >
            Sold ({soldCount})
          </button>
        </div>

        {/* My Ads List */}
        {visibleAds.length === 0 ? (
          <div className="ncare-card p-6 text-center">
            <p className="text-3xl" aria-hidden="true">
              {tab === 'active' ? '📢' : '✅'}
            </p>
            <p className="mt-2 text-sm font-extrabold text-[#14532D]">
              {tab === 'active'
                ? 'ఇంకా సక్రియ ప్రకటనలు లేవు'
                : 'అమ్ముడైన ప్రకటనలు లేవు'}
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {tab === 'active'
                ? 'Post your first native chicken or eggs ad below.'
                : 'Ads you mark as Sold will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleAds.map((ad) => {
              const cat = getCategoryLabel(ad.category);
              const unit = formatPriceUnit(ad.priceUnit);
              const isSold = ad.status === 'sold';
              const isConfirming = confirmDeleteId === ad.id;

              return (
                <article key={ad.id} className="ncare-card overflow-hidden p-3">
                  <button
                    type="button"
                    onClick={() => onSelectAd(ad.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    {/* Small Photo with SOLD overlay when sold */}
                    <div className="relative h-[86px] w-[86px] shrink-0 overflow-hidden rounded-2xl bg-[#F4EFE0]">
                      <img
                        src={ad.photos[0]}
                        alt={ad.titleTe}
                        className={`h-full w-full object-cover ${isSold ? 'grayscale-[40%] opacity-80' : ''}`}
                      />
                      {isSold && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <span className="-rotate-12 rounded-md border border-white bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-white shadow">
                            SOLD
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-[10.5px] font-bold text-[#4B5C50]">
                          {cat.emoji} {cat.te} · {cat.en}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                            isSold
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#E8F5E9] text-[#14532D]'
                          }`}
                        >
                          {isSold ? 'Sold' : 'Active'}
                        </span>
                      </div>

                      <h2 className="mt-0.5 line-clamp-1 text-[15px] font-extrabold text-[#14532D]">
                        {ad.titleTe}
                      </h2>

                      <p className="mt-0.5 text-[16px] font-extrabold text-[#FF7A00] tabular-nums">
                        ₹{ad.price.toLocaleString('en-IN')}{' '}
                        <span className="text-[10.5px] font-bold text-[#92400E]">
                          {unit.en}
                        </span>
                      </p>

                      <p className="mt-1 flex items-center gap-1 truncate text-[11px] font-semibold text-[#6B7280]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#FF7A00]" />
                        <span className="truncate">
                          {ad.village} · {ad.distanceKm} km away
                        </span>
                      </p>
                    </div>
                  </button>

                  {/* Action Buttons: Edit | Mark as Sold | Delete */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#F0E8D4] pt-2.5">
                    <button
                      type="button"
                      onClick={() => onEditAd(ad)}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#14532D]/20 bg-[#FFFDF7] text-[11px] font-extrabold text-[#14532D]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSold(ad.id)}
                      className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-1 text-[10.5px] font-extrabold text-white ${
                        isSold ? 'bg-[#14532D]' : 'bg-[#FF7A00]'
                      }`}
                    >
                      {isSold ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                          <span>Re-Activate</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Mark as Sold</span>
                        </>
                      )}
                    </button>

                    {!isConfirming ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ad.id)}
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[11px] font-extrabold text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteAd(ad.id);
                        }}
                        className="flex min-h-[38px] items-center justify-center rounded-xl bg-[#DC2626] text-[11px] font-extrabold text-white"
                      >
                        {te ? 'నిర్ధారించు' : 'Confirm'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Orange CTA */}
      <div className="fixed bottom-[82px] left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 px-3.5">
        <button
          type="button"
          onClick={onNewAd}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-[14px] font-extrabold text-white shadow-[0_8px_22px_rgba(255,122,0,0.4)] active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" strokeWidth={3} />
          <span>{te ? 'కొత్త ప్రకటన పెట్టండి' : 'Post New Ad'}</span>
        </button>
      </div>
    </div>
  );
}
