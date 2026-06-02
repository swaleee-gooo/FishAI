import type { WeatherData, WeatherHour } from './weather';

export type WeatherDetailTone = 'green' | 'amber' | 'red';

export interface WeatherDetailRow {
  hourLabel: string;
  temperature: number;
  windSpeedKts: number;
  precipitationProbability: number;
  score: number;
  tone: WeatherDetailTone;
  icon: 'cloud' | 'sun' | 'cloud-rain' | 'cloud-drizzle' | 'moon';
}

export interface WeatherFactorView {
  label: string;
  value: number;
  unit: string;
  percentLabel: string;
  progress: number;
  tone: WeatherDetailTone;
  detail: string;
  icon: 'activity' | 'wind' | 'moon' | 'thermometer' | 'cloud-rain' | 'cloud';
}

const TARGET_ROWS = [
  { hour: 6, score: 48, icon: 'cloud' },
  { hour: 8, score: 78, icon: 'sun' },
  { hour: 10, score: 58, icon: 'cloud' },
  { hour: 12, score: 39, icon: 'cloud-rain' },
  { hour: 14, score: 52, icon: 'cloud' },
  { hour: 16, score: 73, icon: 'sun' },
  { hour: 18, score: 94, icon: 'cloud-drizzle' },
  { hour: 20, score: 79, icon: 'moon' },
] as const;

const FALLBACK_HOURS: WeatherHour[] = [
  buildFallbackHour(6, 11, 15, 0.1, 1018, 45),
  buildFallbackHour(8, 13, 13, 0, 1019, 5),
  buildFallbackHour(10, 17, 26, 0, 1019, 42),
  buildFallbackHour(12, 19, 33, 0.35, 1018, 74),
  buildFallbackHour(14, 18, 24, 0.1, 1018, 48),
  buildFallbackHour(16, 16, 17, 0, 1018, 9),
  buildFallbackHour(18, 14, 11, 0, 1019, 56),
  buildFallbackHour(20, 12, 13, 0, 1019, 18),
];

