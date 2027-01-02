import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Compass,
  Search,
  ShieldAlert,
  Stethoscope,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BREEDS_GUIDE_LIST,
  GUIDE_CHAPTERS,
  GUIDE_PARTS,
  SPACE_READY_TABLE,
  STARTER_FLOCK_TABLE,
  VACCINE_GUIDE_TABLE,
  type GuideActionLink,
  type GuideChapter,
  type GuidePartId,
} from '../../data/farmGuideData';
import type { Language } from '../../types';
import { FarmGuideDiagram } from './FarmGuideDiagrams';

const GUIDE_PROGRESS_KEY = 'kodimitra_farm_guide_progress_v1';

interface GuideProgressState {
  readIds: string[];
  savedIds: string[];
}

function loadGuideProgress(): GuideProgressState {
  try {
    const raw = window.localStorage.getItem(GUIDE_PROGRESS_KEY);
    if (!raw) return { readIds: [], savedIds: [] };
    const parsed = JSON.parse(raw) as Partial<GuideProgressState>;
    return {
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds.filter((x) => typeof x === 'string') : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return { readIds: [], savedIds: [] };
  }
}

function saveGuideProgress(state: GuideProgressState): void {
  try {
    window.localStorage.setItem(GUIDE_PROGRESS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function computeSpaceStats(birdsInput: number) {
  const birds = Math.max(10, Math.min(50000, Math.round(birdsInput || 0)));
  const areaSqFt = Math.round(birds * 2.5);
  const widthFt = birds <= 120 ? 10 : birds <= 300 ? 15 : birds <= 600 ? 20 : 25;
  const lengthFt = Math.max(10, Math.ceil(areaSqFt / widthFt));
  const heightFt = birds <= 200 ? 10 : birds <= 700 ? 11 : 12;
  return { birds, areaSqFt, lengthFt, widthFt, heightFt };
}

function formatRupees(n: number): string {
  const rounded = Math.round(n);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

interface FarmCompleteGuideScreenProps {
  language: Language;
  onBack: () => void;
  onOpenReminders: () => void;
  onOpenHealth: () => void;
  onOpenRecords: () => void;
  onOpenMarket: () => void;
}

export function FarmCompleteGuideScreen({
  language,
  onBack,
  onOpenReminders,
  onOpenHealth,
  onOpenRecords,
  onOpenMarket,
}: FarmCompleteGuideScreenProps) {
  const te = language === 'te';

  const [progress, setProgress] = useState<GuideProgressState>(() => loadGuideProgress());
  const [selectedPartId, setSelectedPartId] = useState<GuidePartId | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);

  // Interactive Space Calculator state (Part 1, Ch 3)
  const [spaceBirds, setSpaceBirds] = useState('100');

  // Interactive Cost & Profit Calculator state (Part 2, Ch 8)
  const [profitBirds, setProfitBirds] = useState('100');
  const [chickPrice, setChickPrice] = useState('45');
  const [feedCostPerBird, setFeedCostPerBird] = useState('230');
  const [otherCostTotal, setOtherCostTotal] = useState('4500');
  const [salePricePerBird, setSalePricePerBird] = useState('540');

  useEffect(() => {
    saveGuideProgress(progress);
  }, [progress]);

  const totalChapters = GUIDE_CHAPTERS.length;
  const readSet = useMemo(() => new Set(progress.readIds), [progress.readIds]);
  const savedSet = useMemo(() => new Set(progress.savedIds), [progress.savedIds]);
  const overallPercent = totalChapters > 0 ? Math.round((readSet.size / totalChapters) * 100) : 0;

  const markRead = (id: string) => {
    setProgress((prev) =>
      prev.readIds.includes(id) ? prev : { ...prev, readIds: [...prev.readIds, id] }
    );
  };

  const toggleRead = (id: string) => {
    setProgress((prev) =>
      prev.readIds.includes(id)
        ? { ...prev, readIds: prev.readIds.filter((x) => x !== id) }
        : { ...prev, readIds: [...prev.readIds, id] }
    );
  };

  const toggleSaved = (id: string) => {
    setProgress((prev) =>
      prev.savedIds.includes(id)
        ? { ...prev, savedIds: prev.savedIds.filter((x) => x !== id) }
        : { ...prev, savedIds: [...prev.savedIds, id] }
    );
  };

  const openChapter = (ch: GuideChapter) => {
    setSelectedPartId(ch.partId);
    setSelectedChapterId(ch.id);
    markRead(ch.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActionLink = (link: GuideActionLink) => {
    if (link === 'reminders') onOpenReminders();
    else if (link === 'health') onOpenHealth();
    else if (link === 'records') onOpenRecords();
    else if (link === 'market') onOpenMarket();
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredChapters = useMemo(() => {
    return GUIDE_CHAPTERS.filter((ch) => {
      if (onlySaved && !savedSet.has(ch.id)) return false;
      if (!normalizedQuery) return true;
      const haystack = te
        ? `${ch.titleTe} ${ch.summaryTe} ${ch.keywordsTe} ${ch.pointsTe.join(' ')}`.toLowerCase()
        : `${ch.titleEn} ${ch.summaryEn} ${ch.keywordsEn} ${ch.pointsEn.join(' ')}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [onlySaved, savedSet, normalizedQuery, te]);

  const activeChapter = selectedChapterId
    ? GUIDE_CHAPTERS.find((c) => c.id === selectedChapterId) || null
    : null;

  const activePart = selectedPartId
    ? GUIDE_PARTS.find((p) => p.id === selectedPartId) || null
    : null;

  const spaceStats = useMemo(() => computeSpaceStats(Number(spaceBirds)), [spaceBirds]);

  const profitCalc = useMemo(() => {
    const birds = Math.max(1, Math.round(Number(profitBirds) || 0));
    const chick = Math.max(0, Number(chickPrice) || 0);
    const feedPer = Math.max(0, Number(feedCostPerBird) || 0);
    const other = Math.max(0, Number(otherCostTotal) || 0);
    const salePer = Math.max(0, Number(salePricePerBird) || 0);

    const totalChickCost = birds * chick;
    const totalFeedCost = birds * feedPer;
    const totalCost = totalChickCost + totalFeedCost + other;
    const liveBirdsApprox = Math.max(0, Math.round(birds * 0.95)); // ~5% mortality buffer
    const approxIncome = liveBirdsApprox * salePer;
    const approxProfit = approxIncome - totalCost;
    const costPerBird = birds > 0 ? totalCost / birds : 0;

    return {
      birds,
      liveBirdsApprox,
      totalChickCost,
      totalFeedCost,
      other,
      totalCost,
      approxIncome,
      approxProfit,
      costPerBird,
    };
  }, [profitBirds, chickPrice, feedCostPerBird, otherCostTotal, salePricePerBird]);

  const renderEstimateBanner = () => (
    <div className="flex items-start gap-2 rounded-2xl border border-[#F97316]/40 bg-[#FFF7ED] p-3">
      <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#F97316]" />
      <p className="text-[11.5px] font-bold leading-snug text-[#C2410C]">
        {te
          ? 'ఈ ఖర్చు మరియు లాభం లెక్కలు దాదాపు అంచనా మాత్రమే. కచ్చితమైన హామీ కాదు. ఊరు, దాణా ధర, సంరక్షణ బట్టి మారుతాయి.'
          : 'These cost and profit figures are approximate estimates only, not guaranteed. Actual results depend on local feed prices and care.'}
      </p>
    </div>
  );

  // ================= VIEW 3: CHAPTER DETAIL =================
  if (activeChapter) {
    const partChapters = GUIDE_CHAPTERS.filter((c) => c.partId === activeChapter.partId);
    const idx = partChapters.findIndex((c) => c.id === activeChapter.id);
    const prevChapter = idx > 0 ? partChapters[idx - 1] : null;
    const nextChapter = idx >= 0 && idx < partChapters.length - 1 ? partChapters[idx + 1] : null;
    const globalIdx = GUIDE_CHAPTERS.findIndex((c) => c.id === activeChapter.id);
    const nextAcrossAll =
      !nextChapter && globalIdx >= 0 && globalIdx < GUIDE_CHAPTERS.length - 1
        ? GUIDE_CHAPTERS[globalIdx + 1]
        : nextChapter;

    const isRead = readSet.has(activeChapter.id);
    const isSaved = savedSet.has(activeChapter.id);
    const points = te ? activeChapter.pointsTe : activeChapter.pointsEn;
    const dos = te ? activeChapter.dosTe : activeChapter.dosEn;
    const donts = te ? activeChapter.dontsTe : activeChapter.dontsEn;
    const partMeta = GUIDE_PARTS.find((p) => p.id === activeChapter.partId);

    return (
      <div className="min-h-[calc(100vh-140px)] space-y-3.5 rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => setSelectedChapterId(null)}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.98]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
            <span>{te ? 'వెనుకకు' : 'Back'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSaved(activeChapter.id)}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold shadow-xs active:scale-[0.98] ${
              isSaved
                ? 'bg-[#0B4D2E] text-white'
                : 'border border-[#0B4D2E]/20 bg-white text-[#0B4D2E]'
            }`}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            <span>{te ? (isSaved ? 'సేవ్ అయింది' : 'సేవ్ చేయి') : isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        {/* Title Card */}
        <section className="overflow-hidden rounded-[22px] border border-[#0B4D2E]/12 bg-white shadow-[0_4px_14px_rgba(11,77,46,0.08)]">
          <div className="relative h-[168px] w-full overflow-hidden bg-[#0B4D2E]/10">
            <img
              src={activeChapter.photo}
              alt={te ? activeChapter.titleTe : activeChapter.titleEn}
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B4D2E]/85 via-[#0B4D2E]/25 to-transparent" />
            <div className="absolute bottom-3 left-3.5 right-3.5">
              <p className="text-[11px] font-extrabold text-[#FFE082]">
                {partMeta ? (te ? partMeta.titleTe : partMeta.titleEn) : ''} ·{' '}
                {te ? `భాగం ${activeChapter.number}` : `Chapter ${activeChapter.number}`}
              </p>
              <h1 className="mt-0.5 text-[21px] font-extrabold leading-tight text-white">
                {te ? activeChapter.titleTe : activeChapter.titleEn}
              </h1>
            </div>
          </div>

          <div className="p-4">
            <p className="text-[13px] font-bold leading-relaxed text-[#0B4D2E]">
              {te ? activeChapter.summaryTe : activeChapter.summaryEn}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleRead(activeChapter.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold ${
                  isRead
                    ? 'bg-[#ECFDF3] text-[#0B4D2E] border border-[#0B4D2E]/20'
                    : 'bg-[#FFF7ED] text-[#C2410C] border border-[#F97316]/35'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{te ? (isRead ? 'చదివారు' : 'చదివినట్లు గుర్తుపెట్టు') : isRead ? 'Completed' : 'Mark as Read'}</span>
              </button>
              <span className="text-[11.5px] font-extrabold text-[#4B5C50] tabular-nums">
                {te ? `మొత్తం ${overallPercent}%` : `Overall ${overallPercent}%`}
              </span>
            </div>
          </div>
        </section>

        {/* Custom Offline Single-Language Diagram */}
        {activeChapter.diagramKey && (
          <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-3 shadow-xs">
            <h2 className="mb-2 px-1 text-[13.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'సులభమైన పటం' : 'Visual Diagram'}
            </h2>
            <FarmGuideDiagram
              language={language}
              diagramKey={activeChapter.diagramKey}
              spaceStats={activeChapter.specialWidget === 'space-calc' ? spaceStats : undefined}
            />
          </section>
        )}

        {/* Special Widget 1: Space Calculator (Part 1, Ch 3) */}
        {activeChapter.specialWidget === 'space-calc' && (
          <section className="space-y-3 rounded-[20px] border border-[#0B4D2E]/14 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-[#F97316]" />
              <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
                {te ? 'షెడ్ స్థలం లెక్క' : 'Shed Space Calculator'}
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-[#0B4D2E]">
                {te ? 'కోళ్ళ సంఖ్య వేయండి' : 'Enter Number of Birds'}
              </label>
              <input
                type="number"
                min={10}
                max={50000}
                value={spaceBirds}
                onChange={(e) => setSpaceBirds(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#0B4D2E]/25 bg-[#FFFDF0] px-3.5 text-base font-extrabold text-[#0B4D2E] tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#ECFDF3] p-3 text-center">
                <p className="text-[11px] font-bold text-[#4B5C50]">
                  {te ? 'షెడ్ పొడవు' : 'Shed Length'}
                </p>
                <p className="mt-0.5 text-[18px] font-extrabold text-[#0B4D2E] tabular-nums">
                  {spaceStats.lengthFt} {te ? 'అడుగులు' : 'ft'}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFF7ED] p-3 text-center">
                <p className="text-[11px] font-bold text-[#4B5C50]">
                  {te ? 'షెడ్ వెడల్పు' : 'Shed Width'}
                </p>
                <p className="mt-0.5 text-[18px] font-extrabold text-[#C2410C] tabular-nums">
                  {spaceStats.widthFt} {te ? 'అడుగులు' : 'ft'}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFDF0] border border-[#0B4D2E]/12 p-3 text-center">
                <p className="text-[11px] font-bold text-[#4B5C50]">
                  {te ? 'మధ్య ఎత్తు' : 'Center Height'}
                </p>
                <p className="mt-0.5 text-[18px] font-extrabold text-[#0B4D2E] tabular-nums">
                  {spaceStats.heightFt} {te ? 'అడుగులు' : 'ft'}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFDF0] border border-[#0B4D2E]/12 p-3 text-center">
                <p className="text-[11px] font-bold text-[#4B5C50]">
                  {te ? 'మొత్తం స్థలం' : 'Total Area'}
                </p>
                <p className="mt-0.5 text-[18px] font-extrabold text-[#0B4D2E] tabular-nums">
                  {spaceStats.areaSqFt} {te ? 'చ.అ.' : 'sq.ft'}
                </p>
              </div>
            </div>

            <div className="pt-1">
              <p className="mb-2 text-xs font-extrabold text-[#0B4D2E]">
                {te ? 'సిద్ధమైన స్థలం పట్టిక (100, 500, 1000 కోళ్ళు)' : 'Ready Space Table (100, 500, 1000 Birds)'}
              </p>
              <div className="overflow-x-auto rounded-xl border border-[#0B4D2E]/15">
                <table className="w-full text-left text-[11.5px]">
                  <thead className="bg-[#0B4D2E] text-white">
                    <tr>
                      <th className="px-2.5 py-2 font-extrabold">{te ? 'కోళ్ళు' : 'Birds'}</th>
                      <th className="px-2 py-2 font-extrabold">{te ? 'పొడవు' : 'Length'}</th>
                      <th className="px-2 py-2 font-extrabold">{te ? 'వెడల్పు' : 'Width'}</th>
                      <th className="px-2 py-2 font-extrabold">{te ? 'ఎత్తు' : 'Height'}</th>
                      <th className="px-2 py-2 font-extrabold">{te ? 'మొత్తం' : 'Area'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B4D2E]/10 bg-white">
                    {SPACE_READY_TABLE.map((row) => (
                      <tr key={row.birds} className="tabular-nums">
                        <td className="px-2.5 py-2 font-extrabold text-[#0B4D2E]">{row.birds}</td>
                        <td className="px-2 py-2 font-bold text-[#0B4D2E]">{row.lengthFt} {te ? 'అ.' : 'ft'}</td>
                        <td className="px-2 py-2 font-bold text-[#0B4D2E]">{row.widthFt} {te ? 'అ.' : 'ft'}</td>
                        <td className="px-2 py-2 font-bold text-[#0B4D2E]">{row.heightFt} {te ? 'అ.' : 'ft'}</td>
                        <td className="px-2 py-2 font-extrabold text-[#C2410C]">{row.areaSqFt} {te ? 'చ.అ.' : 'sq.ft'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Special Widget 2: Breeds Gallery (Part 2, Ch 1) */}
        {activeChapter.specialWidget === 'breeds' && (
          <section className="space-y-2.5">
            {BREEDS_GUIDE_LIST.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-3 rounded-[20px] border border-[#0B4D2E]/12 bg-white p-3 shadow-xs"
              >
                <img
                  src={b.photo}
                  alt={te ? b.nameTe : b.nameEn}
                  className="h-20 w-20 shrink-0 rounded-2xl object-cover border border-[#0B4D2E]/10"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[15.5px] font-extrabold text-[#0B4D2E]">
                    {te ? b.nameTe : b.nameEn}
                  </p>
                  <p className="text-[11px] font-bold text-[#4B5C50]">
                    {te ? `బరువు: ${b.weightTe}` : `Weight: ${b.weightEn}`}
                  </p>
                  <p className="text-[11px] font-bold text-[#4B5C50]">
                    {te ? `గుడ్లు: ${b.eggsTe}` : `Eggs: ${b.eggsEn}`}
                  </p>
                  <p className="text-[11.5px] font-extrabold text-[#C2410C]">
                    {te ? b.priceTe : b.priceEn}
                  </p>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Special Widget 3: Starter Flock Size Table (Part 2, Ch 2) */}
        {activeChapter.specialWidget === 'starter-table' && (
          <section className="space-y-2.5 rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-xs">
            <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
              {te ? '50, 100, 500 కోళ్ళ దాదాపు ఖర్చు, లాభం పట్టిక' : '50, 100, 500 Birds Approximate Cost & Profit Table'}
            </h2>
            <div className="overflow-x-auto rounded-xl border border-[#0B4D2E]/15">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#0B4D2E] text-white">
                  <tr>
                    <th className="px-2 py-2 font-extrabold">{te ? 'కోళ్ళు' : 'Birds'}</th>
                    <th className="px-2 py-2 font-extrabold">{te ? 'మొత్తం ఖర్చు' : 'Total Cost'}</th>
                    <th className="px-2 py-2 font-extrabold">{te ? 'ఆదాయం' : 'Income'}</th>
                    <th className="px-2 py-2 font-extrabold">{te ? 'లాభం' : 'Profit'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B4D2E]/10 bg-white tabular-nums">
                  {STARTER_FLOCK_TABLE.map((row) => (
                    <tr key={row.birds}>
                      <td className="px-2 py-2.5 font-extrabold text-[#0B4D2E]">{row.birds}</td>
                      <td className="px-2 py-2.5 font-bold text-[#0B4D2E]">{formatRupees(row.totalCost)}</td>
                      <td className="px-2 py-2.5 font-bold text-[#0B4D2E]">{formatRupees(row.approxIncome)}</td>
                      <td className="px-2 py-2.5 font-extrabold text-[#C2410C]">{formatRupees(row.approxProfit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Special Widget 4: Vaccination Schedule Table (Part 2, Ch 5) */}
        {activeChapter.specialWidget === 'vaccine-table' && (
          <section className="space-y-3 rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-xs">
            <h2 className="text-[14.5px] font-extrabold text-[#0B4D2E]">
              {te ? 'రోజుల వారీగా టీకా పట్టిక' : 'Day-Wise Vaccination List'}
            </h2>
            <div className="space-y-2">
              {VACCINE_GUIDE_TABLE.map((v, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#0B4D2E]/12 bg-[#FFFDF0] px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#0B4D2E] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {te ? v.dayTe : v.dayEn}
                    </span>
                    <span className="text-[11px] font-bold text-[#C2410C]">
                      {te ? v.wayTe : v.wayEn}
                    </span>
                  </div>
                  <p className="mt-1 text-[13.5px] font-extrabold text-[#0B4D2E]">
                    {te ? v.nameTe : v.nameEn}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Special Widget 5: Cost & Profit Calculator (Part 2, Ch 8) */}
        {activeChapter.specialWidget === 'profit-calc' && (
          <section className="space-y-3 rounded-[20px] border border-[#0B4D2E]/14 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#F97316]" />
              <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
                {te ? 'ఖర్చు మరియు లాభం లెక్క' : 'Cost & Profit Calculator'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
                  {te ? 'కోళ్ళ సంఖ్య' : 'Number of Birds'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={profitBirds}
                  onChange={(e) => setProfitBirds(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
                  {te ? 'ఒక పిల్ల ధర (₹)' : 'Price per Chick (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={chickPrice}
                  onChange={(e) => setChickPrice(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
                  {te ? 'ఒక కోడికి దాణా ఖర్చు (₹)' : 'Feed Cost per Bird (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={feedCostPerBird}
                  onChange={(e) => setFeedCostPerBird(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
                  {te ? 'ఇతర ఖర్చులు (₹)' : 'Other Costs (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={otherCostTotal}
                  onChange={(e) => setOtherCostTotal(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
                  {te ? 'ఒక కోడి అమ్మకం ధర (₹)' : 'Selling Price per Bird (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={salePricePerBird}
                  onChange={(e) => setSalePricePerBird(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-extrabold text-[#0B4D2E] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
              <div className="rounded-xl bg-[#FFFDF0] border border-[#0B4D2E]/15 p-2.5">
                <p className="text-[10px] font-bold text-[#4B5C50]">
                  {te ? 'మొత్తం ఖర్చు' : 'Total Cost'}
                </p>
                <p className="mt-0.5 text-[14px] font-extrabold text-[#0B4D2E]">
                  {formatRupees(profitCalc.totalCost)}
                </p>
              </div>
              <div className="rounded-xl bg-[#ECFDF3] p-2.5">
                <p className="text-[10px] font-bold text-[#4B5C50]">
                  {te ? 'దాదాపు ఆదాయం' : 'Approx. Income'}
                </p>
                <p className="mt-0.5 text-[14px] font-extrabold text-[#0B4D2E]">
                  {formatRupees(profitCalc.approxIncome)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFF7ED] border border-[#F97316]/35 p-2.5">
                <p className="text-[10px] font-bold text-[#C2410C]">
                  {te ? 'దాదాపు లాభం' : 'Approx. Profit'}
                </p>
                <p className="mt-0.5 text-[14px] font-extrabold text-[#C2410C]">
                  {formatRupees(profitCalc.approxProfit)}
                </p>
              </div>
            </div>

            <p className="text-[11px] font-semibold text-[#4B5C50]">
              {te
                ? `ఒక కోడికి దాదాపు ఖర్చు: ${formatRupees(profitCalc.costPerBird)} · 5% మరణాలు తగ్గించి అంచనా వేసిన కోళ్ళు: ${profitCalc.liveBirdsApprox}`
                : `Approx. cost per bird: ${formatRupees(profitCalc.costPerBird)} · Estimated surviving birds (5% buffer): ${profitCalc.liveBirdsApprox}`}
            </p>
          </section>
        )}

        {/* Health Safety Notice (Part 2, Ch 6) */}
        {activeChapter.showHealthSafetyNote && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#F97316]/40 bg-[#FFF7ED] p-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F97316]" />
            <p className="text-[12px] font-bold leading-snug text-[#C2410C]">
              {te
                ? 'తప్పు మందు సలహా ఇక్కడ ఇవ్వడం లేదు. సరైన మందు మరియు మోతాదు కోసం ఎల్లప్పుడూ ఆరోగ్య విభాగం చూడండి లేదా పశువైద్యుడిని సంప్రదించండి.'
                : 'No medicine dosages are guessed here. Always open the Health section or consult a licensed vet for accurate dosing.'}
            </p>
          </div>
        )}

        {/* Estimate Disclaimer Banner */}
        {activeChapter.showEstimateNote && renderEstimateBanner()}

        {/* Easy Points Card */}
        <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-xs">
          <h2 className="text-[15px] font-extrabold text-[#0B4D2E]">
            {te ? 'ముఖ్యమైన విషయాలు' : 'Key Points'}
          </h2>
          <ul className="mt-2.5 space-y-2">
            {points.map((pt, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px] font-semibold leading-relaxed text-[#1A1F1C]">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4D2E] text-[10px] font-extrabold text-white">
                  {i + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Action Link Button */}
        {activeChapter.actionLink && (
          <button
            type="button"
            onClick={() => handleActionLink(activeChapter.actionLink as GuideActionLink)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B4D2E] px-4 text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            {activeChapter.actionLink === 'reminders' && <BellRing className="h-4.5 w-4.5" />}
            {activeChapter.actionLink === 'health' && <Stethoscope className="h-4.5 w-4.5" />}
            {activeChapter.actionLink === 'records' && <ClipboardList className="h-4.5 w-4.5" />}
            {activeChapter.actionLink === 'market' && <Store className="h-4.5 w-4.5" />}
            <span>
              {activeChapter.actionLink === 'reminders'
                ? te
                  ? 'గుర్తు పెట్టుకో'
                  : 'Set Reminder'
                : activeChapter.actionLink === 'health'
                  ? te
                    ? 'ఆరోగ్య విభాగం చూడండి'
                    : 'Open Health Section'
                  : activeChapter.actionLink === 'records'
                    ? te
                      ? 'ఫారం రికార్డులు తెరువు'
                      : 'Open Farm Records'
                    : te
                      ? 'కోడిమిత్ర మార్కెట్ తెరువు'
                      : 'Open Market'}
            </span>
          </button>
        )}

        {/* Do's & Don'ts */}
        <div className="grid grid-cols-1 gap-2.5">
          <section className="rounded-[20px] border border-[#0B4D2E]/18 bg-[#ECFDF3] p-4">
            <h3 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0B4D2E]">
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>{te ? 'చేయాలి' : 'Do'}</span>
            </h3>
            <ul className="mt-2 space-y-1.5">
              {dos.map((item, i) => (
                <li key={i} className="text-[12.5px] font-bold leading-snug text-[#0B4D2E]">
                  • {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[20px] border border-[#F97316]/35 bg-[#FFF7ED] p-4">
            <h3 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#C2410C]">
              <AlertTriangle className="h-4.5 w-4.5" />
              <span>{te ? 'చేయకూడదు' : "Don't"}</span>
            </h3>
            <ul className="mt-2 space-y-1.5">
              {donts.map((item, i) => (
                <li key={i} className="text-[12.5px] font-bold leading-snug text-[#C2410C]">
                  • {item}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Previous / Next Navigation */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={!prevChapter}
            onClick={() => prevChapter && openChapter(prevChapter)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{te ? 'మునుపటి భాగం' : 'Previous'}</span>
          </button>
          <button
            type="button"
            disabled={!nextAcrossAll}
            onClick={() => nextAcrossAll && openChapter(nextAcrossAll)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#F97316] px-3 text-xs font-extrabold text-white shadow-sm disabled:opacity-40"
          >
            <span>{te ? 'తర్వాతి భాగం' : 'Next Chapter'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // ================= VIEW 2: PART CHAPTER LIST =================
  if (activePart) {
    const partChapters = GUIDE_CHAPTERS.filter((c) => c.partId === activePart.id);
    const readCount = partChapters.filter((c) => readSet.has(c.id)).length;
    const pct = Math.round((readCount / partChapters.length) * 100);

    return (
      <div className="min-h-[calc(100vh-140px)] space-y-3.5 rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
        <div className="flex items-center gap-2.5 px-1">
          <button
            type="button"
            onClick={() => setSelectedPartId(null)}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.98]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
            <span>{te ? 'వెనుకకు' : 'Back'}</span>
          </button>
          <h1 className="truncate text-[18px] font-extrabold text-[#0B4D2E]">
            {te ? activePart.titleTe : activePart.titleEn}
          </h1>
        </div>

        {/* Part Progress Card */}
        <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0B4D2E]">
            <span>{te ? `${readCount} / ${partChapters.length} భాగాలు చదివారు` : `${readCount} / ${partChapters.length} chapters read`}</span>
            <span className="text-[#F97316] tabular-nums">{pct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
            <div className="h-full rounded-full bg-[#0B4D2E] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </section>

        {/* 10 Chapters */}
        <div className="space-y-2.5">
          {partChapters.map((ch) => {
            const isRead = readSet.has(ch.id);
            const isSaved = savedSet.has(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => openChapter(ch)}
                className="flex w-full items-center gap-3 rounded-[20px] border border-[#0B4D2E]/12 bg-white p-3.5 text-left shadow-[0_3px_10px_rgba(11,77,46,0.05)] active:scale-[0.99]"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                    isRead
                      ? 'bg-[#0B4D2E] text-white'
                      : 'bg-[#FFF7ED] text-[#C2410C]'
                  }`}
                >
                  {isRead ? <CheckCircle2 className="h-5 w-5" /> : ch.number}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold leading-tight text-[#0B4D2E]">
                    {te ? ch.titleTe : ch.titleEn}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold text-[#4B5C50]">
                    {te ? ch.summaryTe : ch.summaryEn}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {isSaved && <BookmarkCheck className="h-4 w-4 text-[#F97316]" />}
                  <ChevronRight className="h-4.5 w-4.5 text-[#0B4D2E]/45" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ================= VIEW 1: GUIDE HOME =================
  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
            {te ? 'ఫారం పూర్తి గైడ్' : 'Farm Complete Guide'}
          </h1>
          <p className="truncate text-[11px] font-bold text-[#4B5C50]">
            {te ? 'ఫారం డిజైన్, ఖర్చు, లాభం, అమ్మకం' : 'Design, cost, profit, selling'}
          </p>
        </div>
      </div>

      {/* Overall Reading Progress Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#F97316]" />
            <span className="text-[13px] font-extrabold text-[#0B4D2E]">
              {te ? `మీరు చదివిన శాతం` : 'Your Reading Progress'}
            </span>
          </div>
          <span className="text-[15px] font-extrabold text-[#F97316] tabular-nums">
            {overallPercent}%
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
          <div
            className="h-full rounded-full bg-[#0B4D2E] transition-all"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] font-bold text-[#4B5C50] tabular-nums">
          {te
            ? `${readSet.size} / ${totalChapters} భాగాలు పూర్తి · ${savedSet.size} సేవ్ చేశారు`
            : `${readSet.size} / ${totalChapters} chapters completed · ${savedSet.size} saved`}
        </p>
      </section>

      {/* Search Bar & Saved Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#4B5C50]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={te ? 'పదం వెతకండి (ఉదా: షెడ్, దాణా, టీకా)...' : 'Search chapters (e.g. shed, feed, vaccine)...'}
            className="min-h-[46px] w-full rounded-2xl border border-[#0B4D2E]/20 bg-white pl-10 pr-9 text-sm font-bold text-[#0B4D2E] shadow-xs placeholder:text-[#6B7280]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={te ? 'తొలగించు' : 'Clear'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#4B5C50]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setOnlySaved(false)}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-colors ${
              !onlySaved
                ? 'bg-[#0B4D2E] text-white'
                : 'border border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
            }`}
          >
            {te ? 'అన్ని భాగాలు' : 'All Chapters'}
          </button>
          <button
            type="button"
            onClick={() => setOnlySaved(true)}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
              onlySaved
                ? 'bg-[#F97316] text-white'
                : 'border border-[#0B4D2E]/15 bg-white text-[#0B4D2E]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>
              {te ? `సేవ్ చేసినవి (${savedSet.size})` : `Saved (${savedSet.size})`}
            </span>
          </button>
        </div>
      </div>

      {/* Show Search Results or Saved Chapters directly when active */}
      {(normalizedQuery || onlySaved) ? (
        <div className="space-y-2.5">
          {filteredChapters.length > 0 ? (
            filteredChapters.map((ch) => {
              const isRead = readSet.has(ch.id);
              const isSaved = savedSet.has(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => openChapter(ch)}
                  className="flex w-full items-center gap-3 rounded-[20px] border border-[#0B4D2E]/12 bg-white p-3.5 text-left shadow-xs active:scale-[0.99]"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                      isRead ? 'bg-[#0B4D2E] text-white' : 'bg-[#FFF7ED] text-[#C2410C]'
                    }`}
                  >
                    {isRead ? <CheckCircle2 className="h-4.5 w-4.5" /> : ch.number}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
                      {te ? ch.titleTe : ch.titleEn}
                    </p>
                    <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                      {te ? ch.summaryTe : ch.summaryEn}
                    </p>
                  </div>
                  {isSaved && <BookmarkCheck className="h-4 w-4 shrink-0 text-[#F97316]" />}
                </button>
              );
            })
          ) : (
            <div className="rounded-[20px] border border-[#0B4D2E]/10 bg-white p-6 text-center shadow-xs">
              <Compass className="mx-auto h-8 w-8 text-[#0B4D2E]/35" />
              <p className="mt-2 text-sm font-extrabold text-[#0B4D2E]">
                {onlySaved
                  ? te
                    ? 'ఇంకా ఏ భాగమూ సేవ్ చేయలేదు'
                    : 'No saved chapters yet'
                  : te
                    ? 'సరిపోయే భాగం దొరకలేదు'
                    : 'No matching chapter found'}
              </p>
            </div>
          )}
        </div>
      ) : (
        /* 3 Large Main Guide Cards */
        <div className="space-y-3">
          {GUIDE_PARTS.map((part) => {
            const partChapters = GUIDE_CHAPTERS.filter((c) => c.partId === part.id);
            const doneCount = partChapters.filter((c) => readSet.has(c.id)).length;
            const pct = Math.round((doneCount / partChapters.length) * 100);
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => setSelectedPartId(part.id)}
                className="w-full overflow-hidden rounded-[22px] border border-[#0B4D2E]/14 bg-white text-left shadow-[0_4px_14px_rgba(11,77,46,0.08)] active:scale-[0.99]"
              >
                <div className="relative h-[112px] w-full overflow-hidden">
                  <img
                    src={part.photo}
                    alt={te ? part.titleTe : part.titleEn}
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0B4D2E]/90 via-[#0B4D2E]/55 to-transparent" />
                  <div className="absolute inset-0 flex flex-col justify-center px-4">
                    <span className="w-fit rounded-lg bg-[#F97316] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {te ? `విభాగం ${part.number} · 10 భాగాలు` : `Part ${part.number} · 10 Chapters`}
                    </span>
                    <h2 className="mt-1.5 text-[18px] font-extrabold leading-tight text-white">
                      {te ? part.titleTe : part.titleEn}
                    </h2>
                  </div>
                </div>
                <div className="p-3.5">
                  <p className="text-[12px] font-semibold text-[#4B5C50]">
                    {te ? part.subtitleTe : part.subtitleEn}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFECE4]">
                      <div
                        className="h-full rounded-full bg-[#F97316] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[11px] font-extrabold text-[#0B4D2E] tabular-nums">
                      {doneCount}/{partChapters.length} · {pct}%
                    </span>
                    <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#F97316]" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
