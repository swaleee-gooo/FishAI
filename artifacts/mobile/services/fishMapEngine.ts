import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface FishMapSpot extends LatLng {
  id: string;
  score: number;
  confidence?: number;
  kind: string;
  sourceLineage?: string[];
  waterGeometry?: LatLng[];
}

export interface FishSpotFeatureProperties {
  id: string;
  score: number;
  confidence: number;
  scoreLabel: string;
  sortKey: number;
  waterKind: string;
  sourceCount: number;
}

export type FishSpotFeature = Feature<Point, FishSpotFeatureProperties>;
export type FishSpotFeatureCollection = FeatureCollection<Point, FishSpotFeatureProperties>;

export interface AnchorFeatureProperties {
  id: 'angler-position';
}

export type AnchorFeatureCollection = FeatureCollection<Point, AnchorFeatureProperties>;

export interface WaterZoneFeatureProperties {
  id: string;
  score: number;
  confidence: number;
  waterKind: string;
  zoneKind: 'area' | 'line';
  sortKey: number;
}

export type WaterZoneFeature = Feature<Polygon | LineString, WaterZoneFeatureProperties>;
export type WaterZoneFeatureCollection = FeatureCollection<Polygon | LineString, WaterZoneFeatureProperties>;

function isFiniteCoordinate(point: LatLng): boolean {
  return Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180;
}

function coordinateKey(spot: FishMapSpot): string {
  return `${spot.lat.toFixed(6)}:${spot.lng.toFixed(6)}:${spot.id}`;
}

function geometryPoints(geometry: LatLng[] | undefined): LatLng[] {
  const points: LatLng[] = [];
  for (const point of geometry ?? []) {
    if (!isFiniteCoordinate(point)) continue;
    const previous = points[points.length - 1];
    if (previous && Math.abs(previous.lat - point.lat) < 0.000001 && Math.abs(previous.lng - point.lng) < 0.000001) {
      continue;
    }
    points.push(point);
  }
  return points;
}

function isAreaKind(kind: string): boolean {
  return kind === 'lake' || kind === 'pond' || kind === 'reservoir' || kind === 'fishing_area' || kind === 'water';
}

function closedRing(points: LatLng[]): LatLng[] {
  const first = points[0];
  const last = points[points.length - 1];
  if (Math.abs(first.lat - last.lat) < 0.000001 && Math.abs(first.lng - last.lng) < 0.000001) {
    return points;
  }
  return [...points, first];
}

export function buildFishSpotFeatureCollection(spots: FishMapSpot[]): FishSpotFeatureCollection {
  const seen = new Set<string>();
  const features: FishSpotFeature[] = [];

  for (const spot of spots) {
    if (!isFiniteCoordinate(spot)) continue;
    const key = coordinateKey(spot);
    if (seen.has(key)) continue;
    seen.add(key);
    const confidence = spot.confidence ?? 50;

    features.push({
      type: 'Feature',
      id: spot.id,
      geometry: {
        type: 'Point',
        coordinates: [spot.lng, spot.lat],
      },
      properties: {
        id: spot.id,
        score: spot.score,
        confidence,
        scoreLabel: String(spot.score),
        sortKey: spot.score + confidence / 100,
        waterKind: spot.kind,
        sourceCount: spot.sourceLineage?.length ?? 1,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function buildWaterZoneFeatureCollection(spots: FishMapSpot[]): WaterZoneFeatureCollection {
  const seen = new Set<string>();
  const features: WaterZoneFeature[] = [];

  for (const spot of spots) {
    const points = geometryPoints(spot.waterGeometry);
    if (points.length < 2 || seen.has(spot.id)) continue;
    seen.add(spot.id);
    const confidence = spot.confidence ?? 50;
    const properties: WaterZoneFeatureProperties = {
      id: spot.id,
      score: spot.score,
      confidence,
      waterKind: spot.kind,
      zoneKind: isAreaKind(spot.kind) && points.length >= 3 ? 'area' : 'line',
      sortKey: spot.score + confidence / 100,
    };

    if (properties.zoneKind === 'area') {
      features.push({
        type: 'Feature',
        id: `${spot.id}:zone`,
        geometry: {
          type: 'Polygon',
          coordinates: [closedRing(points).map((point) => [point.lng, point.lat])],
        },
        properties,
      });
      continue;
    }

    features.push({
      type: 'Feature',
      id: `${spot.id}:zone`,
      geometry: {
        type: 'LineString',
        coordinates: points.map((point) => [point.lng, point.lat]),
      },
      properties,
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function buildAnchorFeatureCollection(anchor: LatLng): AnchorFeatureCollection {
  if (!isFiniteCoordinate(anchor)) {
    return {
      type: 'FeatureCollection',
      features: [],
    };
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'angler-position',
        geometry: {
          type: 'Point',
          coordinates: [anchor.lng, anchor.lat],
        },
        properties: {
          id: 'angler-position',
        },
      },
    ],
  };
}
