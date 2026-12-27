import { FormEvent, useState } from 'react';
import { Check, ChevronDown, Info, Plus, X } from 'lucide-react';
import {
  BREED_IMAGES,
  BREED_LABELS,
  BREED_OPTIONS,
  getBatchAgeDays,
  getExpectedSaleDays,
} from '../../data/ncareData';
import type { Batch, BatchSource, BreedKey, Language } from '../../types';
import { getTodayISO } from '../../utils/storage';

interface BatchesScreenProps {
  batches: Batch[];
  language: Language;
  onSelectBatch: (id: string) => void;
  onAddBatch: (batch: Batch) => void;
}

export function BatchesScreen({
  batches,
  language,
  onSelectBatch,
  onAddBatch,
}: BatchesScreenProps) {
  const te = language === 'te';
  const [showForm, setShowForm] = useState(false);
  const [breedMenuOpen, setBreedMenuOpen] = useState(false);
  const [healthInfoBatch, setHealthInfoBatch] = useState<Batch | null>(null);

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [initialCount, setInitialCount] = useState('50');
  const [aliveCount, setAliveCount] = useState('');
  const [breed, setBreed] = useState<BreedKey>('aseel');
  const [source, setSource] = useState<BatchSource>('hatchery');
  const [costPerChick, setCostPerChick] = useState('35');

  const totalAlive = batches.reduce((s, b) => s + b.aliveCount, 0);
  const selectedBreedObj =
    BREED_OPTIONS.find((opt) => opt.key === breed) || BREED_OPTIONS[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const initial = Math.max(1, Math.round(Number(initialCount) || 1));
    const parsedAlive =
      aliveCount.trim() === ''
        ? initial
        : Math.min(initial, Math.max(0, Math.round(Number(aliveCount) || 0)));
    const chickCost = Math.max(0, Number(costPerChick) || 0);
    const label = BREED_LABELS[breed][te ? 'te' : 'en'];
    onAddBatch({
      id: `batch-${Date.now()}`,
      name: name.trim() || `${label} ${batches.length + 1}`,
      breed,
      startDate: startDate || getTodayISO(),
      initialCount: initial,
      aliveCount: parsedAlive,
      source,
      costPerChick: chickCost,
      expectedSaleDays: getExpectedSaleDays(breed),
      pricePerBird:
        breed === 'kadaknath'
          ? 380
          : breed === 'aseel'
            ? 450
            : breed === 'giriraja' || breed === 'vanaraja'
              ? 320
              : 350,
      deathLogs: [],
      weightLogs: [],
      completedVaccines: [],
    });
    setName('');
    setInitialCount('50');
    setAliveCount('');
    setStartDate(getTodayISO());
    setSource('hatchery');
    setCostPerChick('35');
    setBreedMenuOpen(false);
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? 'నా బ్యాచ్‌లు' : 'My Batches'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'మీ కోళ్ల సమూహాలు' : 'Your chicken groups'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowForm((prev) => !prev);
            setBreedMenuOpen(false);
          }}
          aria-label={te ? 'బ్యాచ్ జోడించు' : 'Add batch'}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-sm"
        >
          {showForm ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-3.5 p-4">
          <h2 className="text-base font-bold text-[#14532D]">
            {te ? '➕ కొత్త బ్యాచ్ వివరాలు' : '➕ New Batch Details'}
          </h2>
          <div>
            <label htmlFor="nb-name" className="block text-xs font-bold text-[#14532D]">
              {te ? 'బ్యాచ్ పేరు' : 'Batch Name'}
            </label>
            <input
              id="nb-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={te ? 'ఉదా: అసీల్ బ్యాచ్ 1' : 'e.g. Aseel Batch 1'}
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3.5 text-base"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-date" className="block text-xs font-bold text-[#14532D]">
                {te ? '📅 ప్రారంభ తేదీ' : '📅 Start Date'}
              </label>
              <input
                id="nb-date"
                type="date"
                value={startDate}
                max={getTodayISO()}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="nb-cost" className="block text-xs font-bold text-[#14532D]">
                {te ? '💰 పిల్లకు ఖర్చు (₹)' : '💰 Cost per Chick (₹)'}
              </label>
              <input
                id="nb-cost"
                type="number"
                min={0}
                value={costPerChick}
                onChange={(e) => setCostPerChick(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-base font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-initial" className="block text-xs font-bold text-[#14532D]">
                {te ? '🐥 ప్రారంభ సంఖ్య' : '🐥 Initial Count'}
              </label>
              <input
                id="nb-initial"
                type="number"
                min={1}
                value={initialCount}
                onChange={(e) => setInitialCount(e.target.value)}
                required
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-base font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="nb-alive" className="block text-xs font-bold text-[#14532D]">
                {te ? '🐓 ప్రస్తుతం బతికున్నవి' : '🐓 Current Alive'}
              </label>
              <input
                id="nb-alive"
                type="number"
                min={0}
                max={Math.max(1, Number(initialCount) || 1)}
                value={aliveCount}
                onChange={(e) => setAliveCount(e.target.value)}
                placeholder={initialCount || '50'}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-base font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Source Toggle: Hatchery vs Own */}
          <div>
            <span className="block text-xs font-bold text-[#14532D]">
              {te ? '🐣 పిల్లలు ఎక్కడి నుండి?' : '🐣 Source'}
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'hatchery', te: 'హ్యాచరీ', en: 'Hatchery', emoji: '🏭' },
                  { id: 'own', te: 'సొంత కోడి / ఫామ్', en: 'Own Farm', emoji: '🏠' },
                ] as const
              ).map((opt) => {
                const active = source === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSource(opt.id)}
                    className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-[#14532D] text-white shadow-xs'
                        : 'border border-[#D7CCB0] bg-[#FFFDF7] text-[#4B5C50]'
                    }`}
                  >
                    <span aria-hidden="true">{opt.emoji}</span>
                    <span>{te ? opt.te : opt.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Real-Photo Dropdown for Breed (6 requested breeds) */}
          <div className="relative">
            <span className="block text-xs font-bold text-[#14532D]">
              {te ? '🐓 కోళ్ల రకం' : '🐓 Breed'}
            </span>

            <button
              type="button"
              onClick={() => setBreedMenuOpen((prev) => !prev)}
              aria-expanded={breedMenuOpen}
              className="mt-1 flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#14532D]/25 bg-[#FFFDF7] px-2.5 py-2 text-left shadow-xs transition-colors hover:border-[#14532D]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={selectedBreedObj.image}
                  alt={selectedBreedObj.en}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[#EAE0C8] bg-white object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-[#1A1F1C]">
                    {selectedBreedObj.emoji} {te ? selectedBreedObj.te : selectedBreedObj.en}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-[#14532D] transition-transform ${
                  breedMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {breedMenuOpen && (
              <div
                role="listbox"
                aria-label={te ? 'కోళ్ల రకం ఎంచుకోండి' : 'Choose chicken breed'}
                className="mt-2 overflow-hidden rounded-2xl border border-[#EAE0C8] bg-white shadow-xl"
              >
                <div className="max-h-[340px] divide-y divide-[#F2E9D2] overflow-y-auto">
                  {BREED_OPTIONS.map((opt) => {
                    const active = opt.key === breed;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setBreed(opt.key);
                          setBreedMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                          active ? 'bg-[#DCFCE7]/70' : 'hover:bg-[#FFF8E1]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={opt.image}
                            alt={opt.en}
                            className="h-12 w-12 shrink-0 rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] object-cover shadow-xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-bold text-[#1A1F1C]">
                              {opt.emoji} {te ? opt.te : opt.en}
                            </p>
                          </div>
                        </div>
                        {active && (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white">
                            <Check className="h-4 w-4" strokeWidth={2.8} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="min-h-[52px] w-full rounded-2xl bg-[#14532D] text-base font-bold text-white shadow-sm"
          >
            {te ? '✅ బ్యాచ్ సేవ్ చేయి' : '✅ Save Batch'}
          </button>
        </form>
      )}

      {/* Friendly Empty State when farmer has zero batches */}
      {batches.length === 0 && !showForm && (
        <section className="ncare-card border-2 border-dashed border-[#16A34A]/40 bg-[#F0FDF4] p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-2xl">
            🐓
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-[#14532D]">
            {te ? 'ఇంకా కోళ్ల బ్యాచ్ లేదు' : 'No batches yet'}
          </h2>
          <p className="mt-1 text-xs font-semibold text-[#4B5C50]">
            {te
              ? 'మీ నాటుకోళ్ల పెంపకం లెక్కలు ప్రారంభించడానికి మొదటి బ్యాచ్ జోడించండి.'
              : 'Start tracking your native chicken flock by adding your first batch.'}
          </p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-4 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-6 text-sm font-extrabold text-white shadow-sm"
          >
            <Plus className="h-5 w-5" />
            <span>{te ? 'మొదటి బ్యాచ్ జోడించు' : 'Add First Batch'}</span>
          </button>
        </section>
      )}

      {/* Batch Cards */}
      <div className="space-y-3.5">
        {batches.map((batch) => {
          const ageDays = getBatchAgeDays(batch.startDate);
          const ageWeeks = Math.max(1, Math.ceil(ageDays / 7));
          const healthPct =
            batch.initialCount > 0
              ? Math.round((batch.aliveCount / batch.initialCount) * 100)
              : 100;
          const photo = BREED_IMAGES[batch.breed] || BREED_IMAGES.local;
          const breedInfo = BREED_LABELS[batch.breed] || BREED_LABELS.local;
          const scoreTone =
            healthPct >= 90
              ? 'bg-[#DCFCE7] text-[#14532D] border-[#86EFAC]'
              : healthPct >= 80
                ? 'bg-[#FFF3E0] text-[#C2410C] border-[#FDBA74]'
                : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]';

          return (
            <div
              key={batch.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectBatch(batch.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBatch(batch.id);
                }
              }}
              className="ncare-card flex w-full cursor-pointer items-stretch gap-3.5 p-3 text-left transition-transform active:scale-[0.99]"
            >
              <div className="h-[108px] w-[100px] shrink-0 overflow-hidden rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7]">
                <img
                  src={photo}
                  alt={batch.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[17px] font-bold text-[#1A1F1C]">
                      {batch.name}
                    </h2>
                    <p className="text-xs font-semibold text-[#4B5C50]">
                      {breedInfo.emoji} {breedInfo[te ? 'te' : 'en']} ·{' '}
                      <span className="tabular-nums font-bold text-[#1A1F1C]">
                        {batch.aliveCount}/{batch.initialCount}
                      </span>
                    </p>
                    <p className="text-[11.5px] text-[#4B5C50] tabular-nums">
                      {te
                        ? `వయసు: ${ageWeeks} వారాలు (${ageDays} రో.)`
                        : `Age: ${ageWeeks} wks (${ageDays} d)`}
                    </p>
                  </div>

                  {/* Health Score pill with explanation tap */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHealthInfoBatch(batch);
                    }}
                    aria-label={te ? 'ఆరోగ్య స్కోర్ వివరణ' : 'Health score explanation'}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1 text-[10.5px] font-extrabold ${scoreTone}`}
                  >
                    <span className="tabular-nums">{healthPct}%</span>
                    <Info className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>

                {/* Health Score Progress Bar + Label */}
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between text-[10.5px] font-bold text-[#4B5C50]">
                    <span>{te ? 'ఆరోగ్య స్కోర్' : 'Health score'}</span>
                    <span className="font-extrabold text-[#14532D]">
                      {batch.source === 'own'
                        ? te
                          ? '🏠 సొంత'
                          : '🏠 Own'
                        : te
                          ? '🏭 హ్యాచరీ'
                          : '🏭 Hatchery'}
                    </span>
                  </div>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFE7CE]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${healthPct}%`,
                        background:
                          healthPct >= 90
                            ? 'linear-gradient(90deg, #14532D 0%, #22C55E 100%)'
                            : healthPct >= 80
                              ? 'linear-gradient(90deg, #EA580C 0%, #F97316 100%)'
                              : 'linear-gradient(90deg, #B91C1C 0%, #EF4444 100%)',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Total Summary Strip */}
      <div className="ncare-card flex items-center justify-center gap-2.5 px-4 py-3.5 text-center">
        <span className="text-xl" aria-hidden="true">🐓</span>
        <p className="text-sm font-bold text-[#14532D] tabular-nums">
          {te
            ? `మొత్తం: ${totalAlive} కోళ్లు · ${batches.length} బ్యాచ్‌లు`
            : `Total: ${totalAlive} chickens · ${batches.length} batches`}
        </p>
      </div>

      {/* Big Green Add Button */}
      <button
        type="button"
        onClick={() => setShowForm(true)}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[20px] bg-[#14532D] px-5 py-3.5 text-[17px] font-bold text-white shadow-md hover:bg-[#0F4223]"
      >
        <Plus className="h-5 w-5" />
        <span>{te ? 'కొత్త బ్యాచ్ జోడించండి' : 'Add New Batch'}</span>
      </button>

      {/* Health Score Explanation Modal */}
      {healthInfoBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setHealthInfoBatch(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-[24px] bg-[#FFFDF0] p-5 shadow-2xl border border-[#EAE0C8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#14532D]">
                  {te ? 'ఆరోగ్య స్కోర్ వివరణ' : 'Health Score'}
                </h2>
                <p className="text-xs font-semibold text-[#4B5C50]">
                  {healthInfoBatch.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHealthInfoBatch(null)}
                aria-label={te ? 'మూసివేయి' : 'Close'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFE7CE] text-[#14532D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const init = Math.max(1, healthInfoBatch.initialCount);
              const alive = healthInfoBatch.aliveCount;
              const pct = Math.round((alive / init) * 100);
              return (
                <div className="mt-3 space-y-3">
                  <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-3 text-center">
                    <p className="text-3xl font-extrabold text-[#14532D] tabular-nums">{pct}%</p>
                    <p className="mt-1 text-xs font-bold text-[#166534] tabular-nums">
                      {alive} ÷ {init} × 100
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#4B5C50]">
                      {te
                        ? 'బతికున్న కోళ్లు ÷ ప్రారంభ సంఖ్య × 100'
                        : 'Alive birds ÷ Initial birds × 100'}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs font-bold">
                    <li className="flex items-center justify-between rounded-xl bg-[#DCFCE7] px-3 py-2 text-[#14532D]">
                      <span>{te ? 'ఆరోగ్యంగా ఉంది' : 'Healthy'}</span>
                      <span>≥ 90%</span>
                    </li>
                    <li className="flex items-center justify-between rounded-xl bg-[#FFF3E0] px-3 py-2 text-[#C2410C]">
                      <span>{te ? 'గమనించండి' : 'Watch'}</span>
                      <span>80% – 89%</span>
                    </li>
                    <li className="flex items-center justify-between rounded-xl bg-[#FEE2E2] px-3 py-2 text-[#B91C1C]">
                      <span>{te ? 'వెట్ సలహా అవసరం' : 'Alert / Call Vet'}</span>
                      <span>&lt; 80%</span>
                    </li>
                  </ul>
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => setHealthInfoBatch(null)}
              className="mt-4 min-h-[46px] w-full rounded-2xl bg-[#14532D] text-sm font-extrabold text-white"
            >
              {te ? 'సరే' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
