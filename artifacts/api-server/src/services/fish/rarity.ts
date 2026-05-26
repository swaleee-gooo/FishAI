import type { FishConfidence, RarityTier } from "./types";

export interface RaritySignals {
  regionalOccurrenceCount: number;
  globalOccurrenceCount: number;
  userCaptureCount: number;
  taxonomyConfidence: FishConfidence;
  isFirstPersonalCapture: boolean;
}

export interface RarityResult {
  tier: RarityTier;
  score: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function scarcityScore(count: number, scale: number): number {
  if (count <= 0) return scale;
  return clamp(scale - Math.log10(count + 1) * (scale / 4), 0, scale);
}

function tierForScore(score: number): RarityTier {
  if (score >= 96) return "mythic";
  if (score >= 74) return "legendary";
  if (score >= 60) return "epic";
  if (score >= 46) return "rare";
  if (score >= 24) return "uncommon";
  return "common";
}

function capByConfidence(tier: RarityTier, confidence: FishConfidence): RarityTier {
  if (confidence === "high") return tier;
  if (confidence === "medium") {
    if (tier === "mythic" || tier === "legendary") return "epic";
    return tier;
  }
  if (tier === "common") return "common";
  return "uncommon";
}

export function rarityFromSignals(signals: RaritySignals): RarityResult {
  const regional = scarcityScore(signals.regionalOccurrenceCount, 48);
  const global = scarcityScore(signals.globalOccurrenceCount, 30);
  const personal = signals.isFirstPersonalCapture
    ? 14
    : clamp(6 - signals.userCaptureCount * 2, 0, 6);
  const confidence = signals.taxonomyConfidence === "high" ? 4 : signals.taxonomyConfidence === "medium" ? 2 : -6;

  const rawScore = clamp(Math.round(regional + global + personal + confidence), 0, 100);
  const cappedTier = capByConfidence(tierForScore(rawScore), signals.taxonomyConfidence);
  const cappedScore = signals.taxonomyConfidence === "low" ? Math.min(rawScore, 38) : rawScore;

  return { tier: cappedTier, score: cappedScore };
}
