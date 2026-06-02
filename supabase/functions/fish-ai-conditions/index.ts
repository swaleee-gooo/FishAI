import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type PressureTrend = "rising" | "stable" | "falling" | "rapid_drop";

interface WeatherHour {
  time: string;
  temperature: number;
  windSpeed: number;
  windDirection: number;
  cloudCover: number;
  precipitation: number;
  pressure: number;
}

interface WeatherData {
  current: WeatherHour;
  hourly: WeatherHour[];
  daily: Array<{ date: string; sunrise: string; sunset: string; maxTemp: number; minTemp: number }>;
  pressureTrend: PressureTrend;
  locationName: string;
  lat: number;
  lng: number;
}

interface CatalogSpecies {
  speciesKey: string;
  taxonKey: string | null;
  scientificName: string;
  canonicalName: string;
  displayNameFr: string;
  displayNameEn: string;
  commonNames: string[];
  family: string | null;
  habitats: string[];
  waterTypes: string[];
  maxLengthCm: number | null;
  maxWeightKg: number | null;
  rarityBase: string;
  activeSeasons: string[];
  spawningMonths: number[];
  techniques: string[];
  habitatTextFr: string | null;
  techniqueTextFr: string | null;
  descriptionFr: string | null;
  imageUrl: string | null;
  sourceLineage: string[];
}

interface NearbySpecies extends CatalogSpecies {
  score: number;
  evidence: {
    observedCount: number;
    gbifCount: number;
    confidence: "high" | "medium" | "low";
    source: "catalog" | "gbif" | "habitat";
  };
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const GBIF_OCCURRENCE_URL = "https://api.gbif.org/v1/occurrence/search";
const GBIF_SPECIES_URL = "https://api.gbif.org/v1/species";
const FISH_TAXON_KEY = "204";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function numberParam(value: unknown, fallback: number) {
  const parsed = typeof value === "string" ? Number(value) : typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function bboxGeometry(lat: number, lng: number, radiusKm: number) {
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / Math.max(12, Math.cos((lat * Math.PI) / 180) * 111);
  const minLat = Math.max(-85, lat - latDelta);
  const maxLat = Math.min(85, lat + latDelta);
  const minLng = Math.max(-180, lng - lngDelta);
  const maxLng = Math.min(180, lng + lngDelta);
  return `POLYGON((${minLng} ${minLat},${maxLng} ${minLat},${maxLng} ${maxLat},${minLng} ${maxLat},${minLng} ${minLat}))`;
}

async function readInput(req: Request) {
  const url = new URL(req.url);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const query = Object.fromEntries(url.searchParams.entries());
  const input = { ...query, ...body } as Record<string, unknown>;
  const lat = numberParam(input.lat, Number.NaN);
  const lng = numberParam(input.lng, Number.NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error("Invalid lat/lng");
  }
  const targetSpecies = typeof input.targetSpecies === "string"
    ? input.targetSpecies.split(",").map((item) => item.trim()).filter(Boolean)
    : Array.isArray(input.targetSpecies) ? input.targetSpecies.filter((item): item is string => typeof item === "string") : [];
  return {
    lat,
    lng,
    locationName: typeof input.locationName === "string" && input.locationName.trim() ? input.locationName.trim() : "Position actuelle",
    radiusKm: clamp(numberParam(input.radiusKm, 30), 1, 80),
    limit: clamp(numberParam(input.limit, 18), 1, 40),
    marine: input.marine === true || input.marine === "true",
    waterKind: typeof input.waterKind === "string" ? input.waterKind : "water",
    targetSpecies,
  };
}

async function fetchJson<T>(url: string, timeoutMs = 8500): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "FishAI/1.0 conditions" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function pressureTrend(pressures: number[]): PressureTrend {
  const clean = pressures.filter(Number.isFinite);
  if (clean.length < 6) return "stable";
  const recent = clean.slice(-6);
  const diff = recent[recent.length - 1] - recent[0];
  if (diff > 3) return "rising";
  if (diff < -6) return "rapid_drop";
  if (diff < -2) return "falling";
  return "stable";
}

async function fetchWeather(lat: number, lng: number, locationName: string): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: "temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover,surface_pressure",
    daily: "sunrise,sunset,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "7",
  });
  const data = await fetchJson<Record<string, any>>(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  const times = data?.hourly?.time ?? [];
  const hourly: WeatherHour[] = times.map((time: string, i: number) => ({
    time,
    temperature: data?.hourly?.temperature_2m?.[i] ?? 0,
    windSpeed: data?.hourly?.wind_speed_10m?.[i] ?? 0,
    windDirection: data?.hourly?.wind_direction_10m?.[i] ?? 0,
    cloudCover: data?.hourly?.cloud_cover?.[i] ?? 0,
    precipitation: data?.hourly?.precipitation?.[i] ?? 0,
    pressure: data?.hourly?.surface_pressure?.[i] ?? 1013,
  }));
  if (hourly.length === 0) throw new Error("Weather unavailable");

  const now = new Date();
  const futureIdx = hourly.findIndex((hour) => new Date(hour.time).getTime() >= now.getTime());
  const current = hourly[Math.max(0, futureIdx - 1)] ?? hourly[0];
  const dailyTimes = data?.daily?.time ?? [];
  const daily = dailyTimes.map((date: string, i: number) => ({
    date,
    sunrise: data?.daily?.sunrise?.[i] ?? `${date}T06:30`,
    sunset: data?.daily?.sunset?.[i] ?? `${date}T21:00`,
    maxTemp: data?.daily?.temperature_2m_max?.[i] ?? 0,
    minTemp: data?.daily?.temperature_2m_min?.[i] ?? 0,
  }));
  return {
    current,
    hourly,
    daily,
    pressureTrend: pressureTrend(hourly.slice(0, 24).map((hour) => hour.pressure)),
    locationName,
    lat,
    lng,
  };
}

