import { SPECIES, SpeciesId } from '@/constants/species';
import { computeBiteScore, ScoreResult } from '@/services/scoring';
import { fetchNearbyExpectedSpecies, type ExpectedFishSpecies } from '@/services/fishIdentification';
import { fetchBackendWaterCells } from '@/services/fishingMapApi';
import { fetchWeather, WeatherData } from '@/services/weather';
import { chooseWaterAccessPoint, combineVerifiedWaterFeatures, isVerifiedOsmWaterTags } from '@/services/waterPrecision';
import {
  buildSpeciesForSpot as buildLocalSpeciesForSpot,
  KNOWN_SPECIES_SCIENTIFIC_NAMES,
  type FishSpotSpecies,
  type SpeciesObservation,
  type SpeciesPhoto,
} from '@/services/speciesSelection';

export type { FishSpotSpecies } from '@/services/speciesSelection';

export interface LatLng {
  lat: number;
  lng: number;
}

export type WaterKind = 'lake' | 'pond' | 'river' | 'canal' | 'stream' | 'coast' | 'reservoir' | 'fishing_area' | 'water';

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
  waterGeometry?: LatLng[];
  source: 'osm' | 'inat' | 'estimated';
}

export interface FishingMapData {
  spots: FishingSpot[];
  weather: WeatherData | null;
  observationsCount: number;
  waterFeatureCount: number;
  generatedAt: string;
}

export interface LoadFishingMapDataParams extends LatLng {
  locationName: string;
  targetSpecies: string[];
  radiusKm: number;
  dataRadiusKm?: number;
  hasPreciseLocation: boolean;
  hasHistory: boolean;
}

interface WaterFeature extends LatLng {
  id: string;
  name: string;
  kind: WaterKind;
  source: 'osm' | 'inat' | 'estimated';
  geometryConfidence?: number;
  sourceLineage?: string[];
  waterGeometry?: LatLng[];
}

type FishObservation = SpeciesObservation;

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  geometry?: Array<{ lat?: number; lon?: number; lng?: number }>;
  members?: Array<{ geometry?: Array<{ lat?: number; lon?: number; lng?: number }> }>;
  tags?: Record<string, string | undefined>;
}

interface OsmMapNode {
  type: 'node';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string | undefined>;
}

interface OsmMapWay {
  type: 'way';
  id: number;
  nodes?: number[];
  tags?: Record<string, string | undefined>;
}

interface OsmMapRelation {
  type: 'relation';
  id: number;
  members?: Array<{ type?: string; ref?: number; role?: string }>;
  tags?: Record<string, string | undefined>;
}

type OsmMapElement = OsmMapNode | OsmMapWay | OsmMapRelation;

interface INaturalistObservation {
  id: number;
  observed_on?: string;
  uri?: string;
  obscured?: boolean;
  positional_accuracy?: number;
  public_positional_accuracy?: number;
  location?: string;
  geojson?: { coordinates?: [number, number] };
  photos?: Array<{
    url?: string;
    attribution?: string;
  }>;
  taxon?: {
    id?: number;
    name?: string;
    preferred_common_name?: string;
    default_photo?: {
      square_url?: string;
      medium_url?: string;
      url?: string;
      attribution?: string;
    };
  };
}

interface INaturalistTaxon {
  id?: number;
  name?: string;
  preferred_common_name?: string;
  wikipedia_url?: string;
  default_photo?: {
    square_url?: string;
    medium_url?: string;
    url?: string;
    attribution?: string;
  };
}

