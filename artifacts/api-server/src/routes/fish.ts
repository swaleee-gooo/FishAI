import { Router } from "express";
import OpenAI from "openai";
import { TtlCache } from "../services/map/mapCache";
import { identifyFishFromImage } from "../services/fish/identifyFish";
import { fetchGbifNearbySpecies } from "../services/fish/gbifProvider";
import { fetchObisNearbySpecies } from "../services/fish/obisProvider";
import { mergeNearbySpecies, staticHabitatSpecies } from "../services/fish/speciesProviders";
import type { CanonicalFishSpecies, NearbyFishSpecies, NearbySpeciesQuery } from "../services/fish/types";

const router = Router();
const nearbyCache = new TtlCache<NearbyFishSpecies[]>(1000 * 60 * 30, 1000);

function numberParam(value: unknown, fallback: number): number {
  const parsed = typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createOpenAiClient(): OpenAI | null {
  const apiKey = process.env["OPENAI_API_KEY"];
  return apiKey ? new OpenAI({ apiKey }) : null;
}

async function speciesLookup(scientificName: string, commonName?: string): Promise<CanonicalFishSpecies | null> {
  const displayName = commonName ?? scientificName;
  const slug = scientificName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return null;
  return {
    speciesKey: `local:${slug}`,
    provider: "local",
    scientificName,
    canonicalName: scientificName,
    commonNames: commonName ? [commonName] : [],
    displayName,
    habitats: ["freshwater", "brackish", "marine"],
    sourceLineage: [`local:vision-taxonomy:${scientificName}`],
  };
}

router.post("/fish/identify", async (req, res) => {
  try {
    const openai = createOpenAiClient();
    if (!openai) {
      res.status(503).json({
        identified: false,
        speciesKey: null,
        scientificName: null,
        displayName: null,
        commonNames: [],
        confidence: "low",
        estimatedLengthCm: null,
        estimatedWeightKg: null,
        rarityTier: null,
        rarityScore: null,
        isNewForUser: false,
        habitats: [],
        legalNote: null,
        description: null,
        sourceLineage: [],
        warnings: ["Identification indisponible: OPENAI_API_KEY manquante."],
      });
      return;
    }

    const body = req.body as { imageBase64?: string; knownUserSpeciesKeys?: string[]; lat?: number; lng?: number; waterKind?: string; countryCode?: string };
    if (!body.imageBase64) {
      res.status(400).json({ error: "imageBase64 requis" });
      return;
    }
    const response = await identifyFishFromImage({
      request: {
        imageBase64: body.imageBase64,
        knownUserSpeciesKeys: Array.isArray(body.knownUserSpeciesKeys) ? body.knownUserSpeciesKeys : [],
        lat: body.lat,
        lng: body.lng,
        waterKind: body.waterKind,
        countryCode: body.countryCode,
      },
      openaiClient: openai,
      speciesLookup,
      raritySignals: async () => ({
        regionalOccurrenceCount: 0,
        globalOccurrenceCount: 0,
        userCaptureCount: 0,
      }),
    });
    res.json(response);
  } catch (err) {
    req.log.error({ err }, "Fish identify error");
    res.status(500).json({
      identified: false,
      speciesKey: null,
      scientificName: null,
      displayName: null,
      commonNames: [],
      confidence: "low",
      estimatedLengthCm: null,
      estimatedWeightKg: null,
      rarityTier: null,
      rarityScore: null,
      isNewForUser: false,
      habitats: [],
      legalNote: null,
      description: null,
      sourceLineage: [],
      warnings: ["Identification temporairement indisponible."],
    });
  }
});

router.get("/fish/species-nearby", async (req, res) => {
  const lat = numberParam(req.query.lat, Number.NaN);
  const lng = numberParam(req.query.lng, Number.NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    res.status(400).json({ error: "Invalid lat/lng" });
    return;
  }

  const query: NearbySpeciesQuery = {
    lat,
    lng,
    radiusKm: clamp(numberParam(req.query.radiusKm, 30), 1, 50),
    waterKind: typeof req.query.waterKind === "string" ? req.query.waterKind : "water",
    marine: req.query.marine === "true",
    limit: clamp(numberParam(req.query.limit, 24), 1, 80),
  };
  const key = `${lat.toFixed(2)}:${lng.toFixed(2)}:${Math.round(query.radiusKm)}:${query.waterKind}:${query.marine}:${query.limit}`;
  const cached = nearbyCache.get(key);
  if (cached) {
    res.json({ species: cached, cached: true });
    return;
  }

  const [gbif, obis] = await Promise.all([
    fetchGbifNearbySpecies(query),
    fetchObisNearbySpecies(query),
  ]);
  const habitat = staticHabitatSpecies({ waterKind: query.waterKind ?? "water", marine: query.marine ?? false, limit: query.limit ?? 24 });
  const species = mergeNearbySpecies(gbif, obis, habitat).slice(0, query.limit ?? 24);
  nearbyCache.set(key, species);
  res.json({ species, cached: false });
});

router.get("/fish/species/:speciesKey", async (req, res) => {
  const speciesKey = req.params.speciesKey;
  res.json({
    speciesKey,
    provider: speciesKey.split(":")[0] ?? "local",
    sourceLineage: [speciesKey],
  });
});

export default router;
