export type FishConfidence = "high" | "medium" | "low";
export type RarityTier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type SpeciesEvidence = "observed" | "user" | "range" | "habitat";

export interface CanonicalSpecies {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  commonNames: string[];
  imageUrl?: string;
  sourceLineage: string[];
}

export function displayNameForSpecies(species: Pick<CanonicalSpecies, "displayName" | "scientificName">): string {
  return species.displayName || species.scientificName;
}

export function confidenceRank(confidence: FishConfidence): number {
  if (confidence === "high") return 3;
  if (confidence === "medium") return 2;
  return 1;
}

export function betterConfidence(a: FishConfidence, b: FishConfidence): FishConfidence {
  return confidenceRank(a) >= confidenceRank(b) ? a : b;
}