function scoreWeatherHour(hour: WeatherHour, trend: PressureTrend) {
  let score = 50;
  if (hour.cloudCover > 55) score += 8;
  else if (hour.cloudCover < 18) score -= 4;
  if (hour.windSpeed >= 8 && hour.windSpeed <= 25) score += 8;
  else if (hour.windSpeed > 40) score -= 22;
  else if (hour.windSpeed < 3) score -= 4;
  if (trend === "stable") score += 7;
  else if (trend === "rising") score += 4;
  else if (trend === "falling") score -= 5;
  else score -= 12;
  if (hour.precipitation > 0 && hour.precipitation < 2) score += 4;
  else if (hour.precipitation >= 2 && hour.precipitation < 8) score -= 5;
  else if (hour.precipitation >= 8) score -= 25;
  if (hour.temperature >= 10 && hour.temperature <= 22) score += 5;
  if (hour.temperature < 2 || hour.temperature > 30) score -= 9;
  return Math.round(clamp(score, 0, 100));
}

function buildScore(weather: WeatherData) {
  const now = new Date();
  const nextHours = weather.hourly.filter((hour) => new Date(hour.time).getTime() >= now.getTime()).slice(0, 24);
  const hourlyScores = nextHours.map((hour) => ({ ...hour, score: scoreWeatherHour(hour, weather.pressureTrend) }));
  const best = hourlyScores.reduce((winner, item) => item.score > winner.score ? item : winner, hourlyScores[0]);
  const start = best ? new Date(best.time) : now;
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const formatTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const score = scoreWeatherHour(weather.current, weather.pressureTrend);
  return {
    score,
    label: score >= 80 ? "Excellent" : score >= 70 ? "Tres bon" : score >= 55 ? "Bon" : score >= 40 ? "Moyen" : "Faible",
    bestWindow: {
      label: `${formatTime(start)} - ${formatTime(end)}`,
      score: best?.score ?? score,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
    hourlyScores,
    factors: [
      { id: "pressure", label: "Pression", value: Math.round(weather.current.pressure), unit: "hPa", score: weather.pressureTrend === "rapid_drop" ? 45 : 85 },
      { id: "wind", label: "Vent", value: Math.round(weather.current.windSpeed * 0.539957), unit: "kts", score: weather.current.windSpeed > 40 ? 35 : 78 },
      { id: "temperature", label: "Temperature", value: Math.round(weather.current.temperature), unit: "C", score: weather.current.temperature >= 10 && weather.current.temperature <= 22 ? 82 : 60 },
      { id: "rain", label: "Pluie", value: Math.round(weather.current.precipitation), unit: "mm", score: weather.current.precipitation >= 5 ? 40 : 74 },
    ],
  };
}

function normalizeCatalogRow(row: Record<string, any>): CatalogSpecies {
  return {
    speciesKey: String(row.species_key),
    taxonKey: row.taxon_key ? String(row.taxon_key) : null,
    scientificName: String(row.scientific_name),
    canonicalName: String(row.canonical_name),
    displayNameFr: String(row.display_name_fr),
    displayNameEn: String(row.display_name_en),
    commonNames: Array.isArray(row.common_names) ? row.common_names.map(String) : [],
    family: row.family ? String(row.family) : null,
    habitats: Array.isArray(row.habitats) ? row.habitats.map(String) : [],
    waterTypes: Array.isArray(row.water_types) ? row.water_types.map(String) : [],
    maxLengthCm: typeof row.max_length_cm === "number" ? row.max_length_cm : row.max_length_cm ? Number(row.max_length_cm) : null,
    maxWeightKg: typeof row.max_weight_kg === "number" ? row.max_weight_kg : row.max_weight_kg ? Number(row.max_weight_kg) : null,
    rarityBase: String(row.rarity_base ?? "common"),
    activeSeasons: Array.isArray(row.active_seasons) ? row.active_seasons.map(String) : [],
    spawningMonths: Array.isArray(row.spawning_months) ? row.spawning_months.map(Number) : [],
    techniques: Array.isArray(row.techniques) ? row.techniques.map(String) : [],
    habitatTextFr: row.habitat_text_fr ? String(row.habitat_text_fr) : null,
    techniqueTextFr: row.technique_text_fr ? String(row.technique_text_fr) : null,
    descriptionFr: row.description_fr ? String(row.description_fr) : null,
    imageUrl: row.image_url ? String(row.image_url) : null,
    sourceLineage: Array.isArray(row.source_lineage) ? row.source_lineage.map(String) : [],
  };
}

async function loadCatalog(): Promise<CatalogSpecies[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !key) return [];
  const select = "species_key,taxon_key,scientific_name,canonical_name,display_name_fr,display_name_en,common_names,family,habitats,water_types,max_length_cm,max_weight_kg,rarity_base,active_seasons,spawning_months,techniques,habitat_text_fr,technique_text_fr,description_fr,image_url,source_lineage";
  const response = await fetch(`${supabaseUrl}/rest/v1/fish_ai_species_catalog?select=${select}&limit=500`, {
    headers: { apikey: key, authorization: `Bearer ${key}`, accept: "application/json" },
  });
  if (!response.ok) return [];
  const rows = await response.json() as Record<string, any>[];
  return rows.map(normalizeCatalogRow);
}

