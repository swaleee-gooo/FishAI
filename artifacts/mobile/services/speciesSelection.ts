import { SPECIES, type SpeciesId } from '../constants/species';
import type { ExpectedFishSpecies } from './fishIdentification';

export interface LatLng {
  lat: number;
  lng: number;
}

export type SpeciesSelectionWaterKind =
  | 'lake'
  | 'pond'
  | 'river'
  | 'canal'
  | 'stream'
  | 'coast'
  | 'reservoir'
  | 'fishing_area'
  | 'water';

export interface SpeciesSelectionWaterFeature extends LatLng {
  id: string;
  kind: SpeciesSelectionWaterKind;
  waterGeometry?: LatLng[];
}

export interface SpeciesObservation extends LatLng {
  id: number;
  taxonId: number;
  scientificName: string;
  commonName: string;
  imageUrl?: string;
  photoAttribution?: string;
  sourceUrl?: string;
  observedOn?: string;
}

export interface SpeciesPhoto {
  imageUrl: string;
  photoAttribution?: string;
  sourceUrl?: string;
}

export interface FishSpotSpecies {
  id?: SpeciesId;
  nameFr: string;
  scientificName?: string;
  commonName?: string;
  imageUrl?: string;
  photoAttribution?: string;
  sourceUrl?: string;
  observationCount: number;
  lastObservedOn?: string;
  score: number;
  evidence: 'observed' | 'profile' | 'seasonal' | 'regional';
  confidence: 'haute' | 'moyenne' | 'indicative';
}

export interface SpeciesSelectionScore {
  score: number;
}

export interface BuildSpeciesForSpotParams {
  spot: SpeciesSelectionWaterFeature;
  observations: SpeciesObservation[];
  targetSpecies: string[];
  speciesPhotos: Partial<Record<SpeciesId, SpeciesPhoto>>;
  scoreForSpecies: (speciesId: SpeciesId) => SpeciesSelectionScore | null;
  expectedSpecies?: ExpectedFishSpecies[];
}

export const KNOWN_SPECIES_MATCHERS: Record<string, string[]> = {
  brochet: ['brochet', 'esox lucius', 'northern pike'],
  perche: ['perche', 'perca fluviatilis', 'european perch'],
  sandre: ['sandre', 'sander lucioperca', 'zander', 'pike-perch'],
  truite: ['truite', 'salmo trutta', 'brown trout', 'oncorhynchus mykiss', 'rainbow trout'],
};

export const KNOWN_SPECIES_SCIENTIFIC_NAMES: Record<SpeciesId, string> = {
  brochet: 'Esox lucius',
  perche: 'Perca fluviatilis',
  sandre: 'Sander lucioperca',
  truite: 'Salmo trutta',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function matchKnownSpecies(commonName: string, scientificName: string): SpeciesId | undefined {
  const raw = normalizeText(`${commonName} ${scientificName}`);
  return Object.entries(KNOWN_SPECIES_MATCHERS).find(([, terms]) =>
    terms.some((term) => raw.includes(normalizeText(term)))
  )?.[0] as SpeciesId | undefined;
}

function distanceKm(a: LatLng, b: LatLng): number {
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

function nearestPointOnGeometry(points: LatLng[], target: LatLng): LatLng | null {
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

function areaKind(kind: SpeciesSelectionWaterKind): boolean {
  return kind === 'lake' || kind === 'pond' || kind === 'reservoir' || kind === 'fishing_area' || kind === 'water';
}

function pointInRing(point: LatLng, ring: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersects = yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi || Number.EPSILON) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function observationRadiusKm(kind: SpeciesSelectionWaterKind): number {
  if (kind === 'stream') return 1.2;
  if (kind === 'river' || kind === 'canal') return 1.8;
  if (kind === 'coast') return 6;
  return 2.5;
}

function distanceToSpotWaterKm(spot: SpeciesSelectionWaterFeature, observation: SpeciesObservation): number {
  const geometry = spot.waterGeometry ?? [];
  if (geometry.length >= 3 && areaKind(spot.kind)) {
    const ring = geometry.length > 0 &&
      Math.abs(geometry[0].lat - geometry[geometry.length - 1].lat) < 0.000001 &&
      Math.abs(geometry[0].lng - geometry[geometry.length - 1].lng) < 0.000001
      ? geometry
      : [...geometry, geometry[0]];
    if (pointInRing(observation, ring)) return 0;
  }

  if (geometry.length >= 2) {
    const nearest = nearestPointOnGeometry(geometry, observation);
    if (nearest) return distanceKm(observation, nearest);
  }

  return distanceKm(spot, observation);
}

function habitatBonus(kind: SpeciesSelectionWaterKind, speciesId?: SpeciesId): number {
  if (!speciesId) return 0;
  if (speciesId === 'truite') return kind === 'stream' || kind === 'river' ? 9 : -4;
  if (speciesId === 'sandre') return kind === 'river' || kind === 'canal' || kind === 'lake' ? 7 : 1;
  if (speciesId === 'brochet') return kind === 'pond' || kind === 'lake' || kind === 'canal' ? 8 : 2;
  if (speciesId === 'perche') return kind === 'pond' || kind === 'lake' || kind === 'river' ? 7 : 2;
  return 0;
}

function groupObservationsBySpecies(observations: SpeciesObservation[]): SpeciesObservation[][] {
  const groups = new Map<string, SpeciesObservation[]>();
  for (const observation of observations) {
    const key = String(observation.taxonId);
    groups.set(key, [...(groups.get(key) ?? []), observation]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

export function buildSpeciesForSpot(params: BuildSpeciesForSpotParams): FishSpotSpecies[] {
  const nearbyObservations = params.observations.filter(
    (obs) => distanceToSpotWaterKm(params.spot, obs) <= observationRadiusKm(params.spot.kind)
  );
  const targetSpecies = new Set(params.targetSpecies.filter((id) => SPECIES[id]));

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
}
