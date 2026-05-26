declare const process: { env?: Record<string, string | undefined> } | undefined;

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
}

function envValue(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env?.[name];
}

function apiBaseUrl(): string {
  const explicit = envValue('EXPO_PUBLIC_API_BASE_URL');
  if (explicit) return explicit.replace(/\/+$/, '');
  const domain = envValue('EXPO_PUBLIC_DOMAIN') ?? 'localhost';
  const origin = domain.startsWith('http://') || domain.startsWith('https://') ? domain : `https://${domain}`;
  return `${origin.replace(/\/+$/, '')}/api`;
}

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
  const query = new URLSearchParams({
    lat: String(params.center.lat),
    lng: String(params.center.lng),
    radiusKm: String(params.radiusKm),
    limit: '240',
  });
  try {
    const response = await fetchImpl(`${apiBaseUrl()}/map/water-cells?${query.toString()}`, {
      headers: { accept: 'application/json' },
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
  }
}
