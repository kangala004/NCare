import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  BadgeCheck,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  PhoneCall,
  Search,
  Star,
  Stethoscope,
} from 'lucide-react';
import { MARKET_LOCATION_PRESETS } from '../../data/marketAdsData';
import type {
  Batch,
  ConsultationCase,
  ConsultationMessage,
  Language,
  PartnerRecord,
} from '../../types';
import {
  subscribeApprovedDoctors,
  type VetDoctorProfile,
} from '../../utils/doctorBookingSync';
import { requestCurrentGps } from '../../utils/gps';
import { cleanMobile10, subscribeApprovedPartners } from '../../utils/partnersSync';
import { AskDoctorPanel } from './AskDoctorPanel';

type StoreFilter = 'all' | 'vet' | 'medical' | 'hatchery';
type StoreKind = 'vet' | 'medical' | 'hatchery' | 'feed';

interface NearbyStore {
  id: string;
  name: string;
  kind: StoreKind;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  rating?: number;
  ratingCount?: number;
  phone?: string;
  mapsUri?: string;
  openNow?: boolean;
  isVerified?: boolean;
  verifiedSource?: 'partner' | 'doctor';
  feeRs?: number;
  isOnline?: boolean;
  qualification?: string;
}

function matchPresetCoords(parts: Array<string | undefined>): { lat: number; lng: number } | null {
  const haystack = parts
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .trim();
  if (!haystack) return null;
  const hit = MARKET_LOCATION_PRESETS.find(
    (p) =>
      haystack.includes(p.name.toLowerCase()) ||
      haystack.includes(p.te.toLowerCase())
  );
  return hit ? { lat: hit.lat, lng: hit.lng } : null;
}

function partnerKindFromType(type: PartnerRecord['partnerType']): StoreKind {
  if (type === 'vet_doctor') return 'vet';
  if (type === 'hatchery') return 'hatchery';
  if (type === 'feed_shop') return 'feed';
  return 'medical';
}

function sortStores(list: NearbyStore[]): NearbyStore[] {
  return [...list].sort((a, b) => {
    const av = a.isVerified ? 1 : 0;
    const bv = b.isVerified ? 1 : 0;
    if (av !== bv) return bv - av;
    return a.distanceKm - b.distanceKm;
  });
}

function matchesFilter(store: NearbyStore, filter: StoreFilter, verifiedOnly: boolean): boolean {
  if (verifiedOnly && !store.isVerified) return false;
  if (filter === 'all') return true;
  return store.kind === filter;
}

const TELANGANA_AP_OVERVIEW = { lat: 16.9, lng: 79.8 };

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '').toUpperCase();
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QUOTA') ||
    msg.includes('429')
  );
}

interface StoreMarkerProps {
  store: NearbyStore;
  selected: boolean;
  te: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onAskDoctor: () => void;
}

