import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Loader2, RefreshCw, TrendingUp } from 'lucide-react';
import type { Language } from '../../types';
import { readStorage, writeStorage } from '../../utils/storage';
import {
  LIVE_MARKET_CACHE_KEY,
  type LiveMarketRow,
  type LiveMarketSnapshot,
} from './LiveMarketSheet';

const STALE_CACHE_MS = 6 * 60 * 60 * 1000;

interface LiveMarketRateCardProps {
  language: Language;
  compact?: boolean;
  externalSnapshot?: LiveMarketSnapshot | null;
  onSnapshotUpdated?: (snapshot: LiveMarketSnapshot) => void;
  onOpenFullTable: () => void;
}

function avgField(rows: LiveMarketRow[], key: keyof Pick<LiveMarketRow, 'naatuKodiPerKg' | 'broilerPerKg' | 'eggPer100' | 'eggTray12' | 'feedPerKg'>): number {
  const vals = rows.map((r) => Number(r[key]) || 0).filter((v) => v > 0);
  if (vals.length === 0) return 0;
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
}

function firstValidDelta(rows: LiveMarketRow[], key: 'chickenDelta' | 'eggDelta' | 'feedDelta'): string {
  const match = rows.find((r) => r[key] && r[key] !== '—' && r[key] !== '0');
  return match?.[key] || '';
}

