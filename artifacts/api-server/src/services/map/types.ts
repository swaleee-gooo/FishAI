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
  geometry?: LatLng[];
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