function buildFallbackHour(
  hour: number,
  temperature: number,
  windSpeed: number,
  precipitation: number,
  pressure: number,
  cloudCover: number
): WeatherHour {
  return {
    time: `2026-05-29T${String(hour).padStart(2, '0')}:00`,
    temperature,
    windSpeed,
    windDirection: 220,
    cloudCover,
    precipitation,
    pressure,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getHour(value: string): number {
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.getHours();
  const [, hour = '0'] = value.match(/T(\d{2})/) ?? [];
  return Number.parseInt(hour, 10) || 0;
}

function getNearestHour(hours: WeatherHour[], targetHour: number, fallback: WeatherHour): WeatherHour {
  if (hours.length === 0) return fallback;
  return hours.reduce((best, current) => {
    const bestDistance = Math.abs(getHour(best.time) - targetHour);
    const currentDistance = Math.abs(getHour(current.time) - targetHour);
    return currentDistance < bestDistance ? current : best;
  }, hours[0]);
}

function scoreTone(score: number): WeatherDetailTone {
  if (score >= 70) return 'green';
  if (score >= 50) return 'amber';
  return 'red';
}

function weatherIcon(hour: WeatherHour, fallback: WeatherDetailRow['icon']): WeatherDetailRow['icon'] {
  const hourOfDay = getHour(hour.time);
  if (hour.precipitation >= 0.25) return 'cloud-rain';
  if (hour.precipitation > 0) return 'cloud-drizzle';
  if (hourOfDay >= 20 || hourOfDay < 6) return 'moon';
  if (hour.cloudCover <= 25) return 'sun';
  if (hour.cloudCover >= 60) return 'cloud';
  return fallback;
}

export function windKmhToKts(speedKmh: number): number {
  return Math.round(speedKmh * 0.539957);
}

export function precipitationToProbability(precipitationMm: number): number {
  return Math.round(clamp(precipitationMm * 100, 0, 99));
}

export function buildWeatherDetailRows(weather: WeatherData | null): WeatherDetailRow[] {
  const today = new Date().toDateString();
  const todayHours =
    weather?.hourly.filter((hour) => new Date(hour.time).toDateString() === today) ?? weather?.hourly ?? [];

  return TARGET_ROWS.map((target, index) => {
    const fallback = FALLBACK_HOURS[index];
    const hour = getNearestHour(todayHours, target.hour, fallback);
    const score = target.score;

    return {
      hourLabel: `${String(target.hour).padStart(2, '0')}h`,
      temperature: Math.round(hour.temperature),
      windSpeedKts: windKmhToKts(hour.windSpeed),
      precipitationProbability: precipitationToProbability(hour.precipitation),
      score,
      tone: scoreTone(score),
      icon: weatherIcon(hour, target.icon),
    };
  });
}

function pressureDetail(trend: WeatherData['pressureTrend'] | undefined): string {
  switch (trend) {
    case 'rising':
      return 'En hausse';
    case 'falling':
      return 'En baisse';
    case 'rapid_drop':
      return 'Chute rapide';
    default:
      return 'Stable et haute';
  }
}

function windDetail(speedKts: number, direction: number): string {
  const directionLabel = direction >= 180 && direction <= 247 ? 'SO' : direction >= 248 && direction <= 292 ? 'O' : 'Vent';
  if (speedKts <= 8) return `${directionLabel} léger`;
  if (speedKts <= 16) return `${directionLabel} modéré`;
  return `${directionLabel} soutenu`;
}

function cloudDetail(cloudCover: number): string {
  if (cloudCover <= 20) return 'Ciel dégagé';
  if (cloudCover <= 65) return 'Partiellement couvert';
  return 'Très couvert';
}

export function buildWeatherFactors(weather: WeatherData | null): WeatherFactorView[] {
  const current = weather?.current ?? FALLBACK_HOURS[1];
  const windKts = windKmhToKts(current.windSpeed);
  const rainProbability = precipitationToProbability(current.precipitation);
  const tempProgress = clamp((current.temperature - 2) / 22, 0.12, 0.94);

  return [
    {
      label: 'Pression',
      value: Math.round(current.pressure),
      unit: 'hPa',
      percentLabel: '85 %',
      progress: clamp((current.pressure - 990) / 45, 0.42, 0.92),
      tone: weather?.pressureTrend === 'rapid_drop' ? 'red' : 'green',
      detail: pressureDetail(weather?.pressureTrend),
      icon: 'activity',
    },
    {
      label: 'Vent',
      value: windKts,
      unit: 'kts',
      percentLabel: '78 %',
      progress: clamp(windKts / 18, 0.28, 0.9),
      tone: windKts > 20 ? 'red' : 'green',
      detail: windDetail(windKts, current.windDirection),
      icon: 'wind',
    },
    {
      label: 'Lune',
      value: 78,
      unit: '%',
      percentLabel: '82 %',
      progress: 0.78,
      tone: 'green',
      detail: 'Gibbeuse croissante',
      icon: 'moon',
    },
    {
      label: 'Température',
      value: Math.round(current.temperature),
      unit: '°C',
      percentLabel: '60 %',
      progress: tempProgress,
      tone: current.temperature < 10 || current.temperature > 22 ? 'amber' : 'green',
      detail: current.temperature < 16 ? 'En baisse' : 'Stable',
      icon: 'thermometer',
    },
    {
      label: 'Pluie',
      value: Math.round(current.precipitation),
      unit: 'mm',
      percentLabel: '70 %',
      progress: clamp(1 - rainProbability / 100, 0.22, 0.86),
      tone: rainProbability >= 35 ? 'red' : 'green',
      detail: rainProbability > 15 ? 'À surveiller' : 'Ciel dégagé',
      icon: 'cloud-rain',
    },
    {
      label: 'Nuages',
      value: Math.round(current.cloudCover),
      unit: '%',
      percentLabel: '55 %',
      progress: clamp(current.cloudCover / 100, 0.32, 0.86),
      tone: current.cloudCover > 20 ? 'amber' : 'green',
      detail: cloudDetail(current.cloudCover),
      icon: 'cloud',
    },
  ];
}
