import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FishingMapData, FishingSpot } from '@/services/fishingSpots';

const CACHE_VERSION = 6;
const SPOT_CACHE_KEY = `fish-ai:map-spots:v${CACHE_VERSION}`;
const AREA_CACHE_KEY = `fish-ai:map-areas:v${CACHE_VERSION}`;
const MAX_PERSISTED_SPOTS = 900;
const MAX_PERSISTED_AREAS = 18;
const MAX_PERSISTED_AREA_SPOTS = 120;
const AREA_MAX_AGE_MS = 1000 * 60 * 90;
const SPOT_MAX_AGE_MS = 1000 * 60 * 60 * 18;

interface PersistedSpotPayload {
  savedAt: number;
  spots: FishingSpot[];
}

export interface PersistedAreaEntry {
  key: string;
  savedAt: number;
  data: FishingMapData;
}

interface PersistedAreaPayload {
  savedAt: number;
  entries: PersistedAreaEntry[];
}

function now() {
  return Date.now();
}

function isFresh(savedAt: number, maxAgeMs: number) {
  return now() - savedAt <= maxAgeMs;
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function compactSpot(spot: FishingSpot): FishingSpot {
  return {
    ...spot,
    factors: spot.factors.slice(0, 3),
    species: spot.species.map((species) => ({
      ...species,
      photoAttribution: undefined,
      sourceUrl: undefined,
    })),
  };
}

export async function loadPersistedSpots(): Promise<FishingSpot[]> {
  const payload = parseJson<PersistedSpotPayload>(await AsyncStorage.getItem(SPOT_CACHE_KEY));
  if (!payload || !Array.isArray(payload.spots) || !isFresh(payload.savedAt, SPOT_MAX_AGE_MS)) {
    return [];
  }
  return payload.spots;
}

export async function savePersistedSpots(spots: FishingSpot[]): Promise<void> {
  if (spots.length === 0) return;
  const payload: PersistedSpotPayload = {
    savedAt: now(),
    spots: spots.slice(0, MAX_PERSISTED_SPOTS).map(compactSpot),
  };
  await AsyncStorage.setItem(SPOT_CACHE_KEY, JSON.stringify(payload));
}

export async function loadPersistedAreas(): Promise<PersistedAreaEntry[]> {
  const payload = parseJson<PersistedAreaPayload>(await AsyncStorage.getItem(AREA_CACHE_KEY));
  if (!payload || !Array.isArray(payload.entries)) return [];
  return payload.entries
    .filter((entry) => entry?.key && entry?.data && isFresh(entry.savedAt, AREA_MAX_AGE_MS))
    .slice(0, MAX_PERSISTED_AREAS);
}

export async function savePersistedAreas(entries: PersistedAreaEntry[]): Promise<void> {
  const payload: PersistedAreaPayload = {
    savedAt: now(),
    entries: entries
      .filter((entry) => entry.key && entry.data)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_PERSISTED_AREAS)
      .map((entry) => ({
        ...entry,
        data: {
          ...entry.data,
          weather: null,
          spots: entry.data.spots.slice(0, MAX_PERSISTED_AREA_SPOTS).map(compactSpot),
        },
      })),
  };
  await AsyncStorage.setItem(AREA_CACHE_KEY, JSON.stringify(payload));
}
