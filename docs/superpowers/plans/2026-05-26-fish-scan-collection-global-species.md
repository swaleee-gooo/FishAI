# Fish Scan Collection Global Species Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a real in-app fish scanner, personal collection/rarity loop, and global species intelligence so map spots can show observed and expected fish worldwide with clear evidence.

**Architecture:** Add a backend `fish` domain for identification, rarity, taxonomy, and nearby species providers. Add a mobile collection domain independent from the small onboarding species constants, then integrate it into scan, catch, journal/profile, and map species display. Keep evidence explicit: observed, user, range, habitat, and low-data states remain separate.

**Tech Stack:** TypeScript, Express, OpenAI vision, GBIF/OBIS HTTP providers, Expo Router, Expo Camera, AsyncStorage, React Native, MapLibre map data services, standalone TypeScript test files run through `pnpm exec tsc` and `node`.

---

## Scope Notes

- Do not reset or discard existing uncommitted map work.
- Stage only files listed in each task.
- Use TDD for every behavior change.
- Keep `constants/species.ts` as onboarding defaults only. New global species identity uses `speciesKey` and scientific names.
- The map must never present probable species as locally observed species.

## File Structure

### Backend API

- Create `artifacts/api-server/src/services/fish/types.ts`
  - Owns backend fish domain interfaces.
- Create `artifacts/api-server/src/services/fish/rarity.ts`
  - Deterministic rarity tier calculation.
- Create `artifacts/api-server/src/services/fish/rarity.test.ts`
  - Tests rarity tier boundaries and low-confidence caps.
- Create `artifacts/api-server/src/services/fish/speciesProviders.ts`
  - Provider merge, evidence scoring, and static habitat fallback.
- Create `artifacts/api-server/src/services/fish/speciesProviders.test.ts`
  - Tests provider merge and evidence priority.
- Create `artifacts/api-server/src/services/fish/gbifProvider.ts`
  - GBIF occurrence facet provider.
- Create `artifacts/api-server/src/services/fish/obisProvider.ts`
  - OBIS occurrence provider for marine/coastal species.
- Create `artifacts/api-server/src/services/fish/identifyFish.ts`
  - OpenAI vision identification normalization and enrichment.
- Create `artifacts/api-server/src/services/fish/identifyFish.test.ts`
  - Tests schema normalization, rarity, low-confidence handling.
- Create `artifacts/api-server/src/routes/fish.ts`
  - Mounts `/api/fish/identify`, `/api/fish/species-nearby`, `/api/fish/species/:speciesKey`.
- Modify `artifacts/api-server/src/routes/index.ts`
  - Mounts fish route.

### Mobile

- Create `artifacts/mobile/services/speciesCatalog.ts`
  - Mobile canonical species types and normalization helpers.
- Create `artifacts/mobile/services/fishCollection.ts`
  - Pure collection reducer/update functions.
- Create `artifacts/mobile/services/fishCollection.test.ts`
  - Tests first capture, repeat capture, personal best, rarity persistence.
- Create `artifacts/mobile/context/CollectionContext.tsx`
  - AsyncStorage-backed collection context.
- Create `artifacts/mobile/services/fishIdentification.ts`
  - Mobile API client for fish identification and nearby species.
- Create `artifacts/mobile/services/fishIdentification.test.ts`
  - Tests endpoint calls, result normalization, backend failure fallback.
- Create `artifacts/mobile/app/fish-scan.tsx`
  - Full-screen in-app camera scanner.
- Modify `artifacts/mobile/app/_layout.tsx`
  - Adds `CollectionProvider` and scan route.
- Modify `artifacts/mobile/app.json`
  - Adds Expo Camera plugin and permission copy.
- Modify `artifacts/mobile/package.json`
  - Adds `expo-camera`.
- Modify `artifacts/mobile/context/JournalContext.tsx`
  - Extends `CatchEntry` with optional normalized scan fields.
- Modify `artifacts/mobile/app/catch-modal.tsx`
  - Uses scan route/result and updates collection on save.
- Modify `artifacts/mobile/app/(tabs)/journal.tsx`
  - Adds Collection segment or collection summary.
- Modify `artifacts/mobile/app/(tabs)/profile.tsx`
  - Adds collection summary cards.
- Modify `artifacts/mobile/services/speciesSelection.ts`
  - Merges expected species from backend while preserving observed evidence.
- Modify `artifacts/mobile/services/speciesSelection.test.ts`
  - Tests observed vs expected evidence.
- Modify `artifacts/mobile/services/fishingSpots.ts`
  - Fetches expected species by area and attaches them to spots.
- Modify `artifacts/mobile/app/(tabs)/carte.tsx`
  - Changes spot species title/badges and empty state copy.

---

## Task 1: Backend Fish Types And Rarity

**Files:**
- Create: `artifacts/api-server/src/services/fish/types.ts`
- Create: `artifacts/api-server/src/services/fish/rarity.ts`
- Test: `artifacts/api-server/src/services/fish/rarity.test.ts`

- [ ] **Step 1: Write the failing rarity tests**

Create `artifacts/api-server/src/services/fish/rarity.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-rarity-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/rarity.test.ts artifacts/api-server/src/services/fish/rarity.ts artifacts/api-server/src/services/fish/types.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `rarity.ts` and `types.ts` do not exist.

- [ ] **Step 3: Add the backend fish domain types**

Create `artifacts/api-server/src/services/fish/types.ts`:

```ts
export type FishHabitat = "freshwater" | "brackish" | "marine";
export type FishEvidence = "observed" | "user" | "range" | "habitat";
export type FishConfidence = "high" | "medium" | "low";
export type RarityTier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

export interface CanonicalFishSpecies {
  speciesKey: string;
  provider: "gbif" | "obis" | "worms" | "fishbase" | "local";
  taxonKey?: string;
  scientificName: string;
  canonicalName: string;
  commonNames: string[];
  displayName: string;
  rank?: string;
  family?: string;
  habitats: FishHabitat[];
  imageUrl?: string;
  sourceLineage: string[];
}

export interface SpeciesEvidenceBreakdown {
  observedCount: number;
  gbifCount: number;
  obisCount: number;
  userCatchCount: number;
  habitatScore: number;
  confidence: FishConfidence;
  evidence: FishEvidence[];
}

export interface NearbyFishSpecies extends CanonicalFishSpecies {
  rarityTier: RarityTier;
  rarityScore: number;
  evidenceBreakdown: SpeciesEvidenceBreakdown;
}

export interface IdentifyFishCandidate {
  scientificName: string;
  commonName?: string;
  confidence: FishConfidence;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  description: string | null;
  legalNote: string | null;
}

export interface IdentifyFishRequest {
  imageBase64: string;
  lat?: number;
  lng?: number;
  waterKind?: string;
  countryCode?: string;
  knownUserSpeciesKeys?: string[];
}

export interface IdentifyFishResponse {
  identified: boolean;
  speciesKey: string | null;
  scientificName: string | null;
  displayName: string | null;
  commonNames: string[];
  confidence: FishConfidence;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  rarityTier: RarityTier | null;
  rarityScore: number | null;
  isNewForUser: boolean;
  habitats: FishHabitat[];
  legalNote: string | null;
  description: string | null;
  sourceLineage: string[];
  warnings: string[];
}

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

