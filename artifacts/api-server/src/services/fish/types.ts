export type FishHabitat = "freshwater" | "brackish" | "marine";
export type FishEvidence = "observed" | "user" | "range" | "habitat";
export type FishConfidence = "high" | "medium" | "low";
export type RarityTier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

export interface CanonicalFishSpecies {
  speciesKey: string;
  provider: "gbif" | "obis" | "worms" | "fishbase" | "local";
  taxonKey?: string;
  scientificName: string;
  canonicalName: string;
  commonNames: string[];
  displayName: string;
  rank?: string;
  family?: string;
  habitats: FishHabitat[];
  imageUrl?: string;
  sourceLineage: string[];
}

export interface SpeciesEvidenceBreakdown {
  observedCount: number;
  gbifCount: number;
  obisCount: number;
  userCatchCount: number;
  habitatScore: number;
  confidence: FishConfidence;
  evidence: FishEvidence[];
}

export interface NearbyFishSpecies extends CanonicalFishSpecies {
  rarityTier: RarityTier;
  rarityScore: number;
  evidenceBreakdown: SpeciesEvidenceBreakdown;
}

export interface IdentifyFishCandidate {
  scientificName: string;
  commonName?: string;
  confidence: FishConfidence;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  description: string | null;
  legalNote: string | null;
}

export interface IdentifyFishRequest {
  imageBase64: string;
  lat?: number;
  lng?: number;
  waterKind?: string;
  countryCode?: string;
  knownUserSpeciesKeys?: string[];
}

export interface IdentifyFishResponse {
  identified: boolean;
  speciesKey: string | null;
  scientificName: string | null;
  displayName: string | null;
  commonNames: string[];
  confidence: FishConfidence;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  rarityTier: RarityTier | null;
  rarityScore: number | null;
  isNewForUser: boolean;
  habitats: FishHabitat[];
  legalNote: string | null;
  description: string | null;
  sourceLineage: string[];
  warnings: string[];
}

export interface NearbySpeciesQuery {
  lat: number;
  lng: number;
  radiusKm: number;
  waterKind?: string;
  marine?: boolean;
  limit?: number;
}
