import { apiBaseUrl } from "./apiBaseUrl";
import type { FishConfidence, RarityTier, SpeciesEvidence } from "./speciesCatalog";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface FishIdentifyResult {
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
  habitats: string[];
  legalNote: string | null;
  description: string | null;
  sourceLineage: string[];
  warnings: string[];
}

export interface ExpectedFishSpecies {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  commonNames: string[];
  rarityTier: RarityTier;
  rarityScore: number;
  evidenceBreakdown: {
    observedCount: number;
    gbifCount: number;
    obisCount: number;
    userCatchCount: number;
    habitatScore: number;
    confidence: FishConfidence;
    evidence: SpeciesEvidence[];
  };
  sourceLineage: string[];
}

interface IdentifyParams {
  imageBase64: string;
  lat?: number;
  lng?: number;
  waterKind?: string;
  countryCode?: string;
  knownUserSpeciesKeys: string[];
  fetchImpl?: typeof fetch;
}

interface NearbyParams {
  center: LatLng;
  radiusKm: number;
  waterKind: string;
  marine: boolean;
  fetchImpl?: typeof fetch;
}

function normalizeConfidence(value: unknown): FishConfidence {
  return value === "high" || value === "medium" || value === "low" ? value : "low";
}

function normalizeRarity(value: unknown): RarityTier | null {
  return value === "common" || value === "uncommon" || value === "rare" || value === "epic" || value === "legendary" || value === "mythic"
    ? value
    : null;
}

function normalizeIdentify(data: Partial<FishIdentifyResult>): FishIdentifyResult {
  return {
    identified: data.identified === true,
    speciesKey: data.speciesKey ?? null,
    scientificName: data.scientificName ?? null,
    displayName: data.displayName ?? null,
    commonNames: Array.isArray(data.commonNames) ? data.commonNames : [],
    confidence: normalizeConfidence(data.confidence),
    estimatedLengthCm: typeof data.estimatedLengthCm === "number" ? data.estimatedLengthCm : null,
    estimatedWeightKg: typeof data.estimatedWeightKg === "number" ? data.estimatedWeightKg : null,
    rarityTier: normalizeRarity(data.rarityTier),
    rarityScore: typeof data.rarityScore === "number" ? data.rarityScore : null,
    isNewForUser: data.isNewForUser === true,
    habitats: Array.isArray(data.habitats) ? data.habitats : [],
    legalNote: data.legalNote ?? null,
    description: data.description ?? null,
    sourceLineage: Array.isArray(data.sourceLineage) ? data.sourceLineage : [],
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
  };
}

export async function identifyFishImage(params: IdentifyParams): Promise<FishIdentifyResult> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const baseUrl = apiBaseUrl();
  if (!baseUrl) {
    return normalizeIdentify({
      identified: false,
      confidence: "low",
      warnings: ["Identification IA indisponible. Vous pouvez enregistrer la capture manuellement."],
    });
  }
  try {
    const res = await fetchImpl(`${baseUrl}/fish/identify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        imageBase64: params.imageBase64,
        lat: params.lat,
        lng: params.lng,
        waterKind: params.waterKind,
        countryCode: params.countryCode,
        knownUserSpeciesKeys: params.knownUserSpeciesKeys,
      }),
    });
    if (!res.ok) throw new Error("identify failed");
    return normalizeIdentify(await res.json() as Partial<FishIdentifyResult>);
  } catch {
    return normalizeIdentify({
      identified: false,
      confidence: "low",
      warnings: ["Identification indisponible. Vous pouvez enregistrer la capture manuellement."],
    });
  }
}

export async function fetchNearbyExpectedSpecies(params: NearbyParams): Promise<ExpectedFishSpecies[]> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const baseUrl = apiBaseUrl();
  if (!baseUrl) return [];
  const query = new URLSearchParams({
    lat: String(params.center.lat),
    lng: String(params.center.lng),
    radiusKm: String(params.radiusKm),
    waterKind: params.waterKind,
    marine: String(params.marine),
    limit: "24",
  });
  try {
    const res = await fetchImpl(`${baseUrl}/fish/species-nearby?${query.toString()}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = await res.json() as { species?: ExpectedFishSpecies[] };
    return Array.isArray(data.species) ? data.species : [];
  } catch {
    return [];
  }
}
