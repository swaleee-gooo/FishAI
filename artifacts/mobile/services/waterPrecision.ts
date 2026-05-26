export interface LatLng {
  lat: number;
  lng: number;
}

export interface VerifiedWaterFeature extends LatLng {
  id: string;
  source: 'osm' | 'inat' | 'estimated';
}

type OsmTagValue = string | undefined;
export type OsmTags = Record<string, OsmTagValue>;

interface WaterAccessPointParams {
  center: LatLng;
  geometry: LatLng[];
  isLinear: boolean;
}

const BLOCKED_WATER_VALUES = new Set([
  'swimming_pool',
  'wastewater',
  'decorative',
  'reflecting_pool',
  'fountain',
  'sewage',
  'salt_pool',
]);

const OPEN_WATERWAYS = new Set([
  'river',
  'stream',
  'canal',
  'tidal_channel',
  'drain',
  'ditch',
]);

const WATER_AREA_TAGS = new Set([
  'basin',
  'canal',
  'lagoon',
  'lake',
  'moat',
  'oxbow',
  'pond',
  'reservoir',
  'river',
  'salt',
  'tidal',
]);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function latScaleFor(point: LatLng): number {
  return Math.max(0.01, Math.cos((point.lat * Math.PI) / 180));
}

function nearestPointOnSegment(point: LatLng, a: LatLng, b: LatLng): LatLng {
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

function squaredProjectedDistance(a: LatLng, b: LatLng): number {
  const latScale = latScaleFor(a);
  const dx = (b.lng - a.lng) * latScale;
  const dy = b.lat - a.lat;
  return dx * dx + dy * dy;
}

export function nearestPointOnGeometry(points: LatLng[], target: LatLng): LatLng | null {
  if (points.length === 0) return null;
  if (points.length === 1) return points[0];

  let bestPoint = points[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i += 1) {
    const candidate = nearestPointOnSegment(target, points[i], points[i + 1]);
    const dist = squaredProjectedDistance(target, candidate);
    if (dist < bestDist) {
      bestDist = dist;
      bestPoint = candidate;
    }
  }
  return bestPoint;
}

export function isPointOnGeometry(point: LatLng, points: LatLng[], toleranceDegrees = 0.00001): boolean {
  const nearest = nearestPointOnGeometry(points, point);
  if (!nearest) return false;
  return squaredProjectedDistance(point, nearest) <= toleranceDegrees * toleranceDegrees;
}

export function chooseWaterAccessPoint(params: WaterAccessPointParams): LatLng | null {
  if (params.geometry.length === 0) return null;

  const projected = nearestPointOnGeometry(params.geometry, params.center);
  if (!projected) return null;

  if (params.isLinear) {
    return projected;
  }

  // For navigable destinations, a shoreline point is safer than a waterbody centroid:
  // maps apps can route to the nearest road/access instead of the middle of a lake.
  return projected;
}

export function isVerifiedOsmWaterTags(tags: OsmTags): boolean {
  const values = [
    tags.water,
    tags.waterway,
    tags.leisure,
    tags.amenity,
    tags.landuse,
    tags.man_made,
    tags.natural,
  ].filter(Boolean);

  if (values.some((value) => BLOCKED_WATER_VALUES.has(String(value)))) return false;
  if (tags.covered === 'yes' || tags.tunnel === 'yes') return false;
  if (tags.natural === 'coastline') return true;
  if (tags.natural === 'water') return true;
  if (tags.landuse === 'reservoir' || tags.landuse === 'basin') return true;
  if (tags.water && WATER_AREA_TAGS.has(tags.water)) return true;
  if (tags.waterway && OPEN_WATERWAYS.has(tags.waterway)) return true;
  return false;
}

export function combineVerifiedWaterFeatures<TFeature extends VerifiedWaterFeature>(
  _observationOnlyFeatures: TFeature[],
  verifiedWaterFeatures: TFeature[]
): TFeature[] {
  return verifiedWaterFeatures.filter((feature) => feature.source === 'osm');
}