async function fetchGbifNearby(lat: number, lng: number, radiusKm: number, limit: number, catalog: CatalogSpecies[]): Promise<NearbySpecies[]> {
  const catalogByTaxon = new Map(catalog.filter((item) => item.taxonKey).map((item) => [item.taxonKey, item]));
  const params = new URLSearchParams({
    taxon_key: FISH_TAXON_KEY,
    hasCoordinate: "true",
    geometry: bboxGeometry(lat, lng, Math.min(radiusKm, 50)),
    facet: "speciesKey",
    facetLimit: String(limit),
    limit: "0",
  });
  const occurrence = await fetchJson<Record<string, any>>(`${GBIF_OCCURRENCE_URL}?${params.toString()}`, 9500);
  const counts = occurrence?.facets?.find((facet: any) => facet.field === "speciesKey")?.counts ?? [];
  const selected = counts.filter((item: any) => item.name && item.count > 0).slice(0, limit);
  const hydrated = await Promise.all(selected.map(async (count: any) => {
    const existing = catalogByTaxon.get(String(count.name));
    if (existing) return toNearby(existing, Math.min(100, 50 + Number(count.count)), Number(count.count), "gbif");
    const profile = await fetchJson<Record<string, any>>(`${GBIF_SPECIES_URL}/${encodeURIComponent(String(count.name))}`, 5500);
    const scientificName = profile?.scientificName ?? profile?.canonicalName ?? `GBIF species ${count.name}`;
    const base: CatalogSpecies = {
      speciesKey: `gbif:${count.name}`,
      taxonKey: String(count.name),
      scientificName,
      canonicalName: profile?.canonicalName ?? scientificName,
      displayNameFr: profile?.canonicalName ?? scientificName,
      displayNameEn: profile?.canonicalName ?? scientificName,
      commonNames: (profile?.vernacularNames ?? []).map((name: any) => name.vernacularName).filter(Boolean).slice(0, 4),
      family: profile?.family ?? null,
      habitats: ["freshwater"],
      waterTypes: ["fresh"],
      maxLengthCm: null,
      maxWeightKg: null,
      rarityBase: Number(count.count) >= 10 ? "common" : "uncommon",
      activeSeasons: [],
      spawningMonths: [],
      techniques: [],
      habitatTextFr: null,
      techniqueTextFr: null,
      descriptionFr: null,
      imageUrl: null,
      sourceLineage: [`gbif:species:${count.name}`],
    };
    return toNearby(base, Math.min(100, 45 + Number(count.count)), Number(count.count), "gbif");
  }));
  return hydrated;
}