export interface NearbySpeciesQuery {
  lat: number;
  lng: number;
  radiusKm: number;
  waterKind: string;
  marine: boolean;
  limit: number;
}
```

- [ ] **Step 4: Add the rarity implementation**

Create `artifacts/api-server/src/services/fish/rarity.ts`:

```ts
import type { RarityResult, RaritySignals, RarityTier } from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function occurrenceScarcity(count: number, highWater: number): number {
  if (count <= 0) return 34;
  const normalized = Math.log10(count + 1) / Math.log10(highWater + 1);
  return clamp(Math.round((1 - normalized) * 34), 0, 34);
}

function tierForScore(score: number): RarityTier {
  if (score >= 96) return "mythic";
  if (score >= 82) return "legendary";
  if (score >= 66) return "epic";
  if (score >= 46) return "rare";
  if (score >= 24) return "uncommon";
  return "common";
}

function cappedTier(tier: RarityTier, cap: RarityTier): RarityTier {
  const order: RarityTier[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
  return order[Math.min(order.indexOf(tier), order.indexOf(cap))];
}

export function rarityFromSignals(signals: RaritySignals): RarityResult {
  const regional = occurrenceScarcity(signals.regionalOccurrenceCount, 1000);
  const global = occurrenceScarcity(signals.globalOccurrenceCount, 250000);
  const personal = signals.userCaptureCount === 0 ? 12 : signals.userCaptureCount === 1 ? 6 : 0;
  const firstCapture = signals.isFirstPersonalCapture ? 10 : 0;
  const confidencePenalty = signals.taxonomyConfidence === "high" ? 0 : signals.taxonomyConfidence === "medium" ? 8 : 30;
  const rawScore = clamp(regional + global + personal + firstCapture - confidencePenalty, 0, 100);
  const tier = signals.taxonomyConfidence === "low"
    ? cappedTier(tierForScore(rawScore), "uncommon")
    : signals.taxonomyConfidence === "medium"
      ? cappedTier(tierForScore(rawScore), "epic")
      : tierForScore(rawScore);

  return { tier, score: rawScore };
}
```

- [ ] **Step 5: Run rarity tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-rarity-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/rarity.test.ts artifacts/api-server/src/services/fish/rarity.ts artifacts/api-server/src/services/fish/types.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'rarity.test.js')
```

Expected: exit code 0.

- [ ] **Step 6: Commit Task 1**

```powershell
git add -- artifacts/api-server/src/services/fish/types.ts artifacts/api-server/src/services/fish/rarity.ts artifacts/api-server/src/services/fish/rarity.test.ts
git commit -m "Add fish rarity domain"
```

---

## Task 2: Backend Global Species Providers

**Files:**
- Create: `artifacts/api-server/src/services/fish/speciesProviders.ts`
- Create: `artifacts/api-server/src/services/fish/speciesProviders.test.ts`
- Create: `artifacts/api-server/src/services/fish/gbifProvider.ts`
- Create: `artifacts/api-server/src/services/fish/obisProvider.ts`

- [ ] **Step 1: Write provider merge tests**

Create `artifacts/api-server/src/services/fish/speciesProviders.test.ts`:

```ts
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
```

- [ ] **Step 2: Run provider tests to verify red**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-providers-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/speciesProviders.test.ts artifacts/api-server/src/services/fish/speciesProviders.ts artifacts/api-server/src/services/fish/types.ts artifacts/api-server/src/services/fish/rarity.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `speciesProviders.ts` does not exist.

- [ ] **Step 3: Implement provider merge and habitat fallback**

Create `artifacts/api-server/src/services/fish/speciesProviders.ts`:

```ts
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
      byKey.set(species.speciesKey, { ...species, sourceLineage: unique(species.sourceLineage), evidenceBreakdown: { ...species.evidenceBreakdown, evidence: evidenceList(species) } });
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
      provider: "local",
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
        evidence: ["habitat"],
      },
    };
  });
}
```

- [ ] **Step 4: Add GBIF provider**

Create `artifacts/api-server/src/services/fish/gbifProvider.ts`:

```ts
import { rarityFromSignals } from "./rarity";
import type { NearbyFishSpecies, NearbySpeciesQuery } from "./types";

interface GbifFacet {
  name: string;
  count: number;
}

interface GbifOccurrenceResponse {
  facets?: Array<{ field?: string; counts?: GbifFacet[] }>;
}

interface GbifSpeciesResponse {
  key?: number;
  scientificName?: string;
  canonicalName?: string;
  vernacularNames?: Array<{ vernacularName?: string; language?: string }>;
  family?: string;
  rank?: string;
}

const GBIF_OCCURRENCE_URL = "https://api.gbif.org/v1/occurrence/search";
const GBIF_SPECIES_URL = "https://api.gbif.org/v1/species";
const GBIF_RAY_FINNED_FISH_TAXON_KEY = "204";

function bboxGeometry(lat: number, lng: number, radiusKm: number): string {
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / Math.max(12, Math.cos((lat * Math.PI) / 180) * 111);
  const minLat = Math.max(-85, lat - latDelta);
  const maxLat = Math.min(85, lat + latDelta);
  const minLng = Math.max(-180, lng - lngDelta);
  const maxLng = Math.min(180, lng + lngDelta);
  return `POLYGON((${minLng} ${minLat},${maxLng} ${minLat},${maxLng} ${maxLat},${minLng} ${maxLat},${minLng} ${minLat}))`;
}

async function fetchJson<T>(fetchImpl: typeof fetch, url: string): Promise<T | null> {
  try {
    const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "FishAI/1.0 global-species" } });
    if (!res.ok) return null;
    return await res.json() as T;
  } catch {
    return null;
  }
}

export async function fetchGbifNearbySpecies(query: NearbySpeciesQuery, fetchImpl: typeof fetch = fetch): Promise<NearbyFishSpecies[]> {
  const params = new URLSearchParams({
    taxon_key: GBIF_RAY_FINNED_FISH_TAXON_KEY,
    hasCoordinate: "true",
    geometry: bboxGeometry(query.lat, query.lng, Math.min(query.radiusKm, 50)),
    facet: "speciesKey",
    facetLimit: String(Math.min(query.limit, 80)),
    limit: "0",
  });
  const occurrence = await fetchJson<GbifOccurrenceResponse>(fetchImpl, `${GBIF_OCCURRENCE_URL}?${params.toString()}`);
  const counts = occurrence?.facets?.find((facet) => facet.field === "speciesKey")?.counts ?? [];
  const topCounts = counts.filter((count) => count.name && count.count > 0).slice(0, query.limit);

  const species = await Promise.all(topCounts.map(async (count) => {
    const profile = await fetchJson<GbifSpeciesResponse>(fetchImpl, `${GBIF_SPECIES_URL}/${encodeURIComponent(count.name)}`);
    const scientificName = profile?.scientificName ?? profile?.canonicalName ?? `GBIF species ${count.name}`;
    const commonNames = (profile?.vernacularNames ?? [])
      .map((name) => name.vernacularName)
      .filter((value): value is string => Boolean(value))
      .slice(0, 4);
    const displayName = commonNames[0] ?? profile?.canonicalName ?? scientificName;
    const rarity = rarityFromSignals({
      regionalOccurrenceCount: count.count,
      globalOccurrenceCount: count.count,
      userCaptureCount: 0,
      taxonomyConfidence: profile?.scientificName ? "medium" : "low",
      isFirstPersonalCapture: false,
    });

    return {
      speciesKey: `gbif:${count.name}`,
      provider: "gbif" as const,
      taxonKey: count.name,
      scientificName,
      canonicalName: profile?.canonicalName ?? scientificName,
      commonNames,
      displayName,
      rank: profile?.rank,
      family: profile?.family,
      habitats: ["freshwater" as const],
      sourceLineage: [`gbif:species:${count.name}`],
      rarityTier: rarity.tier,
      rarityScore: rarity.score,
      evidenceBreakdown: {
        observedCount: 0,
        gbifCount: count.count,
        obisCount: 0,
        userCatchCount: 0,
        habitatScore: 0,
        confidence: count.count >= 5 ? "medium" as const : "low" as const,
        evidence: ["range" as const],
      },
    };
  }));

  return species;
}
```

- [ ] **Step 5: Add OBIS provider**

Create `artifacts/api-server/src/services/fish/obisProvider.ts`:

```ts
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
  const params = new URLSearchParams({
    geometry: bboxGeometry(query.lat, query.lng, Math.min(query.radiusKm, 50)),
    size: String(Math.min(query.limit * 3, 200)),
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

    return [...grouped.entries()].slice(0, query.limit).map(([speciesKey, value]) => {
      const scientificName = value.item.species ?? value.item.scientificName ?? speciesKey.replace("obis:", "");
      const rarity = rarityFromSignals({
        regionalOccurrenceCount: value.count,
        globalOccurrenceCount: value.count,
        userCaptureCount: 0,
        taxonomyConfidence: value.item.scientificName ? "medium" : "low",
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
          confidence: value.count >= 5 ? "medium" as const : "low" as const,
          evidence: ["range" as const],
        },
      };
    });
  } catch {
    return [];
  }
}
```

- [ ] **Step 6: Run provider tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-providers-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/speciesProviders.test.ts artifacts/api-server/src/services/fish/speciesProviders.ts artifacts/api-server/src/services/fish/types.ts artifacts/api-server/src/services/fish/rarity.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'speciesProviders.test.js')
```

Expected: exit code 0.

- [ ] **Step 7: Commit Task 2**

```powershell
git add -- artifacts/api-server/src/services/fish/speciesProviders.ts artifacts/api-server/src/services/fish/speciesProviders.test.ts artifacts/api-server/src/services/fish/gbifProvider.ts artifacts/api-server/src/services/fish/obisProvider.ts
git commit -m "Add global fish species providers"
```

---

## Task 3: Backend Fish Identification And Routes

**Files:**
- Create: `artifacts/api-server/src/services/fish/identifyFish.ts`
- Create: `artifacts/api-server/src/services/fish/identifyFish.test.ts`
- Create: `artifacts/api-server/src/routes/fish.ts`
- Modify: `artifacts/api-server/src/routes/index.ts`

- [ ] **Step 1: Write identification tests**

Create `artifacts/api-server/src/services/fish/identifyFish.test.ts`:

```ts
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
                  legalNote: null
                }]
              })
            }
          }]
        })
      }
    }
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
                    legalNote: null
                  }]
                })
              }
            }]
          })
        }
      }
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
```

- [ ] **Step 2: Run identification tests to verify red**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-identify-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/identifyFish.test.ts artifacts/api-server/src/services/fish/identifyFish.ts artifacts/api-server/src/services/fish/types.ts artifacts/api-server/src/services/fish/rarity.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `identifyFish.ts` does not exist.

- [ ] **Step 3: Implement identification service**

Create `artifacts/api-server/src/services/fish/identifyFish.ts`:

```ts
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
```

- [ ] **Step 4: Add backend route**

Create `artifacts/api-server/src/routes/fish.ts`:

```ts
import { Router } from "express";
import OpenAI from "openai";
import { TtlCache } from "../services/map/mapCache";
import { identifyFishFromImage } from "../services/fish/identifyFish";
import { fetchGbifNearbySpecies } from "../services/fish/gbifProvider";
import { fetchObisNearbySpecies } from "../services/fish/obisProvider";
import { mergeNearbySpecies, staticHabitatSpecies } from "../services/fish/speciesProviders";
import type { CanonicalFishSpecies, NearbyFishSpecies, NearbySpeciesQuery } from "../services/fish/types";

