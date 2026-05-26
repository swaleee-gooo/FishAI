# Global Fishing Map Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first production-grade foundation for a worldwide fishing map that is accurate, fast, explainable, and ready for US, Canada, UK, Sweden, France, and any other region supported by global geo data.

**Architecture:** Move global water discovery behind a backend provider boundary, keep the mobile map rendering native/WebGL, and model fishing recommendations as water bodies plus fishing cells rather than loose pins. The first implementation must stop false land spots immediately and create APIs/interfaces that can later swap public OSM lookups for PostGIS, PMTiles, or a managed vector tile provider.

**Tech Stack:** React Native/Expo, MapLibre, TypeScript, Express API server, OpenStreetMap tags, iNaturalist observations, future PostgreSQL/PostGIS + MVT/PMTiles.

---

## Optimized Request

Goal:
- Create a durable code spec and implementation plan before coding the next evolution of the map feature: worldwide fishing data, reliable water-anchored spots, explainable scoring, and an ultra-fluid mobile map.

Context:
- Current mobile map files live under `artifacts/mobile/app/(tabs)/carte.tsx`, `artifacts/mobile/components/NativeFishingMap.*`, and `artifacts/mobile/services/*`.
- Current API server lives under `artifacts/api-server/src`.
- Recent work added MapLibre rendering, OSM/iNaturalist spot generation, water precision helpers, and cache invalidation.
- The product ambition is to compete with Fishbrain-like apps using global coverage, speed, reliability, confidence, and explainable recommendations.

Constraints:
- No navigable spot may appear off water.
- iNaturalist observations can support scoring, but must not create navigable spots unless linked to verified water geometry.
- Mobile must not bulk-query public OSM APIs as the long-term architecture; use a backend provider boundary.
- Keep changes scoped and testable. Do not attempt full planet-scale ingestion in one PR.
- Preserve React Native + MapLibre unless a separate migration plan is approved.
- Prefer vector-tile-ready data shapes and clustering-compatible payloads.

Done when:
- A saved spec and implementation plan exists in `docs/superpowers/plans/`.
- The plan defines files, API contracts, tests, verification commands, and rollout order.
- The first coding milestone can be implemented without ambiguity.

---

## Product Spec

### Product Thesis

The app should beat competitors by making every recommendation navigable, verifiable, explained, and contextualized. A spot is not a random marker; it is a water-anchored recommendation with a score, confidence level, source lineage, access context, and reason string.

### Core Entities

`WaterBody`
- Represents a lake, river segment, canal, coastline segment, reservoir, pond, stream, or tidal channel.
- Has stable source IDs, geometry metadata, country/region when available, name, kind, and source quality.

`FishingCell`
- Represents a scoreable unit on or near a water body.
- Has a center point snapped to water geometry, water body ID, score, confidence, species signals, time window, and explanation factors.
- This is the scalable replacement for a simple list of pins.

`AccessPoint`
- Represents a place a user can realistically navigate to: shoreline, ramp, pier, public bank, trailhead, parking-adjacent water access, marina.
- It must be separate from a fish-holding cell. A good fish cell is not always a legal or reachable destination.

`CatchSignal`
- Represents a user or public observation signal.
- Supports species, recency, confidence, privacy, and spatial precision.
- Never becomes a navigable spot by itself.

`SpotScore`
- Represents one score for one cell/species/time window.
- Contains score out of 100, confidence out of 100, component scores, reasons, and source lineage.

### Scoring Spec

Initial score components:
- Historical: observation/catch density, freshness, species diversity, local success.
- Environment: weather, wind, pressure, temperature, cloud cover, rain.
- Hydro/marine: tide, current, water level, salinity where available.
- Structure: depth, drop-off, channel, vegetation, substrate, cover. In the first milestone this is optional and defaults to unknown.
- User fit: species, shore/boat/kayak, technique, level, gear.
- Confidence: source quality, local volume, recency, geometry certainty.

Every UI score must expose:
- `score`
- `confidence`
- `scoreParts`
- `reasons`
- `sourceLineage`

