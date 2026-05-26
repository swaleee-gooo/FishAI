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
  geometry?: Array<{ lat?: number; lon?: number; lng?: number }>;
  center?: { lat?: number; lon?: number };
  tags?: OsmTags;
}

interface OsmRelation {
  type: "relation";
  id: number;
  members?: Array<{ geometry?: Array<{ lat?: number; lon?: number; lng?: number }> }>;
  center?: { lat?: number; lon?: number };
  tags?: OsmTags;
}

type OsmElement = OsmNode | OsmWay | OsmRelation;

interface ProviderOptions {
  fetchImpl?: typeof fetch;
  overpassEndpoint?: string;
}

const DEFAULT_OVERPASS_ENDPOINT = "https://overpass-api.de/api/interpreter";

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function latScaleFor(point: { lat: number }): number {
  return Math.max(0.01, Math.cos((point.lat * Math.PI) / 180));
}

function nearestPointOnSegment(
  point: { lat: number; lng: number },
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
) {
  const latScale = latScaleFor(point);
  const tx = point.lng * latScale;
  const ty = point.lat;
  const ax = a.lng * latScale;
  const ay = a.lat;
  const bx = b.lng * latScale;
  const by = b.lat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((tx - ax) * dx + (ty - ay) * dy) / len2, 0, 1) : 0;
  return {
    lat: ay + t * dy,
    lng: (ax + t * dx) / latScale,
  };
}

function squaredProjectedDistance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const latScale = latScaleFor(a);
  const dx = (b.lng - a.lng) * latScale;
  const dy = b.lat - a.lat;
  return dx * dx + dy * dy;
}

function nearestGeometryPoint(points: Array<{ lat: number; lng: number }>, center: { lat: number; lng: number }) {
  if (points.length === 1) return points[0];
  let bestPoint = points[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i += 1) {
    const candidate = nearestPointOnSegment(center, points[i], points[i + 1]);
    const distance = squaredProjectedDistance(center, candidate);
    if (distance < bestDistance) {
      bestPoint = candidate;
      bestDistance = distance;
    }
  }
  return bestPoint;
}

function bbox(center: { lat: number; lng: number }) {
  const half = 0.00495;
  return `${center.lng - half},${center.lat - half},${center.lng + half},${center.lat + half}`;
}

function pointFromOsmGeometry(point: { lat?: number; lon?: number; lng?: number }): { lat: number; lng: number } | null {
  const lng = point.lon ?? point.lng;
  if (typeof point.lat !== "number" || typeof lng !== "number") return null;
  return { lat: point.lat, lng };
}

