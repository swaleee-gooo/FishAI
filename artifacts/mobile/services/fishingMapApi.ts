import { apiBaseUrl } from './apiBaseUrl';

export interface LatLng {
  lat: number;
  lng: number;
}

export type BackendWaterKind =
  | 'lake'
  | 'pond'
  | 'river'
  | 'canal'
  | 'stream'
  | 'coast'
  | 'reservoir'
  | 'water';

export interface BackendWaterCell {
  id: string;
  waterBodyId: string;
  name: string;
  kind: BackendWaterKind;
  lat: number;
  lng: number;
  geometry?: LatLng[];
  geometrySource: 'osm' | 'postgis' | 'pmtiles';
  geometryConfidence: number;
  sourceLineage: string[];
}

export interface MobileWaterFeature extends LatLng {
  id: string;
  name: string;
  kind: BackendWaterKind;
  source: 'osm';
  geometryConfidence: number;
  sourceLineage: string[];
  waterGeometry?: LatLng[];
}

interface FetchBackendWaterCellsParams {
  center: LatLng;
  radiusKm: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_WATER_CELLS_TIMEOUT_MS = 6500;

function isFiniteLatLng(cell: BackendWaterCell): boolean {
  return Number.isFinite(cell.lat) &&
    Number.isFinite(cell.lng) &&
    Math.abs(cell.lat) <= 90 &&
    Math.abs(cell.lng) <= 180;
}

function normalizeGeometry(geometry: BackendWaterCell['geometry']): LatLng[] | undefined {
  const points = (geometry ?? []).filter((point) =>
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
  return points.length >= 2 ? points : undefined;
}

export async function fetchBackendWaterCells(params: FetchBackendWaterCellsParams): Promise<MobileWaterFeature[]> {
  const fetchImpl = params.fetchImpl ?? fetch;
  const baseUrl = apiBaseUrl();
  if (!baseUrl) return [];
  const query = new URLSearchParams({
    lat: String(params.center.lat),
    lng: String(params.center.lng),
    radiusKm: String(params.radiusKm),
    limit: '240',
  });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? DEFAULT_WATER_CELLS_TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${baseUrl}/map/water-cells?${query.toString()}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const data = await response.json() as { cells?: BackendWaterCell[] };
    return (data.cells ?? [])
      .filter(isFiniteLatLng)
      .map((cell) => ({
        id: cell.id,
        name: cell.name,
        kind: cell.kind,
        lat: cell.lat,
        lng: cell.lng,
        source: 'osm' as const,
        geometryConfidence: cell.geometryConfidence,
        sourceLineage: cell.sourceLineage,
        waterGeometry: normalizeGeometry(cell.geometry),
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}
