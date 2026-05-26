interface MapSpot {
  id: string;
  lat: number;
  lng: number;
  score: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
}

export interface WebMapSpotItem<TSpot extends MapSpot> {
  kind: 'spot';
  id: string;
  spot: TSpot;
  count: 1;
  score: number;
  lat: number;
  lng: number;
  x: number;
  y: number;
}

export interface WebMapClusterItem<TSpot extends MapSpot> {
  kind: 'cluster';
  id: string;
  spots: TSpot[];
  count: number;
  score: number;
  lat: number;
  lng: number;
  x: number;
  y: number;
}

export type WebMapDisplayItem<TSpot extends MapSpot> = WebMapSpotItem<TSpot> | WebMapClusterItem<TSpot>;

interface WebMapDisplayOptions<TSpot extends MapSpot> {
  zoom: number;
  cellSize: number;
  project: (spot: TSpot) => ProjectedPoint;
  clusterUntilZoom?: number;
}

export function getAllMapSpots<TSpot extends { id: string }>(
  spots: TSpot[],
  selectedSpot: TSpot | null
): TSpot[] {
  if (!selectedSpot || spots.some((spot) => spot.id === selectedSpot.id)) {
    return spots;
  }

  return [selectedSpot, ...spots];
}

export function buildWebMapDisplayItems<TSpot extends MapSpot>(
  spots: TSpot[],
  options: WebMapDisplayOptions<TSpot>
): WebMapDisplayItem<TSpot>[] {
  const clusterUntilZoom = options.clusterUntilZoom ?? 14;

  if (options.zoom >= clusterUntilZoom) {
    return spots.map((spot) => {
      const point = options.project(spot);
      return {
        kind: 'spot',
        id: spot.id,
        spot,
        count: 1,
        score: spot.score,
        lat: spot.lat,
        lng: spot.lng,
        x: point.x,
        y: point.y,
      };
    });
  }

  const cells = new Map<string, { spots: TSpot[]; sumLat: number; sumLng: number; sumX: number; sumY: number; score: number }>();

  for (const spot of spots) {
    const point = options.project(spot);
    const cellX = Math.floor(point.x / options.cellSize);
    const cellY = Math.floor(point.y / options.cellSize);
    const key = `${cellX}:${cellY}`;
    const cell = cells.get(key);
    if (cell) {
      cell.spots.push(spot);
      cell.sumLat += spot.lat;
      cell.sumLng += spot.lng;
      cell.sumX += point.x;
      cell.sumY += point.y;
      cell.score = Math.max(cell.score, spot.score);
    } else {
      cells.set(key, {
        spots: [spot],
        sumLat: spot.lat,
        sumLng: spot.lng,
        sumX: point.x,
        sumY: point.y,
        score: spot.score,
      });
    }
  }

  return [...cells.entries()].map<WebMapDisplayItem<TSpot>>(([key, cell]) => {
    const count = cell.spots.length;
    if (count === 1) {
      const spot = cell.spots[0];
      return {
        kind: 'spot',
        id: spot.id,
        spot,
        count: 1,
        score: spot.score,
        lat: spot.lat,
        lng: spot.lng,
        x: cell.sumX,
        y: cell.sumY,
      };
    }

    return {
      kind: 'cluster',
      id: `cluster:${key}`,
      spots: cell.spots,
      count,
      score: cell.score,
      lat: cell.sumLat / count,
      lng: cell.sumLng / count,
      x: cell.sumX / count,
      y: cell.sumY / count,
    };
  }).sort((a, b) => b.score - a.score);
}