Example UI sentence:
- `82/100 · confiance 74 · canal vérifié OSM, activité sandre récente, vent favorable, fenêtre aube meilleure`

### Map Spec

The mobile map must render:
- clusters at low zoom,
- scored cells at action zoom,
- selected detail bottom sheet,
- source/confidence indicators,
- filters by species, water type, shore/boat/kayak, confidence, distance.

The map must not render:
- fake observation-only pins,
- points off water,
- unbounded raw API result dumps,
- direct public OSM bulk queries as a scaling strategy.

### Data Strategy

Milestone 1:
- Backend API normalizes global OSM water features and serves fishing cells.
- Mobile consumes the backend first and keeps local fallback only as a defensive dev/offline path.
- Tests use mocked OSM payloads for France, US, Canada, UK, and Sweden-style tag patterns.

Milestone 2:
- Add PostGIS-backed tables for water bodies, access points, fishing cells, and score snapshots.
- Generate MVT tiles via PostGIS `ST_AsMVT` or PMTiles/MBTiles.
- Move clustering into tile generation for massive datasets.

Milestone 3:
- Add bathymetry, regulations, tides/currents, offline packs, and community trust/risk systems.

---

## File Structure

Create:
- `artifacts/api-server/src/services/map/types.ts`  
  Shared backend map DTOs and provider interfaces.

- `artifacts/api-server/src/services/map/waterTags.ts`  
  Backend OSM tag classifier for worldwide water features.

- `artifacts/api-server/src/services/map/osmWaterProvider.ts`  
  OSM provider adapter with injectable fetch for tests and normalized water cell output.

- `artifacts/api-server/src/services/map/mapCache.ts`  
  Small TTL memory cache for provider responses.

- `artifacts/api-server/src/routes/map.ts`  
  `GET /api/map/water-cells` route for mobile.

- `artifacts/api-server/src/services/map/waterTags.test.ts`  
  Standalone TypeScript test for worldwide water tag classification.

- `artifacts/api-server/src/services/map/osmWaterProvider.test.ts`  
  Standalone TypeScript test for fake OSM payload parsing and snapping.

- `artifacts/mobile/services/fishingMapApi.ts`  
  Mobile API client for backend water cells.

- `artifacts/mobile/services/fishingMapApi.test.ts`  
  Standalone TypeScript test for backend payload normalization and fallback behavior.

Modify:
- `artifacts/api-server/src/routes/index.ts`  
  Mount the map router.

- `artifacts/mobile/services/fishingSpots.ts`  
  Use backend water cells before direct local provider fallback.

- `artifacts/mobile/services/waterPrecision.ts`  
  Keep as the mobile precision guard; align accepted tags with backend tests.

- `artifacts/mobile/app/(tabs)/carte.tsx`  
  Render confidence/source fields in list/detail and keep only verified navigable spots.

- `artifacts/mobile/services/fishMapEngine.ts`  
  Include `confidence`, `waterKind`, and `sourceCount` in GeoJSON properties for styling.

---

### Task 1: Backend Map Domain Types

**Files:**
- Create: `artifacts/api-server/src/services/map/types.ts`

- [ ] **Step 1: Create shared backend DTOs**

Add this file:

```ts
export type WaterKind =
  | "lake"
  | "pond"
  | "river"
  | "canal"
  | "stream"
  | "coast"
  | "reservoir"
  | "water";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface WaterCell {
  id: string;
  waterBodyId: string;
  name: string;
  kind: WaterKind;
  lat: number;
  lng: number;
  geometrySource: "osm" | "postgis" | "pmtiles";
  geometryConfidence: number;
  sourceLineage: string[];
}

export interface WaterCellQuery {
  center: LatLng;
  radiusKm: number;
  limit: number;
}

export interface WaterCellProvider {
  getWaterCells(query: WaterCellQuery): Promise<WaterCell[]>;
}
```

- [ ] **Step 2: Typecheck the API server**

Run:

```bash
pnpm --filter @workspace/api-server run typecheck
```

Expected: PASS.

---

### Task 2: Worldwide OSM Water Tag Classifier

