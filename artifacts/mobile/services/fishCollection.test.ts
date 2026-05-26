import { upsertCollectionCapture } from "./fishCollection";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const first = upsertCollectionCapture([], {
  speciesKey: "gbif:5219398",
  scientificName: "Micropterus salmoides",
  displayName: "Largemouth bass",
  rarityTier: "uncommon",
  lengthCm: 42,
  weightKg: 1.4,
  scanConfidence: "high",
  photoUri: "file://bass.jpg",
  capturedAt: "2026-05-26T12:00:00.000Z",
  sourceLineage: ["openai:vision", "gbif:species:5219398"],
});

assert(first.length === 1, "first capture should create collection entry");
assert(first[0]?.captureCount === 1, "first capture count should be 1");
assert(first[0]?.bestLengthCm === 42, "first capture should set best length");
assert(first[0]?.bestWeightKg === 1.4, "first capture should set best weight");

const repeated = upsertCollectionCapture(first, {
  speciesKey: "gbif:5219398",
  scientificName: "Micropterus salmoides",
  displayName: "Largemouth bass",
  rarityTier: "rare",
  lengthCm: 38,
  weightKg: 2.1,
  scanConfidence: "medium",
  photoUri: "file://bass2.jpg",
  capturedAt: "2026-05-27T12:00:00.000Z",
  sourceLineage: ["openai:vision"],
});

assert(repeated.length === 1, "repeat capture should update existing entry");
assert(repeated[0]?.captureCount === 2, "repeat capture should increment count");
assert(repeated[0]?.bestLengthCm === 42, "shorter repeat should not replace best length");
assert(repeated[0]?.bestWeightKg === 2.1, "heavier repeat should replace best weight");
assert(repeated[0]?.rarityTier === "rare", "rarity should keep latest identified tier");
assert(repeated[0]?.scanConfidenceBest === "high", "best scan confidence should not downgrade");