function StoreMarker({
  store,
  selected,
  te,
  onSelect,
  onClose,
  onAskDoctor,
}: StoreMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pinBg =
    store.kind === 'vet'
      ? '#14532D'
      : store.kind === 'hatchery'
        ? '#D97706'
        : store.kind === 'feed'
          ? '#15803D'
          : '#FF7A00';
  const kindEmoji =
    store.kind === 'vet'
      ? '🏥'
      : store.kind === 'hatchery'
        ? '🐣'
        : store.kind === 'feed'
          ? '🌾'
          : '💊';
  const kindLabel =
    store.kind === 'vet'
      ? te ? '🏥 వెట్ డాక్టర్' : '🏥 Vet Doctor'
      : store.kind === 'hatchery'
        ? te ? '🐣 హ్యాచరీ' : '🐣 Hatchery'
        : store.kind === 'feed'
          ? te ? '🌾 ఫీడ్ షాప్' : '🌾 Feed Shop'
          : te ? '💊 మెడికల్ స్టోర్' : '💊 Medical Store';
  const verifiedLabel = te ? 'ధృవీకరించబడింది' : 'Verified';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: store.lat, lng: store.lng }}
        title={`${store.isVerified ? `[${verifiedLabel}] ` : ''}${store.name}`}
        zIndex={selected ? 50 : store.isVerified ? 25 : 5}
        onClick={() => onSelect(store.id)}
      >
        {store.isVerified ? (
          <div
            className={`flex items-center gap-0.5 rounded-full border-2 border-[#FACC15] px-2 py-1 text-[10.5px] font-extrabold text-white shadow-lg transition-transform ${
              selected ? 'scale-115 bg-[#F97316]' : 'bg-[#0B4D2E]'
            }`}
          >
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
            <span aria-hidden="true">{kindEmoji}</span>
          </div>
        ) : (
          <Pin
            background={pinBg}
            borderColor={selected ? '#111827' : '#FFFFFF'}
            glyphColor="#FFFFFF"
            scale={selected ? 1.25 : 1.0}
          />
        )}
      </AdvancedMarker>
      {selected && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={onClose}>
          <div className="space-y-1 text-left">
            <div className="flex flex-wrap items-center gap-1">
              {store.isVerified && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#0B4D2E] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#FACC15]">
                  <BadgeCheck className="h-3 w-3" />
                  <span>{verifiedLabel}</span>
                </span>
              )}
              <span className="text-[10px] font-extrabold text-[#4B5C50]">{kindLabel}</span>
            </div>
            <p className="text-xs font-extrabold text-[#14532D]">{store.name}</p>
            {store.qualification && (
              <p className="text-[10px] font-bold text-[#0B4D2E]">{store.qualification}</p>
            )}
            {store.address && (
              <p className="text-[11px] text-[#374151]">{store.address}</p>
            )}
            <p className="text-[11px] font-bold text-[#FF7A00]">
              {store.distanceKm.toFixed(1)} km
              {store.rating ? ` · ★ ${store.rating.toFixed(1)}` : ''}
              {store.feeRs ? ` · ₹${store.feeRs}` : ''}
              {store.isOnline ? (te ? ' · ఆన్‌లైన్' : ' · Online') : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {store.verifiedSource === 'doctor' && (
                <button
                  type="button"
                  onClick={onAskDoctor}
                  className="rounded-md bg-[#F97316] px-2 py-0.5 text-[10.5px] font-extrabold text-white"
                >
                  {te ? 'డాక్టర్‌ను అడగండి' : 'Ask Doctor'}
                </button>
              )}
              {store.phone && (
                <a
                  href={`tel:${store.phone}`}
                  className="inline-block text-[11px] font-extrabold text-[#FF7A00] underline"
                >
                  {te ? 'కాల్' : 'Call'}
                </a>
              )}
              <a
                href={
                  store.mapsUri ||
                  `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-[11px] font-extrabold text-[#14532D] underline"
              >
                {te ? 'Google Maps లో చూడండి' : 'Open in Google Maps'}
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface MapInnerProps {
  centerLat: number;
  centerLng: number;
  gpsReady: boolean;
  areaQuery: string;
  filter: StoreFilter;
  verifiedOnly: boolean;
  searchNonce: number;
  language: Language;
  selectedId: string | null;
  verifiedPartners: PartnerRecord[];
  approvedDoctors: VetDoctorProfile[];
  onSelect: (id: string | null) => void;
  onResults: (stores: NearbyStore[]) => void;
  onLoading: (loading: boolean) => void;
  onError: (msg: string) => void;
  onAskDoctor: () => void;
}

function VetMapInner({
  centerLat,
  centerLng,
  gpsReady,
  areaQuery,
  filter,
  verifiedOnly,
  searchNonce,
  language,
  selectedId,
  verifiedPartners,
  approvedDoctors,
  onSelect,
  onResults,
  onLoading,
  onError,
  onAskDoctor,
}: MapInnerProps) {
  const te = language === 'te';
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');

  const [publicStores, setPublicStores] = useState<NearbyStore[]>([]);
  const [resolvedDoctorCoords, setResolvedDoctorCoords] = useState<
    Record<string, { lat: number; lng: number }>
  >({});
  const [resolvedOrigin, setResolvedOrigin] = useState<{ lat: number; lng: number }>({
    lat: centerLat,
    lng: centerLng,
  });
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const townCoordCacheRef = useRef<Record<string, { lat: number; lng: number } | null>>({});
  const callbacksRef = useRef({ onResults, onLoading, onError });
  callbacksRef.current = { onResults, onLoading, onError };

  useEffect(() => {
    if (!areaQuery.trim()) {
      setResolvedOrigin({ lat: centerLat, lng: centerLng });
    }
  }, [areaQuery, centerLat, centerLng]);

  const requestKey = `${centerLat.toFixed(4)}|${centerLng.toFixed(4)}|${areaQuery.trim().toLowerCase()}|${filter}|${searchNonce}|${language}`;

  useEffect(() => {
    if (!gpsReady || !placesLib || !coreLib) return;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const runSearch = async () => {
      callbacksRef.current.onLoading(true);
      callbacksRef.current.onError('');

      try {
        const { Place, SearchNearbyRankPreference } = placesLib;
        const fields = [
          'id',
          'displayName',
          'location',
          'formattedAddress',
          'nationalPhoneNumber',
          'rating',
          'userRatingCount',
          'googleMapsURI',
          'primaryType',
        ];

        let originLat = centerLat;
        let originLng = centerLng;
        const cleanQuery = areaQuery.trim();

        // If the farmer typed a village/town/district, resolve its center first via Places API (New)
        if (cleanQuery) {
          const geoRes = await Place.searchByText({
            textQuery: `${cleanQuery} India`,
            fields: ['location', 'displayName'],
            maxResultCount: 1,
          });
          const firstLoc = geoRes.places?.[0]?.location;
          if (!firstLoc) {
            if (!cancelled) {
              lastFetchedKeyRef.current = requestKey;
              setPublicStores([]);
              callbacksRef.current.onError(
                te
                  ? `"${cleanQuery}" పట్టణం దొరకలేదు. దయచేసి సరిగ్గా టైప్ చేసి మళ్లీ వెతకండి.`
                  : `Could not find "${cleanQuery}". Please check the spelling and try again.`
              );
            }
            return;
          }
          originLat = firstLoc.lat();
          originLng = firstLoc.lng();
        }

        const origin = { lat: originLat, lng: originLng };
        const byId: Record<string, NearbyStore> = {};

        const addPlaces = (
          list:
            | Array<{
                id?: string | null;
                displayName?: string | null;
                formattedAddress?: string | null;
                location?: { lat: () => number; lng: () => number } | null;
                rating?: number | null;
                userRatingCount?: number | null;
                nationalPhoneNumber?: string | null;
                googleMapsURI?: string | null;
              }>
            | undefined,
          kind: 'vet' | 'medical' | 'hatchery'
        ) => {
          if (!list) return;
          for (const p of list) {
            if (!p.id || !p.location) continue;
            const lat = p.location.lat();
            const lng = p.location.lng();
            const dist = haversineKm(originLat, originLng, lat, lng);
            if (!byId[p.id]) {
              byId[p.id] = {
                id: p.id,
                name:
                  p.displayName ||
                  (kind === 'vet'
                    ? 'Veterinary Doctor'
                    : kind === 'hatchery'
                      ? 'Poultry Hatchery'
                      : 'Medical Store'),
                kind,
                address: p.formattedAddress || '',
                lat,
                lng,
                distanceKm: dist,
                rating: p.rating ?? undefined,
                ratingCount: p.userRatingCount ?? undefined,
                phone: p.nationalPhoneNumber ?? undefined,
                mapsUri: p.googleMapsURI ?? undefined,
              };
            }
          }
        };

        let failedCalls = 0;

        // 1. Vet Hospitals & Clinics via Place.searchNearby (Places API New)
        if (filter === 'all' || filter === 'vet') {
          try {
            const vetRes = await Place.searchNearby({
              fields,
              locationRestriction: {
                center: origin,
                radius: 25000,
              },
              includedPrimaryTypes: ['veterinary_care'],
              maxResultCount: 12,
              rankPreference: SearchNearbyRankPreference.DISTANCE,
            });
            addPlaces(vetRes.places, 'vet');
          } catch (err) {
            if (isQuotaError(err)) throw err;
            try {
              // Fallback to text search for rural areas with sparse primaryType tagging
              const fallbackVet = await Place.searchByText({
                textQuery: cleanQuery
                  ? `veterinary hospital poultry clinic near ${cleanQuery}`
                  : 'veterinary hospital poultry clinic',
                fields,
                locationBias: { center: origin, radius: 30000 },
                maxResultCount: 12,
              });
              addPlaces(fallbackVet.places, 'vet');
            } catch (fallbackErr) {
              if (isQuotaError(fallbackErr)) throw fallbackErr;
              failedCalls += 1;
            }
          }
        }

        // 2. Veterinary & Poultry Medical Stores via Place.searchByText (Places API New)
        if (filter === 'all' || filter === 'medical') {
          try {
            const medRes = await Place.searchByText({
              textQuery: cleanQuery
                ? `veterinary medical store poultry medicine near ${cleanQuery}`
                : 'veterinary medical store poultry medicine',
              fields,
              locationBias: { center: origin, radius: 30000 },
              maxResultCount: 10,
            });
            addPlaces(medRes.places, 'medical');
          } catch (err) {
            if (isQuotaError(err)) throw err;
            failedCalls += 1;
          }
        }

        // 3. Poultry Hatcheries & Chicks Suppliers via Place.searchByText (Places API New)
        if (filter === 'all' || filter === 'hatchery') {
          try {
            const hatchRes = await Place.searchByText({
              textQuery: cleanQuery
                ? `poultry hatchery chicks supplier near ${cleanQuery}`
                : 'poultry hatchery chicks supplier',
              fields,
              locationBias: { center: origin, radius: 35000 },
              maxResultCount: 10,
            });
            addPlaces(hatchRes.places, 'hatchery');
          } catch (err) {
            if (isQuotaError(err)) throw err;
            failedCalls += 1;
          }
        }

        const merged = Object.values(byId).sort((a, b) => a.distanceKm - b.distanceKm);
        if (merged.length === 0 && failedCalls > 0) {
          throw new Error('Nearby place search failed');
        }

        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          setResolvedOrigin(origin);
          setPublicStores(merged);

          if (map) {
            if (merged.length > 0) {
              const bounds = new coreLib.LatLngBounds();
              bounds.extend(origin);
              merged.slice(0, 10).forEach((s) => bounds.extend({ lat: s.lat, lng: s.lng }));
              map.fitBounds(bounds, 40);
            } else {
              map.panTo(origin);
              map.setZoom(12);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            callbacksRef.current.onError(
              te
                ? 'Google Maps పరిమితి ముగిసింది. దయచేసి కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.'
                : 'Maps quota reached. Please try again later.'
            );
          } else {
            callbacksRef.current.onError(
              te
                ? 'సమీపంలోని స్టోర్ల వివరాలు లోడ్ కాలేదు. నెట్‌వర్క్ చెక్ చేసి మళ్లీ ప్రయత్నించండి.'
                : 'Unable to load nearby stores. Please check your connection and retry.'
            );
          }
          setPublicStores([]);
        }
      } finally {
        if (!cancelled) {
          callbacksRef.current.onLoading(false);
        }
        inFlightRef.current = null;
      }
    };

    if (inFlightRef.current?.key === requestKey) {
      return () => {
        cancelled = true;
      };
    }

    const promise = runSearch();
    inFlightRef.current = { key: requestKey, promise };

    return () => {
      cancelled = true;
    };
  }, [gpsReady, placesLib, coreLib, map, requestKey, centerLat, centerLng, areaQuery, filter, te]);

  // Geocode any approved doctors whose village/district isn't in the 12 presets (cached once per town)
  useEffect(() => {
    if (!placesLib || approvedDoctors.length === 0) return;
    let cancelled = false;
    const pending = approvedDoctors.filter((doc) => {
      if (matchPresetCoords([doc.village, doc.mandal, doc.district])) return false;
      const townKey = [doc.village, doc.mandal, doc.district].filter(Boolean).join(', ').toLowerCase();
      return Boolean(townKey) && !(townKey in townCoordCacheRef.current);
    });
    if (pending.length === 0) return;

    const resolveMissing = async () => {
      const updates: Record<string, { lat: number; lng: number }> = {};
      for (const doc of pending.slice(0, 8)) {
        const townQuery = [doc.village, doc.mandal, doc.district].filter(Boolean).join(', ');
        const townKey = townQuery.toLowerCase();
        if (townKey in townCoordCacheRef.current) {
          const cached = townCoordCacheRef.current[townKey];
          if (cached) updates[doc.id] = cached;
          continue;
        }
        try {
          const res = await placesLib.Place.searchByText({
            textQuery: `${townQuery} India`,
            fields: ['location'],
            maxResultCount: 1,
          });
          const loc = res.places?.[0]?.location;
          if (loc) {
            const coords = { lat: loc.lat(), lng: loc.lng() };
            townCoordCacheRef.current[townKey] = coords;
            updates[doc.id] = coords;
          } else {
            townCoordCacheRef.current[townKey] = null;
          }
        } catch {
          townCoordCacheRef.current[townKey] = null;
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setResolvedDoctorCoords((prev) => ({ ...prev, ...updates }));
      }
    };

    void resolveMissing();
    return () => {
      cancelled = true;
    };
  }, [placesLib, approvedDoctors]);

  // Combine verified KodiMitra partners + approved doctors + public Google Maps places
  const combinedStores: NearbyStore[] = (() => {
    const originLat = resolvedOrigin.lat;
    const originLng = resolvedOrigin.lng;
    const verifiedList: NearbyStore[] = [];
    const seenMobiles = new Set<string>();

    for (const p of verifiedPartners) {
      const hasExactGps =
        Number.isFinite(p.gpsLat) &&
        Number.isFinite(p.gpsLng) &&
        (p.gpsLat !== 0 || p.gpsLng !== 0);
      const coords = hasExactGps
        ? { lat: p.gpsLat, lng: p.gpsLng }
        : matchPresetCoords([p.village, p.mandal, p.district]);
      if (!coords) continue;
      const mobileKey = cleanMobile10(p.mobile);
      if (mobileKey) seenMobiles.add(mobileKey);
      const addr =
        p.fullAddress ||
        [p.village, p.mandal, p.district].filter(Boolean).join(', ');
      verifiedList.push({
        id: `partner-${p.id}`,
        name: p.shopName || p.ownerName,
        kind: partnerKindFromType(p.partnerType),
        address: addr,
        lat: coords.lat,
        lng: coords.lng,
        distanceKm: haversineKm(originLat, originLng, coords.lat, coords.lng),
        rating: (p.ratingAvg ?? 0) > 0 ? p.ratingAvg : undefined,
        ratingCount: (p.ratingCount ?? 0) > 0 ? p.ratingCount : undefined,
        phone: p.mobile || p.whatsapp || undefined,
        isVerified: true,
        verifiedSource: 'partner',
        feeRs: p.vetDetails?.consultationFee || undefined,
        qualification: p.vetDetails?.qualification || undefined,
      });
    }

    for (const d of approvedDoctors) {
      const mobileKey = cleanMobile10(d.mobile);
      if (mobileKey && seenMobiles.has(mobileKey)) continue;
      const coords =
        matchPresetCoords([d.village, d.mandal, d.district]) ||
        resolvedDoctorCoords[d.id];
      if (!coords) continue;
      verifiedList.push({
        id: `doctor-${d.id}`,
        name: d.name,
        kind: 'vet',
        address: [d.clinicName, d.village, d.mandal, d.district]
          .filter(Boolean)
          .join(', '),
        lat: coords.lat,
        lng: coords.lng,
        distanceKm: haversineKm(originLat, originLng, coords.lat, coords.lng),
        rating: d.ratingAvg > 0 ? d.ratingAvg : undefined,
        ratingCount: d.ratingCount > 0 ? d.ratingCount : undefined,
        phone: d.mobile || d.whatsapp || undefined,
        isVerified: true,
        verifiedSource: 'doctor',
        feeRs: d.feeRs || undefined,
        isOnline: d.isOnline,
        qualification: d.qualification || undefined,
      });
    }

    const filtered = [...verifiedList, ...publicStores].filter((s) =>
      matchesFilter(s, filter, verifiedOnly)
    );
    return sortStores(filtered);
  })();

  const combinedSignature = combinedStores.map((s) => s.id).join('|');
  useEffect(() => {
    callbacksRef.current.onResults(combinedStores);
  }, [combinedSignature, resolvedOrigin.lat, resolvedOrigin.lng, filter, verifiedOnly]);

  // Pan smoothly to selected store from list tap
  useEffect(() => {
    if (!map || !selectedId) return;
    const hit = combinedStores.find((s) => s.id === selectedId);
    if (hit) {
      map.panTo({ lat: hit.lat, lng: hit.lng });
    }
  }, [map, selectedId, combinedSignature]);

  return (
    <>
      {gpsReady && (
        <AdvancedMarker
          position={resolvedOrigin}
          title={te ? 'మీ స్థానం' : 'Your Location'}
          zIndex={10}
        >
          <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] shadow-md">
            <span className="h-2 w-2 rounded-full bg-white" />
          </div>
        </AdvancedMarker>
      )}

      {combinedStores.map((s) => (
        <StoreMarker
          key={s.id}
          store={s}
          selected={selectedId === s.id}
          te={te}
          onSelect={(id) => onSelect(id)}
          onClose={() => onSelect(null)}
          onAskDoctor={onAskDoctor}
        />
      ))}
    </>
  );
}

interface VetLocatorScreenProps {
  language: Language;
  batches?: Batch[];
  consultations?: ConsultationCase[];
  currentUid?: string;
  farmerName?: string;
  farmerMobile?: string;
  farmerArea?: string;
  onRequireLogin?: () => void;
  onCreateConsultation?: (record: ConsultationCase, initialMessage: ConsultationMessage) => void;
  onDeleteConsultation?: (id: string) => void;
  onBack: () => void;
}

export function VetLocatorScreen({
  language,
  batches = [],
  consultations = [],
  currentUid,
  farmerName,
  farmerMobile,
  farmerArea,
  onRequireLogin,
  onCreateConsultation,
  onDeleteConsultation,
  onBack,
}: VetLocatorScreenProps) {
  const te = language === 'te';
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [activeTab, setActiveTab] = useState<'map' | 'ask'>('map');
  const [center, setCenter] = useState(TELANGANA_AP_OVERVIEW);
  const [locationMode, setLocationMode] = useState<'none' | 'gps' | 'query'>('none');
  const [searchInput, setSearchInput] = useState('');
  const [areaQuery, setAreaQuery] = useState('');
  const [filter, setFilter] = useState<StoreFilter>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [searchNonce, setSearchNonce] = useState(0);

  const [verifiedPartners, setVerifiedPartners] = useState<PartnerRecord[]>([]);
  const [approvedDoctors, setApprovedDoctors] = useState<VetDoctorProfile[]>([]);
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [gpsReady, setGpsReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const gpsAttemptedRef = useRef(false);

  // Live Firestore subscriptions for Admin-approved KodiMitra partners & vet doctors
  useEffect(() => {
    const unsubPartners = subscribeApprovedPartners(
      (list) => setVerifiedPartners(list),
      () => {}
    );
    const unsubDoctors = subscribeApprovedDoctors(
      (list) => setApprovedDoctors(list),
      () => {}
    );
    return () => {
      unsubPartners();
      unsubDoctors();
    };
  }, []);

  const locationLabel =
    locationMode === 'gps'
      ? te
        ? 'మీ ప్రస్తుత GPS స్థానం'
        : 'Your live GPS location'
      : locationMode === 'query' && areaQuery
        ? areaQuery
        : te
          ? 'GPS లొకేషన్ ఆన్ చేయండి'
          : 'Enable GPS location';

  const requestGPSLocation = (silentOnFail: boolean) => {
    setLocating(true);
    if (!silentOnFail) setErrorMsg('');
    requestCurrentGps(
      (coords) => {
        setCenter(coords);
        setAreaQuery('');
        setSearchInput('');
        setLocationMode('gps');
        setSearchNonce((n) => n + 1);
        setLocating(false);
        setGpsReady(true);
      },
      (msg) => {
        setLocating(false);
        if (!silentOnFail) {
          setErrorMsg(msg);
        }
      },
      te,
      { highAccuracy: false }
    );
  };

  // Auto-detect farmer GPS once on screen open so map immediately shows nearby Vet, Medical & Hatcheries
  useEffect(() => {
    if (gpsAttemptedRef.current) return;
    gpsAttemptedRef.current = true;
    requestGPSLocation(true);
  }, []);

  const handleUseGPS = () => {
    requestGPSLocation(false);
  };

  const handleSearchArea = (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setAreaQuery(q);
    setLocationMode('query');
    setSelectedId(null);
    setGpsReady(true);
    setSearchNonce((n) => n + 1);
  };

  const verifiedCount = stores.filter((s) => s.isVerified).length;
  const vetCount = stores.filter((s) => s.kind === 'vet').length;
  const medCount = stores.filter((s) => s.kind === 'medical').length;
  const hatchCount = stores.filter((s) => s.kind === 'hatchery').length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#14532D] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <button
          type="button"
          onClick={handleUseGPS}
          disabled={locating}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white shadow-xs disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          <span>{te ? 'నా లొకేషన్' : 'Use GPS'}</span>
        </button>
      </div>

      <div>
        <h1 className="text-[21px] font-extrabold leading-tight text-[#14532D]">
          {te
            ? '🏥 వెట్ డాక్టర్ · మెడికల్ · హ్యాచరీ'
            : '🏥 Vet, Medical & Hatchery'}
        </h1>
        <p className="text-xs font-semibold text-[#4B5C50]">
          {te
            ? 'GPS ద్వారా దగ్గరలో ఉన్న పశు వైద్యులు, మందుల షాపులు & హ్యాచరీలు'
            : 'Live GPS map for nearby vets, medical stores & hatcheries'}
        </p>
      </div>

      {/* Free Emergency Vet Ambulance Strip (1962) */}
      <a
        href="tel:1962"
        className="flex items-center justify-between gap-3 rounded-[20px] bg-[#14532D] px-4 py-3 text-white shadow-sm"
      >
        <div>
          <p className="text-sm font-extrabold">
            {te ? '1962 ఉచిత పశు వైద్య అంబులెన్స్' : '1962 Free Vet Helpline'}
          </p>
          <p className="text-[11px] text-[#FFE082]">
            {te ? 'తెలంగాణ & AP ప్రభుత్వ అత్యవసర సేవ' : 'Toll-free Telangana & AP service'}
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF7A00] text-white">
          <PhoneCall className="h-5 w-5" />
        </div>
      </a>

      {/* 2-Tab Switcher: Nearby Map vs Ask a Doctor */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EAE0C8] bg-[#FFF8E1]/80 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-extrabold transition-colors ${
            activeTab === 'map'
              ? 'bg-[#14532D] text-white shadow-xs'
              : 'text-[#4B5C50]'
          }`}
        >
          <MapPin className="h-4 w-4" />
          <span>{te ? 'సమీప వెట్ మ్యాప్' : 'Nearby Map'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ask')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-extrabold transition-colors ${
            activeTab === 'ask'
              ? 'bg-[#F97316] text-white shadow-xs'
              : 'text-[#9A3412]'
          }`}
        >
          <Stethoscope className="h-4 w-4" />
          <span>{te ? 'డాక్టర్‌ను అడగండి' : 'Ask a Doctor'}</span>
        </button>
      </div>

      {activeTab === 'ask' ? (
        <AskDoctorPanel
          language={language}
          batches={batches}
          consultations={consultations}
          nearbyVets={stores
            .filter((s) => s.kind === 'vet')
            .map((s) => ({
              id: s.id,
              name: s.name,
              address: s.address,
              phone: s.phone,
              distanceKm: s.distanceKm,
            }))}
          currentUid={currentUid}
          farmerName={farmerName}
          farmerMobile={farmerMobile}
          farmerArea={farmerArea}
          onRequireLogin={onRequireLogin}
          onCreateConsultation={(rec, msg) => onCreateConsultation?.(rec, msg)}
          onDeleteConsultation={(id) => onDeleteConsultation?.(id)}
        />
      ) : (
        <>
      {/* Search Village / Town / City */}
      <form onSubmit={handleSearchArea} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              te ? 'ఊరు / జిల్లా పేరు (ఉదా: కరీంనగర్)' : 'Search town/city (e.g. Karimnagar)'
            }
            className="min-h-[46px] w-full rounded-2xl border border-[#EAE0C8] bg-white pl-9 pr-3 text-sm font-bold text-[#1A1F1C]"
          />
        </div>
        <button
          type="submit"
          className="min-h-[46px] shrink-0 rounded-2xl bg-[#FF7A00] px-4 text-xs font-extrabold text-white shadow-xs"
        >
          {te ? 'వెతకండి' : 'Search'}
        </button>
      </form>

      {/* 4 Category Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { id: 'all', te: 'అన్ని', en: 'All' },
            { id: 'vet', te: '🏥 వెట్', en: '🏥 Vet' },
            { id: 'medical', te: '💊 మెడికల్', en: '💊 Med' },
            { id: 'hatchery', te: '🐣 హ్యాచరీ', en: '🐣 Hatch' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setSelectedId(null);
              }}
              className={`min-h-[40px] rounded-xl px-1 text-[11px] font-extrabold transition-colors ${
                active
                  ? 'bg-[#14532D] text-white shadow-xs'
                  : 'border border-[#EAE0C8] bg-white text-[#4B5C50]'
              }`}
            >
              {te ? tab.te : tab.en}
            </button>
          );
        })}
      </div>

      {/* Location indicator + Verified Only toggle */}
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-[#4B5C50]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF7A00]" />
          <span className="truncate">
            {locating
              ? te ? 'మీ GPS స్థానం గుర్తిస్తున్నాం...' : 'Detecting your GPS location...'
              : locationLabel}
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            setVerifiedOnly((v) => !v);
            setSelectedId(null);
          }}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold transition-colors ${
            verifiedOnly
              ? 'border-[#0B4D2E] bg-[#0B4D2E] text-[#FACC15]'
              : 'border-[#EAE0C8] bg-white text-[#0B4D2E]'
          }`}
        >
          <BadgeCheck className="h-3.5 w-3.5" />
          <span>{te ? 'ధృవీకరించినవి' : 'Verified Only'}</span>
        </button>
      </div>

      {/* Google Map Card */}
      {!apiKey ? (
        <div className="ncare-card border-[#FCA5A5] bg-[#FEF2F2] p-4 text-center text-xs font-bold text-[#991B1B]">
          {te
            ? 'Google Maps API key అందుబాటులో లేదు.'
            : 'Google Maps API key is not configured yet.'}
        </div>
      ) : (
        <APIProvider apiKey={apiKey} language={te ? 'te' : 'en'} region="IN">
          <div className="overflow-hidden rounded-[22px] border border-[#EAE0C8] bg-white shadow-sm">
            <div className="h-[250px] w-full">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={center}
                defaultZoom={gpsReady ? 12 : 6}
                gestureHandling="greedy"
                disableDefaultUI
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              >
                <VetMapInner
                  centerLat={center.lat}
                  centerLng={center.lng}
                  gpsReady={gpsReady}
                  areaQuery={areaQuery}
                  filter={filter}
                  verifiedOnly={verifiedOnly}
                  searchNonce={searchNonce}
                  language={language}
                  selectedId={selectedId}
                  verifiedPartners={verifiedPartners}
                  approvedDoctors={approvedDoctors}
                  onSelect={setSelectedId}
                  onResults={(list) => {
                    setStores(list);
                  }}
                  onLoading={setLoading}
                  onError={setErrorMsg}
                  onAskDoctor={() => setActiveTab('ask')}
                />
              </GoogleMap>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF7] px-3 py-2 text-[10px] font-bold text-[#4B5C50]">
              <span className="inline-flex items-center gap-1 font-extrabold text-[#0B4D2E]">
                <span className="inline-flex h-3 w-3 items-center justify-center rounded-full border border-[#FACC15] bg-[#0B4D2E] text-[7px] text-[#FACC15]">
                  ✓
                </span>
                {te ? `ధృవీకరించినవి (${verifiedCount})` : `Verified (${verifiedCount})`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#14532D]" />
                {te ? `వెట్ (${vetCount})` : `Vet (${vetCount})`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF7A00]" />
                {te ? `మెడికల్ (${medCount})` : `Med (${medCount})`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                {te ? `హ్యాచరీ (${hatchCount})` : `Hatchery (${hatchCount})`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                {te ? 'మీరు' : 'You'}
              </span>
            </div>
          </div>
        </APIProvider>
      )}

      {/* Error State */}
      {errorMsg && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#B91C1C]">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              if (gpsReady) {
                setSearchNonce((n) => n + 1);
              } else {
                handleUseGPS();
              }
            }}
            className="shrink-0 rounded-lg bg-[#B91C1C] px-2.5 py-1 text-[11px] font-extrabold text-white"
          >
            {te ? 'మళ్లీ' : 'Retry'}
          </button>
        </div>
      )}

      {/* Complete Live Nearby List */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold text-[#14532D]">
            {te ? '📋 సమీపంలోని పూర్తి జాబితా' : '📋 Nearby Results'}
          </h2>
          <span className="text-xs font-bold text-[#4B5C50]">
            {loading
              ? te ? 'వెతుకుతోంది...' : 'Searching...'
              : `${stores.length} ${te ? 'దొరికాయి' : 'found'}`}
          </span>
        </div>

        {loading && (
          <div className="ncare-card flex items-center justify-center gap-2 p-6 text-sm font-bold text-[#14532D]">
            <Loader2 className="h-5 w-5 animate-spin text-[#FF7A00]" />
            <span>{te ? 'దగ్గరలోని హాస్పిటల్స్ & షాపులు వెతుకుతున్నాం...' : 'Finding nearby vets & stores...'}</span>
          </div>
        )}

        {!loading && stores.length === 0 && !errorMsg && apiKey && (
          <div className="ncare-card space-y-2 p-5 text-center text-xs font-bold text-[#4B5C50]">
            <p>
              {!gpsReady
                ? te
                  ? 'మీ ప్రాంతంలోని వెటర్నరీ డాక్టర్లు చూడటానికి GPS ఆన్ చేయండి లేదా ఊరు పేరు వెతకండి.'
                  : 'Enable GPS or search your village/town to find nearby vets.'
                : te
                  ? 'ఈ ప్రాంతంలో ఫలితాలు దొరకలేదు. వేరే పట్టణం పేరుతో వెతకండి.'
                  : 'No results found here. Try searching a nearby district town.'}
            </p>
            {!gpsReady && (
              <button
                type="button"
                onClick={handleUseGPS}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#14532D] px-4 text-xs font-extrabold text-white"
              >
                <LocateFixed className="h-4 w-4" />
                <span>{te ? 'GPS ఆన్ చేయి' : 'Enable GPS'}</span>
              </button>
            )}
          </div>
        )}

        {stores.map((store) => {
          const badgeClass =
            store.kind === 'vet'
              ? 'bg-[#DCFCE7] text-[#14532D]'
              : store.kind === 'hatchery'
                ? 'bg-[#FEF3C7] text-[#92400E]'
                : store.kind === 'feed'
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : 'bg-[#FFEDD5] text-[#C2410C]';
          const badgeText =
            store.kind === 'vet'
              ? te ? '🏥 వెట్ డాక్టర్' : '🏥 Vet Doctor'
              : store.kind === 'hatchery'
                ? te ? '🐣 హ్యాచరీ' : '🐣 Hatchery'
                : store.kind === 'feed'
                  ? te ? '🌾 ఫీడ్ షాప్' : '🌾 Feed Shop'
                  : te ? '💊 మెడికల్ స్టోర్' : '💊 Medical Store';
          const isSelected = selectedId === store.id;
          return (
            <article
              key={store.id}
              onClick={() => setSelectedId(store.id)}
              className={`ncare-card cursor-pointer p-3.5 transition-colors ${
                isSelected
                  ? 'border-2 border-[#14532D] bg-[#F0FDF4]'
                  : store.isVerified
                    ? 'border border-[#FACC15] bg-[#FFFDF4]'
                    : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {store.isVerified && (
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#0B4D2E] px-2 py-0.5 text-[10px] font-extrabold text-[#FACC15]">
                        <BadgeCheck className="h-3 w-3" />
                        <span>{te ? 'ధృవీకరించబడింది' : 'Verified'}</span>
                      </span>
                    )}
                    <span className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${badgeClass}`}>
                      {badgeText}
                    </span>
                    {store.isOnline && (
                      <span className="rounded-lg bg-[#DCFCE7] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#166534]">
                        {te ? 'ఆన్‌లైన్' : 'Online'}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-[15px] font-extrabold leading-snug text-[#1A1F1C]">
                    {store.name}
                  </h3>
                  {store.qualification && (
                    <p className="text-[11px] font-bold text-[#0B4D2E]">
                      {store.qualification}
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-xl bg-[#FFF8E1] px-2.5 py-1 text-xs font-extrabold text-[#14532D] tabular-nums">
                  {store.distanceKm.toFixed(1)} km
                </span>
              </div>

              {store.address && (
                <p className="mt-1 text-xs font-medium text-[#4B5C50] leading-snug">
                  {store.address}
                </p>
              )}

              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-bold">
                {store.rating !== undefined && (
                  <p className="inline-flex items-center gap-1 text-[#92400E]">
                    <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#EAB308]" />
                    <span>{store.rating.toFixed(1)}</span>
                    {store.ratingCount !== undefined && (
                      <span className="text-[#6B7280]">({store.ratingCount})</span>
                    )}
                  </p>
                )}
                {store.feeRs !== undefined && store.feeRs > 0 && (
                  <span className="text-[#0B4D2E]">
                    {te ? `ఫీజు: ₹${store.feeRs}` : `Fee: ₹${store.feeRs}`}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {store.verifiedSource === 'doctor' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab('ask');
                    }}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] px-3 text-xs font-extrabold text-white"
                  >
                    <Stethoscope className="h-4 w-4" />
                    <span>{te ? 'డాక్టర్‌ను అడగండి' : 'Ask Doctor'}</span>
                  </button>
                )}
                {store.phone && (
                  <a
                    href={`tel:${store.phone}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{te ? 'కాల్ చేయండి' : 'Call'}</span>
                  </a>
                )}

                <a
                  href={
                    store.mapsUri ||
                    `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FF7A00] bg-[#FFF8EB] px-3 text-xs font-extrabold text-[#C2410C]"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>{te ? 'దారి చూపించు' : 'Directions'}</span>
                </a>
              </div>
            </article>
          );
        })}
      </section>
        </>
      )}
    </div>
  );
}