**Files:**
- Create: `artifacts/api-server/src/services/map/waterTags.ts`
- Create: `artifacts/api-server/src/services/map/waterTags.test.ts`

- [ ] **Step 1: Write the failing classifier test**

Add this test file:

```ts
import { isWorldwideWaterTags, waterKindFromTags } from "./waterTags";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(isWorldwideWaterTags({ natural: "water", water: "lake" }), "lakes should be accepted");
assert(isWorldwideWaterTags({ waterway: "river" }), "rivers should be accepted");
assert(isWorldwideWaterTags({ waterway: "tidal_channel" }), "tidal channels should be accepted");
assert(isWorldwideWaterTags({ natural: "coastline" }), "coastlines should be accepted");
assert(isWorldwideWaterTags({ landuse: "reservoir" }), "reservoirs should be accepted");
assert(!isWorldwideWaterTags({ water: "swimming_pool" }), "swimming pools should be rejected");
assert(!isWorldwideWaterTags({ amenity: "fountain" }), "fountains should be rejected");

assert(waterKindFromTags({ natural: "coastline" }) === "coast", "coastline kind");
assert(waterKindFromTags({ waterway: "canal" }) === "canal", "canal kind");
assert(waterKindFromTags({ landuse: "reservoir" }) === "reservoir", "reservoir kind");
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
$dir = Join-Path $env:TEMP ('api-water-tags-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/map/waterTags.test.ts --module nodenext --target ES2022 --moduleResolution nodenext --outDir $dir --skipLibCheck
```

Expected: FAIL because `./waterTags` does not exist.

- [ ] **Step 3: Implement classifier**

Add this file:

```ts
import type { WaterKind } from "./types";

export type OsmTags = Record<string, string | undefined>;

const blockedValues = new Set([
  "swimming_pool",
  "wastewater",
  "decorative",
  "reflecting_pool",
  "fountain",
  "sewage",
  "salt_pool",
]);

const openWaterways = new Set([
  "river",
  "stream",
  "canal",
  "tidal_channel",
  "drain",
  "ditch",
]);

const waterAreas = new Set([
  "basin",
  "canal",
  "lagoon",
  "lake",
  "moat",
  "oxbow",
  "pond",
  "reservoir",
  "river",
  "salt",
  "tidal",
]);

export function isWorldwideWaterTags(tags: OsmTags): boolean {
  const values = [
    tags.water,
    tags.waterway,
    tags.leisure,
    tags.amenity,
    tags.landuse,
    tags.man_made,
    tags.natural,
  ].filter(Boolean);

  if (values.some((value) => blockedValues.has(String(value)))) return false;
  if (tags.covered === "yes" || tags.tunnel === "yes") return false;
  if (tags.natural === "coastline") return true;
  if (tags.natural === "water") return true;
  if (tags.landuse === "reservoir" || tags.landuse === "basin") return true;
  if (tags.water && waterAreas.has(tags.water)) return true;
  if (tags.waterway && openWaterways.has(tags.waterway)) return true;
  return false;
}

export function waterKindFromTags(tags: OsmTags): WaterKind {
  if (tags.natural === "coastline") return "coast";
  if (tags.landuse === "reservoir" || tags.water === "reservoir") return "reservoir";
  if (tags.water === "pond") return "pond";
  if (tags.water === "lake") return "lake";
  if (tags.waterway === "river") return "river";
  if (tags.waterway === "canal" || tags.waterway === "tidal_channel" || tags.water === "canal") return "canal";
  if (tags.waterway === "stream" || tags.waterway === "drain" || tags.waterway === "ditch") return "stream";
  return "water";
}
```

- [ ] **Step 4: Run classifier test to verify it passes**

Run:

```bash
$dir = Join-Path $env:TEMP ('api-water-tags-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/map/waterTags.test.ts artifacts/api-server/src/services/map/waterTags.ts artifacts/api-server/src/services/map/types.ts --module nodenext --target ES2022 --moduleResolution nodenext --outDir $dir --skipLibCheck
node (Join-Path $dir 'waterTags.test.js')
```

