import { rarityFromSignals } from "./rarity";
import type { FishConfidence, FishEvidence, FishHabitat, NearbyFishSpecies } from "./types";

interface StaticHabitatParams {
  waterKind: string;
  marine: boolean;
  limit: number;
}

const FRESHWATER_BASE = [
  ["local:micropterus-salmoides", "Micropterus salmoides", "Largemouth bass", 68],
  ["local:cyprinus-carpio", "Cyprinus carpio", "Common carp", 72],
  ["local:perca-fluviatilis", "Perca fluviatilis", "European perch", 58],
  ["local:rutilus-rutilus", "Rutilus rutilus", "Roach", 55],
  ["local:tinca-tinca", "Tinca tinca", "Tench", 48],
  ["local:esox-lucius", "Esox lucius", "Northern pike", 45],
] as const;

const MARINE_BASE = [
  ["local:dicentrarchus-labrax", "Dicentrarchus labrax", "European seabass", 62],
  ["local:sparus-aurata", "Sparus aurata", "Gilthead seabream", 58],
  ["local:gadus-morhua", "Gadus morhua", "Atlantic cod", 42],
  ["local:scomber-scombrus", "Scomber scombrus", "Atlantic mackerel", 56],
] as const;

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function confidenceFromEvidence(observedCount: number, userCatchCount: number, rangeCount: number, habitatScore: number): FishConfidence {
  if (observedCount > 0 || userCatchCount > 0) return "high";
  if (rangeCount >= 5 || habitatScore >= 65) return "medium";
  return "low";
}

function evidenceList(species: NearbyFishSpecies): FishEvidence[] {
  return unique(species.evidenceBreakdown.evidence);
}

function mergeConfidence(a: FishConfidence, b: FishConfidence): FishConfidence {
  if (a === "high" || b === "high") return "high";
  if (a === "medium" || b === "medium") return "medium";
  return "low";
}

export function mergeNearbySpecies(...groups: NearbyFishSpecies[][]): NearbyFishSpecies[] {
  const byKey = new Map<string, NearbyFishSpecies>();

  for (const species of groups.flat()) {
    const existing = byKey.get(species.speciesKey);
    if (!existing) {
      byKey.set(species.speciesKey, {
        ...species,
        sourceLineage: unique(species.sourceLineage),
        evidenceBreakdown: { ...species.evidenceBreakdown, evidence: evidenceList(species) },
      });
      continue;
    }

    const observedCount = existing.evidenceBreakdown.observedCount + species.evidenceBreakdown.observedCount;
    const gbifCount = existing.evidenceBreakdown.gbifCount + species.evidenceBreakdown.gbifCount;
    const obisCount = existing.evidenceBreakdown.obisCount + species.evidenceBreakdown.obisCount;
    const userCatchCount = existing.evidenceBreakdown.userCatchCount + species.evidenceBreakdown.userCatchCount;
    const habitatScore = Math.max(existing.evidenceBreakdown.habitatScore, species.evidenceBreakdown.habitatScore);
    const confidence = mergeConfidence(existing.evidenceBreakdown.confidence, species.evidenceBreakdown.confidence);
    const rarity = rarityFromSignals({
      regionalOccurrenceCount: observedCount + gbifCount + obisCount,
      globalOccurrenceCount: Math.max(gbifCount + obisCount, observedCount),
      userCaptureCount: userCatchCount,
      taxonomyConfidence: confidence,
      isFirstPersonalCapture: userCatchCount === 0,
    });

    byKey.set(species.speciesKey, {
      ...existing,
      commonNames: unique([...existing.commonNames, ...species.commonNames]),
      habitats: unique([...existing.habitats, ...species.habitats]),
      sourceLineage: unique([...existing.sourceLineage, ...species.sourceLineage]),
      rarityTier: rarity.tier,
      rarityScore: rarity.score,
      evidenceBreakdown: {
        observedCount,
        gbifCount,
        obisCount,
        userCatchCount,
        habitatScore,
        confidence,
        evidence: unique([...existing.evidenceBreakdown.evidence, ...species.evidenceBreakdown.evidence]),
      },
    });
  }

  return [...byKey.values()].sort((a, b) => {
    const aStrength = a.evidenceBreakdown.observedCount * 100 + a.evidenceBreakdown.userCatchCount * 80 + a.evidenceBreakdown.gbifCount + a.evidenceBreakdown.obisCount + a.evidenceBreakdown.habitatScore;
    const bStrength = b.evidenceBreakdown.observedCount * 100 + b.evidenceBreakdown.userCatchCount * 80 + b.evidenceBreakdown.gbifCount + b.evidenceBreakdown.obisCount + b.evidenceBreakdown.habitatScore;
    return bStrength - aStrength;
  });
}

export function staticHabitatSpecies(params: StaticHabitatParams): NearbyFishSpecies[] {
  const source = params.marine || params.waterKind === "coast" ? MARINE_BASE : FRESHWATER_BASE;
  return source.slice(0, params.limit).map(([speciesKey, scientificName, displayName, habitatScore]) => {
    const habitats: FishHabitat[] = params.marine || params.waterKind === "coast" ? ["marine", "brackish"] : ["freshwater"];
    const confidence = confidenceFromEvidence(0, 0, 0, habitatScore);
    const rarity = rarityFromSignals({
      regionalOccurrenceCount: 0,
      globalOccurrenceCount: 0,
      userCaptureCount: 0,
      taxonomyConfidence: confidence,
      isFirstPersonalCapture: false,
    });

    return {
      speciesKey,
      provider: "local" as const,
      scientificName,
      canonicalName: scientificName,
      commonNames: [displayName],
      displayName,
      habitats,
      sourceLineage: [`habitat:${params.waterKind}`],
      rarityTier: rarity.tier,
      rarityScore: rarity.score,
      evidenceBreakdown: {
        observedCount: 0,
        gbifCount: 0,
        obisCount: 0,
        userCatchCount: 0,
        habitatScore,
        confidence,
        evidence: ["habitat" as const],
      },
    };
  });
}
