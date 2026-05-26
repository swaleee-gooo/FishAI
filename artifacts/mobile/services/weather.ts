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

function computePressureTrend(pressures: number[]): 'rising' | 'stable' | 'falling' | 'rapid_drop' {
  if (pressures.length < 6) return 'stable';
  const recent = pressures.slice(-6);
  const diff = recent[recent.length - 1] - recent[0];
  if (diff > 3) return 'rising';
  if (diff < -6) return 'rapid_drop';
  if (diff < -2) return 'falling';
  return 'stable';
}

export async function fetchWeather(lat: number, lng: number, locationName = ''): Promise<WeatherData | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat}&longitude=${lng}` +
      `&hourly=temperature_2m,precipitation,windspeed_10m,winddirection_10m,cloudcover,surface_pressure` +
      `&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto&forecast_days=3&current_weather=true`;

    const res = await fetch(url);
    const data = await res.json();

    const hourly: WeatherHour[] = (data.hourly.time as string[]).map((t: string, i: number) => ({
      time: t,
      temperature: data.hourly.temperature_2m[i],
      windSpeed: data.hourly.windspeed_10m[i],
      windDirection: data.hourly.winddirection_10m[i],
      cloudCover: data.hourly.cloudcover[i],
      precipitation: data.hourly.precipitation[i],
      pressure: data.hourly.surface_pressure[i],
    }));

    const daily: DailyWeather[] = (data.daily.time as string[]).map((t: string, i: number) => ({
      date: t,
      sunrise: data.daily.sunrise[i],
      sunset: data.daily.sunset[i],
      maxTemp: data.daily.temperature_2m_max[i],
      minTemp: data.daily.temperature_2m_min[i],
    }));

    const now = new Date();
    const currentIdx = hourly.findIndex((h) => new Date(h.time) >= now) || 0;
    const current = hourly[Math.max(0, currentIdx - 1)] ?? hourly[0];

    const pressures = hourly.slice(0, 24).map((h) => h.pressure);
    const pressureTrend = computePressureTrend(pressures);

    return { current, hourly, daily, pressureTrend, locationName, lat, lng };
  } catch {
    return null;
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
