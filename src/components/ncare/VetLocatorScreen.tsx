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
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  PhoneCall,
  Search,
  Star,
  Stethoscope,
} from 'lucide-react';
import type { Batch, ConsultationCase, ConsultationMessage, Language } from '../../types';
import { requestCurrentGps } from '../../utils/gps';
import { AskDoctorPanel } from './AskDoctorPanel';

type StoreFilter = 'all' | 'vet' | 'medical' | 'hatchery';

interface NearbyStore {
  id: string;
  name: string;
  kind: 'vet' | 'medical' | 'hatchery';
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  rating?: number;
  ratingCount?: number;
  phone?: string;
  mapsUri?: string;
  openNow?: boolean;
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
}

function StoreMarker({ store, selected, te, onSelect, onClose }: StoreMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pinBg =
    store.kind === 'vet'
      ? '#14532D'
      : store.kind === 'hatchery'
        ? '#D97706'
        : '#FF7A00';
  const kindLabel =
    store.kind === 'vet'
      ? te ? '🏥 వెట్ డాక్టర్' : '🏥 Vet Doctor'
      : store.kind === 'hatchery'
        ? te ? '🐣 హ్యాచరీ' : '🐣 Hatchery'
        : te ? '💊 మెడికల్ స్టోర్' : '💊 Medical Store';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: store.lat, lng: store.lng }}
        title={store.name}
        onClick={() => onSelect(store.id)}
      >
        <Pin
          background={pinBg}
          borderColor={selected ? '#111827' : '#FFFFFF'}
          glyphColor="#FFFFFF"
          scale={selected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {selected && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={onClose}>
          <div className="space-y-1 text-left">
            <p className="text-[10px] font-extrabold text-[#4B5C50]">{kindLabel}</p>
            <p className="text-xs font-extrabold text-[#14532D]">{store.name}</p>
            <p className="text-[11px] text-[#374151]">{store.address}</p>
            <p className="text-[11px] font-bold text-[#FF7A00]">
              {store.distanceKm.toFixed(1)} km
              {store.rating ? ` · ★ ${store.rating.toFixed(1)}` : ''}
            </p>
            {store.mapsUri && (
              <a
                href={store.mapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-[11px] font-extrabold text-[#14532D] underline"
              >
                {te ? 'Google Maps లో చూడండి' : 'Open in Google Maps'}
              </a>
            )}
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
  searchNonce: number;
  language: Language;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onResults: (stores: NearbyStore[]) => void;
  onLoading: (loading: boolean) => void;
  onError: (msg: string) => void;
}

function VetMapInner({
  centerLat,
  centerLng,
  gpsReady,
  areaQuery,
  filter,
  searchNonce,
  language,
  selectedId,
  onSelect,
  onResults,
  onLoading,
  onError,
}: MapInnerProps) {
  const te = language === 'te';
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');

  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [resolvedOrigin, setResolvedOrigin] = useState<{ lat: number; lng: number }>({
    lat: centerLat,
    lng: centerLng,
  });
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const callbacksRef = useRef({ onResults, onLoading, onError });
  callbacksRef.current = { onResults, onLoading, onError };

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
            textQuery: `${cleanQuery} Telangana Andhra Pradesh India`,
            fields: ['location', 'displayName'],
            maxResultCount: 1,
          });
          const firstLoc = geoRes.places?.[0]?.location;
          if (firstLoc) {
            originLat = firstLoc.lat();
            originLng = firstLoc.lng();
          }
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
          }
        }

        // 2. Veterinary & Poultry Medical Stores via Place.searchByText (Places API New)
        if (filter === 'all' || filter === 'medical') {
          const medRes = await Place.searchByText({
            textQuery: cleanQuery
              ? `veterinary medical store poultry medicine near ${cleanQuery}`
              : 'veterinary medical store poultry medicine',
            fields,
            locationBias: { center: origin, radius: 30000 },
            maxResultCount: 10,
          });
          addPlaces(medRes.places, 'medical');
        }

        // 3. Poultry Hatcheries & Chicks Suppliers via Place.searchByText (Places API New)
        if (filter === 'all' || filter === 'hatchery') {
          const hatchRes = await Place.searchByText({
            textQuery: cleanQuery
              ? `poultry hatchery chicks supplier near ${cleanQuery}`
              : 'poultry hatchery chicks supplier',
            fields,
            locationBias: { center: origin, radius: 35000 },
            maxResultCount: 10,
          });
          addPlaces(hatchRes.places, 'hatchery');
        }

        const merged = Object.values(byId).sort((a, b) => a.distanceKm - b.distanceKm);

        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          setResolvedOrigin(origin);
          setStores(merged);
          callbacksRef.current.onResults(merged);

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
          setStores([]);
          callbacksRef.current.onResults([]);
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

  // Pan smoothly to selected store from list tap
  useEffect(() => {
    if (!map || !selectedId) return;
    const hit = stores.find((s) => s.id === selectedId);
    if (hit) {
      map.panTo({ lat: hit.lat, lng: hit.lng });
    }
  }, [map, selectedId, stores]);

  return (
    <>
      <AdvancedMarker
        position={resolvedOrigin}
        title={te ? 'మీ స్థానం' : 'Your Location'}
      >
        <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] shadow-md">
          <span className="h-2 w-2 rounded-full bg-white" />
        </div>
      </AdvancedMarker>

      {stores.map((s) => (
        <StoreMarker
          key={s.id}
          store={s}
          selected={selectedId === s.id}
          te={te}
          onSelect={(id) => onSelect(id)}
          onClose={() => onSelect(null)}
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
  const [locationLabel, setLocationLabel] = useState(
    te ? 'GPS లొకేషన్ ఆన్ చేయండి' : 'Enable GPS location'
  );
  const [searchInput, setSearchInput] = useState('');
  const [areaQuery, setAreaQuery] = useState('');
  const [filter, setFilter] = useState<StoreFilter>('all');
  const [searchNonce, setSearchNonce] = useState(0);

  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [gpsReady, setGpsReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const gpsAttemptedRef = useRef(false);

  const requestGPSLocation = (silentOnFail: boolean) => {
    setLocating(true);
    if (!silentOnFail) setErrorMsg('');
    requestCurrentGps(
      (coords) => {
        setCenter(coords);
        setAreaQuery('');
        setSearchInput('');
        setLocationLabel(
          te ? 'మీ ప్రస్తుత GPS స్థానం' : 'Your live GPS location'
        );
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
    setLocationLabel(q);
    setSelectedId(null);
    setGpsReady(true);
    setSearchNonce((n) => n + 1);
  };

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

      {/* Location indicator */}
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#4B5C50]">
        <MapPin className="h-3.5 w-3.5 text-[#FF7A00]" />
        <span className="truncate">
          {locating
            ? te ? 'మీ GPS స్థానం గుర్తిస్తున్నాం...' : 'Detecting your GPS location...'
            : locationLabel}
        </span>
      </p>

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
                  searchNonce={searchNonce}
                  language={language}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onResults={(list) => {
                    setStores(list);
                  }}
                  onLoading={setLoading}
                  onError={setErrorMsg}
                />
              </GoogleMap>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF7] px-3 py-2 text-[10px] font-bold text-[#4B5C50]">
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
        <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#B91C1C]">
          {errorMsg}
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
                : 'bg-[#FFEDD5] text-[#C2410C]';
          const badgeText =
            store.kind === 'vet'
              ? te ? '🏥 వెట్ డాక్టర్' : '🏥 Vet Doctor'
              : store.kind === 'hatchery'
                ? te ? '🐣 హ్యాచరీ' : '🐣 Hatchery'
                : te ? '💊 మెడికల్ స్టోర్' : '💊 Medical Store';
          const isSelected = selectedId === store.id;
          return (
            <article
              key={store.id}
              onClick={() => setSelectedId(store.id)}
              className={`ncare-card cursor-pointer p-3.5 transition-colors ${
                isSelected ? 'border-2 border-[#14532D] bg-[#F0FDF4]' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${badgeClass}`}>
                    {badgeText}
                  </span>
                  <h3 className="mt-1 text-[15px] font-extrabold leading-snug text-[#1A1F1C]">
                    {store.name}
                  </h3>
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

              {store.rating !== undefined && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#92400E]">
                  <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#EAB308]" />
                  <span>{store.rating.toFixed(1)}</span>
                  {store.ratingCount !== undefined && (
                    <span className="text-[#6B7280]">({store.ratingCount})</span>
                  )}
                </p>
              )}

              <div className="mt-2.5 flex items-center gap-2">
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

                {store.mapsUri && (
                  <a
                    href={store.mapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FF7A00] bg-[#FFF8EB] px-3 text-xs font-extrabold text-[#C2410C]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>{te ? 'దారి చూపించు' : 'Directions'}</span>
                  </a>
                )}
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
