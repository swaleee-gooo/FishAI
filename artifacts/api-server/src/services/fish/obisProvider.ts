import { rarityFromSignals } from "./rarity";
import type { NearbyFishSpecies, NearbySpeciesQuery } from "./types";

interface ObisOccurrence {
  aphiaID?: number;
  scientificName?: string;
  species?: string;
  family?: string;
}

interface ObisResponse {
  results?: ObisOccurrence[];
}

const OBIS_OCCURRENCE_URL = "https://api.obis.org/v3/occurrence";

function bboxGeometry(lat: number, lng: number, radiusKm: number): string {
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / Math.max(12, Math.cos((lat * Math.PI) / 180) * 111);
  const minLat = Math.max(-85, lat - latDelta);
  const maxLat = Math.min(85, lat + latDelta);
  const minLng = Math.max(-180, lng - lngDelta);
  const maxLng = Math.min(180, lng + lngDelta);
  return `POLYGON((${minLng} ${minLat},${maxLng} ${minLat},${maxLng} ${maxLat},${minLng} ${maxLat},${minLng} ${minLat}))`;
}

export async function fetchObisNearbySpecies(query: NearbySpeciesQuery, fetchImpl: typeof fetch = fetch): Promise<NearbyFishSpecies[]> {
  if (!query.marine && query.waterKind !== "coast") return [];
  const limit = Math.max(1, Math.min(query.limit ?? 24, 80));
  const params = new URLSearchParams({
    geometry: bboxGeometry(query.lat, query.lng, Math.min(query.radiusKm, 50)),
    size: String(Math.min(limit * 3, 200)),
  });

  try {
    const res = await fetchImpl(`${OBIS_OCCURRENCE_URL}?${params.toString()}`, {
      headers: { accept: "application/json", "user-agent": "FishAI/1.0 global-species" },
    });
    if (!res.ok) return [];
    const data = await res.json() as ObisResponse;
    const grouped = new Map<string, { item: ObisOccurrence; count: number }>();
    for (const item of data.results ?? []) {
      const key = item.aphiaID ? `obis:${item.aphiaID}` : item.scientificName ? `obis:${item.scientificName}` : null;
      if (!key) continue;
      const existing = grouped.get(key);
      grouped.set(key, { item, count: (existing?.count ?? 0) + 1 });
    }

    return [...grouped.entries()].slice(0, limit).map(([speciesKey, value]) => {
      const scientificName = value.item.species ?? value.item.scientificName ?? speciesKey.replace("obis:", "");
      const confidence = value.count >= 5 ? "medium" as const : "low" as const;
      const rarity = rarityFromSignals({
        regionalOccurrenceCount: value.count,
        globalOccurrenceCount: value.count,
        userCaptureCount: 0,
        taxonomyConfidence: value.item.scientificName ? confidence : "low",
        isFirstPersonalCapture: false,
      });
      return {
        speciesKey,
        provider: "obis" as const,
        taxonKey: value.item.aphiaID ? String(value.item.aphiaID) : undefined,
        scientificName,
        canonicalName: scientificName,
        commonNames: [],
        displayName: scientificName,
        family: value.item.family,
        habitats: ["marine" as const, "brackish" as const],
        sourceLineage: [`obis:occurrence:${speciesKey}`],
        rarityTier: rarity.tier,
        rarityScore: rarity.score,
        evidenceBreakdown: {
          observedCount: 0,
          gbifCount: 0,
          obisCount: value.count,
          userCatchCount: 0,
          habitatScore: 0,
          confidence,
          evidence: ["range" as const],
        },
      };
    });
  } catch {
    return [];
  }
}
