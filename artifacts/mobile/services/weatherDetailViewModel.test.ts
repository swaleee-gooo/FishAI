import { buildWeatherDetailRows, buildWeatherFactors } from './weatherDetailViewModel';
import type { WeatherData } from './weather';

const mockWeather: WeatherData = {
  current: {
    time: '2026-05-29T08:00',
    temperature: 14,
    windSpeed: 13,
    windDirection: 220,
    cloudCover: 18,
    precipitation: 0,
    pressure: 1019,
  },
  hourly: [
    {
      time: '2026-05-29T06:00',
      temperature: 11,
      windSpeed: 15,
      windDirection: 180,
      cloudCover: 45,
      precipitation: 0.1,
      pressure: 1018,
    },
    {
      time: '2026-05-29T08:00',
      temperature: 13,
      windSpeed: 13,
      windDirection: 220,
      cloudCover: 5,
      precipitation: 0,
      pressure: 1019,
    },
  ],
  daily: [],
  pressureTrend: 'stable',
  locationName: 'Saint-Cassien',
  lat: 43.586,
  lng: 6.804,
};

const rows = buildWeatherDetailRows(mockWeather);
const factors = buildWeatherFactors(mockWeather);

rows satisfies Array<{
  hourLabel: string;
  temperature: number;
  windSpeedKts: number;
  precipitationProbability: number;
  score: number;
  tone: 'green' | 'amber' | 'red';
}>;

factors satisfies Array<{
  label: string;
  value: number;
  unit: string;
  percentLabel: string;
  progress: number;
  tone: 'green' | 'amber' | 'red';
  detail: string;
}>;
