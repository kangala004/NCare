import { CheckCircle2, Clock, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import { buildTelUrl, calcDistanceKm } from '../../data/marketAdsData';
import type { Language, OwnerListing } from '../../types';
import { AVAILABLE_TIME_LABELS, buildOwnerWhatsAppUrl } from '../../utils/ownerListingsApi';

interface ApprovedFarmsBuyNearMeProps {
  listings: OwnerListing[];
  centerCoords: { lat: number; lng: number };
  radiusKm: number;
  searchQuery: string;
  language: Language;
}

export function ApprovedFarmsBuyNearMe({
  listings,
  centerCoords,
  radiusKm,
  searchQuery,
  language,
}: ApprovedFarmsBuyNearMeProps) {
  const te = language === 'te';
  const q = searchQuery.trim().toLowerCase();

  const visible = listings
    .filter((item) => item.status === 'approved' && !item.blocked)
    .map((item) => ({
      ...item,
      distanceKm: calcDistanceKm(centerCoords, item.locationPin),
    }))
    .filter((item) => {
      if (radiusKm < 999 && item.distanceKm > radiusKm) return false;
      if (!q) return true;
      return (
        item.farmName.toLowerCase().includes(q) ||
        item.ownerName.toLowerCase().includes(q) ||
        item.village.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  if (visible.length === 0) return null;

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold text-[#14532D]">
          <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
          <span>
            {te
              ? `ఆమోదించిన ఫామ్‌లు — సమీపంలో కొనండి (${visible.length})`
              : `Verified Farms — Buy Near Me (${visible.length})`}
          </span>
        </h2>
      </div>

      <div className="space-y-2.5">
        {visible.map((farm) => {
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${farm.locationPin.lat},${farm.locationPin.lng}`;
          const waMsg = `నమస్కారం ${farm.ownerName}, KodiMitra యాప్‌లో మీ ${farm.farmName} (${farm.village}) లిస్టింగ్ చూశాను. నాటుకోళ్లు కావాలి.`;
          return (
            <article
              key={farm.id}
              className="overflow-hidden rounded-2xl border border-[#16A34A]/30 bg-white p-3 shadow-xs"
            >
              <div className="flex gap-3">
                {farm.photos[0] && (
                  <img
                    src={farm.photos[0]}
                    alt={farm.farmName}
                    className="h-20 w-20 shrink-0 rounded-xl border border-[#14532D]/15 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-1.5">
                    <h3 className="truncate text-[14px] font-extrabold text-[#14532D]">
                      {farm.farmName}
                    </h3>
                    <span className="shrink-0 rounded-full bg-[#16A34A] px-2 py-0.5 text-[9px] font-extrabold text-[#FFFDF0]">
                      ✓ VERIFIED
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-bold text-[#14532D]/80">
                    {farm.ownerName} · {farm.totalBirds} {te ? 'కోళ్లు' : 'birds'}
                  </p>
                  <p className="flex items-center gap-1 truncate text-[10.5px] font-semibold text-[#16A34A]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#F97316]" />
                    <span className="truncate">
                      {farm.village}, {farm.district} · {farm.distanceKm} km
                    </span>
                  </p>
                  <p className="text-[11.5px] font-extrabold text-[#F97316] tabular-nums">
                    కోడి ₹{farm.liveChickenPricePerKg}/kg · గుడ్డు ₹{farm.eggPricePerPiece}
                    {farm.eggPricePerDozen > 0 ? ` (₹${farm.eggPricePerDozen}/dz)` : ''}
                  </p>
                  <p className="flex items-center gap-2 text-[10px] font-bold text-[#14532D]/70">
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />
                      {AVAILABLE_TIME_LABELS[farm.availableTime].te} /{' '}
                      {AVAILABLE_TIME_LABELS[farm.availableTime].en}
                    </span>
                    {farm.chicksAvailable && (
                      <span className="text-[#16A34A]">
                        · Chicks ₹{farm.chicksPrice}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-[#14532D]/10 pt-2">
                <a
                  href={buildTelUrl(farm.mobile)}
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl bg-[#14532D] text-[11px] font-extrabold text-[#FFFDF0]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call</span>
                </a>
                <a
                  href={buildOwnerWhatsAppUrl(farm.whatsapp, waMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl bg-[#16A34A] text-[11px] font-extrabold text-[#FFFDF0]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-[#F97316]/40 bg-[#FFFDF0] text-[11px] font-extrabold text-[#F97316]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Map</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
