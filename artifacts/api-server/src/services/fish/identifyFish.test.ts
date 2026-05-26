import { identifyFishFromImage } from "./identifyFish";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const fakeOpenAi = {
    chat: {
      completions: {
        create: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                candidates: [{
                  scientificName: "Micropterus salmoides",
                  commonName: "Largemouth bass",
                  confidence: "high",
                  estimatedLengthCm: 42,
                  estimatedWeightKg: 1.4,
                  description: "Deep-bodied black bass with a large mouth.",
                  legalNote: null,
                }],
              }),
            },
          }],
        }),
      },
    },
  };

  const result = await identifyFishFromImage({
    request: {
      imageBase64: "abc123",
      knownUserSpeciesKeys: [],
    },
    openaiClient: fakeOpenAi,
    speciesLookup: async () => ({
      speciesKey: "gbif:5219398",
      provider: "gbif",
      taxonKey: "5219398",
      scientificName: "Micropterus salmoides",
      canonicalName: "Micropterus salmoides",
      commonNames: ["Largemouth bass"],
      displayName: "Largemouth bass",
      habitats: ["freshwater"],
      sourceLineage: ["gbif:species:5219398"],
    }),
    raritySignals: async () => ({
      regionalOccurrenceCount: 12,
      globalOccurrenceCount: 60000,
      userCaptureCount: 0,
    }),
  });

  assert(result.identified === true, "high confidence fish should be identified");
  assert(result.speciesKey === "gbif:5219398", "taxonomy lookup should provide species key");
  assert(result.displayName === "Largemouth bass", "display name should come from taxonomy profile");
  assert(result.isNewForUser === true, "unknown user species should be new");
  assert(result.rarityTier !== null, "identified fish should include rarity");
  assert(result.sourceLineage.includes("openai:vision"), "vision lineage should be included");
  assert(result.sourceLineage.includes("gbif:species:5219398"), "taxonomy lineage should be included");

  const low = await identifyFishFromImage({
    request: {
      imageBase64: "abc123",
      knownUserSpeciesKeys: [],
    },
    openaiClient: {
      chat: {
        completions: {
          create: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  candidates: [{
                    scientificName: "Unknown fish",
                    commonName: "Unknown",
                    confidence: "low",
                    estimatedLengthCm: null,
                    estimatedWeightKg: null,
                    description: null,
                    legalNote: null,
                  }],
                }),
              },
            }],
          }),
        },
      },
    },
    speciesLookup: async () => null,
    raritySignals: async () => ({
      regionalOccurrenceCount: 0,
      globalOccurrenceCount: 0,
      userCaptureCount: 0,
    }),
  });

  assert(low.identified === false, "low confidence unmatched fish should not unlock collection");
  assert(low.rarityTier === null, "unidentified fish should not receive rarity");
  assert(low.warnings.length > 0, "unidentified fish should explain next action");
}

void main();
