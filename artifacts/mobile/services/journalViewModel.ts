import { SPECIES } from '@/constants/species';
import type { CatchEntry, NoCatchEntry } from '@/context/JournalContext';
import type { CollectionEntry } from '@/services/fishCollection';

export interface JournalViewEntry {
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
}

export interface NoCatchViewEntry {
  id: string;
  location: string;
  durationLabel: string;
  activity: string;
  notes: string;
  dateLabel: string;
}

export interface CollectionViewEntry {
  id: string;
  species: string;
  scientificName: string;
  captures: number;
  bestLengthCm: number | null;
  bestWeightKg: number | null;
  bestLengthLabel: string;
  bestWeightLabel: string;
  rarity: string;
  color: string;
}

const COLOR_BY_SPECIES: Record<string, string> = {
  brochet: '#88AE9A',
  perche: '#75A996',
  carpe: '#BBA37D',
  sandre: '#97A784',
  truite: '#C59B79',
};

const SCIENTIFIC_BY_SPECIES: Record<string, string> = {
  brochet: 'Esox lucius',
  perche: 'Perca fluviatilis',
  carpe: 'Cyprinus carpio',
  sandre: 'Sander lucioperca',
  truite: 'Salmo trutta',
};

const RARITY_LABELS: Record<string, string> = {
  common: 'Commune',
  uncommon: 'Peu commune',
  rare: 'Rare',
  epic: 'Epique',
  legendary: 'Legendaire',
  mythic: 'Mythique',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function positiveNumber(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export function formatLength(lengthCm: number | null): string {
  return lengthCm === null ? 'Non renseigne' : `${Math.round(lengthCm)} cm`;
}

export function formatWeight(weightKg: number | null): string {
  return weightKg === null ? 'Non renseigne' : weightKg.toFixed(1);
}

export function formatWeightWithUnit(weightKg: number | null): string {
  return weightKg === null ? 'Non renseigne' : `${formatWeight(weightKg)} kg`;
}

export function buildJournalViewEntries(catches: CatchEntry[]): JournalViewEntry[] {
  return catches.map((entry, index) => {
    const speciesKey = (entry.speciesKey?.split(':').pop() ?? entry.species).toLowerCase();
    const species = entry.displayName ?? SPECIES[entry.species]?.nameFr ?? entry.species;
    const lengthCm = positiveNumber(entry.lengthCm);
    const weightKg = positiveNumber(entry.weightKg);
    const displayLengthCm = lengthCm === null ? null : Math.round(lengthCm);
    const displayWeightKg = weightKg === null ? null : Number(weightKg.toFixed(1));
    return {
      id: entry.id,
      speciesKey,
      species,
      scientificName: entry.scientificName ?? SCIENTIFIC_BY_SPECIES[speciesKey] ?? 'Poisson',
      location: entry.locationName || 'Spot prive',
      technique: entry.technique || entry.lure || 'Leurre souple',
      notes: entry.notes || "Touche a l'aube pres des herbiers.",
      lengthCm: displayLengthCm,
      weightKg: displayWeightKg,
      lengthLabel: formatLength(displayLengthCm),
      weightLabel: formatWeightWithUnit(displayWeightKg),
      dateLabel: formatDate(entry.date),
      favorite: index === 0 || Boolean(entry.rarityTier && entry.rarityTier !== 'common'),
      color: COLOR_BY_SPECIES[speciesKey] ?? '#88AE9A',
    };
  });
}

export function buildNoCatchViewEntries(noCatches: NoCatchEntry[]): NoCatchViewEntry[] {
  return noCatches.map((entry) => ({
    id: entry.id,
    location: entry.locationName || 'Sortie privee',
    durationLabel: formatDuration(entry.durationMinutes),
    activity: entry.observedActivity || 'Aucune activite notable',
    notes: entry.notes || 'Aucune note',
    dateLabel: formatDate(entry.date),
  }));
}

export function buildCollectionViewEntries(collection: CollectionEntry[]): CollectionViewEntry[] {
  return collection.map((entry) => {
    const speciesKey = entry.speciesKey.split(':').pop()?.toLowerCase() ?? entry.speciesKey.toLowerCase();
    const bestLengthCm = positiveNumber(entry.bestLengthCm);
    const bestWeightKg = positiveNumber(entry.bestWeightKg);
    const displayLengthCm = bestLengthCm === null ? null : Math.round(bestLengthCm);
    const displayWeightKg = bestWeightKg === null ? null : Number(bestWeightKg.toFixed(1));
    return {
      id: entry.speciesKey,
      species: entry.displayName,
      scientificName: entry.scientificName,
      captures: entry.captureCount,
      bestLengthCm: displayLengthCm,
      bestWeightKg: displayWeightKg,
      bestLengthLabel: formatLength(displayLengthCm),
      bestWeightLabel: formatWeightWithUnit(displayWeightKg),
      rarity: RARITY_LABELS[entry.rarityTier] ?? 'Commune',
      color: COLOR_BY_SPECIES[speciesKey] ?? '#88AE9A',
    };
  });
}

export function getJournalMetrics(entries: JournalViewEntry[]) {
  return {
    catches: entries.length,
    recordCm: entries.reduce((max, entry) => Math.max(max, entry.lengthCm ?? 0), 0),
    totalKg: Number(entries.reduce((sum, entry) => sum + (entry.weightKg ?? 0), 0).toFixed(1)),
  };
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h${rest}` : `${hours}h`;
}
