declare const process: { env: Record<string, string | undefined> };

import { fetchNearbyExpectedSpecies, identifyFishImage } from "./fishIdentification";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.example.test/api";

  const identify = await identifyFishImage({
    imageBase64: "abc123",
    knownUserSpeciesKeys: ["gbif:1"],
    fetchImpl: async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      assert(url.includes("/api/fish/identify"), "identify should call fish identify route");
      assert(String(init?.body).includes("knownUserSpeciesKeys"), "identify should send collection context");
      return new Response(JSON.stringify({
        identified: true,
        speciesKey: "gbif:5219398",
        scientificName: "Micropterus salmoides",
        displayName: "Largemouth bass",
        commonNames: ["Largemouth bass"],
        confidence: "high",
        estimatedLengthCm: 42,
        estimatedWeightKg: 1.4,
        rarityTier: "uncommon",
        rarityScore: 30,
        isNewForUser: true,
        habitats: ["freshwater"],
        legalNote: null,
        description: "Bass",
        sourceLineage: ["openai:vision"],
        warnings: [],
      }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });

  assert(identify.identified === true, "identified response should normalize");
  assert(identify.speciesKey === "gbif:5219398", "species key should be preserved");
  assert(identify.rarityTier === "uncommon", "rarity should be preserved");

  const nearby = await fetchNearbyExpectedSpecies({
    center: { lat: 48.85, lng: 2.35 },
    radiusKm: 30,
    waterKind: "lake",
    marine: false,
    fetchImpl: async (input: string | URL | Request) => {
      const url = String(input);
      assert(url.includes("/api/fish/species-nearby"), "nearby should call species-nearby route");
      return new Response(JSON.stringify({
        species: [{
          speciesKey: "local:cyprinus-carpio",
          scientificName: "Cyprinus carpio",
          displayName: "Common carp",
          commonNames: ["Common carp"],
          rarityTier: "common",
          rarityScore: 10,
          evidenceBreakdown: {
            observedCount: 0,
            gbifCount: 0,
            obisCount: 0,
            userCatchCount: 0,
            habitatScore: 72,
            confidence: "medium",
            evidence: ["habitat"],
          },
          sourceLineage: ["habitat:lake"],
        }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });

  assert(nearby.length === 1, "nearby expected species should be returned");
  assert(nearby[0]?.evidenceBreakdown.evidence[0] === "habitat", "evidence should be preserved");

  delete process.env.EXPO_PUBLIC_API_BASE_URL;
  delete process.env.EXPO_PUBLIC_DOMAIN;

  const skippedNearby = await fetchNearbyExpectedSpecies({
    center: { lat: 48.85, lng: 2.35 },
    radiusKm: 30,
    waterKind: "lake",
    marine: false,
    fetchImpl: async () => {
      throw new Error("local API should be skipped on device builds without backend env");
    },
  });

  assert(skippedNearby.length === 0, "nearby species should skip missing local API env");
}

void main();
