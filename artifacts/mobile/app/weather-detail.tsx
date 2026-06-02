import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useProfile } from '@/context/ProfileContext';
import { SPECIES, type SpeciesId } from '@/constants/species';
import { fetchFishAiConditions, type FishAiConditionsResponse } from '@/services/fishAiConditions';
import { computeBiteScore } from '@/services/scoring';
import { fetchWeather, type WeatherData } from '@/services/weather';
import {
  buildWeatherDetailRows,
  buildWeatherFactors,
  type WeatherDetailRow,
  type WeatherDetailTone,
  type WeatherFactorView,
} from '@/services/weatherDetailViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#66756E',
  subtle: '#9CA8A2',
  line: '#E2E9E5',
  white: '#FFFFFF',
  green: '#19C486',
  greenDark: '#1FA16F',
  greenSoft: '#E0F8EE',
  amber: '#DF981F',
  red: '#E25850',
  shadow: '#C8D6D0',
};

const DAY_TABS = ['Auj.', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

type FeatherName = React.ComponentProps<typeof Feather>['name'];

function detailTone(score: number): WeatherDetailTone {
  if (score >= 70) return 'green';
  if (score >= 50) return 'amber';
  return 'red';
}

function conditionIcon(hour: FishAiConditionsResponse['score']['hourlyScores'][number]): WeatherDetailRow['icon'] {
  const dateHour = new Date(hour.time).getHours();
  if (hour.precipitation >= 0.25) return 'cloud-rain';
  if (hour.precipitation > 0) return 'cloud-drizzle';
  if (dateHour >= 20 || dateHour < 6) return 'moon';
  if (hour.cloudCover <= 25) return 'sun';
  return 'cloud';
}

function rowsFromConditions(conditions: FishAiConditionsResponse | null): WeatherDetailRow[] | null {
  const rows = conditions?.score.hourlyScores.slice(0, 8);
  if (!rows?.length) return null;
  return rows.map((row) => ({
    hourLabel: `${String(new Date(row.time).getHours()).padStart(2, '0')}h`,
    temperature: Math.round(row.temperature),
    windSpeedKts: Math.round(row.windSpeed * 0.539957),
    precipitationProbability: Math.round(Math.max(0, Math.min(99, row.precipitation * 100))),
    score: row.score,
    tone: detailTone(row.score),
    icon: conditionIcon(row),
  }));
}

function factorIcon(id: string): WeatherFactorView['icon'] {
  if (id === 'pressure') return 'activity';
  if (id === 'wind') return 'wind';
  if (id === 'temperature') return 'thermometer';
  if (id === 'rain') return 'cloud-rain';
  return 'activity';
}

function factorDetail(id: string, score: number): string {
  if (id === 'pressure') return score >= 70 ? 'Stable et haute' : 'A surveiller';
  if (id === 'wind') return score >= 70 ? 'Vent favorable' : 'Vent difficile';
  if (id === 'temperature') return score >= 70 ? 'Zone active' : 'Hors optimum';
  if (id === 'rain') return score >= 70 ? 'Pluie faible' : 'Pluie forte';
  return score >= 70 ? 'Signal positif' : 'Signal moyen';
}

function factorsFromConditions(conditions: FishAiConditionsResponse | null): WeatherFactorView[] | null {
  const factors = conditions?.score.factors;
  if (!factors?.length) return null;
  return factors.map((factor) => ({
    label: factor.label,
    value: factor.value,
    unit: factor.unit === 'C' ? '°C' : factor.unit,
    percentLabel: `${factor.score} %`,
    progress: factor.score / 100,
    tone: detailTone(factor.score),
    detail: factorDetail(factor.id, factor.score),
    icon: factorIcon(factor.id),
  }));
}

export default function WeatherDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [conditions, setConditions] = useState<FishAiConditionsResponse | null>(null);

  const displayLocation = profile.locationName?.trim() || 'Position actuelle';

  useEffect(() => {
    const lat = profile.lat ?? 46.603354;
    const lng = profile.lng ?? 1.888334;
    let mounted = true;

    fetchFishAiConditions({
      lat,
      lng,
      locationName: displayLocation,
      radiusKm: profile.maxTravelKm,
      targetSpecies: profile.targetSpecies,
      limit: 18,
    }).then(async (nextConditions) => {
      if (!mounted) return;
      if (nextConditions) {
        setConditions(nextConditions);
        setWeather(nextConditions.weather);
        return;
      }
      const nextWeather = await fetchWeather(lat, lng, displayLocation);
      if (mounted) {
        setConditions(null);
        setWeather(nextWeather);
      }
    });

    return () => {
      mounted = false;
    };
  }, [displayLocation, profile.lat, profile.lng, profile.maxTravelKm, profile.targetSpecies]);

  const primarySpecies = useMemo<SpeciesId>(() => {
    const first = profile.targetSpecies[0];
    return first && first in SPECIES ? (first as SpeciesId) : 'brochet';
  }, [profile.targetSpecies]);

  const scoreResult = useMemo(() => {
    if (!weather) return null;
    return computeBiteScore(weather, primarySpecies, profile.lat !== null && profile.lng !== null, profile.catchCount > 0);
  }, [primarySpecies, profile.catchCount, profile.lat, profile.lng, weather]);

  const rows = useMemo(() => rowsFromConditions(conditions) ?? buildWeatherDetailRows(weather), [conditions, weather]);
  const factors = useMemo(() => factorsFromConditions(conditions) ?? buildWeatherFactors(weather), [conditions, weather]);
  const current = weather?.current;
  const temperature = Math.round(current?.temperature ?? 14);
  const score = conditions?.score.score ?? scoreResult?.bestWindows[0]?.score ?? 72;
  const condition = current && current.cloudCover > 65 ? 'Couvert' : current && current.precipitation > 0.2 ? 'Pluvieux' : 'Ensoleillé';
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 28 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 12, paddingBottom: bottomPad + 34 },
        ]}
      >
        <View style={styles.header}>
          <IconButton icon="chevron-left" onPress={() => router.back()} />
          <Text numberOfLines={1} style={styles.headerTitle}>{displayLocation}</Text>
          <IconButton icon="search" onPress={() => router.push('/search-place' as never)} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayTabs}
        >
          {DAY_TABS.map((day, index) => (
            <TouchableOpacity
              key={day}
              activeOpacity={0.86}
              style={[styles.dayPill, index === 0 ? styles.dayPillActive : null]}
            >
              <Text style={[styles.dayText, index === 0 ? styles.dayTextActive : null]}>{day}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <WhiteCard style={styles.weatherCard}>
          <LinearGradient
            colors={['rgba(25,196,134,0.04)', 'rgba(25,196,134,0.11)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.weatherCopy}>
            <View style={styles.temperatureLine}>
              <Text style={styles.temperature}>{temperature}</Text>
              <Text style={styles.degree}>°C</Text>
            </View>
            <Text style={styles.condition}>{condition} · ressenti {Math.max(temperature - 1, 0)}°</Text>
          </View>
          <MiniScoreRing value={score} />
        </WhiteCard>

        <SectionHeader title="Heure par heure" />
        <WhiteCard style={styles.hourlyCard}>
          {rows.map((row, index) => (
            <HourlyRow key={row.hourLabel} row={row} last={index === rows.length - 1} />
          ))}
        </WhiteCard>

        <SectionHeader
          title="Pourquoi ce score ?"
          action="Détail"
          onPress={() => router.push('/score-factors')}
        />
        <WhiteCard style={styles.factorsCard}>
          {factors.map((factor) => (
            <FactorRow key={factor.label} factor={factor} />
          ))}
        </WhiteCard>
      </ScrollView>
    </View>
  );
}

function IconButton({ icon, onPress }: { icon: FeatherName; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.iconButton}>
      <Feather name={icon} size={23} color={UI.ink} />
    </TouchableOpacity>
  );
}

function MiniScoreRing({ value }: { value: number }) {
  const size = 84;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (value / 100) * circumference;

  return (
    <View style={styles.miniRing}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={42} cy={42} r={radius} stroke="#E4ECE8" strokeWidth={stroke} fill="none" />
        <Circle
          cx={42}
          cy={42}
          r={radius}
          stroke={UI.amber}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circumference - dash}`}
          strokeLinecap="round"
          fill="none"
          transform="rotate(-92 42 42)"
        />
      </Svg>
      <Text style={styles.ringScore}>{value}</Text>
      <Text style={styles.ringLabel}>pêche</Text>
    </View>
  );
}

function SectionHeader({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function HourlyRow({ row, last }: { row: WeatherDetailRow; last: boolean }) {
  return (
    <View style={[styles.hourRow, !last ? styles.rowBorder : null]}>
      <Text style={styles.hourLabel}>{row.hourLabel}</Text>
      <Feather name={row.icon as FeatherName} size={17} color="#798681" style={styles.hourIcon} />
      <Text style={styles.tempValue}>{row.temperature}°</Text>
      <View style={styles.inlineMetric}>
        <Feather name="wind" size={14} color="#8A9691" />
        <Text style={styles.inlineText}>{row.windSpeedKts}</Text>
      </View>
      <View style={styles.inlineMetric}>
        <Feather name="droplet" size={13} color="#8A9691" />
        <Text style={styles.inlineText}>{row.precipitationProbability}%</Text>
      </View>
      <ScoreBar tone={row.tone} progress={row.score / 100} />
      <Text style={[styles.rowScore, { color: toneColor(row.tone) }]}>{row.score}</Text>
    </View>
  );
}

function FactorRow({ factor }: { factor: WeatherFactorView }) {
  return (
    <View style={styles.factorRow}>
      <Feather name={factor.icon as FeatherName} size={17} color={UI.green} style={styles.factorIcon} />
      <Text style={styles.factorLabel}>{factor.label}</Text>
      <ScoreBar tone={factor.tone} progress={factor.progress} wide />
      <Text style={styles.factorDetail}>{factor.detail}</Text>
    </View>
  );
}

function ScoreBar({
  tone,
  progress,
  wide,
}: {
  tone: WeatherDetailTone;
  progress: number;
  wide?: boolean;
}) {
  return (
    <View style={[styles.barTrack, wide ? styles.barTrackWide : null]}>
      <View
        style={[
          styles.barFill,
          { width: `${Math.max(12, Math.min(100, progress * 100))}%`, backgroundColor: toneColor(tone) },
        ]}
      />
    </View>
  );
}

function WhiteCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.whiteCard, style]}>{children}</View>;
}

function toneColor(tone: WeatherDetailTone): string {
  if (tone === 'green') return UI.greenDark;
  if (tone === 'amber') return UI.amber;
  return UI.red;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  content: {
    paddingHorizontal: 18,
  },
  header: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.22,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 3 },
    }),
  },
  headerTitle: {
    flex: 1,
    marginHorizontal: 14,
    textAlign: 'center',
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    letterSpacing: 0,
  },
  dayTabs: {
    gap: 9,
    paddingTop: 16,
    paddingBottom: 18,
  },
  dayPill: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: UI.line,
  },
  dayPillActive: {
    backgroundColor: UI.green,
    borderColor: UI.green,
  },
  dayText: {
    color: UI.ink,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 13,
  },
  dayTextActive: {
    color: UI.ink,
  },
  whiteCard: {
    overflow: 'hidden',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.3,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: 4 },
    }),
  },
  weatherCard: {
    minHeight: 120,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 19,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weatherCopy: {
    flex: 1,
  },
  temperatureLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  temperature: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 56,
    lineHeight: 58,
    letterSpacing: 0,
  },
  degree: {
    marginTop: 6,
    color: UI.muted,
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
    lineHeight: 26,
  },
  condition: {
    marginTop: 5,
    color: UI.muted,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  miniRing: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringScore: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 26,
    lineHeight: 28,
  },
  ringLabel: {
    marginTop: 1,
    color: UI.subtle,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 9,
  },
  sectionHeader: {
    marginTop: 16,
    marginBottom: 10,
    minHeight: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 18,
    letterSpacing: 0,
  },
  sectionAction: {
    color: UI.greenDark,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 13,
  },
  hourlyCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  hourRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  hourLabel: {
    width: 42,
    color: UI.ink,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 13,
  },
  hourIcon: {
    width: 24,
    marginRight: 4,
  },
  tempValue: {
    width: 42,
    color: UI.ink,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  inlineMetric: {
    width: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inlineText: {
    color: '#7C8883',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  barTrack: {
    flex: 1,
    height: 5,
    minWidth: 38,
    borderRadius: 99,
    overflow: 'hidden',
    backgroundColor: '#EDF2EF',
  },
  barTrackWide: {
    flex: 0,
    width: 112,
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
  rowScore: {
    width: 33,
    textAlign: 'right',
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 12,
  },
  factorsCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 18,
  },
  factorRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
  },
  factorIcon: {
    width: 28,
  },
  factorLabel: {
    width: 84,
    color: UI.ink,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 13,
  },
  factorDetail: {
    flex: 1,
    marginLeft: 12,
    color: '#7D8883',
    textAlign: 'right',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    lineHeight: 14,
  },
});
