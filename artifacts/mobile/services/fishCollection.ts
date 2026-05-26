import { betterConfidence, type FishConfidence, type RarityTier } from "./speciesCatalog";

export interface CollectionEntry {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  rarityTier: RarityTier;
  firstCapturedAt: string;
  lastCapturedAt: string;
  captureCount: number;
  bestLengthCm: number | null;
  bestWeightKg: number | null;
  scanConfidenceBest: FishConfidence;
  photoUri: string | null;
  sourceLineage: string[];
}

export interface CollectionCaptureInput {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  rarityTier: RarityTier;
  lengthCm: number | null;
  weightKg: number | null;
  scanConfidence: FishConfidence;
  photoUri: string | null;
  capturedAt: string;
  sourceLineage: string[];
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function maxNullable(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

export function upsertCollectionCapture(entries: CollectionEntry[], input: CollectionCaptureInput): CollectionEntry[] {
  const existing = entries.find((entry) => entry.speciesKey === input.speciesKey);
  if (!existing) {
    return [{
      speciesKey: input.speciesKey,
      scientificName: input.scientificName,
      displayName: input.displayName,
      rarityTier: input.rarityTier,
      firstCapturedAt: input.capturedAt,
      lastCapturedAt: input.capturedAt,
      captureCount: 1,
      bestLengthCm: input.lengthCm,
      bestWeightKg: input.weightKg,
      scanConfidenceBest: input.scanConfidence,
      photoUri: input.photoUri,
      sourceLineage: unique(input.sourceLineage),
    }, ...entries];
  }

  return entries.map((entry) => entry.speciesKey === input.speciesKey
    ? {
        ...entry,
        displayName: input.displayName || entry.displayName,
        rarityTier: input.rarityTier,
        lastCapturedAt: input.capturedAt,
        captureCount: entry.captureCount + 1,
        bestLengthCm: maxNullable(entry.bestLengthCm, input.lengthCm),
        bestWeightKg: maxNullable(entry.bestWeightKg, input.weightKg),
        scanConfidenceBest: betterConfidence(entry.scanConfidenceBest, input.scanConfidence),
        photoUri: input.photoUri ?? entry.photoUri,
        sourceLineage: unique([...entry.sourceLineage, ...input.sourceLineage]),
      }
    : entry
  );
}