Expected: PASS with no output.

---

### Task 3: Backend OSM Provider With Normalized Water Cells

**Files:**
- Create: `artifacts/api-server/src/services/map/osmWaterProvider.ts`
- Create: `artifacts/api-server/src/services/map/osmWaterProvider.test.ts`

- [ ] **Step 1: Write the failing provider test**

Add this test file:

```ts
import { createOsmWaterProvider } from "./osmWaterProvider";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const fakeFetch = async () => new Response(JSON.stringify({
  elements: [
    { type: "node", id: 1, lat: 43.402, lon: 5.05 },
    { type: "node", id: 2, lat: 43.402, lon: 5.06 },
    { type: "way", id: 100, nodes: [1, 2], tags: { name: "Canal QA US/Canada/UK/Sweden compatible", waterway: "canal" } },
    { type: "node", id: 3, lat: 43.405, lon: 5.05, tags: { water: "swimming_pool" } }
  ]
}), { status: 200, headers: { "content-type": "application/json" } });

const provider = createOsmWaterProvider({ fetchImpl: fakeFetch });
const cells = await provider.getWaterCells({
  center: { lat: 43.407, lng: 5.055 },
  radiusKm: 30,
  limit: 20,
});

assert(cells.length === 1, "only verified water geometry should become a cell");
assert(cells[0].name === "Canal QA US/Canada/UK/Sweden compatible", "name should come from OSM tags");
assert(cells[0].kind === "canal", "kind should be normalized");
assert(cells[0].geometrySource === "osm", "source should be osm");
assert(cells[0].geometryConfidence >= 90, "OSM geometry should be high confidence");
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
$dir = Join-Path $env:TEMP ('api-osm-provider-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/map/osmWaterProvider.test.ts --module nodenext --target ES2022 --moduleResolution nodenext --outDir $dir --skipLibCheck
```

Expected: FAIL because `./osmWaterProvider` does not exist.

- [ ] **Step 3: Implement minimal provider**

Create `artifacts/api-server/src/services/map/osmWaterProvider.ts`:

