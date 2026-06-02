declare const process: { env?: Record<string, string | undefined> } | undefined;

import type { WeatherData } from "./weather";

export interface FishAiConditionFactor {
  id: "pressure" | "wind" | "temperature" | "rain" | string;
  label: string;
  value: number;
  unit: string;
  score: number;
}

export interface FishAiConditionScore {
  score: number;
  label: string;
  bestWindow: {
    label: string;
    score: number;
    startTime: string;
    endTime: string;
  };
  hourlyScores: Array<{
    time: string;
    temperature: number;
    windSpeed: number;
    cloudCover: number;
    precipitation: number;
    pressure: number;
    score: number;
  }>;
  factors: FishAiConditionFactor[];
}

export interface FishAiConditionSpecies {
  speciesKey: string;
  taxonKey: string | null;
  scientificName: string;
  displayNameFr: string;
  displayNameEn: string;
  commonNames: string[];
  family: string | null;
  habitats: string[];
  waterTypes: string[];
  maxLengthCm: number | null;
  maxWeightKg: number | null;
  rarityBase: string;
  techniques: string[];
  habitatTextFr: string | null;
  techniqueTextFr: string | null;
  descriptionFr: string | null;
  imageUrl: string | null;
  score: number;
  evidence: {
    observedCount: number;
    gbifCount: number;
    confidence: "high" | "medium" | "low";
    source: "catalog" | "gbif" | "habitat";
  };
}

export interface FishAiConditionsResponse {
  ok: true;
  generatedAt: string;
  weather: WeatherData;
  score: FishAiConditionScore;
  species: FishAiConditionSpecies[];
  sourceLineage: string[];
}

interface FetchFishAiConditionsParams {
  lat: number;
  lng: number;
  locationName: string;
  radiusKm?: number;
  limit?: number;
  marine?: boolean;
  waterKind?: string;
  targetSpecies?: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function envValue(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env?.[name];
}

export function fishAiConditionsUrl(): string | null {
  const explicit = envValue("EXPO_PUBLIC_FISH_AI_CONDITIONS_URL");
  if (explicit) return explicit.replace(/\/+$/, "");

  const supabaseUrl = envValue("EXPO_PUBLIC_SUPABASE_URL");
  if (!supabaseUrl) return null;

  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.hostname.endsWith(".supabase.co")) {
      const ref = parsed.hostname.replace(".supabase.co", "");
      return `https://${ref}.functions.supabase.co/fish-ai-conditions`;
    }
    return `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/fish-ai-conditions`;
  } catch {
    return null;
  }
}

export async function fetchFishAiConditions(params: FetchFishAiConditionsParams): Promise<FishAiConditionsResponse | null> {
  const endpoint = fishAiConditionsUrl();
  if (!endpoint) return null;

  const fetchImpl = params.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? 4500);
  const query = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    locationName: params.locationName,
    radiusKm: String(params.radiusKm ?? 30),
    limit: String(params.limit ?? 18),
    marine: String(params.marine ?? false),
    waterKind: params.waterKind ?? "water",
    targetSpecies: (params.targetSpecies ?? []).join(","),
  });

  try {
    const response = await fetchImpl(`${endpoint}?${query.toString()}`, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json() as Partial<FishAiConditionsResponse> & { ok?: boolean };
    if (data.ok !== true || !data.weather || !data.score) return null;
    return data as FishAiConditionsResponse;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
