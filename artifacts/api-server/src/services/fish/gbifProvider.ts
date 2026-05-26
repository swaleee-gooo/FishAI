import { rarityFromSignals } from "./rarity";
import type { NearbyFishSpecies, NearbySpeciesQuery } from "./types";

interface GbifFacet {
  name: string;
  count: number;
}

interface GbifOccurrenceResponse {
  facets?: Array<{ field?: string; counts?: GbifFacet[] }>;
}

interface GbifSpeciesResponse {
  key?: number;
  scientificName?: string;
  canonicalName?: string;
  vernacularNames?: Array<{ vernacularName?: string; language?: string }>;
  family?: string;
  rank?: string;
}

const GBIF_OCCURRENCE_URL = "https://api.gbif.org/v1/occurrence/search";
const GBIF_SPECIES_URL = "https://api.gbif.org/v1/species";
const GBIF_RAY_FINNED_FISH_TAXON_KEY = "204";

function bboxGeometry(lat: number, lng: number, radiusKm: number): string {
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / Math.max(12, Math.cos((lat * Math.PI) / 180) * 111);
  const minLat = Math.max(-85, lat - latDelta);
  const maxLat = Math.min(85, lat + latDelta);
  const minLng = Math.max(-180, lng - lngDelta);
  const maxLng = Math.min(180, lng + lngDelta);
  return `POLYGON((${minLng} ${minLat},${maxLng} ${minLat},${maxLng} ${maxLat},${minLng} ${maxLat},${minLng} ${minLat}))`;
}

async function fetchJson<T>(fetchImpl: typeof fetch, url: string): Promise<T | null> {
  try {
    const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "FishAI/1.0 global-species" } });
    if (!res.ok) return null;
    return await res.json() as T;
  } catch {
    return null;
  }
}

export async function fetchGbifNearbySpecies(query: NearbySpeciesQuery, fetchImpl: typeof fetch = fetch): Promise<NearbyFishSpecies[]> {
  const limit = Math.max(1, Math.min(query.limit ?? 24, 80));
  const params = new URLSearchParams({
    taxon_key: GBIF_RAY_FINNED_FISH_TAXON_KEY,
    hasCoordinate: "true",
    geometry: bboxGeometry(query.lat, query.lng, Math.min(query.radiusKm, 50)),
    facet: "speciesKey",
    facetLimit: String(limit),
    limit: "0",
  });
  const occurrence = await fetchJson<GbifOccurrenceResponse>(fetchImpl, `${GBIF_OCCURRENCE_URL}?${params.toString()}`);
  const counts = occurrence?.facets?.find((facet) => facet.field === "speciesKey")?.counts ?? [];
  const topCounts = counts.filter((count) => count.name && count.count > 0).slice(0, limit);

  const species = await Promise.all(topCounts.map(async (count) => {
    const profile = await fetchJson<GbifSpeciesResponse>(fetchImpl, `${GBIF_SPECIES_URL}/${encodeURIComponent(count.name)}`);
    const scientificName = profile?.scientificName ?? profile?.canonicalName ?? `GBIF species ${count.name}`;
    const commonNames = (profile?.vernacularNames ?? [])
      .map((name) => name.vernacularName)
      .filter((value): value is string => Boolean(value))
      .slice(0, 4);
    const displayName = commonNames[0] ?? profile?.canonicalName ?? scientificName;
    const confidence = count.count >= 5 ? "medium" as const : "low" as const;
    const rarity = rarityFromSignals({
      regionalOccurrenceCount: count.count,
      globalOccurrenceCount: count.count,
      userCaptureCount: 0,
      taxonomyConfidence: profile?.scientificName ? confidence : "low",
      isFirstPersonalCapture: false,
    });

    return {
      speciesKey: `gbif:${count.name}`,
      provider: "gbif" as const,
      taxonKey: count.name,
      scientificName,
      canonicalName: profile?.canonicalName ?? scientificName,
      commonNames,
      displayName,
      rank: profile?.rank,
      family: profile?.family,
      habitats: ["freshwater" as const],
      sourceLineage: [`gbif:species:${count.name}`],
      rarityTier: rarity.tier,
      rarityScore: rarity.score,
      evidenceBreakdown: {
        observedCount: 0,
        gbifCount: count.count,
        obisCount: 0,
        userCatchCount: 0,
        habitatScore: 0,
        confidence,
        evidence: ["range" as const],
      },
    };
  }));

  return species;
}
