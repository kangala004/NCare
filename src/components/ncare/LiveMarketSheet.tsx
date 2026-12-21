import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  MapPin,
  PhoneCall,
  RefreshCw,
  Table2,
  Users,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import { readStorage, writeStorage } from '../../utils/storage';

export interface LiveMarketRow {
  cityTe: string;
  cityEn: string;
  state: 'TS' | 'AP';
  eggPer100: number;
  eggTray12: number;
  naatuKodiPerKg: number;
  broilerPerKg: number;
  feedPerKg: number;
  eggDelta: string;
  chickenDelta: string;
  feedDelta: string;
  trend: 'up' | 'down';
}

export interface LiveMarketSnapshot {
  updatedAt: string;
  region: string;
  isEstimate?: boolean;
  summaryTe: string;
  summaryEn: string;
  markets: LiveMarketRow[];
  sources: Array<{ url: string; title?: string }>;
}

export const LIVE_MARKET_CACHE_KEY = 'ncare_live_market_cache_v1';

interface LiveMarketSheetProps {
  language: Language;
  initialTab: 'table' | 'buyers';
  onClose: () => void;
  onRatesUpdated?: (snapshot: LiveMarketSnapshot) => void;
}

export function LiveMarketSheet({
  language,
  initialTab,
  onClose,
  onRatesUpdated,
}: LiveMarketSheetProps) {
  const te = language === 'te';
  const [tab, setTab] = useState<'table' | 'buyers'>(initialTab);
  const [region, setRegion] = useState<'all' | 'ts' | 'ap'>('all');
  const [snapshot, setSnapshot] = useState<LiveMarketSnapshot | null>(() =>
    readStorage<LiveMarketSnapshot | null>(LIVE_MARKET_CACHE_KEY, null)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchLiveRates = async (targetRegion: 'all' | 'ts' | 'ap', signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/live-market?region=${targetRegion}`, { signal });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : te
              ? 'మార్కెట్ ధరలు లోడ్ కాలేదు.'
              : 'Could not load market rates.'
        );
      }
      const next: LiveMarketSnapshot = {
        updatedAt: data.updatedAt || new Date().toISOString(),
        region: data.region || targetRegion,
        isEstimate: Boolean(data.isEstimate),
        summaryTe: data.summaryTe || '',
        summaryEn: data.summaryEn || '',
        markets: Array.isArray(data.markets) ? data.markets : [],
        sources: Array.isArray(data.sources) ? data.sources : [],
      };
      setSnapshot(next);
      writeStorage(LIVE_MARKET_CACHE_KEY, next);
      onRatesUpdated?.(next);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(
        err instanceof Error
          ? err.message
          : te
            ? 'ఇంటర్నెట్ కనెక్షన్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.'
            : 'Please check your connection and try again.'
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (tab !== 'table' || snapshot) return;
    const controller = new AbortController();
    fetchLiveRates(region, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const buyersList = [
    {
      name: te ? 'శ్రీనివాస్ పౌల్ట్రీ ట్రేడర్స్' : 'Srinivas Poultry Traders',
      area: te ? 'వరంగల్' : 'Warangal',
      phone: '98480 11223',
      rate: te ? 'నాటు కోడి కొనుగోలు' : 'Native chicken buyer',
    },
    {
      name: te ? 'లక్ష్మి నాటు కోళ్ల మార్కెట్' : 'Lakshmi Naatu Kodi Market',
      area: te ? 'హనుమకొండ' : 'Hanamkonda',
      phone: '94401 44556',
      rate: te ? 'గుడ్ల ట్రే హోల్‌సేల్' : 'Egg tray wholesale',
    },
    {
      name: te ? 'రామకృష్ణ ఫార్మ్ బయర్స్' : 'Ramakrishna Farm Buyers',
      area: te ? 'ఖాజీపేట' : 'Kazipet',
      phone: '90005 77889',
      rate: te ? 'లైవ్ కోళ్లు & గుడ్లు' : 'Live birds & eggs',
    },
    {
      name: te ? 'గోదావరి ఆగ్రో ఫీడ్స్' : 'Godavari Agro Feeds',
      area: te ? 'కరీంనగర్' : 'Karimnagar',
      phone: '98662 33441',
      rate: te ? 'మొక్కజొన్న & దాణా సరఫరా' : 'Maize & feed supplier',
    },
  ];

  const visibleRows = (snapshot?.markets ?? []).filter((row) =>
    region === 'all' ? true : row.state.toLowerCase() === region
  );

  const formattedUpdated = snapshot?.updatedAt
    ? new Date(snapshot.updatedAt).toLocaleString(te ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-[24px] bg-[#FFFBF0] shadow-2xl md:max-w-[720px] sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFECE4] bg-white px-4 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#14532D]">
              <Table2 className="h-5 w-5 text-[#FF7A00]" />
              <span>{te ? 'లైవ్ మార్కెట్ ధరలు' : 'Live Market Table'}</span>
            </h2>
            <p className="text-[11px] font-medium text-[#6B7280]">
              {te
                ? 'తెలంగాణ & ఆంధ్రప్రదేశ్ పౌల్ట్రీ, గుడ్లు, దాణా ధరలు'
                : 'Telangana & AP poultry, egg & feed rates'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F4F6] text-[#374151]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Mode Tabs: Live Table | Buyers */}
        <div className="grid grid-cols-2 gap-2 bg-white px-4 pb-3 pt-2 border-b border-[#EFECE4]">
          <button
            type="button"
            onClick={() => setTab('table')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
              tab === 'table'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'bg-[#F3F4F6] text-[#374151]'
            }`}
          >
            <Table2 className="h-4 w-4" />
            <span>{te ? 'లైవ్ ధరల పట్టిక' : 'Live Table'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('buyers')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${
              tab === 'buyers'
                ? 'bg-[#14532D] text-white shadow-xs'
                : 'bg-[#F3F4F6] text-[#374151]'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>{te ? 'కొనుగోలుదారులు' : 'Buyers'}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {tab === 'table' ? (
            <>
              {/* Region filter + Live Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      { id: 'all', te: 'అన్ని', en: 'All' },
                      { id: 'ts', te: 'తెలంగాణ', en: 'TS' },
                      { id: 'ap', te: 'ఆంధ్ర', en: 'AP' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRegion(item.id)}
                      className={`min-h-[36px] rounded-full px-3 text-xs font-bold ${
                        region === item.id
                          ? 'bg-[#FF7A00] text-white'
                          : 'border border-[#E5DEC9] bg-white text-[#4B5C50]'
                      }`}
                    >
                      {te ? item.te : item.en}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => fetchLiveRates(region)}
                  disabled={loading}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3.5 text-xs font-bold text-[#14532D] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {loading
                      ? te ? 'లోడ్ అవుతోంది...' : 'Updating...'
                      : te ? 'లైవ్ అప్‌డేట్' : 'Refresh Live'}
                  </span>
                </button>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#B91C1C]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Summary Strip */}
              {snapshot && (snapshot.summaryTe || snapshot.summaryEn) && (
                <div className="rounded-2xl border border-[#FCD34D] bg-[#FFF3C4] p-3 text-xs">
                  <p className="font-bold text-[#1A1F1C]">
                    {te ? snapshot.summaryTe || snapshot.summaryEn : snapshot.summaryEn || snapshot.summaryTe}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-[#78350F]">
                    {snapshot.isEstimate
                      ? te
                        ? 'ప్రాంతీయ అంచనా ధరలు (బెంచ్‌మార్క్)'
                        : 'Regional benchmark estimate'
                      : te
                        ? 'తాజా శోధన ధరలు'
                        : 'Live search rates'}
                    {formattedUpdated ? ` · ${formattedUpdated}` : ''}
                  </p>
                </div>
              )}

              {/* Live Responsive Table */}
              <div className="overflow-x-auto rounded-[18px] border border-[#EFECE4] bg-white shadow-xs">
                <table className="w-full min-w-[440px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EFECE4] bg-[#14532D] text-[11px] font-bold text-white">
                      <th className="px-3 py-2.5">
                        {te ? 'మార్కెట్' : 'Market'}
                      </th>
                      <th className="px-2.5 py-2.5 text-right">
                        {te ? 'గుడ్డు ట్రే' : 'Eggs (12)'}
                      </th>
                      <th className="px-2.5 py-2.5 text-right">
                        {te ? 'నాటు కోడి/కిలో' : 'Naatu /kg'}
                      </th>
                      <th className="px-2.5 py-2.5 text-right">
                        {te ? 'బ్రాయిలర్/కిలో' : 'Broiler /kg'}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {te ? 'మేత/కిలో' : 'Feed /kg'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E9D2] text-[13px] tabular-nums">
                    {loading && visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-xs font-semibold text-[#6B7280]">
                          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#FF7A00]" />
                          {te
                            ? 'లైవ్ మార్కెట్ ధరలు శోధిస్తున్నాము...'
                            : 'Searching latest poultry & egg rates...'}
                        </td>
                      </tr>
                    ) : visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs font-semibold text-[#6B7280]">
                          {te
                            ? 'లైవ్ అప్‌డేట్ నొక్కి తాజా ధరలు చూడండి.'
                            : 'Tap Refresh Live to fetch current market rates.'}
                        </td>
                      </tr>
                    ) : (
                      visibleRows.map((row, idx) => (
                        <tr
                          key={`${row.cityEn}-${idx}`}
                          className={idx % 2 === 1 ? 'bg-[#FFFDF5]' : 'bg-white'}
                        >
                          <td className="px-3 py-3">
                            <p className="flex items-center gap-1 font-bold text-[#1A1F1C]">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF7A00]" />
                              <span>{te ? row.cityTe : row.cityEn}</span>
                            </p>
                            <p className="pl-4.5 text-[10px] font-medium text-[#6B7280]">
                              {row.cityEn} · {row.state}
                            </p>
                          </td>
                          <td className="px-2.5 py-3 text-right">
                            <p className="font-extrabold text-[#111827]">
                              {row.eggTray12 > 0 ? `₹${row.eggTray12}` : '—'}
                            </p>
                            {row.eggDelta && (
                              <p
                                className={`text-[10px] font-bold ${
                                  row.eggDelta.startsWith('-') ? 'text-[#DC2626]' : 'text-[#16A34A]'
                                }`}
                              >
                                {row.eggDelta}
                              </p>
                            )}
                          </td>
                          <td className="px-2.5 py-3 text-right">
                            <p className="font-extrabold text-[#14532D]">
                              {row.naatuKodiPerKg > 0 ? `₹${row.naatuKodiPerKg}` : '—'}
                            </p>
                            {row.chickenDelta && (
                              <p
                                className={`text-[10px] font-bold ${
                                  row.chickenDelta.startsWith('-') ? 'text-[#DC2626]' : 'text-[#16A34A]'
                                }`}
                              >
                                {row.chickenDelta}
                              </p>
                            )}
                          </td>
                          <td className="px-2.5 py-3 text-right font-bold text-[#374151]">
                            {row.broilerPerKg > 0 ? `₹${row.broilerPerKg}` : '—'}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <p className="font-bold text-[#111827]">
                              {row.feedPerKg > 0 ? `₹${row.feedPerKg}` : '—'}
                            </p>
                            {row.feedDelta && (
                              <p
                                className={`text-[10px] font-bold ${
                                  row.feedDelta.startsWith('-') ? 'text-[#16A34A]' : 'text-[#DC2626]'
                                }`}
                              >
                                {row.feedDelta}
                              </p>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Grounded Search Sources */}
              {snapshot?.sources && snapshot.sources.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-[#EFECE4] bg-white p-3">
                  <p className="text-[11px] font-bold text-[#4B5C50]">
                    {te ? 'సమాచార మూలాలు (Sources)' : 'Sources'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {snapshot.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[10px] font-semibold text-[#14532D] hover:bg-[#DCFCE7]"
                      >
                        <span className="truncate max-w-[180px]">
                          {src.title || src.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-center text-[10px] font-medium text-[#6B7280]">
                {te
                  ? 'ధరలు సూచన మాత్రమే. అమ్మే ముందు స్థానిక మార్కెట్ రేటును నిర్ధారించుకోండి.'
                  : 'Rates are indicative market references. Confirm locally before trading.'}
              </p>
            </>
          ) : (
            <div className="space-y-2.5">
              {buyersList.map((b) => (
                <a
                  key={b.phone}
                  href={`tel:${b.phone.replace(/\s+/g, '')}`}
                  className="flex items-center justify-between rounded-2xl border border-[#EFECE4] bg-white p-3.5 shadow-xs"
                >
                  <div>
                    <p className="text-sm font-bold text-[#1A1F1C]">{b.name}</p>
                    <p className="text-xs text-[#6B7280]">
                      {b.area} · {b.rate}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#14532D] tabular-nums">
                      {b.phone}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]">
                    <PhoneCall className="h-4.5 w-4.5" />
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
