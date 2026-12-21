import { FormEvent, useState } from 'react';
import { Bird, Plus, X } from 'lucide-react';
import { ASSETS, BREED_LABELS, getBatchAgeDays } from '../../data/ncareData';
import type { Batch, BreedKey, Language } from '../../types';
import { getTodayISO } from '../../utils/storage';

interface BatchesScreenProps {
  batches: Batch[];
  language: Language;
  onSelectBatch: (id: string) => void;
  onAddBatch: (batch: Batch) => void;
}

const BATCH_PHOTOS = [ASSETS.hero, ASSETS.rooster, ASSETS.chickCare];
const BADGE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function BatchesScreen({
  batches,
  language,
  onSelectBatch,
  onAddBatch,
}: BatchesScreenProps) {
  const te = language === 'te';
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [count, setCount] = useState('50');
  const [breed, setBreed] = useState<BreedKey>('aseel');

  const totalAlive = batches.reduce((s, b) => s + b.aliveCount, 0);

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
      deathLogs: [],
      weightLogs: [],
      completedVaccines: [],
    });
    setName('');
    setCount('50');
    setStartDate(getTodayISO());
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
            {te ? 'My Batches · మీ కోళ్ల సమూహాలు' : 'Your chicken groups'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          aria-label="Add batch"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-sm"
        >
          {showForm ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="ncare-card space-y-3.5 p-4">
          <h2 className="text-base font-bold text-[#14532D]">
            {te ? 'కొత్త Batch వివరాలు' : 'New Batch Details'}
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
              placeholder={te ? 'ఉదా: బ్యాచ్ C - సోనాలి' : 'e.g. Batch C - Sonali'}
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3.5 text-base"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-date" className="block text-xs font-bold text-[#14532D]">
                {te ? 'తేదీ' : 'Start Date'}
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
                {te ? 'ఎన్ని పిల్లలు' : 'Chicks'}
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

          <div>
            <label htmlFor="nb-breed" className="block text-xs font-bold text-[#14532D]">
              {te ? 'రకం' : 'Breed'}
            </label>
            <select
              id="nb-breed"
              value={breed}
              onChange={(e) => setBreed(e.target.value as BreedKey)}
              className="mt-1 min-h-[48px] w-full rounded-2xl border border-[#D7CCB0] bg-[#FFFDF7] px-3.5 text-base font-bold"
            >
              <option value="aseel">{te ? 'అసీల్ (Aseel)' : 'Aseel'}</option>
              <option value="kadaknath">{te ? 'కడక్‌నాథ్ (Kadaknath)' : 'Kadaknath'}</option>
              <option value="sonali">{te ? 'సోనాలి (Sonali)' : 'Sonali'}</option>
              <option value="local">{te ? 'లోకల్ నాటు (Local)' : 'Local Naatu'}</option>
            </select>
          </div>

          <button
            type="submit"
            className="min-h-[52px] w-full rounded-2xl bg-[#14532D] text-base font-bold text-white"
          >
            {te ? 'Batch సేవ్ చేయి' : 'Save Batch'}
          </button>
        </form>
      )}

      {/* Batch Cards matching reference Phone 2 */}
      <div className="space-y-3.5">
        {batches.map((batch, idx) => {
          const ageDays = getBatchAgeDays(batch.startDate);
          const ageWeeks = Math.max(1, Math.round(ageDays / 7));
          const healthPct =
            batch.initialCount > 0
              ? Math.round((batch.aliveCount / batch.initialCount) * 100)
              : 100;
          const letter = BADGE_LETTERS[idx % BADGE_LETTERS.length];
          const isOrangeBadge = idx % 2 === 1;
          const photo = BATCH_PHOTOS[idx % BATCH_PHOTOS.length];

          return (
            <button
              key={batch.id}
              type="button"
              onClick={() => onSelectBatch(batch.id)}
              className="ncare-card flex w-full items-stretch gap-3.5 p-3 text-left transition-transform active:scale-[0.99]"
            >
              <div className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl border border-[#EAE0C8]">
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
                      {BREED_LABELS[batch.breed][te ? 'te' : 'en']} ·{' '}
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
        <Bird className="h-5 w-5 text-[#FF7A00]" />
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
        <span>{te ? '+ కొత్త Batch జోడించండి' : '+ Add New Batch'}</span>
      </button>
    </div>
  );
}
