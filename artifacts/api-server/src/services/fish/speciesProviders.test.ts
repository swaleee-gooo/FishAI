import { mergeNearbySpecies, staticHabitatSpecies } from "./speciesProviders";
import type { NearbyFishSpecies } from "./types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const bassRange: NearbyFishSpecies = {
  speciesKey: "gbif:5219398",
  provider: "gbif",
  taxonKey: "5219398",
  scientificName: "Micropterus salmoides",
  canonicalName: "Micropterus salmoides",
  commonNames: ["Largemouth bass"],
  displayName: "Largemouth bass",
  habitats: ["freshwater"],
  sourceLineage: ["gbif:species:5219398"],
  rarityTier: "uncommon",
  rarityScore: 28,
  evidenceBreakdown: {
    observedCount: 0,
    gbifCount: 12,
    obisCount: 0,
    userCatchCount: 0,
    habitatScore: 62,
    confidence: "medium",
    evidence: ["range"],
  },
};

const bassObserved: NearbyFishSpecies = {
  ...bassRange,
  rarityTier: "common",
  rarityScore: 18,
  sourceLineage: ["inat:observation:99"],
  evidenceBreakdown: {
    observedCount: 3,
    gbifCount: 0,
    obisCount: 0,
    userCatchCount: 0,
    habitatScore: 0,
    confidence: "high",
    evidence: ["observed"],
  },
};

const merged = mergeNearbySpecies([bassRange], [bassObserved], []);
const bass = merged.find((species) => species.speciesKey === "gbif:5219398");

assert(bass, "merged list should keep bass");
assert(bass.evidenceBreakdown.observedCount === 3, "observed count should be preserved");
assert(bass.evidenceBreakdown.gbifCount === 12, "range count should be merged");
assert(bass.evidenceBreakdown.evidence.includes("observed"), "observed evidence should remain");
assert(bass.evidenceBreakdown.evidence.includes("range"), "range evidence should remain");
assert(bass.evidenceBreakdown.confidence === "high", "observed evidence should make confidence high");
assert(bass.sourceLineage.includes("inat:observation:99"), "observed lineage should be retained");
assert(bass.sourceLineage.includes("gbif:species:5219398"), "range lineage should be retained");

const habitat = staticHabitatSpecies({ waterKind: "lake", marine: false, limit: 8 });
assert(habitat.length >= 4, "freshwater habitat fallback should provide useful expected species");
assert(habitat.every((species) => species.evidenceBreakdown.evidence.includes("habitat")), "fallback species must be labelled as habitat evidence");
assert(!habitat.some((species) => species.evidenceBreakdown.evidence.includes("observed")), "fallback species must not be labelled observed");