```ts
import type { WaterCell, WaterCellProvider, WaterCellQuery } from "./types";
import { isWorldwideWaterTags, waterKindFromTags, type OsmTags } from "./waterTags";

interface OsmNode {
  type: "node";
  id: number;
  lat?: number;
  lon?: number;
  tags?: OsmTags;
}

interface OsmWay {
  type: "way";
  id: number;
  nodes?: number[];
  tags?: OsmTags;
}

type OsmElement = OsmNode | OsmWay;

interface ProviderOptions {
  fetchImpl?: typeof fetch;
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function nearestGeometryPoint(points: Array<{ lat: number; lng: number }>, center: { lat: number; lng: number }) {
  return points.reduce((best, point) => distanceKm(center, point) < distanceKm(center, best) ? point : best, points[0]);
}

function bbox(center: { lat: number; lng: number }) {
  const half = 0.00495;
  return `${center.lng - half},${center.lat - half},${center.lng + half},${center.lat + half}`;
}

export function createOsmWaterProvider(options: ProviderOptions = {}): WaterCellProvider {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async getWaterCells(query: WaterCellQuery): Promise<WaterCell[]> {
      const response = await fetchImpl(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox(query.center)}`, {
        headers: { accept: "application/json", "user-agent": "FishAI/1.0 global-map" },
      });
      if (!response.ok) return [];

      const data = await response.json() as { elements?: OsmElement[] };
      const nodes = new Map<number, OsmNode>();
      for (const element of data.elements ?? []) {
        if (element.type === "node") nodes.set(element.id, element);
      }

      const cells: WaterCell[] = [];
      for (const element of data.elements ?? []) {
        if (element.type !== "way") continue;
        const tags = element.tags ?? {};
        if (!isWorldwideWaterTags(tags)) continue;
        const geometry = (element.nodes ?? [])
          .map((nodeId) => nodes.get(nodeId))
          .filter((node): node is OsmNode => Boolean(node && typeof node.lat === "number" && typeof node.lon === "number"))
          .map((node) => ({ lat: node.lat as number, lng: node.lon as number }));
        if (geometry.length === 0) continue;
        const point = nearestGeometryPoint(geometry, query.center);
        if (distanceKm(query.center, point) > query.radiusKm) continue;
        cells.push({
          id: `osm-way-${element.id}`,
          waterBodyId: `osm-way-${element.id}`,
          name: tags.name ?? `Point d eau ${element.id}`,
          kind: waterKindFromTags(tags),
          lat: point.lat,
          lng: point.lng,
          geometrySource: "osm",
          geometryConfidence: 92,
          sourceLineage: [`osm:way:${element.id}`],
        });
      }

      return cells.slice(0, query.limit);
    },
  };
}
```

- [ ] **Step 4: Run provider test to verify it passes**

Run:

```bash
$dir = Join-Path $env:TEMP ('api-osm-provider-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/map/osmWaterProvider.test.ts artifacts/api-server/src/services/map/osmWaterProvider.ts artifacts/api-server/src/services/map/waterTags.ts artifacts/api-server/src/services/map/types.ts --module nodenext --target ES2022 --moduleResolution nodenext --outDir $dir --skipLibCheck
node (Join-Path $dir 'osmWaterProvider.test.js')
```

Expected: PASS with no output.

---

### Task 4: Backend Cache and Map Route

**Files:**
- Create: `artifacts/api-server/src/services/map/mapCache.ts`
- Create: `artifacts/api-server/src/routes/map.ts`
- Modify: `artifacts/api-server/src/routes/index.ts`

- [ ] **Step 1: Add TTL memory cache**

Create `artifacts/api-server/src/services/map/mapCache.ts`:

```ts
interface Entry<T> {
  expiresAt: number;
  value: T;
}

export class TtlCache<T> {
  private entries = new Map<string, Entry<T>>();

  constructor(private readonly ttlMs: number, private readonly maxEntries: number) {}

  get(key: string): T | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: T): void {
    this.entries.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (!oldest) return;
      this.entries.delete(oldest);
    }
  }
}
```

- [ ] **Step 2: Add map route**

Create `artifacts/api-server/src/routes/map.ts`:

```ts
import { Router } from "express";
import { TtlCache } from "../services/map/mapCache";
import { createOsmWaterProvider } from "../services/map/osmWaterProvider";
import type { WaterCell } from "../services/map/types";

const router = Router();
const provider = createOsmWaterProvider();
const cache = new TtlCache<WaterCell[]>(1000 * 60 * 20, 2000);

