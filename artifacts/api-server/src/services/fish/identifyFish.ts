import { rarityFromSignals } from "./rarity";
import type { CanonicalFishSpecies, FishConfidence, IdentifyFishCandidate, IdentifyFishRequest, IdentifyFishResponse } from "./types";

interface OpenAiLike {
  chat: {
    completions: {
      create: (params: unknown) => Promise<{ choices?: Array<{ message?: { content?: string | null } }> }>;
    };
  };
}

interface IdentifyFishParams {
  request: IdentifyFishRequest;
  openaiClient: OpenAiLike;
  speciesLookup: (scientificName: string, commonName?: string) => Promise<CanonicalFishSpecies | null>;
  raritySignals: (species: CanonicalFishSpecies) => Promise<{ regionalOccurrenceCount: number; globalOccurrenceCount: number; userCaptureCount: number }>;
}

interface ModelResponse {
  candidates?: IdentifyFishCandidate[];
}

const PROMPT = `You are a global ichthyology assistant. Identify fish from the image.
Return JSON only:
{
  "candidates": [
    {
      "scientificName": "Micropterus salmoides",
      "commonName": "Largemouth bass",
      "confidence": "high",
      "estimatedLengthCm": 42,
      "estimatedWeightKg": 1.4,
      "description": "short field description",
      "legalNote": null
    }
  ]
}
If the image is not a fish or is too unclear, return {"candidates":[]}.`;

function normalizeConfidence(value: unknown): FishConfidence {
  return value === "high" || value === "medium" || value === "low" ? value : "low";
}

function parseModelResponse(raw: string | null | undefined): IdentifyFishCandidate[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as ModelResponse;
    return (parsed.candidates ?? []).map((candidate) => ({
      scientificName: String(candidate.scientificName ?? "").trim(),
      commonName: candidate.commonName ? String(candidate.commonName) : undefined,
      confidence: normalizeConfidence(candidate.confidence),
      estimatedLengthCm: typeof candidate.estimatedLengthCm === "number" ? candidate.estimatedLengthCm : null,
      estimatedWeightKg: typeof candidate.estimatedWeightKg === "number" ? candidate.estimatedWeightKg : null,
      description: candidate.description ? String(candidate.description) : null,
      legalNote: candidate.legalNote ? String(candidate.legalNote) : null,
    })).filter((candidate) => candidate.scientificName.length > 0);
  } catch {
    return [];
  }
}

export async function identifyFishFromImage(params: IdentifyFishParams): Promise<IdentifyFishResponse> {
  const completion = await params.openaiClient.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{
      role: "user",
      content: [
        { type: "text", text: PROMPT },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${params.request.imageBase64}`, detail: "low" } },
      ],
    }],
    max_tokens: 700,
    response_format: { type: "json_object" },
  });
  const raw = completion.choices?.[0]?.message?.content;
  const [candidate] = parseModelResponse(raw);

  if (!candidate || candidate.confidence === "low") {
    return {
      identified: false,
      speciesKey: null,
      scientificName: candidate?.scientificName ?? null,
      displayName: candidate?.commonName ?? null,
      commonNames: candidate?.commonName ? [candidate.commonName] : [],
      confidence: candidate?.confidence ?? "low",
      estimatedLengthCm: candidate?.estimatedLengthCm ?? null,
      estimatedWeightKg: candidate?.estimatedWeightKg ?? null,
      rarityTier: null,
      rarityScore: null,
      isNewForUser: false,
      habitats: [],
      legalNote: candidate?.legalNote ?? null,
      description: candidate?.description ?? null,
      sourceLineage: ["openai:vision"],
      warnings: ["Image trop incertaine pour debloquer la collection."],
    };
  }

  const species = await params.speciesLookup(candidate.scientificName, candidate.commonName);
  if (!species) {
    return {
      identified: false,
      speciesKey: null,
      scientificName: candidate.scientificName,
      displayName: candidate.commonName ?? candidate.scientificName,
      commonNames: candidate.commonName ? [candidate.commonName] : [],
      confidence: "low",
      estimatedLengthCm: candidate.estimatedLengthCm,
      estimatedWeightKg: candidate.estimatedWeightKg,
      rarityTier: null,
      rarityScore: null,
      isNewForUser: false,
      habitats: [],
      legalNote: candidate.legalNote,
      description: candidate.description,
      sourceLineage: ["openai:vision"],
      warnings: ["Taxonomie non confirmee, selection manuelle conseillee."],
    };
  }

  const signals = await params.raritySignals(species);
  const isNewForUser = !(params.request.knownUserSpeciesKeys ?? []).includes(species.speciesKey);
  const rarity = rarityFromSignals({
    ...signals,
    taxonomyConfidence: candidate.confidence,
    isFirstPersonalCapture: isNewForUser,
  });

  return {
    identified: true,
    speciesKey: species.speciesKey,
    scientificName: species.scientificName,
    displayName: species.displayName,
    commonNames: species.commonNames,
    confidence: candidate.confidence,
    estimatedLengthCm: candidate.estimatedLengthCm,
    estimatedWeightKg: candidate.estimatedWeightKg,
    rarityTier: rarity.tier,
    rarityScore: rarity.score,
    isNewForUser,
    habitats: species.habitats,
    legalNote: candidate.legalNote,
    description: candidate.description,
    sourceLineage: ["openai:vision", ...species.sourceLineage],
    warnings: [],
  };
}