const router = Router();
const openai = new OpenAI({ apiKey: process.env["OPENAI_API_KEY"] });
const nearbyCache = new TtlCache<NearbyFishSpecies[]>(1000 * 60 * 30, 1000);

function numberParam(value: unknown, fallback: number): number {
  const parsed = typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

async function speciesLookup(scientificName: string, commonName?: string): Promise<CanonicalFishSpecies | null> {
  const displayName = commonName ?? scientificName;
  return {
    speciesKey: `local:${scientificName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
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
  const habitat = staticHabitatSpecies({ waterKind: query.waterKind, marine: query.marine, limit: query.limit });
  const species = mergeNearbySpecies(gbif, obis, habitat).slice(0, query.limit);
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
```

- [ ] **Step 5: Mount route**

Modify `artifacts/api-server/src/routes/index.ts` so it imports and mounts fish:

```ts
import fishRoutes from "./fish";
```

Then add this near the other route mounts:

```ts
router.use("/", fishRoutes);
```

- [ ] **Step 6: Run identification tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-identify-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/identifyFish.test.ts artifacts/api-server/src/services/fish/identifyFish.ts artifacts/api-server/src/services/fish/types.ts artifacts/api-server/src/services/fish/rarity.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'identifyFish.test.js')
```

Expected: exit code 0.

- [ ] **Step 7: Typecheck and build API**

Run:

```powershell
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/api-server run build
```

Expected: both commands exit 0.

- [ ] **Step 8: Commit Task 3**

```powershell
git add -- artifacts/api-server/src/services/fish/identifyFish.ts artifacts/api-server/src/services/fish/identifyFish.test.ts artifacts/api-server/src/routes/fish.ts artifacts/api-server/src/routes/index.ts
git commit -m "Add fish identification API"
```

---

## Task 4: Mobile Collection Domain

**Files:**
- Create: `artifacts/mobile/services/speciesCatalog.ts`
- Create: `artifacts/mobile/services/fishCollection.ts`
- Create: `artifacts/mobile/services/fishCollection.test.ts`
- Create: `artifacts/mobile/context/CollectionContext.tsx`
- Modify: `artifacts/mobile/app/_layout.tsx`

- [ ] **Step 1: Write collection tests**

Create `artifacts/mobile/services/fishCollection.test.ts`:

```ts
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
```

- [ ] **Step 2: Run collection tests to verify red**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-collection-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishCollection.test.ts artifacts/mobile/services/fishCollection.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because collection files do not exist.

- [ ] **Step 3: Add mobile species catalog types**

Create `artifacts/mobile/services/speciesCatalog.ts`:

```ts
export type FishConfidence = "high" | "medium" | "low";
export type RarityTier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type SpeciesEvidence = "observed" | "user" | "range" | "habitat";

export interface CanonicalSpecies {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  commonNames: string[];
  imageUrl?: string;
  sourceLineage: string[];
}

export function displayNameForSpecies(species: Pick<CanonicalSpecies, "displayName" | "scientificName">): string {
  return species.displayName || species.scientificName;
}

export function confidenceRank(confidence: FishConfidence): number {
  if (confidence === "high") return 3;
  if (confidence === "medium") return 2;
  return 1;
}

export function betterConfidence(a: FishConfidence, b: FishConfidence): FishConfidence {
  return confidenceRank(a) >= confidenceRank(b) ? a : b;
}
```

- [ ] **Step 4: Add pure collection update service**

Create `artifacts/mobile/services/fishCollection.ts`:

```ts
import { betterConfidence, type FishConfidence, type RarityTier } from "./speciesCatalog";

export interface CollectionEntry {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  rarityTier: RarityTier;
  firstCapturedAt: string;
  lastCapturedAt: string;
  captureCount: number;
  bestLengthCm: number | null;
  bestWeightKg: number | null;
  scanConfidenceBest: FishConfidence;
  photoUri: string | null;
  sourceLineage: string[];
}

export interface CollectionCaptureInput {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  rarityTier: RarityTier;
  lengthCm: number | null;
  weightKg: number | null;
  scanConfidence: FishConfidence;
  photoUri: string | null;
  capturedAt: string;
  sourceLineage: string[];
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function maxNullable(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

export function upsertCollectionCapture(entries: CollectionEntry[], input: CollectionCaptureInput): CollectionEntry[] {
  const existing = entries.find((entry) => entry.speciesKey === input.speciesKey);
  if (!existing) {
    return [{
      speciesKey: input.speciesKey,
      scientificName: input.scientificName,
      displayName: input.displayName,
      rarityTier: input.rarityTier,
      firstCapturedAt: input.capturedAt,
      lastCapturedAt: input.capturedAt,
      captureCount: 1,
      bestLengthCm: input.lengthCm,
      bestWeightKg: input.weightKg,
      scanConfidenceBest: input.scanConfidence,
      photoUri: input.photoUri,
      sourceLineage: unique(input.sourceLineage),
    }, ...entries];
  }

  return entries.map((entry) => entry.speciesKey === input.speciesKey
    ? {
        ...entry,
        displayName: input.displayName || entry.displayName,
        rarityTier: input.rarityTier,
        lastCapturedAt: input.capturedAt,
        captureCount: entry.captureCount + 1,
        bestLengthCm: maxNullable(entry.bestLengthCm, input.lengthCm),
        bestWeightKg: maxNullable(entry.bestWeightKg, input.weightKg),
        scanConfidenceBest: betterConfidence(entry.scanConfidenceBest, input.scanConfidence),
        photoUri: input.photoUri ?? entry.photoUri,
        sourceLineage: unique([...entry.sourceLineage, ...input.sourceLineage]),
      }
    : entry
  );
}
```

- [ ] **Step 5: Add collection context**

Create `artifacts/mobile/context/CollectionContext.tsx`:

```tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type CollectionCaptureInput, type CollectionEntry, upsertCollectionCapture } from "@/services/fishCollection";

const STORAGE_KEY = "@bitepilot_collection_v1";

interface CollectionContextType {
  entries: CollectionEntry[];
  isLoaded: boolean;
  recordCapture: (input: CollectionCaptureInput) => Promise<void>;
  hasSpecies: (speciesKey: string) => boolean;
  capturedCount: number;
  rarestEntry: CollectionEntry | null;
}

const CollectionContext = createContext<CollectionContextType>({
  entries: [],
  isLoaded: false,
  recordCapture: async () => {},
  hasSpecies: () => false,
  capturedCount: 0,
  rarestEntry: null,
});

const rarityRank = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
};

export function CollectionProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<CollectionEntry[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setEntries(JSON.parse(raw) as CollectionEntry[]);
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  const persist = useCallback((next: CollectionEntry[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const recordCapture = useCallback(async (input: CollectionCaptureInput) => {
    setEntries((prev) => {
      const next = upsertCollectionCapture(prev, input);
      persist(next);
      return next;
    });
  }, [persist]);

  const value = useMemo<CollectionContextType>(() => {
    const rarestEntry = entries.reduce<CollectionEntry | null>((best, entry) => {
      if (!best) return entry;
      return rarityRank[entry.rarityTier] > rarityRank[best.rarityTier] ? entry : best;
    }, null);
    return {
      entries,
      isLoaded,
      recordCapture,
      hasSpecies: (speciesKey) => entries.some((entry) => entry.speciesKey === speciesKey),
      capturedCount: entries.length,
      rarestEntry,
    };
  }, [entries, isLoaded, recordCapture]);

  return <CollectionContext.Provider value={value}>{children}</CollectionContext.Provider>;
}

export function useCollection() {
  return useContext(CollectionContext);
}
```

- [ ] **Step 6: Mount collection context**

Modify `artifacts/mobile/app/_layout.tsx`:

```tsx
import { CollectionProvider } from "@/context/CollectionContext";
```

Wrap `JournalProvider` children:

```tsx
<JournalProvider>
  <CollectionProvider>
    <RootLayoutNav />
  </CollectionProvider>
</JournalProvider>
```

- [ ] **Step 7: Run collection tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-collection-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishCollection.test.ts artifacts/mobile/services/fishCollection.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'fishCollection.test.js')
```

Expected: exit code 0.

- [ ] **Step 8: Commit Task 4**

```powershell
git add -- artifacts/mobile/services/speciesCatalog.ts artifacts/mobile/services/fishCollection.ts artifacts/mobile/services/fishCollection.test.ts artifacts/mobile/context/CollectionContext.tsx artifacts/mobile/app/_layout.tsx
git commit -m "Add fish collection model"
```

---

## Task 5: Mobile Fish Identification Client

**Files:**
- Create: `artifacts/mobile/services/fishIdentification.ts`
- Create: `artifacts/mobile/services/fishIdentification.test.ts`

- [ ] **Step 1: Write mobile identification client tests**

Create `artifacts/mobile/services/fishIdentification.test.ts`:

```ts
import { identifyFishImage, fetchNearbyExpectedSpecies } from "./fishIdentification";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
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
        warnings: []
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
            evidence: ["habitat"]
          },
          sourceLineage: ["habitat:lake"]
        }]
      }), { status: 200, headers: { "content-type": "application/json" } });
    },
  });

  assert(nearby.length === 1, "nearby expected species should be returned");
  assert(nearby[0]?.evidenceBreakdown.evidence[0] === "habitat", "evidence should be preserved");
}

void main();
```

- [ ] **Step 2: Run test to verify red**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-identification-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishIdentification.test.ts artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `fishIdentification.ts` does not exist.

- [ ] **Step 3: Implement mobile identification client**

Create `artifacts/mobile/services/fishIdentification.ts`:

```ts
declare const process: { env?: Record<string, string | undefined> } | undefined;

import type { FishConfidence, RarityTier, SpeciesEvidence } from "./speciesCatalog";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface FishIdentifyResult {
  identified: boolean;
  speciesKey: string | null;
  scientificName: string | null;
  displayName: string | null;
  commonNames: string[];
  confidence: FishConfidence;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  rarityTier: RarityTier | null;
  rarityScore: number | null;
  isNewForUser: boolean;
  habitats: string[];
  legalNote: string | null;
  description: string | null;
  sourceLineage: string[];
  warnings: string[];
}

export interface ExpectedFishSpecies {
  speciesKey: string;
  scientificName: string;
  displayName: string;
  commonNames: string[];
  rarityTier: RarityTier;
  rarityScore: number;
  evidenceBreakdown: {
    observedCount: number;
    gbifCount: number;
    obisCount: number;
    userCatchCount: number;
    habitatScore: number;
    confidence: FishConfidence;
    evidence: SpeciesEvidence[];
  };
  sourceLineage: string[];
}

interface IdentifyParams {
  imageBase64: string;
  lat?: number;
  lng?: number;
  waterKind?: string;
  countryCode?: string;
  knownUserSpeciesKeys: string[];
  fetchImpl?: typeof fetch;
}

interface NearbyParams {
  center: LatLng;
  radiusKm: number;
  waterKind: string;
  marine: boolean;
  fetchImpl?: typeof fetch;
}

function envValue(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env?.[name];
}

function apiBaseUrl(): string {
  const explicit = envValue("EXPO_PUBLIC_API_BASE_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const domain = envValue("EXPO_PUBLIC_DOMAIN") ?? "localhost";
  const origin = domain.startsWith("http://") || domain.startsWith("https://") ? domain : `https://${domain}`;
  return `${origin.replace(/\/+$/, "")}/api`;
}

function normalizeIdentify(data: Partial<FishIdentifyResult>): FishIdentifyResult {
  return {
    identified: data.identified === true,
    speciesKey: data.speciesKey ?? null,
    scientificName: data.scientificName ?? null,
    displayName: data.displayName ?? null,
    commonNames: Array.isArray(data.commonNames) ? data.commonNames : [],
    confidence: data.confidence === "high" || data.confidence === "medium" || data.confidence === "low" ? data.confidence : "low",
    estimatedLengthCm: typeof data.estimatedLengthCm === "number" ? data.estimatedLengthCm : null,
    estimatedWeightKg: typeof data.estimatedWeightKg === "number" ? data.estimatedWeightKg : null,
    rarityTier: data.rarityTier ?? null,
    rarityScore: typeof data.rarityScore === "number" ? data.rarityScore : null,
    isNewForUser: data.isNewForUser === true,
    habitats: Array.isArray(data.habitats) ? data.habitats : [],
    legalNote: data.legalNote ?? null,
    description: data.description ?? null,
    sourceLineage: Array.isArray(data.sourceLineage) ? data.sourceLineage : [],
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
  };
}

export async function identifyFishImage(params: IdentifyParams): Promise<FishIdentifyResult> {
  const fetchImpl = params.fetchImpl ?? fetch;
  try {
    const res = await fetchImpl(`${apiBaseUrl()}/fish/identify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        imageBase64: params.imageBase64,
        lat: params.lat,
        lng: params.lng,
        waterKind: params.waterKind,
        countryCode: params.countryCode,
        knownUserSpeciesKeys: params.knownUserSpeciesKeys,
      }),
    });
    if (!res.ok) throw new Error("identify failed");
    return normalizeIdentify(await res.json() as Partial<FishIdentifyResult>);
  } catch {
    return normalizeIdentify({
      identified: false,
      confidence: "low",
      warnings: ["Identification indisponible. Vous pouvez enregistrer la capture manuellement."],
    });
  }
}

export async function fetchNearbyExpectedSpecies(params: NearbyParams): Promise<ExpectedFishSpecies[]> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const query = new URLSearchParams({
    lat: String(params.center.lat),
    lng: String(params.center.lng),
    radiusKm: String(params.radiusKm),
    waterKind: params.waterKind,
    marine: String(params.marine),
    limit: "24",
  });
  try {
    const res = await fetchImpl(`${apiBaseUrl()}/fish/species-nearby?${query.toString()}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = await res.json() as { species?: ExpectedFishSpecies[] };
    return Array.isArray(data.species) ? data.species : [];
  } catch {
    return [];
  }
}
```

- [ ] **Step 4: Run mobile identification tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-identification-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishIdentification.test.ts artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'fishIdentification.test.js')
```

Expected: exit code 0.

- [ ] **Step 5: Commit Task 5**

```powershell
git add -- artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/fishIdentification.test.ts
git commit -m "Add mobile fish identification client"
```

---

## Task 6: Integrated Scanner Screen

**Files:**
- Modify: `artifacts/mobile/package.json`
- Modify: `pnpm-lock.yaml`
- Modify: `artifacts/mobile/app.json`
- Modify: `artifacts/mobile/app/_layout.tsx`
- Create: `artifacts/mobile/app/fish-scan.tsx`

- [ ] **Step 1: Add Expo Camera dependency**

Run:

```powershell
pnpm --filter @workspace/mobile exec expo install expo-camera
```

Expected: `artifacts/mobile/package.json` includes `expo-camera`; `pnpm-lock.yaml` is updated.

- [ ] **Step 2: Add Expo Camera plugin**

Modify `artifacts/mobile/app.json` plugins array to include:

```json
[
  "expo-camera",
  {
    "cameraPermission": "BitePilot utilise la camera pour scanner vos captures et identifier les poissons.",
    "microphonePermission": "BitePilot n'enregistre pas d'audio pendant le scan poisson.",
    "recordAudioAndroid": false
  }
]
```

Keep existing plugins intact.

- [ ] **Step 3: Add scan route to layout**

Modify `artifacts/mobile/app/_layout.tsx` stack:

```tsx
<Stack.Screen
  name="fish-scan"
  options={{ presentation: "fullScreenModal", headerShown: false }}
/>
```

- [ ] **Step 4: Create integrated scanner screen**

Create `artifacts/mobile/app/fish-scan.tsx`:

```tsx
import React, { useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useCollection } from "@/context/CollectionContext";
import { useColors } from "@/hooks/useColors";
import { identifyFishImage, type FishIdentifyResult } from "@/services/fishIdentification";

export default function FishScanScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const { entries, recordCapture } = useCollection();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<FishIdentifyResult | null>(null);

  const topPad = Platform.OS === "web" ? 28 : insets.top;

  const capture = async () => {
    if (!cameraRef.current || capturing || analyzing) return;
    setCapturing(true);
    setResult(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.62, skipProcessing: false });
      if (!photo?.base64) {
        Alert.alert("Scan impossible", "La camera n'a pas retourne d'image analysable.");
        return;
      }
      setPhotoUri(photo.uri);
      setAnalyzing(true);
      const identification = await identifyFishImage({
        imageBase64: photo.base64,
        knownUserSpeciesKeys: entries.map((entry) => entry.speciesKey),
      });
      if (identification.identified && identification.speciesKey && identification.scientificName && identification.displayName && identification.rarityTier) {
        await recordCapture({
          speciesKey: identification.speciesKey,
          scientificName: identification.scientificName,
          displayName: identification.displayName,
          rarityTier: identification.rarityTier,
          lengthCm: identification.estimatedLengthCm,
          weightKg: identification.estimatedWeightKg,
          scanConfidence: identification.confidence,
          photoUri: photo.uri,
          capturedAt: new Date().toISOString(),
          sourceLineage: identification.sourceLineage,
        });
      }
      setResult(identification);
      void Haptics.notificationAsync(identification.identified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    } catch {
      Alert.alert("Erreur", "Impossible de scanner ce poisson pour le moment.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setCapturing(false);
      setAnalyzing(false);
    }
  };

  if (!permission) {
    return <View style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.primary} /></View>;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, padding: 24 }]}>
        <Feather name="camera" size={38} color={colors.primary} />
        <Text style={[styles.permissionTitle, { color: colors.foreground }]}>Camera requise</Text>
        <Text style={[styles.permissionText, { color: colors.mutedForeground }]}>Autorisez la camera pour scanner une capture directement dans BitePilot.</Text>
        <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={requestPermission}>
          <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>Autoriser</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={styles.secondaryButton}>
          <Text style={[styles.secondaryButtonText, { color: colors.mutedForeground }]}>Fermer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" enableTorch={torch} />
      <View style={[styles.topBar, { paddingTop: topPad + 10 }]}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Feather name="x" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Scan poisson</Text>
        <TouchableOpacity style={styles.iconButton} onPress={() => setTorch((value) => !value)}>
          <Feather name={torch ? "zap-off" : "zap"} size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.scanFrame}>
        <View style={styles.cornerTopLeft} />
        <View style={styles.cornerTopRight} />
        <View style={styles.cornerBottomLeft} />
        <View style={styles.cornerBottomRight} />
      </View>
      {photoUri ? <Image source={{ uri: photoUri }} style={styles.preview} /> : null}
      {result ? (
        <View style={styles.resultCard}>
          <Text style={styles.resultEyebrow}>{result.isNewForUser ? "Nouvelle espece" : "Deja capture"}</Text>
          <Text style={styles.resultName}>{result.displayName ?? "Poisson non confirme"}</Text>
          <Text style={styles.resultMeta}>
            {result.rarityTier ? `Rarete ${result.rarityTier}` : "Aucune rarete sans identification fiable"} | Confiance {result.confidence}
          </Text>
          {result.description ? <Text style={styles.resultDescription}>{result.description}</Text> : null}
        </View>
      ) : null}
      <View style={styles.bottomBar}>
        {analyzing ? <ActivityIndicator color="#fff" /> : null}
        <TouchableOpacity style={[styles.captureButton, (capturing || analyzing) && styles.captureButtonDisabled]} onPress={capture} disabled={capturing || analyzing}>
          <View style={styles.captureInner} />
        </TouchableOpacity>
        <Text style={styles.hint}>{analyzing ? "Analyse en cours..." : "Cadrez le poisson, puis scannez"}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050A12" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  permissionTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  permissionText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  primaryButton: { borderRadius: 16, paddingHorizontal: 22, paddingVertical: 12 },
  primaryButtonText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  secondaryButton: { padding: 10 },
  secondaryButtonText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  topBar: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(7,12,23,0.62)", alignItems: "center", justifyContent: "center" },
  title: { color: "#fff", fontSize: 16, fontFamily: "Inter_800ExtraBold" },
  scanFrame: { position: "absolute", left: 42, right: 42, top: 190, height: 260 },
  cornerTopLeft: { position: "absolute", left: 0, top: 0, width: 46, height: 46, borderLeftWidth: 4, borderTopWidth: 4, borderColor: "#2EF2E6", borderTopLeftRadius: 18 },
  cornerTopRight: { position: "absolute", right: 0, top: 0, width: 46, height: 46, borderRightWidth: 4, borderTopWidth: 4, borderColor: "#2EF2E6", borderTopRightRadius: 18 },
  cornerBottomLeft: { position: "absolute", left: 0, bottom: 0, width: 46, height: 46, borderLeftWidth: 4, borderBottomWidth: 4, borderColor: "#2EF2E6", borderBottomLeftRadius: 18 },
  cornerBottomRight: { position: "absolute", right: 0, bottom: 0, width: 46, height: 46, borderRightWidth: 4, borderBottomWidth: 4, borderColor: "#2EF2E6", borderBottomRightRadius: 18 },
  preview: { position: "absolute", right: 18, bottom: 172, width: 82, height: 112, borderRadius: 14, borderWidth: 2, borderColor: "#fff" },
  resultCard: { position: "absolute", left: 18, right: 18, bottom: 114, borderRadius: 18, backgroundColor: "rgba(11,18,32,0.92)", padding: 16, gap: 5 },
  resultEyebrow: { color: "#2EF2E6", fontSize: 12, fontFamily: "Inter_800ExtraBold" },
  resultName: { color: "#fff", fontSize: 22, fontFamily: "Inter_800ExtraBold" },
  resultMeta: { color: "rgba(255,255,255,0.78)", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  resultDescription: { color: "rgba(255,255,255,0.7)", fontSize: 12, lineHeight: 17, fontFamily: "Inter_400Regular" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 28, alignItems: "center", gap: 10 },
  captureButton: { width: 78, height: 78, borderRadius: 39, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" },
  captureButtonDisabled: { opacity: 0.45 },
  captureInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
  hint: { color: "rgba(255,255,255,0.82)", fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
```

- [ ] **Step 5: Typecheck mobile**

Run:

```powershell
Remove-Item -LiteralPath "C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff\artifacts\mobile\.expo\types\router.d.ts" -Force -ErrorAction SilentlyContinue
pnpm --filter @workspace/mobile run typecheck
```

Expected: exit code 0.

- [ ] **Step 6: Commit Task 6**

```powershell
git add -- artifacts/mobile/package.json pnpm-lock.yaml artifacts/mobile/app.json artifacts/mobile/app/_layout.tsx artifacts/mobile/app/fish-scan.tsx
git commit -m "Add integrated fish scanner screen"
```

---

## Task 7: Journal, Catch Modal, And Profile Integration

**Files:**
- Modify: `artifacts/mobile/context/JournalContext.tsx`
- Modify: `artifacts/mobile/app/catch-modal.tsx`
- Modify: `artifacts/mobile/app/(tabs)/journal.tsx`
- Modify: `artifacts/mobile/app/(tabs)/profile.tsx`

- [ ] **Step 1: Extend `CatchEntry` type**

Modify `artifacts/mobile/context/JournalContext.tsx` `CatchEntry`:

```ts
  speciesKey?: string | null;
  scientificName?: string | null;
  displayName?: string | null;
  rarityTier?: string | null;
  scanConfidence?: "high" | "medium" | "low" | null;
  scanProvider?: string | null;
  identificationSourceLineage?: string[];
```

Modify `addCatch` type remains `Omit<CatchEntry, 'id' | 'type' | 'date'>`, so new fields flow automatically.

- [ ] **Step 2: Add scan navigation from catch modal**

Modify `artifacts/mobile/app/catch-modal.tsx`:

```tsx
const handleOpenIntegratedScan = () => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  router.push("/fish-scan");
};
```

Replace primary camera scan button text and handler:

```tsx
<TouchableOpacity
  style={[styles.scanBtn, { backgroundColor: colors.primary + '16', borderColor: scanLoading ? colors.primary : colors.primary + '55' }]}
  onPress={handleOpenIntegratedScan}
  disabled={scanLoading}
  activeOpacity={0.8}
>
  <Feather name="scan-line" size={18} color={colors.primary} />
  <Text style={[styles.scanBtnText, { color: colors.primary }]}>Ouvrir le scan integre</Text>
</TouchableOpacity>
```

Keep gallery fallback for web/manual testing.

- [ ] **Step 3: Update catch save to record collection when scan fields exist**

Add import:

```tsx
import { useCollection } from '@/context/CollectionContext';
```

Inside component:

```tsx
const { recordCapture } = useCollection();
```

When a successful normalized scan result is available, pass collection fields:

```tsx
const savedAt = new Date().toISOString();
if (scanResult?.speciesId && scanResult.species) {
  await recordCapture({
    speciesKey: `legacy:${scanResult.speciesId}`,
    scientificName: scanResult.species,
    displayName: scanResult.species,
    rarityTier: "common",
    lengthCm: length ? parseFloat(length) : null,
    weightKg: weight ? parseFloat(weight) : null,
    scanConfidence: scanResult.confidence,
    photoUri: null,
    capturedAt: savedAt,
    sourceLineage: ["legacy:coach-scan"],
  });
}
```

This keeps the old gallery scan path functional while the integrated scanner unlocks the collection directly.

- [ ] **Step 4: Add collection segment to journal**

Modify `artifacts/mobile/app/(tabs)/journal.tsx`:

```tsx
import { useCollection } from '@/context/CollectionContext';
```

Extend tab type:

```ts
type Tab = 'all' | 'catch' | 'no_catch' | 'collection';
```

Add collection context:

```tsx
const { entries: collectionEntries } = useCollection();
```

Render collection when active:

```tsx
if (activeTab === 'collection') {
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Collection</Text>
      </View>
      <FlatList
        data={collectionEntries}
        keyExtractor={(item) => item.speciesKey}
        contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 100 }]}
        renderItem={({ item }) => (
          <View style={[styles.collectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.collectionName, { color: colors.foreground }]}>{item.displayName}</Text>
            <Text style={[styles.collectionMeta, { color: colors.mutedForeground }]}>
              {item.captureCount} capture(s) | rarete {item.rarityTier}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
```

Add styles:

```tsx
collectionCard: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10 },
collectionName: { fontSize: 16, fontFamily: 'Inter_700Bold' },
collectionMeta: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 3 },
```

- [ ] **Step 5: Add profile collection summary**

Modify `artifacts/mobile/app/(tabs)/profile.tsx`:

```tsx
import { useCollection } from '@/context/CollectionContext';
```

Inside component:

```tsx
const { capturedCount, rarestEntry } = useCollection();
```

Add a stat card:

```tsx
<StatCard label="Collection" value={capturedCount} icon="award" colors={colors} />
```

Add a section after stats:

```tsx
<Section title="Collection" colors={colors}>
  <View style={[styles.settingRow, { backgroundColor: colors.card }]}>
    <View style={{ flex: 1 }}>
      <Text style={[styles.settingLabel, { color: colors.foreground }]}>Espece la plus rare</Text>
      <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
        {rarestEntry ? `${rarestEntry.displayName} | ${rarestEntry.rarityTier}` : 'Aucune espece debloquee'}
      </Text>
    </View>
    <Feather name="award" size={20} color={colors.primary} />
  </View>
</Section>
```

- [ ] **Step 6: Typecheck mobile**

Run:

```powershell
Remove-Item -LiteralPath "C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff\artifacts\mobile\.expo\types\router.d.ts" -Force -ErrorAction SilentlyContinue
pnpm --filter @workspace/mobile run typecheck
```

Expected: exit code 0.

- [ ] **Step 7: Commit Task 7**

```powershell
git add -- artifacts/mobile/context/JournalContext.tsx artifacts/mobile/app/catch-modal.tsx artifacts/mobile/app/(tabs)/journal.tsx artifacts/mobile/app/(tabs)/profile.tsx
git commit -m "Integrate fish collection into journal"
```

---

## Task 8: Map Expected Species Integration

**Files:**
- Modify: `artifacts/mobile/services/speciesSelection.ts`
- Modify: `artifacts/mobile/services/speciesSelection.test.ts`
- Modify: `artifacts/mobile/services/fishingSpots.ts`
- Modify: `artifacts/mobile/app/(tabs)/carte.tsx`

- [ ] **Step 1: Extend species selection test for expected species**

Append to `artifacts/mobile/services/speciesSelection.test.ts`:

```ts
const expectedSpecies = buildSpeciesForSpot({
  spot: lake,
  observations: [],
  targetSpecies: [],
  speciesPhotos: {},
  scoreForSpecies: () => null,
  expectedSpecies: [{
    speciesKey: 'local:cyprinus-carpio',
    scientificName: 'Cyprinus carpio',
    displayName: 'Common carp',
    commonNames: ['Common carp'],
    rarityTier: 'common',
    rarityScore: 12,
    evidenceBreakdown: {
      observedCount: 0,
      gbifCount: 0,
      obisCount: 0,
      userCatchCount: 0,
      habitatScore: 72,
      confidence: 'medium',
      evidence: ['habitat'],
    },
    sourceLineage: ['habitat:lake'],
  }],
});

assert(expectedSpecies.length === 1, 'expected species should fill spot when local observations are absent');
assert(expectedSpecies[0]?.scientificName === 'Cyprinus carpio', 'expected species scientific name should be preserved');
assert(expectedSpecies[0]?.evidence === 'regional', 'expected species should not be marked observed');
assert(expectedSpecies[0]?.observationCount === 0, 'expected species should not fake observation counts');
```

- [ ] **Step 2: Run test to verify red**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-map-expected-red-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/speciesSelection.test.ts artifacts/mobile/services/speciesSelection.ts artifacts/mobile/constants/species.ts artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `buildSpeciesForSpot` does not accept `expectedSpecies`.

- [ ] **Step 3: Extend species selection input**

Modify `artifacts/mobile/services/speciesSelection.ts` imports:

```ts
import type { ExpectedFishSpecies } from './fishIdentification';
```

Extend `BuildSpeciesForSpotParams`:

```ts
  expectedSpecies?: ExpectedFishSpecies[];
```

At the end of `buildSpeciesForSpot`, before returning, merge expected species after observed species:

```ts
  const observed = groupObservationsBySpecies(nearbyObservations)
    .map((group): FishSpotSpecies => {
      const sample = group[0];
      const knownId = matchKnownSpecies(sample.commonName, sample.scientificName);
      const scoreResult = knownId ? params.scoreForSpecies(knownId) : null;
      const targetBoost = knownId && targetSpecies.has(knownId) ? 3 : 0;
      const score = Math.round(
        clamp((scoreResult?.score ?? 56) + Math.min(16, group.length * 4) + habitatBonus(params.spot.kind, knownId) + targetBoost, 18, 99)
      );

      return {
        id: knownId,
        nameFr: knownId ? SPECIES[knownId]?.nameFr ?? sample.commonName : sample.commonName,
        commonName: sample.commonName,
        scientificName: sample.scientificName,
        imageUrl: sample.imageUrl ?? (knownId ? params.speciesPhotos[knownId]?.imageUrl : undefined),
        photoAttribution: sample.photoAttribution ?? (knownId ? params.speciesPhotos[knownId]?.photoAttribution : undefined),
        sourceUrl: sample.sourceUrl ?? (knownId ? params.speciesPhotos[knownId]?.sourceUrl : undefined),
        observationCount: group.length,
        lastObservedOn: group[0]?.observedOn,
        score,
        evidence: 'observed',
        confidence: group.length >= 3 ? 'haute' : 'moyenne',
      };
    });

  const observedScientificNames = new Set(observed.map((species) => species.scientificName).filter(Boolean));
  const expected = (params.expectedSpecies ?? [])
    .filter((species) => !observedScientificNames.has(species.scientificName))
    .map((species): FishSpotSpecies => ({
      nameFr: species.displayName,
      commonName: species.commonNames[0] ?? species.displayName,
      scientificName: species.scientificName,
      observationCount: 0,
      score: Math.round(clamp(42 + species.evidenceBreakdown.habitatScore * 0.3 + species.evidenceBreakdown.gbifCount * 0.4 + species.evidenceBreakdown.obisCount * 0.4, 18, 82)),
      evidence: 'regional',
      confidence: species.evidenceBreakdown.confidence === 'high' ? 'haute' : species.evidenceBreakdown.confidence === 'medium' ? 'moyenne' : 'indicative',
    }));

  return [...observed, ...expected].sort((a, b) => b.score - a.score || a.nameFr.localeCompare(b.nameFr));
```

Remove the old direct `return groupObservationsBySpecies(...).map(...).sort(...)` block so the function returns the combined list once.

- [ ] **Step 4: Fetch expected species in fishing spots**

Modify `artifacts/mobile/services/fishingSpots.ts` imports:

```ts
import { fetchNearbyExpectedSpecies, type ExpectedFishSpecies } from '@/services/fishIdentification';
```

Add helper:

```ts
function expectedSpeciesForWater(water: WaterFeature, species: ExpectedFishSpecies[]): ExpectedFishSpecies[] {
  const marine = water.kind === 'coast';
  return species.filter((candidate) => {
    const habitats = candidate.sourceLineage.join(' ').toLowerCase();
    if (marine) return habitats.includes('marine') || habitats.includes('coast') || candidate.evidenceBreakdown.obisCount > 0;
    return candidate.evidenceBreakdown.obisCount === 0;
  }).slice(0, 10);
}
```

Extend `buildSpots` params:

```ts
  expectedSpecies: ExpectedFishSpecies[];
```

Pass into `buildLocalSpeciesForSpot`:

```ts
expectedSpecies: expectedSpeciesForWater(water, params.expectedSpecies),
```

In `loadFishingMapData`, add expected species to Promise.all:

```ts
const [weather, waters, observations, speciesPhotos, expectedSpecies] = await Promise.all([
  withTimeout(fetchWeather(params.lat, params.lng, params.locationName), MAP_WEATHER_TIMEOUT_MS, null),
  fetchNearbyWaters(center, radiusKm),
  withTimeout(fetchFishObservations(center, radiusKm), MAP_OBSERVATIONS_TIMEOUT_MS, []),
  withTimeout(fetchKnownSpeciesPhotos(params.targetSpecies), MAP_SPECIES_PHOTOS_TIMEOUT_MS, {}),
  withTimeout(fetchNearbyExpectedSpecies({
    center,
    radiusKm,
    waterKind: 'water',
    marine: false,
  }), 2600, []),
]);
```

Pass `expectedSpecies` to `buildSpots`.

In preview data, pass `expectedSpecies: []` to preserve fast preview.

- [ ] **Step 5: Update spot detail copy and evidence label**

Modify `artifacts/mobile/app/(tabs)/carte.tsx` `evidenceLabel`:

```ts
if (evidence === 'regional') return 'Espece attendue';
```

Modify section title:

```tsx
<Text style={[styles.sectionTitle, { color: colors.foreground }]}>Poissons attendus sur ce spot</Text>
```

Modify empty state text:

```tsx
Donnees poisson insuffisantes sur cette zone. Aucune espece observee ou attendue avec confiance suffisante.
```

- [ ] **Step 6: Run map expected tests to verify green**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-map-expected-green-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/speciesSelection.test.ts artifacts/mobile/services/speciesSelection.ts artifacts/mobile/constants/species.ts artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/speciesCatalog.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'speciesSelection.test.js')
```

Expected: exit code 0.

- [ ] **Step 7: Mobile typecheck**

Run:

```powershell
Remove-Item -LiteralPath "C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff\artifacts\mobile\.expo\types\router.d.ts" -Force -ErrorAction SilentlyContinue
pnpm --filter @workspace/mobile run typecheck
```

Expected: exit code 0.

- [ ] **Step 8: Commit Task 8**

```powershell
git add -- artifacts/mobile/services/speciesSelection.ts artifacts/mobile/services/speciesSelection.test.ts artifacts/mobile/services/fishingSpots.ts artifacts/mobile/app/(tabs)/carte.tsx
git commit -m "Add expected fish species to map"
```

---

## Task 9: Final Verification And QA

**Files:**
- No new source files.
- Use this task to validate all prior changes.

- [ ] **Step 1: Run API fish tests**

Run:

```powershell
$dir = Join-Path $env:TEMP ('api-fish-final-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/fish/rarity.test.ts artifacts/api-server/src/services/fish/speciesProviders.test.ts artifacts/api-server/src/services/fish/identifyFish.test.ts artifacts/api-server/src/services/fish/rarity.ts artifacts/api-server/src/services/fish/speciesProviders.ts artifacts/api-server/src/services/fish/identifyFish.ts artifacts/api-server/src/services/fish/types.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
Get-ChildItem -Path $dir -Recurse -Filter *.test.js | Sort-Object FullName | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
```

Expected: exit code 0.

- [ ] **Step 2: Run mobile fish tests**

Run:

```powershell
$dir = Join-Path $env:TEMP ('mobile-fish-final-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishCollection.test.ts artifacts/mobile/services/fishIdentification.test.ts artifacts/mobile/services/speciesSelection.test.ts artifacts/mobile/services/fishCollection.ts artifacts/mobile/services/fishIdentification.ts artifacts/mobile/services/speciesSelection.ts artifacts/mobile/services/speciesCatalog.ts artifacts/mobile/constants/species.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
Get-ChildItem -Path $dir -Recurse -Filter *.test.js | Sort-Object FullName | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
```

Expected: exit code 0.

- [ ] **Step 3: Run API typecheck and build**

Run:

```powershell
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/api-server run build
```

Expected: both commands exit 0.

- [ ] **Step 4: Run mobile typecheck**

Run:

```powershell
Remove-Item -LiteralPath "C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff\artifacts\mobile\.expo\types\router.d.ts" -Force -ErrorAction SilentlyContinue
pnpm --filter @workspace/mobile run typecheck
```

Expected: exit code 0.

- [ ] **Step 5: Browser QA for map expected species**

Run the mobile web app on a fresh port:

```powershell
$log = Join-Path $env:TEMP 'fish-ai-map-8127.log'
$err = Join-Path $env:TEMP 'fish-ai-map-8127.err.log'
Remove-Item -LiteralPath $log,$err -Force -ErrorAction SilentlyContinue
Start-Process -FilePath 'pnpm.cmd' -ArgumentList @('--filter','@workspace/mobile','exec','expo','start','--web','--localhost','--port','8127') -WorkingDirectory 'C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff' -RedirectStandardOutput $log -RedirectStandardError $err -WindowStyle Hidden
```

Expected: app listens on `http://localhost:8127`.

Use Playwright or the available browser tool to intercept `/api/fish/species-nearby` with:

```json
{
  "species": [
    {
      "speciesKey": "local:cyprinus-carpio",
      "scientificName": "Cyprinus carpio",
      "displayName": "Common carp",
      "commonNames": ["Common carp"],
      "rarityTier": "common",
      "rarityScore": 10,
      "evidenceBreakdown": {
        "observedCount": 0,
        "gbifCount": 0,
        "obisCount": 0,
        "userCatchCount": 0,
        "habitatScore": 72,
        "confidence": "medium",
        "evidence": ["habitat"]
      },
      "sourceLineage": ["habitat:lake"]
    }
  ]
}
```

Expected:

- Spot detail title says `Poissons attendus sur ce spot`.
- `Common carp` appears when there are no local observations.
- Evidence text does not say `Observe localement`.

- [ ] **Step 6: Manual native QA for scanner**

Run:

```powershell
pnpm --filter @workspace/mobile run dev-client
```

Expected:

- `/fish-scan` opens inside app.
- Permission screen appears if camera permission is missing.
- Camera preview appears after permission.
- Flash button toggles without crashing.
- Capture shows analyzing state.
- Low-confidence or backend failure does not crash and lets user go back.

- [ ] **Step 7: Commit final verification note if docs changed**

If QA creates a markdown note, commit it:

```powershell
git add -- docs/superpowers/plans/2026-05-26-fish-scan-collection-global-species.md
git commit -m "Document fish scan implementation plan"
```

If no files changed during verification, do not create an empty commit.

---

## Self-Review Checklist

- Spec coverage: scanner, collection, rarity, backend identify, GBIF/OBIS providers, map expected species, privacy/error handling, and verification are all mapped to tasks.
- Placeholder scan: this plan avoids TBD/TODO/fill-in language and gives exact files, code snippets, and commands.
- Type consistency: backend uses `speciesKey`, `rarityTier`, `sourceLineage`, `evidenceBreakdown`; mobile mirrors those names.
- TDD: every domain behavior starts with a failing test and a red/green command.
- Risk: provider taxon coverage is V1-level and honest; habitat fallback is labelled `habitat`, never `observed`.
