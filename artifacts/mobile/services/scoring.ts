import { WeatherHour, WeatherData, getCurrentSeason } from './weather';
import { SPECIES, SpeciesId } from '@/constants/species';
import { getSolunarScore } from './solunar';

export interface TimeWindow {
  startHour: number;
  endHour: number;
  score: number;
  label: string;
}

export interface ScoreResult {
  score: number;
  confidence: 'low' | 'medium' | 'medium_high' | 'high';
  positiveFactors: string[];
  negativeFactors: string[];
  missingData: string[];
  bestWindows: TimeWindow[];
  tacticalRecommendation: string;
  primaryLures: string[];
  fallbackLures: string[];
  zoneRecommendation: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function weatherScore(h: WeatherHour, pressureTrend: string, species: string): number {
  let score = 50;

  if (h.cloudCover > 60) score += 8;
  else if (h.cloudCover < 20) score -= 4;

  if (h.windSpeed >= 8 && h.windSpeed <= 25) score += 7;
  else if (h.windSpeed > 40) score -= 20;
  else if (h.windSpeed < 3) score -= 3;

  if (pressureTrend === 'stable') score += 6;
  else if (pressureTrend === 'rapid_drop') score -= 8;
  else if (pressureTrend === 'rising') score += 4;
  else if (pressureTrend === 'falling') score -= 4;

  if (h.precipitation > 0 && h.precipitation < 2) score += 4;
  else if (h.precipitation >= 2 && h.precipitation < 10) score -= 5;
  else if (h.precipitation >= 10) score -= 25;

  const speciesData = SPECIES[species];
  if (speciesData) {
    if (h.temperature < speciesData.temperatureRange.min) score -= 10;
    if (h.temperature > speciesData.temperatureRange.max) score -= 8;
    if (
      h.temperature >= speciesData.temperatureRange.min + 2 &&
      h.temperature <= speciesData.temperatureRange.max - 2
    )
      score += 5;
  }

  if (species === 'brochet' && h.temperature < 2) score -= 8;
  if (species === 'perche' && h.temperature >= 8 && h.temperature <= 22) score += 5;

  return clamp(score, 0, 100);
}

function timeWindowScore(hour: number, sunriseHour: number, sunsetHour: number): number {
  let score = 50;
  const season = getCurrentSeason();

  const minsFromSunrise = (hour - sunriseHour) * 60;
  const minsFromSunset = (hour - sunsetHour) * 60;

  if (minsFromSunrise >= -30 && minsFromSunrise <= 180) score += 18;
  if (minsFromSunset >= -180 && minsFromSunset <= 30) score += 18;

  if (season === 'summer' && hour >= 12 && hour <= 16) score -= 15;
  if (season === 'winter' && hour >= 11 && hour <= 15) score += 8;

  return clamp(score, 0, 100);
}

function speciesSeasonScore(species: string): number {
  const month = new Date().getMonth() + 1;
  const speciesData = SPECIES[species];
  if (!speciesData) return 50;
  return speciesData.activeMonths.includes(month) ? 65 : 35;
}

function confidenceLevel(hasLocation: boolean, hasHistory: boolean): 'low' | 'medium' | 'medium_high' | 'high' {
  let conf = 100;
  if (!hasLocation) conf -= 15;
  if (!hasHistory) conf -= 15;
    conf -= 12; // local catch history improves confidence once available
  if (conf >= 80) return 'high';
  if (conf >= 60) return 'medium_high';
  if (conf >= 40) return 'medium';
  return 'low';
}

function formatHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

export function computeBiteScore(
  weather: WeatherData,
  species: SpeciesId,
  hasPreciseLocation: boolean,
  hasHistory: boolean
): ScoreResult {
  const season = getCurrentSeason();
  const speciesData = SPECIES[species];
  const solunar = getSolunarScore(new Date());
  const specSeason = speciesSeasonScore(species);

  const today = weather.daily[0];
  const sunriseHour = today ? parseInt(today.sunrise.split('T')[1]?.split(':')[0] ?? '6') : 6;
  const sunsetHour = today ? parseInt(today.sunset.split('T')[1]?.split(':')[0] ?? '20') : 20;

  const now = new Date();
  const currentHour = now.getHours();

  const hourlyToday = weather.hourly.filter((h) => {
    const d = new Date(h.time);
    return d.toDateString() === now.toDateString();
  });

  const hourlyScores = hourlyToday.map((h) => {
    const hr = new Date(h.time).getHours();
    const ws = weatherScore(h, weather.pressureTrend, species);
    const ts = timeWindowScore(hr, sunriseHour, sunsetHour);
    const combined =
      ws * 0.28 +
      specSeason * 0.18 +
      ts * 0.16 +
      50 * 0.14 +
      solunar * 0.1 +
      50 * 0.1;
    return { hour: hr, score: Math.round(clamp(combined, 0, 100)), weather: h };
  });

  const currentWeather = weather.current;
  const ws = weatherScore(currentWeather, weather.pressureTrend, species);
  const ts = timeWindowScore(currentHour, sunriseHour, sunsetHour);
  const overallScore = Math.round(
    clamp(ws * 0.28 + specSeason * 0.18 + ts * 0.16 + 50 * 0.14 + solunar * 0.1 + 50 * 0.1, 0, 100)
  );

  const positiveFactors: string[] = [];
  const negativeFactors: string[] = [];
  const missingData: string[] = [];

  if (currentWeather.cloudCover > 60) positiveFactors.push('Ciel couvert favorable');
  else if (currentWeather.cloudCover < 20) negativeFactors.push('Ciel tres clair — poissons mefians');

  if (currentWeather.windSpeed >= 8 && currentWeather.windSpeed <= 25)
    positiveFactors.push(`Vent modere (${Math.round(currentWeather.windSpeed)} km/h)`);
  else if (currentWeather.windSpeed > 40) negativeFactors.push('Vent trop fort');
  else if (currentWeather.windSpeed < 3) negativeFactors.push('Vent nul — activite reduite en surface');

  if (weather.pressureTrend === 'stable') positiveFactors.push('Pression atmospherique stable');
  else if (weather.pressureTrend === 'rapid_drop') negativeFactors.push('Chute rapide de pression — activite perturbee');
  else if (weather.pressureTrend === 'rising') positiveFactors.push('Pression en hausse — bon signal');
  else if (weather.pressureTrend === 'falling') negativeFactors.push('Pression en baisse');

  if (currentWeather.precipitation > 0 && currentWeather.precipitation < 2)
    positiveFactors.push('Pluie legere favorable');
  else if (currentWeather.precipitation >= 5) negativeFactors.push('Precipitation importante');

  if (speciesData) {
    if (!speciesData.activeMonths.includes(new Date().getMonth() + 1))
      negativeFactors.push(`Periode moins active pour le ${speciesData.nameFr}`);
    else positiveFactors.push(`Saison favorable au ${speciesData.nameFr}`);
  }

  if (solunar >= 70) positiveFactors.push('Forte influence lunaire');
  else if (solunar < 40) negativeFactors.push('Influence lunaire faible');

  missingData.push('Temperature de l\'eau non disponible');
  if (!hasPreciseLocation) missingData.push('Position approximative — localisation manuelle');
  if (!hasHistory) missingData.push('Peu d\'historique personnel — personnalisation limitee');

  const goodWindows = hourlyScores
    .filter((h) => h.score >= 60)
    .reduce<{ startHour: number; endHour: number; score: number }[]>((acc, h) => {
      const last = acc[acc.length - 1];
      if (last && h.hour === last.endHour + 1) {
        last.endHour = h.hour;
        last.score = Math.max(last.score, h.score);
      } else {
        acc.push({ startHour: h.hour, endHour: h.hour + 1, score: h.score });
      }
      return acc;
    }, [])
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((w) => ({
      ...w,
      label: `${formatHour(w.startHour)} - ${formatHour(w.endHour)}`,
    }));

  const seasonData = speciesData?.seasons[season];
  const primaryLures = seasonData?.lures ?? ['Shad souple', 'Spinnerbait'];
  const fallbackLures =
    season === 'summer'
      ? ['Dropshot', 'Finesse']
      : season === 'winter'
      ? ['Jerkbait suspending', 'Shad naturel lent']
      : ['Jig', 'Cuillere'];
  const zoneRecommendation = seasonData?.zones.join(', ') ?? 'Bordures, structures, cassures';

  const retreiveAdvice = seasonData?.retrieve ?? 'Adaptez l\'animation aux conditions';
  const tacticalRecommendation =
    `Commencez par ${primaryLures[0]} sur ${(seasonData?.zones ?? ['bordures'])[0].toLowerCase()}. ` +
    `Animation : ${retreiveAdvice.toLowerCase()}. ` +
    `Si aucune touche apres 30 min, passez a ${fallbackLures[0]} pres du fond.`;

  return {
    score: overallScore,
    confidence: confidenceLevel(hasPreciseLocation, hasHistory),
    positiveFactors,
    negativeFactors,
    missingData,
    bestWindows: goodWindows,
    tacticalRecommendation,
    primaryLures,
    fallbackLures,
    zoneRecommendation,
  };
}

export function getScoreColor(score: number): string {
  if (score >= 70) return '#22C55E';
  if (score >= 50) return '#F59E0B';
  return '#EF4444';
}

export function getScoreLabel(score: number): string {
  if (score >= 80) return 'Excellent';
  if (score >= 70) return 'Bon';
  if (score >= 55) return 'Moyen';
  if (score >= 40) return 'Faible';
  return 'Defavorable';
}

export function getConfidenceLabel(confidence: string): string {
  switch (confidence) {
    case 'high': return 'Haute';
    case 'medium_high': return 'Moyenne-haute';
    case 'medium': return 'Moyenne';
    default: return 'Faible';
  }
}