function numberParam(value: unknown, fallback: number): number {
  const parsed = typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

router.get("/map/water-cells", async (req, res) => {
  const lat = numberParam(req.query.lat, Number.NaN);
  const lng = numberParam(req.query.lng, Number.NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    res.status(400).json({ error: "Invalid lat/lng" });
    return;
  }

  const radiusKm = clamp(numberParam(req.query.radiusKm, 30), 1, 50);
  const limit = clamp(numberParam(req.query.limit, 120), 1, 300);
  const key = `${lat.toFixed(3)}:${lng.toFixed(3)}:${Math.round(radiusKm)}:${limit}`;
  const cached = cache.get(key);
  if (cached) {
    res.json({ cells: cached, cached: true });
    return;
  }

  const cells = await provider.getWaterCells({ center: { lat, lng }, radiusKm, limit });
  cache.set(key, cells);
  res.json({ cells, cached: false });
});

export default router;
```

- [ ] **Step 3: Mount route**

Modify `artifacts/api-server/src/routes/index.ts`:

```ts
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import coachRouter from "./coach";
import mapRouter from "./map";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/coach", coachRouter);
router.use(mapRouter);

export default router;
```

- [ ] **Step 4: Typecheck API server**

Run:

```bash
pnpm --filter @workspace/api-server run typecheck
```

Expected: PASS.

---

### Task 5: Mobile Backend Map Client

**Files:**
- Create: `artifacts/mobile/services/fishingMapApi.ts`
- Create: `artifacts/mobile/services/fishingMapApi.test.ts`

- [ ] **Step 1: Write failing client test**

Create `artifacts/mobile/services/fishingMapApi.test.ts`:

```ts
import { fetchBackendWaterCells } from "./fishingMapApi";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const fakeFetch = async (input: string | URL | Request) => {
  const url = String(input);
  assert(url.includes("/api/map/water-cells"), "client should call backend map endpoint");
  return new Response(JSON.stringify({
    cells: [
      {
        id: "osm-way-100",
        waterBodyId: "osm-way-100",
        name: "Canal QA mondial",
        kind: "canal",
        lat: 43.402,
        lng: 5.055,
        geometrySource: "osm",
        geometryConfidence: 92,
        sourceLineage: ["osm:way:100"]
      }
    ]
  }), { status: 200, headers: { "content-type": "application/json" } });
};

const cells = await fetchBackendWaterCells({
  center: { lat: 43.407, lng: 5.055 },
  radiusKm: 30,
  fetchImpl: fakeFetch as typeof fetch,
});

assert(cells.length === 1, "one backend cell should be returned");
assert(cells[0].source === "osm", "backend cell should normalize to mobile osm source");
assert(cells[0].name === "Canal QA mondial", "name should be preserved");
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
$dir = Join-Path $env:TEMP ('mobile-map-api-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishingMapApi.test.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
```

Expected: FAIL because `./fishingMapApi` does not exist.

- [ ] **Step 3: Implement backend client**

Create `artifacts/mobile/services/fishingMapApi.ts`:

```ts
import type { LatLng, WaterKind } from "@/services/fishingSpots";

export interface BackendWaterCell {
  id: string;
  waterBodyId: string;
  name: string;
  kind: WaterKind;
  lat: number;
  lng: number;
  geometrySource: "osm" | "postgis" | "pmtiles";
  geometryConfidence: number;
  sourceLineage: string[];
}

export interface MobileWaterFeature extends LatLng {
  id: string;
  name: string;
  kind: WaterKind;
  source: "osm";
  geometryConfidence: number;
  sourceLineage: string[];
}

interface FetchBackendWaterCellsParams {
  center: LatLng;
  radiusKm: number;
  fetchImpl?: typeof fetch;
}

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? "localhost"}/api`;

export async function fetchBackendWaterCells(params: FetchBackendWaterCellsParams): Promise<MobileWaterFeature[]> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const query = new URLSearchParams({
    lat: String(params.center.lat),
    lng: String(params.center.lng),
    radiusKm: String(params.radiusKm),
    limit: "240",
  });
  const response = await fetchImpl(`${API_BASE}/map/water-cells?${query.toString()}`, {
    headers: { accept: "application/json" },
  });
  if (!response.ok) return [];
  const data = await response.json() as { cells?: BackendWaterCell[] };
  return (data.cells ?? [])
    .filter((cell) => Number.isFinite(cell.lat) && Number.isFinite(cell.lng))
    .map((cell) => ({
      id: cell.id,
      name: cell.name,
      kind: cell.kind,
      lat: cell.lat,
      lng: cell.lng,
      source: "osm" as const,
      geometryConfidence: cell.geometryConfidence,
      sourceLineage: cell.sourceLineage,
    }));
}
```

- [ ] **Step 4: Run client test**

Run:

```bash
$dir = Join-Path $env:TEMP ('mobile-map-api-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/fishingMapApi.test.ts artifacts/mobile/services/fishingMapApi.ts artifacts/mobile/services/fishingSpots.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'fishingMapApi.test.js')
```

Expected: PASS with no output.

---

### Task 6: Backend-First Water Loading in Mobile

**Files:**
- Modify: `artifacts/mobile/services/fishingSpots.ts`

- [ ] **Step 1: Add backend client import**

At the top of `artifacts/mobile/services/fishingSpots.ts`, add:

```ts
import { fetchBackendWaterCells } from "@/services/fishingMapApi";
```

- [ ] **Step 2: Extend `WaterFeature` metadata**

Change `WaterFeature` to:

```ts
interface WaterFeature extends LatLng {
  id: string;
  name: string;
  kind: WaterKind;
  source: "osm" | "inat" | "estimated";
  geometryConfidence?: number;
  sourceLineage?: string[];
}
```

- [ ] **Step 3: Use backend provider first**

Inside `fetchNearbyWaters`, before local OSM fallback or Overpass calls, add:

```ts
const backendWaters = await fetchBackendWaterCells({ center, radiusKm });
if (backendWaters.length >= 8) {
  return dedupeWaterFeatures(backendWaters, center);
}
```

Then keep existing local provider as fallback:

```ts
const fallbackWaters = await fetchWatersFromOsmMapFallback(center, radiusKm);
if (backendWaters.length + fallbackWaters.length >= 8) {
  return dedupeWaterFeatures([...backendWaters, ...fallbackWaters], center);
}
```

- [ ] **Step 4: Typecheck mobile**

Run:

```bash
pnpm --filter @workspace/mobile run typecheck
```

Expected: PASS.

---

### Task 7: Score Confidence and Explanation Payload

**Files:**
- Modify: `artifacts/mobile/services/fishingSpots.ts`
- Modify: `artifacts/mobile/app/(tabs)/carte.tsx`

- [ ] **Step 1: Extend `FishingSpot`**

Change the `FishingSpot` interface:

```ts
export interface FishingSpot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distanceKm: number;
  score: number;
  confidence: number;
  kind: WaterKind;
  waterLabel: string;
  species: FishSpotSpecies[];
  factors: string[];
  sourceLineage: string[];
  source: "osm" | "inat" | "estimated";
}
```

- [ ] **Step 2: Compute confidence in `buildSpots`**

Inside the `map((water): FishingSpot => { ... })` body, add:

```ts
const geometryConfidence = water.geometryConfidence ?? (water.source === "osm" ? 88 : 35);
const observedSpeciesCount = species.reduce((sum, candidate) => sum + candidate.observationCount, 0);
const confidence = Math.round(clamp(
  geometryConfidence * 0.55 +
  Math.min(25, observedSpeciesCount * 5) +
  (params.weather ? 12 : 0) +
  (species[0]?.confidence === "haute" ? 8 : species[0]?.confidence === "moyenne" ? 4 : 0),
  20,
  99
));
```

Return these properties:

```ts
confidence,
sourceLineage: water.sourceLineage ?? [water.id],
```

- [ ] **Step 3: Show confidence in spot detail**

In `SpotDetail`, under the score panel, render:

```tsx
<Text style={[styles.bestSpecies, { color: colors.foreground }]}>Confiance {spot.confidence}/100</Text>
```

- [ ] **Step 4: Typecheck mobile**

Run:

```bash
pnpm --filter @workspace/mobile run typecheck
```

Expected: PASS.

---

### Task 8: GeoJSON Properties for Premium Map Styling

**Files:**
- Modify: `artifacts/mobile/services/fishMapEngine.ts`
- Modify: `artifacts/mobile/components/NativeFishingMap.web.tsx`
- Modify: `artifacts/mobile/components/NativeFishingMap.native.tsx`

- [ ] **Step 1: Extend feature properties**

In `artifacts/mobile/services/fishMapEngine.ts`, update `FishSpotFeatureProperties`:

```ts
export interface FishSpotFeatureProperties {
  id: string;
  score: number;
  confidence: number;
  scoreLabel: string;
  sortKey: number;
  waterKind: string;
}
```

In `buildFishSpotFeatureCollection`, update properties:

```ts
properties: {
  id: spot.id,
  score: spot.score,
  confidence: spot.confidence,
  scoreLabel: String(spot.score),
  sortKey: spot.score + spot.confidence / 100,
  waterKind: spot.kind,
},
```

- [ ] **Step 2: Style low-confidence spots differently**

In both NativeFishingMap files, update selected spot circle paint so low confidence has slightly lower opacity:

```ts
"circle-opacity": ["interpolate", ["linear"], ["get", "confidence"], 30, 0.64, 75, 0.98],
```

- [ ] **Step 3: Typecheck mobile**

Run:

```bash
pnpm --filter @workspace/mobile run typecheck
```

Expected: PASS.

---

### Task 9: Verification Matrix

**Files:**
- No code changes.

- [ ] **Step 1: Run standalone map tests**

Run:

```bash
$dir = Join-Path $env:TEMP ('fish-map-tests-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/mobile/services/mapPerformance.test.ts artifacts/mobile/services/mapPerformance.ts artifacts/mobile/services/waterPrecision.test.ts artifacts/mobile/services/waterPrecision.ts --module commonjs --target ES2022 --moduleResolution node --outDir $dir --skipLibCheck
node (Join-Path $dir 'mapPerformance.test.js')
node (Join-Path $dir 'waterPrecision.test.js')
```

Expected: PASS with no output.

- [ ] **Step 2: Run API tests**

Run:

```bash
$dir = Join-Path $env:TEMP ('api-map-tests-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
pnpm exec tsc artifacts/api-server/src/services/map/waterTags.test.ts artifacts/api-server/src/services/map/osmWaterProvider.test.ts artifacts/api-server/src/services/map/waterTags.ts artifacts/api-server/src/services/map/osmWaterProvider.ts artifacts/api-server/src/services/map/types.ts --module nodenext --target ES2022 --moduleResolution nodenext --outDir $dir --skipLibCheck
node (Join-Path $dir 'waterTags.test.js')
node (Join-Path $dir 'osmWaterProvider.test.js')
```

Expected: PASS with no output.

- [ ] **Step 3: Typecheck workspaces**

Run:

```bash
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/mobile run typecheck
```

Expected: both PASS.

- [ ] **Step 4: Browser QA with mocked global backend**

Use Playwright to intercept `/api/map/water-cells` with sample water cells for:
- US canal/river,
- Canada lake,
- UK river,
- Sweden coastline/lake.

Expected:
- Map canvas exists.
- At least one backend OSM/postgis cell renders.
- No exact `iNaturalist` source chip appears for navigable spots.
- Empty state is not shown when mocked cells exist.
- No browser page errors.

---

## Rollout Notes

Milestone 1 should ship the backend provider boundary and mobile backend-first fetch. It will not yet be a true planet-scale dataset, but it removes the biggest architecture mistake: making the mobile client depend on bulk public OSM calls.

Milestone 2 should add the real moat:
- PostGIS water tables,
- imported regional extracts,
- MVT/PMTiles serving,
- precomputed fishing cells,
- score snapshots by time/species.

Milestone 3 should add:
- regulations,
- bathymetry,
- tides/currents,
- access legality,
- offline packs,
- community trust.

---

## Self-Review

Spec coverage:
- Worldwide coverage: covered by backend provider boundary, global OSM tag classifier, and future PostGIS/MVT roadmap.
- No false land spots: covered by water tag tests, normalized provider, and mobile verified-source filtering.
- Score confidence/explainability: covered by Task 7.
- Ultra-fluid map: covered by MapLibre continuation and vector-tile-ready properties in Task 8.
- Backend/data architecture: covered by Tasks 1-4 and rollout notes.

Placeholder scan:
- No red-flag planning markers remain.
- Future milestones are explicitly scoped as later milestones, not unfinished steps inside the first implementation.

Type consistency:
- Backend `WaterCell.kind` uses the same kind names the mobile `WaterKind` should accept.
- Backend `geometryConfidence` maps to mobile `confidence` inputs.
- Backend source lineage maps to mobile `sourceLineage`.

---

## References

- Fishbrain public positioning: https://fishbrain.com/
- Fishbrain app feature listing: https://apps.apple.com/us/app/fishbrain-fishing-app/id477967747
- OSM waterways tagging: https://wiki.openstreetmap.org/wiki/Waterways
- Mapbox vector tiles overview: https://docs.mapbox.com/data/tilesets/guides/vector-tiles-introduction/
- PostGIS MVT function: https://postgis.net/docs/manual-2.5/ST_AsMVT.html
