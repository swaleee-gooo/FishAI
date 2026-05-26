function getMoonPhase(date: Date): number {
  const knownNewMoon = new Date('2000-01-06T18:14:00Z');
  const lunarCycleMs = 29.530588853 * 24 * 60 * 60 * 1000;
  const elapsed = date.getTime() - knownNewMoon.getTime();
  const phase = ((elapsed % lunarCycleMs) / lunarCycleMs + 1) % 1;
  return phase;
}

export function getMoonPhaseName(date: Date): string {
  const phase = getMoonPhase(date);
  if (phase < 0.0625 || phase >= 0.9375) return 'Nouvelle lune';
  if (phase < 0.1875) return 'Premier croissant';
  if (phase < 0.3125) return 'Premier quartier';
  if (phase < 0.4375) return 'Lune gibbeuse croissante';
  if (phase < 0.5625) return 'Pleine lune';
  if (phase < 0.6875) return 'Lune gibbeuse decroissante';
  if (phase < 0.8125) return 'Dernier quartier';
  return 'Dernier croissant';
}

export function getSolunarScore(date: Date): number {
  const phase = getMoonPhase(date);
  // Peaks at new moon (0) and full moon (0.5)
  const fullNewFactor = Math.abs(Math.cos(phase * 2 * Math.PI));
  return Math.round(30 + fullNewFactor * 70);
}

export function getSolunarInfluence(date: Date): { score: number; description: string } {
  const score = getSolunarScore(date);
  const phaseName = getMoonPhaseName(date);
  let description = '';
  if (score >= 75) {
    description = `${phaseName} — Influence lunaire forte, activite piscicole elevee`;
  } else if (score >= 50) {
    description = `${phaseName} — Influence lunaire moderee`;
  } else {
    description = `${phaseName} — Influence lunaire faible`;
  }
  return { score, description };
}