function toNearby(species: CatalogSpecies, score: number, gbifCount: number, source: NearbySpecies["evidence"]["source"]): NearbySpecies {
  return {
    ...species,
    score: Math.round(clamp(score, 0, 100)),
    evidence: {
      observedCount: 0,
      gbifCount,
      confidence: gbifCount >= 10 ? "high" : gbifCount >= 3 ? "medium" : source === "habitat" ? "medium" : "low",
      source,
    },
  };
}

function fallbackSpecies(catalog: CatalogSpecies[], marine: boolean, limit: number) {
  const desired = marine ? "salt" : "fresh";
  return catalog
    .filter((species) => species.waterTypes.includes(desired))
    .slice(0, limit)
    .map((species, index) => toNearby(species, 74 - index * 2, 0, "habitat"));
}

async function resolveSpecies(input: Awaited<ReturnType<typeof readInput>>) {
  const catalog = await loadCatalog();
  const gbif = await fetchGbifNearby(input.lat, input.lng, input.radiusKm, input.limit, catalog);
  const byKey = new Map<string, NearbySpecies>();
  for (const item of [...gbif, ...fallbackSpecies(catalog, input.marine || input.waterKind === "coast", input.limit)]) {
    const previous = byKey.get(item.speciesKey);
    if (!previous || item.score > previous.score) byKey.set(item.speciesKey, item);
  }
  return [...byKey.values()].sort((a, b) => b.score - a.score).slice(0, input.limit);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  try {
    const input = await readInput(req);
    const [weather, species] = await Promise.all([
      fetchWeather(input.lat, input.lng, input.locationName),
      resolveSpecies(input),
    ]);
    const score = buildScore(weather);
    return json({
      ok: true,
      generatedAt: new Date().toISOString(),
      weather,
      score,
      species,
      sourceLineage: ["open-meteo:forecast", "supabase:fish_ai_species_catalog", "gbif:occurrence-search"],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return json({ ok: false, error: message }, message === "Invalid lat/lng" ? 400 : 503);
  }
});