const FISH_TAXON_ID = 47178;
const TILE_SCAN_LIMIT_KM = 30;
const OVERPASS_TIMEOUT_MS = 6500;
const DATA_TIMEOUT_MS = 8500;
const MAP_WEATHER_TIMEOUT_MS = 2200;
const MAP_OBSERVATIONS_TIMEOUT_MS = 3600;
const MAP_SPECIES_PHOTOS_TIMEOUT_MS = 900;
const MAP_PREVIEW_WATERS_TIMEOUT_MS = 2300;
const MAP_PREVIEW_OBSERVATIONS_TIMEOUT_MS = 1100;
const MAX_WATER_FEATURES_PER_AREA = 600;
const OSM_MAP_FALLBACK_TIMEOUT_MS = 4200;
const OSM_MAP_FALLBACK_HALF_DEGREES = 0.0075;
const OSM_MAP_FALLBACK_OFFSETS: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const OVERPASS_ENDPOINTS = [
  'https://z.overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const speciesPhotoCache = new Map<SpeciesId, SpeciesPhoto | null>();

const WATER_LABELS: Record<WaterKind, string> = {
  lake: 'Plan d eau',
  pond: 'Etang',
  river: 'Riviere',
  canal: 'Canal',
  stream: 'Ruisseau',
  coast: 'Cote / mer',
  reservoir: 'Reservoir',
  fishing_area: 'Zone de peche',
  water: 'Point d eau',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timeoutId = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export function distanceKm(a: LatLng, b: LatLng): number {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(distance: number): string {
  if (distance < 1) return `${Math.round(distance * 1000)} m`;
  return `${distance.toFixed(distance < 10 ? 1 : 0)} km`;
}

function getKind(tags: Record<string, string | undefined>): WaterKind {
  const water = tags.water ?? '';
  const waterway = tags.waterway ?? '';
  if (tags.natural === 'coastline') return 'coast';
  if (water === 'pond') return 'pond';
  if (water === 'reservoir' || tags.landuse === 'reservoir') return 'reservoir';
  if (water === 'lake') return 'lake';
  if (waterway === 'river') return 'river';
  if (waterway === 'canal') return 'canal';
  if (waterway === 'stream' || waterway === 'drain' || waterway === 'ditch') return 'stream';
  if (waterway === 'tidal_channel' || water === 'canal' || water === 'tidal') return 'canal';
  return 'water';
}

function isUsableWaterFeature(tags: Record<string, string | undefined>): boolean {
  return isVerifiedOsmWaterTags(tags);
}

function featureName(tags: Record<string, string | undefined>, kind: WaterKind, index: number): string {
  const taggedName = tags.name ?? tags['name:fr'] ?? tags['water:name'];
  if (taggedName) return taggedName;
  return `${WATER_LABELS[kind]} ${index + 1}`;
}

function collectGeometryParts(element: OverpassElement): LatLng[][] {
  const parts: LatLng[][] = [];
  const pushPoint = (lat?: number, lonOrLng?: number) => {
    if (typeof lat !== 'number' || typeof lonOrLng !== 'number') return null;
    return { lat, lng: lonOrLng };
  };

  const nodePoint = pushPoint(element.lat, element.lon);
  if (nodePoint) parts.push([nodePoint]);

  const ownGeometry = (element.geometry ?? [])
    .map((point) => pushPoint(point.lat, point.lon ?? point.lng))
    .filter((point): point is LatLng => point !== null);
  if (ownGeometry.length > 0) {
    parts.push(ownGeometry);
  }

  for (const member of element.members ?? []) {
    const memberGeometry = (member.geometry ?? [])
      .map((point) => pushPoint(point.lat, point.lon ?? point.lng))
      .filter((point): point is LatLng => point !== null);
    if (memberGeometry.length > 0) {
      parts.push(memberGeometry);
    }
  }

  return parts;
}

function compactWaterGeometry(points: LatLng[], maxPoints = 160): LatLng[] | undefined {
  const valid = points.filter((point) =>
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
  const deduped: LatLng[] = [];
  for (const point of valid) {
    const previous = deduped[deduped.length - 1];
    if (previous && Math.abs(previous.lat - point.lat) < 0.000001 && Math.abs(previous.lng - point.lng) < 0.000001) {
      continue;
    }
    deduped.push(point);
  }
  if (deduped.length < 2) return undefined;
  if (deduped.length <= maxPoints) return deduped;

  const sampled: LatLng[] = [];
  const step = (deduped.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    sampled.push(deduped[Math.round(i * step)]);
  }
  return sampled;
}

function isLineWater(kind: WaterKind): boolean {
  return kind === 'river' || kind === 'canal' || kind === 'stream' || kind === 'coast';
}

function displayPointForWater(element: OverpassElement, center: LatLng, kind: WaterKind): LatLng | null {
  let bestPoint: LatLng | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  const geometryParts = collectGeometryParts(element);

  for (const geometry of geometryParts) {
    const point = chooseWaterAccessPoint({
      center,
      geometry,
      isLinear: isLineWater(kind) || geometry.length < 4,
    });
    if (!point) continue;
    const distance = distanceKm(center, point);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestPoint = point;
    }
  }

  return bestPoint;
}

function displayGeometryForWater(element: OverpassElement, center: LatLng, kind: WaterKind): LatLng[] | undefined {
  let bestGeometry: LatLng[] | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  const geometryParts = collectGeometryParts(element);

  for (const geometry of geometryParts) {
    const point = chooseWaterAccessPoint({
      center,
      geometry,
      isLinear: isLineWater(kind) || geometry.length < 4,
    });
    if (!point) continue;
    const distance = distanceKm(center, point);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestGeometry = compactWaterGeometry(geometry);
    }
  }

  return bestGeometry;
}

async function fetchNearbyWaters(center: LatLng, radiusKm: number): Promise<WaterFeature[]> {
  const backendWaters = await fetchBackendWaterCells({ center, radiusKm });
  if (backendWaters.length >= 8) {
    return dedupeWaterFeatures(backendWaters, center);
  }

  const radiusMeters = Math.round(Math.min(radiusKm, TILE_SCAN_LIMIT_KM) * 1000);
  const query = `
[out:json][timeout:7];
(
  way(around:${radiusMeters},${center.lat},${center.lng})["natural"="water"];
  relation(around:${radiusMeters},${center.lat},${center.lng})["natural"="water"];
  way(around:${radiusMeters},${center.lat},${center.lng})["landuse"="reservoir"];
  relation(around:${radiusMeters},${center.lat},${center.lng})["landuse"="reservoir"];
  way(around:${radiusMeters},${center.lat},${center.lng})["water"];
  relation(around:${radiusMeters},${center.lat},${center.lng})["water"];
  way(around:${radiusMeters},${center.lat},${center.lng})["waterway"~"^(river|canal|stream|tidal_channel|drain|ditch)$"];
  way(around:${radiusMeters},${center.lat},${center.lng})["waterway"="riverbank"];
  way(around:${radiusMeters},${center.lat},${center.lng})["natural"="coastline"];
);
out body geom qt 600;
`;

  const fallbackWaters = await fetchWatersFromOsmMapFallback(center, radiusKm);
  if (backendWaters.length + fallbackWaters.length >= 8) {
    return dedupeWaterFeatures([...backendWaters, ...fallbackWaters], center);
  }

  const overpassWaters = await firstWaterResult(
    OVERPASS_ENDPOINTS.slice(0, 2).map((endpoint) => fetchWatersFromOverpass(endpoint, query, center, radiusKm))
  );
  return dedupeWaterFeatures([...backendWaters, ...fallbackWaters, ...overpassWaters], center);
}

async function fetchWatersFromOverpass(
  endpoint: string,
  query: string,
  center: LatLng,
  radiusKm: number
): Promise<WaterFeature[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'FishAI/1.0 (mobile app)',
      },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { elements?: OverpassElement[] };
    const waters = (data.elements ?? [])
      .map((element, index): WaterFeature | null => {
        const tags = element.tags ?? {};
        if (!isUsableWaterFeature(tags)) return null;
        const kind = getKind(tags);
        if (element.type === 'relation' && isLineWater(kind)) return null;
        const point = displayPointForWater(element, center, kind);
        if (!point) return null;
        const waterGeometry = displayGeometryForWater(element, center, kind);
        return {
          id: `${element.type}-${element.id}`,
          lat: point.lat,
          lng: point.lng,
          kind,
          name: featureName(tags, kind, index),
          source: 'osm',
          waterGeometry,
        };
      })
      .filter((feature): feature is WaterFeature => feature !== null)
      .filter((feature) => distanceKm(center, feature) <= radiusKm);
    return dedupeWaterFeatures(waters, center);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

function firstWaterResult(requests: Promise<WaterFeature[]>[]): Promise<WaterFeature[]> {
  return new Promise((resolve) => {
    let settled = 0;
    let fallback: WaterFeature[] = [];
    let resolved = false;

    requests.forEach((request) => {
      request
        .then((waters) => {
          if (resolved) return;
          if (waters.length > 0) {
            resolved = true;
            resolve(waters);
            return;
          }
          fallback = waters;
        })
        .catch(() => undefined)
        .finally(() => {
          settled += 1;
          if (!resolved && settled === requests.length) {
            resolved = true;
            resolve(fallback);
          }
        });
    });
  });
}

function osmMapBbox(center: LatLng, halfDegrees: number) {
  const halfLat = halfDegrees;
  const halfLng = halfDegrees;
  return {
    minLat: clamp(center.lat - halfLat, -85, 85),
    maxLat: clamp(center.lat + halfLat, -85, 85),
    minLng: clamp(center.lng - halfLng, -180, 180),
    maxLng: clamp(center.lng + halfLng, -180, 180),
  };
}

function geometryForOsmWay(way: OsmMapWay, nodesById: Map<number, OsmMapNode>): LatLng[] {
  return (way.nodes ?? [])
    .map((nodeId) => {
      const node = nodesById.get(nodeId);
      return typeof node?.lat === 'number' && typeof node.lon === 'number'
        ? { lat: node.lat, lng: node.lon }
        : null;
    })
    .filter((point): point is LatLng => point !== null);
}

function osmMapElementsToWaters(elements: OsmMapElement[], center: LatLng, radiusKm: number): WaterFeature[] {
  const nodesById = new Map<number, OsmMapNode>();
  const waysById = new Map<number, OsmMapWay>();
  for (const element of elements) {
    if (element.type === 'node') nodesById.set(element.id, element);
    if (element.type === 'way') waysById.set(element.id, element);
  }

  const waters: WaterFeature[] = [];
  elements.forEach((element, index) => {
    const tags = element.tags ?? {};
    if (!isUsableWaterFeature(tags)) return;
    const kind = getKind(tags);

    let candidate: OverpassElement | null = null;
    if (element.type === 'node') {
      candidate = { type: 'node', id: element.id, lat: element.lat, lon: element.lon, tags };
    } else if (element.type === 'way') {
      const geometry = geometryForOsmWay(element, nodesById);
      if (geometry.length === 0) return;
      candidate = { type: 'way', id: element.id, geometry, tags };
    } else {
      const members = (element.members ?? [])
        .filter((member) => member.type === 'way' && member.role !== 'inner' && typeof member.ref === 'number')
        .map((member) => {
          const way = waysById.get(member.ref as number);
          const geometry = way ? geometryForOsmWay(way, nodesById) : [];
          return geometry.length > 0 ? { geometry } : null;
        })
        .filter((member): member is { geometry: LatLng[] } => member !== null);
      if (members.length === 0) return;
      candidate = { type: 'relation', id: element.id, members, tags };
    }

    const point = displayPointForWater(candidate, center, kind);
    if (!point || distanceKm(center, point) > radiusKm) return;
    const waterGeometry = displayGeometryForWater(candidate, center, kind);
    waters.push({
      id: `${candidate.type}-${candidate.id}`,
      lat: point.lat,
      lng: point.lng,
      kind,
      name: featureName(tags, kind, index),
      source: 'osm',
      waterGeometry,
    });
  });

  return dedupeWaterFeatures(waters, center);
}

async function fetchWatersFromOsmMapBbox(center: LatLng, radiusKm: number, halfDegrees: number): Promise<WaterFeature[]> {
  const bbox = osmMapBbox(center, halfDegrees);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OSM_MAP_FALLBACK_TIMEOUT_MS);
  try {
    const params = new URLSearchParams({
      bbox: `${bbox.minLng},${bbox.minLat},${bbox.maxLng},${bbox.maxLat}`,
    });
    const res = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FishAI/1.0 (mobile app)',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { elements?: OsmMapElement[] };
    return osmMapElementsToWaters(data.elements ?? [], center, radiusKm);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchWatersFromOsmMapFallback(center: LatLng, radiusKm: number): Promise<WaterFeature[]> {
  const halfDegrees = OSM_MAP_FALLBACK_HALF_DEGREES * 0.66;
  const latStep = halfDegrees * 1.9;
  const lngStep = halfDegrees * 1.9;
  const centers = OSM_MAP_FALLBACK_OFFSETS.map(([dx, dy]) => ({
    lat: clamp(center.lat + dy * latStep, -85, 85),
    lng: clamp(center.lng + dx * lngStep, -180, 180),
  }));

  const batches = [
    centers.slice(0, 1),
    centers.slice(1, 5),
    centers.slice(5),
  ];

  let collected: WaterFeature[] = [];
  for (const batch of batches) {
    const results = await Promise.all(batch.map((tileCenter) => fetchWatersFromOsmMapBbox(tileCenter, radiusKm, halfDegrees)));
    collected = dedupeWaterFeatures([...collected, ...results.flat()], center);
    if (collected.length >= 24) break;
  }
  return collected;
}

function dedupeWaterFeatures(features: WaterFeature[], center: LatLng): WaterFeature[] {
  const sorted = [...features].sort((a, b) => distanceKm(center, a) - distanceKm(center, b));
  const kept: WaterFeature[] = [];
  const keptIds = new Set<string>();
  for (const feature of sorted) {
    if (keptIds.has(feature.id)) continue;
    const duplicate = kept.find((existing) => distanceKm(existing, feature) < 0.18);
    if (duplicate) {
      if (!duplicate.waterGeometry && feature.waterGeometry) {
        duplicate.waterGeometry = feature.waterGeometry;
      }
      if ((duplicate.sourceLineage?.length ?? 0) < (feature.sourceLineage?.length ?? 0)) {
        duplicate.sourceLineage = feature.sourceLineage;
      }
    } else {
      kept.push(feature);
      keptIds.add(feature.id);
    }
    if (kept.length >= MAX_WATER_FEATURES_PER_AREA) break;
  }
  return kept;
}

async function fetchFishObservations(center: LatLng, radiusKm: number): Promise<FishObservation[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DATA_TIMEOUT_MS);
  try {
    const params = new URLSearchParams({
      lat: String(center.lat),
      lng: String(center.lng),
      radius: String(Math.min(radiusKm, 50)),
      taxon_id: String(FISH_TAXON_ID),
      geo: 'true',
      captive: 'false',
      quality_grade: 'research,needs_id',
      per_page: '200',
      order: 'desc',
      order_by: 'observed_on',
      photos: 'true',
      locale: 'fr',
    });
    const res = await fetch(`https://api.inaturalist.org/v1/observations?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: INaturalistObservation[] };
    return (data.results ?? [])
      .map((obs): FishObservation | null => {
        const coords = obs.geojson?.coordinates;
        let lat = coords?.[1];
        let lng = coords?.[0];
        if ((typeof lat !== 'number' || typeof lng !== 'number') && obs.location) {
          const [rawLat, rawLng] = obs.location.split(',').map((v) => Number(v.trim()));
          lat = rawLat;
          lng = rawLng;
        }
        const taxon = obs.taxon;
        const accuracy = obs.public_positional_accuracy ?? obs.positional_accuracy ?? 0;
        if (
          typeof lat !== 'number' ||
          typeof lng !== 'number' ||
          !taxon?.id ||
          !taxon.name ||
          obs.obscured === true ||
          accuracy > 1500
        ) {
          return null;
        }
        const photo = obs.photos?.[0];
        const taxonPhoto = taxon.default_photo;
        return {
          id: obs.id,
          taxonId: taxon.id,
          lat,
          lng,
          scientificName: taxon.name,
          commonName: taxon.preferred_common_name ?? taxon.name,
          imageUrl: photo?.url ?? taxonPhoto?.medium_url ?? taxonPhoto?.square_url ?? taxonPhoto?.url,
          photoAttribution: photo?.attribution ?? taxonPhoto?.attribution,
          sourceUrl: obs.uri,
          observedOn: obs.observed_on,
        };
      })
      .filter((obs): obs is FishObservation => obs !== null)
      .filter((obs) => distanceKm(center, obs) <= radiusKm);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchSpeciesPhoto(speciesId: SpeciesId): Promise<SpeciesPhoto | null> {
  if (speciesPhotoCache.has(speciesId)) {
    return speciesPhotoCache.get(speciesId) ?? null;
  }

  const scientificName = KNOWN_SPECIES_SCIENTIFIC_NAMES[speciesId];
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DATA_TIMEOUT_MS);
  try {
    const params = new URLSearchParams({
      q: scientificName,
      rank: 'species',
      per_page: '1',
      locale: 'fr',
    });
    const res = await fetch(`https://api.inaturalist.org/v1/taxa?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      speciesPhotoCache.set(speciesId, null);
      return null;
    }
    const data = (await res.json()) as { results?: INaturalistTaxon[] };
    const taxon = data.results?.[0];
    const photo = taxon?.default_photo;
    const imageUrl = photo?.medium_url ?? photo?.square_url ?? photo?.url;
    const value = imageUrl
      ? {
          imageUrl,
          photoAttribution: photo?.attribution,
          sourceUrl: taxon?.wikipedia_url ?? (taxon?.id ? `https://www.inaturalist.org/taxa/${taxon.id}` : undefined),
        }
      : null;
    speciesPhotoCache.set(speciesId, value);
    return value;
  } catch {
    speciesPhotoCache.set(speciesId, null);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchKnownSpeciesPhotos(targetSpecies: string[]): Promise<Partial<Record<SpeciesId, SpeciesPhoto>>> {
  const ids = [...new Set([...targetSpecies, ...Object.keys(KNOWN_SPECIES_SCIENTIFIC_NAMES)])]
    .filter((id): id is SpeciesId => Boolean(SPECIES[id]));
  const entries = await Promise.all(
    ids.map(async (id) => [id, await fetchSpeciesPhoto(id)] as const)
  );
  return Object.fromEntries(entries.filter(([, value]) => value !== null)) as Partial<Record<SpeciesId, SpeciesPhoto>>;
}

function uniqueExpectedSpecies(species: ExpectedFishSpecies[]): ExpectedFishSpecies[] {
  const byKey = new Map<string, ExpectedFishSpecies>();
  for (const candidate of species) {
    const existing = byKey.get(candidate.speciesKey);
    if (!existing) {
      byKey.set(candidate.speciesKey, candidate);
      continue;
    }
    const existingStrength = existing.evidenceBreakdown.gbifCount + existing.evidenceBreakdown.obisCount + existing.evidenceBreakdown.habitatScore;
    const candidateStrength = candidate.evidenceBreakdown.gbifCount + candidate.evidenceBreakdown.obisCount + candidate.evidenceBreakdown.habitatScore;
    if (candidateStrength > existingStrength) byKey.set(candidate.speciesKey, candidate);
  }
  return [...byKey.values()];
}

async function fetchExpectedSpeciesForArea(center: LatLng, radiusKm: number): Promise<ExpectedFishSpecies[]> {
  const [freshwater, marine] = await Promise.all([
    fetchNearbyExpectedSpecies({ center, radiusKm, waterKind: 'water', marine: false }),
    fetchNearbyExpectedSpecies({ center, radiusKm, waterKind: 'coast', marine: true }),
  ]);
  return uniqueExpectedSpecies([...freshwater, ...marine]);
}

function expectedSpeciesForWater(water: WaterFeature, species: ExpectedFishSpecies[]): ExpectedFishSpecies[] {
  const marine = water.kind === 'coast';
  return species.filter((candidate) => {
    const lineage = candidate.sourceLineage.join(' ').toLowerCase();
    if (marine) return lineage.includes('marine') || lineage.includes('coast') || lineage.includes('obis') || candidate.evidenceBreakdown.obisCount > 0;
    return candidate.evidenceBreakdown.obisCount === 0 && !lineage.includes('coast') && !lineage.includes('marine');
  }).slice(0, 10);
}

function scoreForSpecies(
  speciesId: SpeciesId,
  weather: WeatherData | null,
  hasPreciseLocation: boolean,
  hasHistory: boolean
): ScoreResult | null {
  if (!weather) return null;
  if (!SPECIES[speciesId]) return null;
  return computeBiteScore(weather, speciesId, hasPreciseLocation, hasHistory);
}

function buildFactors(
  spot: WaterFeature,
  species: FishSpotSpecies[],
  weather: WeatherData | null,
  hasPreciseLocation: boolean,
  hasHistory: boolean
): string[] {
  const bestKnown = species.find((candidate) => candidate.id);
  const scoreResult = bestKnown?.id
    ? scoreForSpecies(bestKnown.id, weather, hasPreciseLocation, hasHistory)
    : null;
  const factors = [
    `${WATER_LABELS[spot.kind]} proche de votre position`,
    ...((scoreResult?.positiveFactors ?? []).slice(0, 2)),
  ];
  const observedCount = species.reduce((sum, candidate) => sum + candidate.observationCount, 0);
  if (observedCount > 0) factors.unshift(`${observedCount} observation(s) publique(s) de poissons`);
  if (!weather) factors.push('Meteo locale indisponible: score plus indicatif');
  return factors.slice(0, 4);
}

function buildSpots(params: {
  center: LatLng;
  waters: WaterFeature[];
  observations: FishObservation[];
  targetSpecies: string[];
  speciesPhotos: Partial<Record<SpeciesId, SpeciesPhoto>>;
  weather: WeatherData | null;
  radiusKm: number;
  hasPreciseLocation: boolean;
  hasHistory: boolean;
  expectedSpecies: ExpectedFishSpecies[];
}): FishingSpot[] {
  return params.waters
    .map((water): FishingSpot => {
      const species = buildLocalSpeciesForSpot({
        spot: water,
        observations: params.observations,
        targetSpecies: params.targetSpecies,
        speciesPhotos: params.speciesPhotos,
        scoreForSpecies: (speciesId) => scoreForSpecies(speciesId, params.weather, params.hasPreciseLocation, params.hasHistory),
        expectedSpecies: expectedSpeciesForWater(water, params.expectedSpecies),
      });
      const distance = distanceKm(params.center, water);
      const bestSpeciesScore = species[0]?.score ?? 50;
      const observedSpeciesCount = species.reduce((sum, candidate) => sum + candidate.observationCount, 0);
      const observationBonus = Math.min(10, observedSpeciesCount * 2);
      const sourceBonus = water.kind === 'fishing_area' ? 8 : water.kind === 'water' ? 0 : 4;
      const distancePenalty = Math.min(12, (distance / Math.max(params.radiusKm, 1)) * 12);
      const score = Math.round(clamp(bestSpeciesScore + observationBonus + sourceBonus - distancePenalty, 8, 99));
      const geometryConfidence = water.geometryConfidence ?? (water.source === 'osm' ? 88 : 35);
      const confidence = Math.round(clamp(
        geometryConfidence * 0.55 +
        Math.min(25, observedSpeciesCount * 5) +
        (params.weather ? 12 : 0) +
        (species[0]?.confidence === 'haute' ? 8 : species[0]?.confidence === 'moyenne' ? 4 : 0),
        20,
        99
      ));
      return {
        id: water.id,
        name: water.name,
        lat: water.lat,
        lng: water.lng,
        distanceKm: Math.round(distance * 10) / 10,
        score,
        confidence,
        kind: water.kind,
        waterLabel: WATER_LABELS[water.kind],
        species,
        factors: buildFactors(water, species, params.weather, params.hasPreciseLocation, params.hasHistory),
        sourceLineage: water.sourceLineage ?? [water.id],
        waterGeometry: water.waterGeometry,
        source: water.source,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export async function loadFishingMapData(params: LoadFishingMapDataParams): Promise<FishingMapData> {
  const center = { lat: params.lat, lng: params.lng };
  const radiusKm = clamp(params.dataRadiusKm ?? (params.radiusKm || 20), 4, 50);
  const [weather, waters, observations, speciesPhotos, expectedSpecies] = await Promise.all([
    withTimeout(fetchWeather(params.lat, params.lng, params.locationName), MAP_WEATHER_TIMEOUT_MS, null),
    fetchNearbyWaters(center, radiusKm),
    withTimeout(fetchFishObservations(center, radiusKm), MAP_OBSERVATIONS_TIMEOUT_MS, []),
    withTimeout(fetchKnownSpeciesPhotos(params.targetSpecies), MAP_SPECIES_PHOTOS_TIMEOUT_MS, {}),
    withTimeout(fetchExpectedSpeciesForArea(center, radiusKm), 2600, []),
  ]);

  const waterFeatures = dedupeWaterFeatures(combineVerifiedWaterFeatures([], waters), center);

  return {
    spots: buildSpots({
      center,
      waters: waterFeatures,
      observations,
      targetSpecies: params.targetSpecies,
      speciesPhotos,
      weather,
      radiusKm,
      hasPreciseLocation: params.hasPreciseLocation,
      hasHistory: params.hasHistory,
      expectedSpecies,
    }),
    weather,
    observationsCount: observations.length,
    waterFeatureCount: waterFeatures.length,
    generatedAt: new Date().toISOString(),
  };
}

export async function loadFishingMapPreviewData(params: LoadFishingMapDataParams): Promise<FishingMapData | null> {
  const center = { lat: params.lat, lng: params.lng };
  const radiusKm = clamp(params.dataRadiusKm ?? (params.radiusKm || 20), 4, 35);
  const [waters, observations] = await Promise.all([
    withTimeout(fetchNearbyWaters(center, radiusKm), MAP_PREVIEW_WATERS_TIMEOUT_MS, []),
    withTimeout(fetchFishObservations(center, radiusKm), MAP_PREVIEW_OBSERVATIONS_TIMEOUT_MS, []),
  ]);

  const waterFeatures = dedupeWaterFeatures(combineVerifiedWaterFeatures([], waters), center);
  if (waterFeatures.length === 0) return null;

  return {
    spots: buildSpots({
      center,
      waters: waterFeatures,
      observations,
      targetSpecies: params.targetSpecies,
      speciesPhotos: {},
      weather: null,
      radiusKm,
      hasPreciseLocation: params.hasPreciseLocation,
      hasHistory: params.hasHistory,
      expectedSpecies: [],
    }),
    weather: null,
    observationsCount: observations.length,
    waterFeatureCount: waterFeatures.length,
    generatedAt: new Date().toISOString(),
  };
}
