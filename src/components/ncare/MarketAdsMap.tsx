import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import {
  buildDirectionsUrl,
  formatPriceUnit,
  resolveAdCoords,
} from '../../data/marketAdsData';
import type { Language, MarketAd } from '../../types';

export interface MappedMarketAd extends MarketAd {
  computedDistanceKm: number;
}

interface AdPinMarkerProps {
  ad: MappedMarketAd;
  selected: boolean;
  te: boolean;
  singleMode: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onOpenDetails?: (id: string) => void;
}

function AdPinMarker({
  ad,
  selected,
  te,
  singleMode,
  onSelect,
  onClose,
  onOpenDetails,
}: AdPinMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const coords = resolveAdCoords(ad);
  if (!coords) return null;

  const unit = formatPriceUnit(ad.priceUnit);
  const isSold = ad.status === 'sold';
  const displayTitle = te ? ad.titleTe || ad.titleEn : ad.titleEn || ad.titleTe;
  const soldLabel = te ? 'అమ్ముడైంది' : 'SOLD';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={coords}
        title={`${displayTitle} - ${ad.village}${isSold ? ` (${soldLabel})` : ''}`}
        onClick={() => onSelect(ad.id)}
      >
        <div
          className={`flex items-center gap-1 rounded-full border-2 border-white px-2.5 py-1 text-[11px] font-extrabold shadow-md transition-transform ${
            selected
              ? isSold
                ? 'scale-110 bg-[#991B1B] text-white'
                : 'scale-110 bg-[#FF7A00] text-white'
              : isSold
                ? 'bg-[#DC2626]/90 text-white'
                : 'bg-[#14532D] text-white'
          }`}
        >
          {isSold ? (
            <span className="text-[9.5px] tracking-wide">{soldLabel}</span>
          ) : (
            <>
              <span aria-hidden="true">{singleMode ? '🐓' : '📍'}</span>
              <span>₹{ad.price.toLocaleString('en-IN')}</span>
            </>
          )}
        </div>
      </AdvancedMarker>

      {selected && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={onClose}>
          <div className="space-y-1.5 text-left">
            <div className="flex items-start gap-2">
              {ad.photos[0] && (
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                  <img
                    src={ad.photos[0]}
                    alt={displayTitle}
                    className={`h-full w-full object-cover ${isSold ? 'grayscale-[45%] opacity-80' : ''}`}
                  />
                  {isSold && (
                    <span className="absolute inset-x-0 bottom-0 bg-[#DC2626]/95 py-0.5 text-center text-[8px] font-extrabold text-white">
                      {soldLabel}
                    </span>
                  )}
                </div>
              )}
              <div className="min-w-0 leading-tight">
                {isSold && !ad.photos[0] && (
                  <span className="mb-0.5 inline-block rounded bg-[#DC2626] px-1.5 py-0.5 text-[8.5px] font-extrabold text-white">
                    {soldLabel}
                  </span>
                )}
                <p className="truncate text-[12px] font-extrabold text-[#14532D]">
                  {displayTitle}
                </p>
                {ad.pandemType && (
                  <p className="truncate text-[10px] font-extrabold text-[#92400E]">
                    🐓 {ad.pandemType}
                  </p>
                )}
                <p
                  className={`mt-0.5 text-[12px] font-extrabold ${
                    isSold ? 'text-[#6B7280] line-through' : 'text-[#FF7A00]'
                  }`}
                >
                  ₹{ad.price.toLocaleString('en-IN')}{' '}
                  <span className="text-[9.5px] font-bold text-[#6B7280] no-underline inline-block">
                    {te ? unit.te : unit.en}
                  </span>
                </p>
              </div>
            </div>

            <p className="flex items-center gap-1 text-[10.5px] font-bold text-[#4B5C50]">
              <MapPin className="h-3 w-3 shrink-0 text-[#FF7A00]" />
              <span className="truncate">
                {ad.village}, {ad.mandal} · {ad.computedDistanceKm} km
              </span>
            </p>

            <div className="flex items-center gap-1.5 pt-0.5">
              {onOpenDetails && !singleMode && (
                <button
                  type="button"
                  onClick={() => onOpenDetails(ad.id)}
                  className="flex-1 rounded-lg bg-[#14532D] px-2 py-1 text-[10.5px] font-extrabold text-white"
                >
                  {te ? 'వివరాలు' : 'Details'}
                </button>
              )}
              {!isSold && (
                <a
                  href={buildDirectionsUrl(ad)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#FF7A00] px-2 py-1 text-[10.5px] font-extrabold text-white"
                >
                  <Navigation className="h-3 w-3" />
                  <span>{te ? 'రూట్' : 'Directions'}</span>
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface MapBoundsInnerProps {
  centerCoords: { lat: number; lng: number };
  showCenterPin: boolean;
  ads: MappedMarketAd[];
  selectedId: string | null;
  singleMode: boolean;
  te: boolean;
  onSelect: (id: string | null) => void;
  onOpenDetails?: (id: string) => void;
}

function MarketMapInner({
  centerCoords,
  showCenterPin,
  ads,
  selectedId,
  singleMode,
  te,
  onSelect,
  onOpenDetails,
}: MapBoundsInnerProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  const coordsSignature = ads
    .map((a) => {
      const c = resolveAdCoords(a);
      return c ? `${a.id}:${c.lat.toFixed(4)},${c.lng.toFixed(4)}` : '';
    })
    .join('|');

  useEffect(() => {
    if (!map || !coreLib) return;
    const points: Array<{ lat: number; lng: number }> = [];
    if (showCenterPin) {
      points.push(centerCoords);
    }
    ads.forEach((ad) => {
      const c = resolveAdCoords(ad);
      if (c) points.push(c);
    });

    if (points.length === 0) {
      map.panTo(centerCoords);
      map.setZoom(12);
      return;
    }

    if (points.length === 1) {
      map.panTo(points[0]);
      map.setZoom(13);
      return;
    }

    const bounds = new coreLib.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 44);
  }, [map, coreLib, centerCoords.lat, centerCoords.lng, showCenterPin, coordsSignature]);

  return (
    <>
      {showCenterPin && (
        <AdvancedMarker
          position={centerCoords}
          title={te ? 'మీ GPS స్థానం' : 'Your GPS Location'}
        >
          <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] shadow-md">
            <span className="h-2 w-2 rounded-full bg-white" />
          </div>
        </AdvancedMarker>
      )}

      {ads.map((ad) => (
        <AdPinMarker
          key={ad.id}
          ad={ad}
          selected={selectedId === ad.id}
          te={te}
          singleMode={singleMode}
          onSelect={(id) => onSelect(id)}
          onClose={() => onSelect(null)}
          onOpenDetails={onOpenDetails}
        />
      ))}
    </>
  );
}

interface MarketAdsMapProps {
  ads: MappedMarketAd[];
  centerCoords: { lat: number; lng: number };
  showCenterPin?: boolean;
  language: Language;
  heightClass?: string;
  singleMode?: boolean;
  initialSelectedId?: string | null;
  onOpenDetails?: (id: string) => void;
}

export function MarketAdsMap({
  ads,
  centerCoords,
  showCenterPin = true,
  language,
  heightClass = 'h-[280px]',
  singleMode = false,
  initialSelectedId = null,
  onOpenDetails,
}: MarketAdsMapProps) {
  const te = language === 'te';
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);

  useEffect(() => {
    if (singleMode && ads[0]) {
      setSelectedId(ads[0].id);
    }
  }, [singleMode, ads[0]?.id]);

  const mappedAds = ads.filter((ad) => Boolean(resolveAdCoords(ad)));
  const activeCount = mappedAds.filter((ad) => ad.status !== 'sold').length;
  const soldCount = mappedAds.filter((ad) => ad.status === 'sold').length;

  if (!apiKey) {
    return (
      <div className="ncare-card space-y-2 p-4 text-center">
        <MapPin className="mx-auto h-6 w-6 text-[#FF7A00]" />
        <p className="text-xs font-extrabold text-[#14532D]">
          {te
            ? 'మ్యాప్ లోడ్ కావడానికి Google Maps API key అవసరం.'
            : 'Google Maps API key is required to display the map.'}
        </p>
        <p className="text-[11px] font-semibold text-[#6B7280]">
          {mappedAds.length > 0
            ? mappedAds
                .slice(0, 3)
                .map((a) => `${a.village} (${a.computedDistanceKm} km)`)
                .join(' · ')
            : te
              ? 'GPS స్థానం నమోదు కాలేదు.'
              : 'No GPS pins available.'}
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language={te ? 'te' : 'en'} region="IN">
      <div className="overflow-hidden rounded-[22px] border border-[#EAE0C8] bg-white shadow-sm">
        <div className={`w-full ${heightClass}`}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={centerCoords}
            defaultZoom={singleMode ? 13 : 10}
            gestureHandling="greedy"
            disableDefaultUI
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          >
            <MarketMapInner
              centerCoords={centerCoords}
              showCenterPin={showCenterPin}
              ads={mappedAds}
              selectedId={selectedId}
              singleMode={singleMode}
              te={te}
              onSelect={setSelectedId}
              onOpenDetails={onOpenDetails}
            />
          </GoogleMap>
        </div>

        {/* Map Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0E8D4] bg-[#FFFDF7] px-3 py-2 text-[10px] font-extrabold text-[#4B5C50]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#14532D]" />
            {te
              ? `అందుబాటులో (${activeCount})`
              : `Available (${activeCount})`}
          </span>
          {soldCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[#B91C1C]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
              {te ? `అమ్ముడైంది (${soldCount})` : `Sold (${soldCount})`}
            </span>
          )}
          {showCenterPin && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
              {te ? 'మీ GPS స్థానం' : 'Your GPS'}
            </span>
          )}
          <span className="text-[#FF7A00]">
            {te ? 'పిన్ నొక్కి వివరాలు చూడండి' : 'Tap pin for details'}
          </span>
        </div>
      </div>
    </APIProvider>
  );
}