function compactGeometry(points: Array<{ lat: number; lng: number }>, maxPoints = 160): Array<{ lat: number; lng: number }> {
  const valid = points.filter((point) =>
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
  const deduped: Array<{ lat: number; lng: number }> = [];
  for (const point of valid) {
    const previous = deduped[deduped.length - 1];
    if (previous && Math.abs(previous.lat - point.lat) < 0.000001 && Math.abs(previous.lng - point.lng) < 0.000001) {
      continue;
    }
    deduped.push(point);
  }
  if (deduped.length <= maxPoints) return deduped;

  const sampled: Array<{ lat: number; lng: number }> = [];
  const step = (deduped.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    sampled.push(deduped[Math.round(i * step)]);
  }
  return sampled;
}

function geometryForElement(element: OsmElement, nodes: Map<number, OsmNode>): Array<{ lat: number; lng: number }> {
  if (element.type === "way") {
    const inlineGeometry = (element.geometry ?? [])
      .map(pointFromOsmGeometry)
      .filter((point): point is { lat: number; lng: number } => point !== null);
    if (inlineGeometry.length > 0) return inlineGeometry;

    return (element.nodes ?? [])
      .map((nodeId) => nodes.get(nodeId))
      .filter((node): node is OsmNode => Boolean(node && typeof node.lat === "number" && typeof node.lon === "number"))
      .map((node) => ({ lat: node.lat as number, lng: node.lon as number }));
  }

  if (element.type === "relation") {
    const memberGeometry = (element.members ?? [])
      .flatMap((member) => member.geometry ?? [])
      .map(pointFromOsmGeometry)
      .filter((point): point is { lat: number; lng: number } => point !== null);
    if (memberGeometry.length > 0) return memberGeometry;
  }

  const center = "center" in element && element.center ? pointFromOsmGeometry(element.center) : null;
  return center ? [center] : [];
}

function overpassQuery(query: WaterCellQuery): string {
  const radiusMeters = Math.round(Math.min(query.radiusKm, 50) * 1000);
  return `
[out:json][timeout:8];
(
  way(around:${radiusMeters},${query.center.lat},${query.center.lng})["natural"="water"];
  relation(around:${radiusMeters},${query.center.lat},${query.center.lng})["natural"="water"];
  way(around:${radiusMeters},${query.center.lat},${query.center.lng})["landuse"="reservoir"];
  relation(around:${radiusMeters},${query.center.lat},${query.center.lng})["landuse"="reservoir"];
  way(around:${radiusMeters},${query.center.lat},${query.center.lng})["water"];
  relation(around:${radiusMeters},${query.center.lat},${query.center.lng})["water"];
  way(around:${radiusMeters},${query.center.lat},${query.center.lng})["waterway"~"^(river|canal|stream|tidal_channel|drain|ditch)$"];
  way(around:${radiusMeters},${query.center.lat},${query.center.lng})["natural"="coastline"];
);
out body geom qt ${Math.min(query.limit * 2, 600)};
`;
}

function elementsToCells(elements: OsmElement[], query: WaterCellQuery): WaterCell[] {
  const nodes = new Map<number, OsmNode>();
  for (const element of elements) {
    if (element.type === "node") nodes.set(element.id, element);
  }

  const cells: WaterCell[] = [];
  for (const element of elements) {
    if (element.type !== "way" && element.type !== "relation") continue;
    const tags = element.tags ?? {};
    if (!isWorldwideWaterTags(tags)) continue;
    const geometry = geometryForElement(element, nodes);
    if (geometry.length === 0) continue;
    const point = nearestGeometryPoint(geometry, query.center);
    if (distanceKm(query.center, point) > query.radiusKm) continue;
    cells.push({
      id: `osm-${element.type}-${element.id}`,
      waterBodyId: `osm-${element.type}-${element.id}`,
      name: tags.name ?? `Point d'eau ${element.id}`,
      kind: waterKindFromTags(tags),
      lat: point.lat,
      lng: point.lng,
      geometry: compactGeometry(geometry),
      geometrySource: "osm",
      geometryConfidence: 92,
      sourceLineage: [`osm:${element.type}:${element.id}`],
    });
  }

  return cells.slice(0, query.limit);
}

async function fetchOverpassCells(fetchImpl: typeof fetch, endpoint: string, query: WaterCellQuery): Promise<WaterCell[]> {
  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
        "user-agent": "FishAI/1.0 global-map",
      },
      body: `data=${encodeURIComponent(overpassQuery(query))}`,
    });
    if (!response.ok) return [];
    const data = await response.json() as { elements?: OsmElement[] };
    return elementsToCells(data.elements ?? [], query);
  } catch {
    return [];
  }
}

async function fetchOsmMapCells(fetchImpl: typeof fetch, query: WaterCellQuery): Promise<WaterCell[]> {
  try {
    const response = await fetchImpl(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox(query.center)}`, {
      headers: { accept: "application/json", "user-agent": "FishAI/1.0 global-map" },
    });
    if (!response.ok) return [];
    const data = await response.json() as { elements?: OsmElement[] };
    return elementsToCells(data.elements ?? [], query);
  } catch {
    return [];
  }
}

export function createOsmWaterProvider(options: ProviderOptions = {}): WaterCellProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const overpassEndpoint = options.overpassEndpoint ?? DEFAULT_OVERPASS_ENDPOINT;

  return {
    async getWaterCells(query: WaterCellQuery): Promise<WaterCell[]> {
      const overpassCells = await fetchOverpassCells(fetchImpl, overpassEndpoint, query);
      if (overpassCells.length > 0) return overpassCells;
      return fetchOsmMapCells(fetchImpl, query);
    },
  };
}
