import { buildJournalViewEntries, getJournalMetrics } from './journalViewModel';
import type { CatchEntry } from '@/context/JournalContext';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const catchEntry: CatchEntry = {
  id: 'real-catch',
  type: 'catch',
  date: '2026-05-24T10:00:00.000Z',
  species: 'brochet',
  lengthCm: 84,
  weightKg: 4.2,
  lure: 'Spinnerbait',
  lureColor: 'Naturel',
  technique: 'Linéaire',
  locationName: 'Lac de Saint-Cassien',
  notes: '',
  scoreAtTime: 78,
  photoUri: null,
};

const catchWithoutMeasures: CatchEntry = {
  ...catchEntry,
  id: 'missing-measures',
  lengthCm: null,
  weightKg: null,
};

const entries = buildJournalViewEntries([catchEntry, catchWithoutMeasures]);
const metrics = getJournalMetrics(entries);

entries satisfies Array<{
  id: string;
  speciesKey: string;
  species: string;
  scientificName: string;
  location: string;
  technique: string;
  notes: string;
  lengthCm: number | null;
  weightKg: number | null;
  lengthLabel: string;
  weightLabel: string;
  dateLabel: string;
  favorite: boolean;
  color: string;
}>;

metrics satisfies {
  catches: number;
  recordCm: number;
  totalKg: number;
};

assert(entries[0]?.lengthLabel === '84 cm', 'known length should include unit');
assert(entries[0]?.weightLabel === '4.2 kg', 'known weight should include unit');
assert(entries[1]?.lengthCm === null, 'missing length should stay null');
assert(entries[1]?.weightKg === null, 'missing weight should stay null');
assert(entries[1]?.lengthLabel === 'Non renseigne', 'missing length should display non renseigne');
assert(entries[1]?.weightLabel === 'Non renseigne', 'missing weight should display non renseigne');
assert(metrics.recordCm === 84, 'journal record should ignore missing length');
assert(metrics.totalKg === 4.2, 'journal total weight should ignore missing weight');
