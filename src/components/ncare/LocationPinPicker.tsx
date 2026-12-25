import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';
import { MARKET_LOCATION_PRESETS } from '../../data/marketAdsData';
import type { Language } from '../../types';
import { requestCurrentGps } from '../../utils/gps';

interface LocationPinPickerProps {
  value: { lat: number; lng: number };
  onChange: (coords: { lat: number; lng: number }) => void;
  language: Language;
  readOnly?: boolean;
  label?: string;
  heightClass?: string;
}

function PanToPin({ coords }: { coords: { lat: number; lng: number } }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(coords);
  }, [map, coords.lat, coords.lng]);
  return null;
}

export function LocationPinPicker({
  value,
  onChange,
  language,
  readOnly = false,
  label,
  heightClass = 'h-[210px]',
}: LocationPinPickerProps) {
  const te = language === 'te';
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

  const handleMyLocation = () => {
    setGpsLoading(true);
    setGpsMsg('');
    requestCurrentGps(
      (pos) => {
        setGpsLoading(false);
        onChange({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
        setGpsMsg(
          te
            ? 'మీ GPS లొకేషన్ పిన్ చేయబడింది!'
            : 'My Location pinned successfully!'
        );
      },
      (msg) => {
        setGpsLoading(false);
        setGpsMsg(msg);
      },
      te,
      { highAccuracy: true }
    );
  };

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${value.lat},${value.lng}`;

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleMyLocation}
            disabled={gpsLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-[12px] font-extrabold text-[#FFFDF0] shadow-xs disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" />
            <span>
              {gpsLoading
                ? te ? 'లొకేషన్ వెతుకుతోంది...' : 'Finding...'
                : te ? 'నా లొకేషన్ / My Location' : 'My Location / నా లొకేషన్'}
            </span>
          </button>

          <span className="text-[10.5px] font-bold text-[#14532D] tabular-nums">
            {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
          </span>
        </div>
      )}

      {gpsMsg && (
        <p className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#14532D]">
          {gpsMsg}
        </p>
      )}

      {apiKey ? (
        <APIProvider apiKey={apiKey} language={te ? 'te' : 'en'} region="IN">
          <div className="overflow-hidden rounded-2xl border border-[#14532D]/20 bg-white shadow-xs">
            <div className={`w-full ${heightClass}`}>
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={value}
                defaultZoom={readOnly ? 14 : 12}
                gestureHandling="greedy"
                disableDefaultUI
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onClick={(e) => {
                  if (readOnly || !e.detail.latLng) return;
                  onChange({
                    lat: Number(e.detail.latLng.lat.toFixed(6)),
                    lng: Number(e.detail.latLng.lng.toFixed(6)),
                  });
                }}
              >
                <PanToPin coords={value} />
                <AdvancedMarker
                  position={value}
                  draggable={!readOnly}
                  title={label || 'Farm Location Pin'}
                  onDragEnd={(e) => {
                    if (readOnly || !e.latLng) return;
                    onChange({
                      lat: Number(e.latLng.lat().toFixed(6)),
                      lng: Number(e.latLng.lng().toFixed(6)),
                    });
                  }}
                >
                  <div className="flex items-center gap-1 rounded-full border-2 border-[#FFFDF0] bg-[#F97316] px-2.5 py-1 text-[11px] font-extrabold text-[#FFFDF0] shadow-md">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{readOnly ? (label || 'Farm') : te ? 'పిన్' : 'Pin'}</span>
                  </div>
                </AdvancedMarker>
              </GoogleMap>
            </div>
            <div className="flex items-center justify-between border-t border-[#14532D]/10 bg-[#FFFDF0] px-3 py-1.5 text-[10.5px] font-bold text-[#14532D]">
              <span>
                {readOnly
                  ? te ? 'ఫామ్ GPS పిన్' : 'Farm GPS Location'
                  : te ? 'మ్యాప్ పై ట్యాప్ చేసి లేదా పిన్ లాగి ఎంచుకోండి' : 'Tap map or drag pin to select exact spot'}
              </span>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#F97316] underline"
              >
                <Navigation className="h-3 w-3" />
                <span>{te ? 'మ్యాప్' : 'Open'}</span>
              </a>
            </div>
          </div>
        </APIProvider>
      ) : (
        <div className="space-y-2 rounded-2xl border border-[#14532D]/20 bg-[#FFFDF0] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#14532D]">
              <MapPin className="h-4 w-4 text-[#F97316]" />
              {te ? 'లొకేషన్ పిన్ / Location Pin' : 'Location Pin / లొకేషన్ పిన్'}
            </span>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] px-2.5 py-1 text-[10.5px] font-extrabold text-[#FFFDF0]"
            >
              <Navigation className="h-3 w-3" />
              <span>{te ? 'Google Map లో చూడండి' : 'Open Map'}</span>
            </a>
          </div>

          <p className="text-[11px] font-semibold text-[#14532D]/80 tabular-nums">
            GPS: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
          </p>

          {!readOnly && (
            <>
              <p className="text-[10.5px] font-bold text-[#14532D]/70">
                {te
                  ? 'సమీప పట్టణం ఎంచుకోండి లేదా My Location నొక్కండి:'
                  : 'Select nearest town or tap My Location:'}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {MARKET_LOCATION_PRESETS.slice(0, 6).map((town) => {
                  const isActive =
                    Math.abs(value.lat - town.lat) < 0.02 &&
                    Math.abs(value.lng - town.lng) < 0.02;
                  return (
                    <button
                      key={town.name}
                      type="button"
                      onClick={() => onChange({ lat: town.lat, lng: town.lng })}
                      className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-extrabold ${
                        isActive
                          ? 'border-[#14532D] bg-[#14532D] text-[#FFFDF0]'
                          : 'border-[#14532D]/20 bg-white text-[#14532D]'
                      }`}
                    >
                      {te ? town.te : town.name}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
