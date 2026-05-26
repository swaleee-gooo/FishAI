import { rarityFromSignals } from "./rarity";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(
  rarityFromSignals({
    regionalOccurrenceCount: 900,
    globalOccurrenceCount: 200000,
    userCaptureCount: 0,
    taxonomyConfidence: "high",
    isFirstPersonalCapture: false,
  }).tier === "common",
  "very frequent fish should be common"
);

assert(
  rarityFromSignals({
    regionalOccurrenceCount: 3,
    globalOccurrenceCount: 80,
    userCaptureCount: 0,
    taxonomyConfidence: "high",
    isFirstPersonalCapture: true,
  }).tier === "legendary",
  "scarce regional/global fish with first-catch boost should be legendary"
);

assert(
  rarityFromSignals({
    regionalOccurrenceCount: 0,
    globalOccurrenceCount: 4,
    userCaptureCount: 0,
    taxonomyConfidence: "low",
    isFirstPersonalCapture: true,
  }).tier === "uncommon",
  "low confidence identification must cap rarity at uncommon"
);

assert(
  rarityFromSignals({
    regionalOccurrenceCount: 25,
    globalOccurrenceCount: 1200,
    userCaptureCount: 4,
    taxonomyConfidence: "medium",
    isFirstPersonalCapture: false,
  }).score < rarityFromSignals({
    regionalOccurrenceCount: 25,
    globalOccurrenceCount: 1200,
    userCaptureCount: 0,
    taxonomyConfidence: "medium",
    isFirstPersonalCapture: true,
  }).score,
  "first personal capture should score rarer than repeated personal captures"
);
