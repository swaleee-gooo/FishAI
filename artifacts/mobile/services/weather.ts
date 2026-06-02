declare const process: { env?: Record<string, string | undefined> } | undefined;

export interface WeatherHour {
  time: string;
  temperature: number;
  windSpeed: number;
  windDirection: number;
  cloudCover: number;
  precipitation: number;
  pressure: number;
}

export interface DailyWeather {
  date: string;
  sunrise: string;
  sunset: string;
  maxTemp: number;
  minTemp: number;
}

export interface WeatherData {
  current: WeatherHour;
  hourly: WeatherHour[];
  daily: DailyWeather[];
  pressureTrend: 'rising' | 'stable' | 'falling' | 'rapid_drop';
  locationName: string;
  lat: number;
  lng: number;
}

export interface GeoLocation {
  lat: number;
  lng: number;
  name: string;
  region: string;
}

interface OpenMeteoResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
    wind_speed_10m?: number[];
    wind_direction_10m?: number[];
    cloud_cover?: number[];
    surface_pressure?: number[];
  };
  daily?: {
    time?: string[];
    sunrise?: string[];
    sunset?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

interface MetNoResponse {
  properties?: {
    timeseries?: Array<{
      time: string;
      data?: {
        instant?: {
          details?: {
            air_temperature?: number;
            wind_speed?: number;
            wind_from_direction?: number;
            cloud_area_fraction?: number;
            air_pressure_at_sea_level?: number;
          };
        };
        next_1_hours?: {
          details?: {
            precipitation_amount?: number;
          };
        };
      };
    }>;
  };
}

const WEATHER_TIMEOUT_MS = 9000;
const FISH_AI_USER_AGENT = 'FishAI/1.0 github.com/swaleee-gooo/FishAI';

function envValue(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env?.[name];
}

function fishAiConditionsUrl(): string | null {
  const explicit = envValue('EXPO_PUBLIC_FISH_AI_CONDITIONS_URL');
  if (explicit) return explicit.replace(/\/+$/, '');
  const supabaseUrl = envValue('EXPO_PUBLIC_SUPABASE_URL');
  if (!supabaseUrl) return null;
  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.hostname.endsWith('.supabase.co')) {
      const ref = parsed.hostname.replace('.supabase.co', '');
      return `https://${ref}.functions.supabase.co/fish-ai-conditions`;
    }
    return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/fish-ai-conditions`;
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), WEATHER_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Weather request failed: ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function geocodeCity(city: string): Promise<GeoLocation | null> {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=fr&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.results || data.results.length === 0) return null;
    const r = data.results[0];
    return { lat: r.latitude, lng: r.longitude, name: r.name, region: r.admin1 ?? '' };
  } catch {
    return null;
  }
}

function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86400000);
}

function estimateSunTime(date: Date, lat: number, lng: number, sunrise: boolean): Date {
  const zenith = 90.833;
  const n = dayOfYear(date);
  const lngHour = lng / 15;
  const t = n + ((sunrise ? 6 : 18) - lngHour) / 24;
  const meanAnomaly = 0.9856 * t - 3.289;
  let trueLng =
    meanAnomaly +
    1.916 * Math.sin((Math.PI / 180) * meanAnomaly) +
    0.02 * Math.sin((Math.PI / 180) * 2 * meanAnomaly) +
    282.634;
  trueLng = (trueLng + 360) % 360;

  let rightAscension =
    (180 / Math.PI) * Math.atan(0.91764 * Math.tan((Math.PI / 180) * trueLng));
  rightAscension = (rightAscension + 360) % 360;
  const lngQuadrant = Math.floor(trueLng / 90) * 90;
  const raQuadrant = Math.floor(rightAscension / 90) * 90;
  rightAscension = (rightAscension + lngQuadrant - raQuadrant) / 15;

  const sinDec = 0.39782 * Math.sin((Math.PI / 180) * trueLng);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosHour =
    (Math.cos((Math.PI / 180) * zenith) - sinDec * Math.sin((Math.PI / 180) * lat)) /
    (cosDec * Math.cos((Math.PI / 180) * lat));

  if (cosHour > 1 || cosHour < -1) {
    const fallback = new Date(date);
    fallback.setHours(sunrise ? 6 : 21, 0, 0, 0);
    return fallback;
  }

  const hourAngle = sunrise
    ? 360 - (180 / Math.PI) * Math.acos(cosHour)
    : (180 / Math.PI) * Math.acos(cosHour);
  const localMeanTime = hourAngle / 15 + rightAscension - 0.06571 * t - 6.622;
  const utcHour = (localMeanTime - lngHour + 24) % 24;
  const result = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  result.setUTCHours(Math.floor(utcHour), Math.round((utcHour % 1) * 60), 0, 0);
  return result;
}

function formatLocalDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildDailyFromHourly(hourly: WeatherHour[], lat: number, lng: number): DailyWeather[] {
  const grouped = new Map<string, WeatherHour[]>();
  for (const hour of hourly) {
    const key = hour.time.split('T')[0];
    if (!key) continue;
    grouped.set(key, [...(grouped.get(key) ?? []), hour]);
  }

  return [...grouped.entries()].slice(0, 3).map(([date, hours]) => {
    const day = new Date(`${date}T12:00:00`);
    return {
      date,
      sunrise: formatLocalDateTime(estimateSunTime(day, lat, lng, true)),
      sunset: formatLocalDateTime(estimateSunTime(day, lat, lng, false)),
      maxTemp: Math.max(...hours.map((h) => h.temperature)),
      minTemp: Math.min(...hours.map((h) => h.temperature)),
    };
  });
}

function computePressureTrend(pressures: number[]): 'rising' | 'stable' | 'falling' | 'rapid_drop' {
  const clean = pressures.filter((pressure) => Number.isFinite(pressure));
  if (clean.length < 6) return 'stable';
  const recent = clean.slice(-6);
  const diff = recent[recent.length - 1] - recent[0];
  if (diff > 3) return 'rising';
  if (diff < -6) return 'rapid_drop';
  if (diff < -2) return 'falling';
  return 'stable';
}

function buildWeatherData(params: {
  lat: number;
  lng: number;
  locationName: string;
  hourly: WeatherHour[];
  daily?: DailyWeather[];
}): WeatherData | null {
  if (params.hourly.length === 0) return null;
  const now = new Date();
  const firstFutureIdx = params.hourly.findIndex((h) => new Date(h.time) >= now);
  const currentIdx = firstFutureIdx > 0 ? firstFutureIdx - 1 : 0;
  const current = params.hourly[currentIdx] ?? params.hourly[0];
  const pressures = params.hourly.slice(0, 24).map((h) => h.pressure);
  const pressureTrend = computePressureTrend(pressures);

  return {
    current,
    hourly: params.hourly,
    daily: params.daily?.length ? params.daily : buildDailyFromHourly(params.hourly, params.lat, params.lng),
    pressureTrend,
    locationName: params.locationName,
    lat: params.lat,
    lng: params.lng,
  };
}

async function fetchOpenMeteoWeather(lat: number, lng: number, locationName: string): Promise<WeatherData | null> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: 'temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover,surface_pressure',
    daily: 'sunrise,sunset,temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '7',
  });
  const data = await fetchJson<OpenMeteoResponse>(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  const times = data.hourly?.time ?? [];
  const hourly: WeatherHour[] = times.map((time, i) => ({
    time,
    temperature: data.hourly?.temperature_2m?.[i] ?? 0,
    windSpeed: data.hourly?.wind_speed_10m?.[i] ?? 0,
    windDirection: data.hourly?.wind_direction_10m?.[i] ?? 0,
    cloudCover: data.hourly?.cloud_cover?.[i] ?? 0,
    precipitation: data.hourly?.precipitation?.[i] ?? 0,
    pressure: data.hourly?.surface_pressure?.[i] ?? 1013,
  }));

  const dailyTimes = data.daily?.time ?? [];
  const daily: DailyWeather[] = dailyTimes.map((date, i) => ({
    date,
    sunrise: data.daily?.sunrise?.[i] ?? formatLocalDateTime(estimateSunTime(new Date(`${date}T12:00:00`), lat, lng, true)),
    sunset: data.daily?.sunset?.[i] ?? formatLocalDateTime(estimateSunTime(new Date(`${date}T12:00:00`), lat, lng, false)),
    maxTemp: data.daily?.temperature_2m_max?.[i] ?? hourly[i * 24]?.temperature ?? 0,
    minTemp: data.daily?.temperature_2m_min?.[i] ?? hourly[i * 24]?.temperature ?? 0,
  }));

  return buildWeatherData({ lat, lng, locationName, hourly, daily });
}

async function fetchMetNoWeather(lat: number, lng: number, locationName: string): Promise<WeatherData | null> {
  const params = new URLSearchParams({
    lat: lat.toFixed(4),
    lon: lng.toFixed(4),
  });
  const data = await fetchJson<MetNoResponse>(
    `https://api.met.no/weatherapi/locationforecast/2.0/compact?${params.toString()}`,
    { 'User-Agent': FISH_AI_USER_AGENT }
  );

  const hourly: WeatherHour[] = (data.properties?.timeseries ?? []).slice(0, 72).map((entry) => {
    const details = entry.data?.instant?.details ?? {};
    const nextHour = entry.data?.next_1_hours?.details ?? {};
    return {
      time: entry.time,
      temperature: details.air_temperature ?? 0,
      windSpeed: (details.wind_speed ?? 0) * 3.6,
      windDirection: details.wind_from_direction ?? 0,
      cloudCover: details.cloud_area_fraction ?? 0,
      precipitation: nextHour.precipitation_amount ?? 0,
      pressure: details.air_pressure_at_sea_level ?? 1013,
    };
  });

  return buildWeatherData({ lat, lng, locationName, hourly });
}

export async function fetchWeather(lat: number, lng: number, locationName = ''): Promise<WeatherData | null> {
  const backendUrl = fishAiConditionsUrl();
  if (backendUrl) {
    try {
      const query = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        locationName,
        limit: '8',
      });
      const data = await fetchJson<{ ok?: boolean; weather?: WeatherData }>(`${backendUrl}?${query.toString()}`);
      if (data.ok === true && data.weather) return data.weather;
    } catch {}
  }

  try {
    return await fetchOpenMeteoWeather(lat, lng, locationName);
  } catch {
    try {
      return await fetchMetNoWeather(lat, lng, locationName);
    } catch {
      return null;
    }
  }
}

export function getWindDirectionLabel(degrees: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(degrees / 45) % 8];
}

export function getCurrentSeason(): 'spring' | 'summer' | 'autumn' | 'winter' {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function formatTemp(t: number): string {
  return `${Math.round(t)}°C`;
}