export function LiveMarketRateCard({
  language,
  compact = false,
  externalSnapshot,
  onSnapshotUpdated,
  onOpenFullTable,
}: LiveMarketRateCardProps) {
  const te = language === 'te';
  const [snapshot, setSnapshot] = useState<LiveMarketSnapshot | null>(() =>
    readStorage<LiveMarketSnapshot | null>(LIVE_MARKET_CACHE_KEY, null)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (externalSnapshot && externalSnapshot.updatedAt !== snapshot?.updatedAt) {
      setSnapshot(externalSnapshot);
    }
  }, [externalSnapshot, snapshot?.updatedAt]);

  const fetchRates = useCallback(
    async (force = false, signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const qs = force ? 'region=all&force=1' : 'region=all';
        const res = await fetch(`/api/live-market?${qs}`, { signal });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : te
                ? 'లైవ్ ధరలు లోడ్ కాలేదు.'
                : 'Could not load live rates.'
          );
        }
        const next: LiveMarketSnapshot = {
          updatedAt: data.updatedAt || new Date().toISOString(),
          region: data.region || 'all',
          isEstimate: Boolean(data.isEstimate),
          summaryTe: data.summaryTe || '',
          summaryEn: data.summaryEn || '',
          markets: Array.isArray(data.markets) ? data.markets : [],
          sources: Array.isArray(data.sources) ? data.sources : [],
        };
        setSnapshot(next);
        writeStorage(LIVE_MARKET_CACHE_KEY, next);
        onSnapshotUpdated?.(next);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : te
              ? 'ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
              : 'Check internet and try again.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [onSnapshotUpdated, te]
  );

  useEffect(() => {
    const isStale =
      !snapshot ||
      !snapshot.markets?.length ||
      Date.now() - new Date(snapshot.updatedAt).getTime() > STALE_CACHE_MS;
    if (!isStale) return;
    const controller = new AbortController();
    fetchRates(false, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const rows = snapshot?.markets ?? [];
    const naatu = avgField(rows, 'naatuKodiPerKg');
    const broiler = avgField(rows, 'broilerPerKg');
    const egg100 = avgField(rows, 'eggPer100');
    const egg12 = avgField(rows, 'eggTray12');
    const feed = avgField(rows, 'feedPerKg');
    return {
      naatu,
      broiler,
      egg100,
      egg12,
      feed,
      eggDelta: firstValidDelta(rows, 'eggDelta'),
      chickenDelta: firstValidDelta(rows, 'chickenDelta'),
      feedDelta: firstValidDelta(rows, 'feedDelta'),
      count: rows.length,
    };
  }, [snapshot]);

  const formattedTime = useMemo(() => {
    if (!snapshot?.updatedAt) return '';
    return new Date(snapshot.updatedAt).toLocaleString(te ? 'te-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [snapshot?.updatedAt, te]);

  const tiles = [
    {
      id: 'naatu',
      label: te ? 'నాటు కోడి' : 'Naatu Kodi',
      value: stats.naatu > 0 ? `₹${stats.naatu}` : '—',
      unit: te ? '/కిలో' : '/kg',
      delta: stats.chickenDelta,
      accent: 'text-[#0B4D2E]',
      bg: 'bg-[#F0FDF4] border-[#BBF7D0]',
      positiveGood: true,
    },
    {
      id: 'eggs',
      label: te ? 'గుడ్లు (100)' : 'Eggs (100)',
      value: stats.egg100 > 0 ? `₹${stats.egg100}` : stats.egg12 > 0 ? `₹${stats.egg12}` : '—',
      unit: stats.egg100 > 0 ? '' : te ? '/12' : '/12',
      delta: stats.eggDelta,
      accent: 'text-[#C2410C]',
      bg: 'bg-[#FFF7ED] border-[#FED7AA]',
      positiveGood: true,
    },
    {
      id: 'broiler',
      label: te ? 'బ్రాయిలర్' : 'Broiler',
      value: stats.broiler > 0 ? `₹${stats.broiler}` : '—',
      unit: te ? '/కిలో' : '/kg',
      delta: '',
      accent: 'text-[#1F2937]',
      bg: 'bg-[#FFFDF5] border-[#EAE0C8]',
      positiveGood: true,
    },
    {
      id: 'feed',
      label: te ? 'మేత' : 'Feed',
      value: stats.feed > 0 ? `₹${stats.feed}` : '—',
      unit: te ? '/కిలో' : '/kg',
      delta: stats.feedDelta,
      accent: 'text-[#92400E]',
      bg: 'bg-[#FFFBEB] border-[#FDE68A]',
      positiveGood: false,
    },
  ];

  return (
    <section
      className={`rounded-[20px] border border-[#EAE0C8] bg-white shadow-[0_3px_12px_rgba(11,77,46,0.06)] ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 shrink-0 text-[#F97316]" />
            <h2 className="truncate text-[13.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'లైవ్ మార్కెట్ ధరలు' : 'Live Market Prices'}
            </h2>
            {!loading && stats.count > 0 && !snapshot?.isEstimate && (
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#16A34A]"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="mt-0.5 truncate text-[10px] font-semibold text-[#6B7280]">
            {loading && stats.count === 0
              ? te
                ? 'తాజా ధరలు లోడ్ అవుతున్నాయి...'
                : 'Loading latest market rates...'
              : formattedTime
                ? snapshot?.isEstimate
                  ? te
                    ? `తెలంగాణ & ఆంధ్ర అంచనా ధరలు · ${formattedTime}`
                    : `TS & AP benchmark rates · ${formattedTime}`
                  : te
                    ? `తెలంగాణ & ఆంధ్ర సగటు · ${formattedTime}`
                    : `TS & AP average · ${formattedTime}`
                : te
                  ? 'తెలంగాణ & ఆంధ్రప్రదేశ్ సగటు ధరలు'
                  : 'Telangana & Andhra Pradesh average'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => fetchRates(true)}
            disabled={loading}
            aria-label={te ? 'ధరలు అప్‌డేట్ చేయండి' : 'Refresh live prices'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-[#FFFDF0] text-[#0B4D2E] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenFullTable}
            className="inline-flex min-h-[32px] items-center gap-0.5 rounded-full bg-[#F97316] px-2.5 text-[10.5px] font-extrabold text-white shadow-xs active:scale-[0.98]"
          >
            <span>{te ? 'పట్టిక' : 'Full Table'}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Rate Tiles */}
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        {tiles.map((tile) => {
          const isNeg = tile.delta.startsWith('-');
          const deltaColor = tile.positiveGood
            ? isNeg
              ? 'text-[#DC2626]'
              : 'text-[#16A34A]'
            : isNeg
              ? 'text-[#16A34A]'
              : 'text-[#DC2626]';
          return (
            <button
              key={tile.id}
              type="button"
              onClick={onOpenFullTable}
              className={`rounded-xl border px-1 py-2 text-center transition-transform active:scale-[0.98] ${tile.bg}`}
            >
              <p className="truncate text-[9.5px] font-bold text-[#4B5C50]">
                {tile.label}
              </p>
              <p className={`mt-0.5 text-[13px] font-extrabold leading-tight tabular-nums ${tile.accent}`}>
                {loading && stats.count === 0 ? '...' : tile.value}
              </p>
              {tile.unit ? (
                <p className="text-[8.5px] font-semibold text-[#6B7280]">{tile.unit}</p>
              ) : tile.delta ? (
                <p className={`text-[9px] font-bold tabular-nums ${deltaColor}`}>
                  {tile.delta}
                </p>
              ) : (
                <p className="text-[8.5px] font-semibold text-[#6B7280]">
                  {snapshot?.isEstimate
                    ? te
                      ? 'అంచనా'
                      : 'est.'
                    : te
                      ? 'లైవ్'
                      : 'live'}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Error / Retry Strip */}
      {error && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1.5 text-[10.5px] font-semibold text-[#B91C1C]">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={() => fetchRates(true)}
            className="shrink-0 rounded-md bg-[#B91C1C] px-2 py-0.5 text-[10px] font-bold text-white"
          >
            {te ? 'మళ్లీ' : 'Retry'}
          </button>
        </div>
      )}

      {/* Honest benchmark / live source note */}
      {!compact && snapshot && (snapshot.summaryTe || snapshot.summaryEn) && (
        <p className="mt-2 rounded-xl bg-[#FFFDF0] px-2.5 py-1.5 text-[10.5px] font-semibold leading-snug text-[#4B5C50]">
          {te
            ? snapshot.summaryTe || snapshot.summaryEn
            : snapshot.summaryEn || snapshot.summaryTe}
        </p>
      )}
    </section>
  );
}
