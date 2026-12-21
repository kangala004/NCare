import { FormEvent, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import {
  BREED_IMAGES,
  BREED_LABELS,
  BREED_OPTIONS,
  getBatchAgeDays,
} from '../../data/ncareData';
import type { Batch, BreedKey, Language } from '../../types';
import { getTodayISO } from '../../utils/storage';

interface BatchesScreenProps {
  batches: Batch[];
  language: Language;
  onSelectBatch: (id: string) => void;
  onAddBatch: (batch: Batch) => void;
}

const BADGE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function BatchesScreen({
  batches,
  language,
  onSelectBatch,
  onAddBatch,
}: BatchesScreenProps) {
  const te = language === 'te';
  const [showForm, setShowForm] = useState(false);
  const [breedMenuOpen, setBreedMenuOpen] = useState(false);

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [count, setCount] = useState('50');
  const [breed, setBreed] = useState<BreedKey>('aseel');

  const totalAlive = batches.reduce((s, b) => s + b.aliveCount, 0);
  const selectedBreedObj =
    BREED_OPTIONS.find((opt) => opt.key === breed) || BREED_OPTIONS[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const initial = Math.max(1, Number(count) || 1);
    const label = BREED_LABELS[breed][te ? 'te' : 'en'];
    const letter = BADGE_LETTERS[batches.length % BADGE_LETTERS.length];
    onAddBatch({
      id: `batch-${Date.now()}`,
      name: name.trim() || `బ్యాచ్ ${letter} - ${label}`,
      breed,
      startDate: startDate || getTodayISO(),
      initialCount: initial,
      aliveCount: initial,
      pricePerBird: breed === 'chicks' ? 60 : breed === 'kadaknath' ? 350 : 320,
      deathLogs: [],
      weightLogs: [],
      completedVaccines: [],
    });
    setName('');
    setCount('50');
    setStartDate(getTodayISO());
    setBreedMenuOpen(false);
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#14532D]">
            {te ? '🐓 నా బ్యాచ్‌లు' : '🐓 My Batches'}
          </h1>
          <p className="text-xs font-semibold text-[#4B5C50]">
            {te ? 'My Batches · మీ కోళ్ల సమూహాలు' : 'Your chicken groups'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowForm((prev) => !prev);
            setBreedMenuOpen(false);
          }}
          aria-label="Add batch"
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
              {te ? 'Batch పేరు' : 'Batch Name'}
            </label>
            <input
              id="nb-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={te ? 'ఉదా: బ్యాచ్ D - సోనాలి' : 'e.g. Batch D - Sonali'}
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3.5 text-base"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-date" className="block text-xs font-bold text-[#14532D]">
                {te ? '📅 తేదీ' : '📅 Start Date'}
              </label>
              <input
                id="nb-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="nb-count" className="block text-xs font-bold text-[#14532D]">
                {te ? '🐥 ఎన్ని పిల్లలు' : '🐥 Chicks'}
              </label>
              <input
                id="nb-count"
                type="number"
                min={1}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                required
                className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3 text-base font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Custom Real-Photo Dropdown for కోళ్లు రకం (6 breeds with real PNG/JPG images) */}
          <div className="relative">
            <span className="block text-xs font-bold text-[#14532D]">
              {te ? '🐓 కోళ్లు రకం (Breed)' : '🐓 Chicken Breed'}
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
                    {selectedBreedObj.emoji} {selectedBreedObj.te}
                  </p>
                  <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                    {selectedBreedObj.en}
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
                aria-label="Choose chicken breed"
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
                              {opt.emoji} {opt.te}
                            </p>
                            <p className="text-[11px] font-semibold text-[#4B5C50]">
                              {opt.en}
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
            {te ? '✅ Batch సేవ్ చేయి' : '✅ Save Batch'}
          </button>
        </form>
      )}

      {/* Batch Cards matching reference Phone 2 */}
      <div className="space-y-3.5">
        {batches.map((batch, idx) => {
          const ageDays = getBatchAgeDays(batch.startDate);
          const ageWeeks = Math.max(1, Math.ceil(ageDays / 7));
          const healthPct =
            batch.initialCount > 0
              ? Math.round((batch.aliveCount / batch.initialCount) * 100)
              : 100;
          const letter = BADGE_LETTERS[idx % BADGE_LETTERS.length];
          const isOrangeBadge = idx % 2 === 1;
          const photo = BREED_IMAGES[batch.breed] || BREED_IMAGES.local;
          const breedInfo = BREED_LABELS[batch.breed] || BREED_LABELS.local;

          return (
            <button
              key={batch.id}
              type="button"
              onClick={() => onSelectBatch(batch.id)}
              className="ncare-card flex w-full items-stretch gap-3.5 p-3 text-left transition-transform active:scale-[0.99]"
            >
              <div className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl border border-[#EAE0C8] bg-[#FFFDF7]">
                <img
                  src={photo}
                  alt={batch.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[18px] font-bold text-[#1A1F1C]">
                      {batch.name}
                    </h2>
                    <p className="text-xs font-semibold text-[#4B5C50]">
                      {breedInfo.emoji} {breedInfo[te ? 'te' : 'en']} ·{' '}
                      <span className="tabular-nums font-bold text-[#1A1F1C]">
                        {batch.aliveCount}/{batch.initialCount}
                      </span>
                    </p>
                    <p className="text-xs text-[#4B5C50] tabular-nums">
                      {te
                        ? `వయసు: ${ageWeeks} వారాలు (${ageDays} రో.)`
                        : `Age: ${ageWeeks} wks (${ageDays} d)`}
                    </p>
                  </div>

                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${
                      isOrangeBadge ? 'bg-[#FF7A00]' : 'bg-[#14532D]'
                    }`}
                  >
                    {letter}
                  </span>
                </div>

                {/* Green-Orange Health Progress Bar + % */}
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFE7CE]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${healthPct}%`,
                        background:
                          healthPct >= 92
                            ? 'linear-gradient(90deg, #14532D 0%, #22C55E 100%)'
                            : 'linear-gradient(90deg, #14532D 0%, #FF7A00 100%)',
                      }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-[#14532D] tabular-nums">
                    {healthPct}%
                  </span>
                </div>
              </div>
            </button>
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
    </div>
  );
}
