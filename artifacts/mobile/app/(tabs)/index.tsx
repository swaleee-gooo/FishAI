import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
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
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';

import { SPECIES, type SpeciesId } from '@/constants/species';
import { useProfile } from '@/context/ProfileContext';
import { fetchFishAiConditions, type FishAiConditionsResponse } from '@/services/fishAiConditions';
import { computeBiteScore, getScoreLabel } from '@/services/scoring';
import { fetchWeather, type WeatherData } from '@/services/weather';
import { buildWeatherFactors } from '@/services/weatherDetailViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  ink2: '#607068',
  ink3: '#9AA6A0',
  line: '#E4EBE7',
  white: '#FFFFFF',
  green: '#18C486',
  greenDark: '#0EA06B',
  greenSoft: '#DDF8ED',
  amber: '#E89C22',
  red: '#E45D5D',
  cardShadow: '#C9D8D0',
  darkCard: '#071F18',
};

const HOURLY = [
  { hour: '06', temp: '11Â°', score: 48, icon: 'cloud' },
  { hour: '07', temp: '12Â°', score: 62, icon: 'cloud-drizzle' },
  { hour: '08', temp: '13Â°', score: 78, icon: 'sun' },
  { hour: '09', temp: '15Â°', score: 71, icon: 'sun' },
  { hour: '10', temp: '17Â°', score: 58, icon: 'cloud' },
  { hour: '11', temp: '18Â°', score: 44, icon: 'cloud' },
  { hour: '12', temp: '19Â°', score: 39, icon: 'cloud-rain' },
  { hour: '13', temp: '19Â°', score: 41, icon: 'cloud-rain' },
] as const;

const FACTORS = [
  { icon: 'activity', label: 'Pression', value: '1019', unit: 'hPa', dot: UI.green },
  { icon: 'wind', label: 'Vent', value: '7', unit: 'kts', dot: UI.green },
  { icon: 'moon', label: 'Lune', value: '78', unit: '%', dot: UI.green },
  { icon: 'thermometer', label: 'TempÃ©rature', value: '14', unit: 'Â°C', dot: UI.amber },
] as const;

const SOLUNAR = [
  { icon: 'cloud-drizzle', label: 'Lever soleil', value: '06:42', active: false },
  { icon: 'sun', label: 'Coucher soleil', value: '21:18', active: false },
  { icon: 'droplet', label: 'PÃ©riode majeure', value: '18:10  â€“  19:40', active: true },
  { icon: 'star', label: 'PÃ©riode mineure', value: '11:25  â€“  12:10', active: false },
] as const;

const FALLBACK_CENTER = { lat: 46.603354, lng: 1.888334 };
const WEEK_DAYS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'] as const;
type FeatherName = React.ComponentProps<typeof Feather>['name'];
type HomeHourlyItem = { hour: string; temp: string; score: number; icon: FeatherName };
type HomeFactorItem = { icon: FeatherName; label: string; value: string; unit: string; dot: string };
type WeekItem = {
  day: string;
  date: string;
  icon: FeatherName;
  score: number | null;
  temp: string;
  unavailable: boolean;
};

function firstName(profileName: string, email: string): string {
  const cleanName = profileName.trim();
  if (cleanName) return cleanName.split(/\s+/)[0] ?? cleanName;
  const emailName = email.split('@')[0]?.trim();
  return emailName ? emailName.split(/[._-]/)[0] ?? emailName : '';
}

function hourIcon(hour: { precipitation?: number; cloudCover?: number; time?: string }): FeatherName {
  const dateHour = hour.time ? new Date(hour.time).getHours() : 12;
  if ((hour.precipitation ?? 0) >= 0.4) return 'cloud-rain';
  if ((hour.precipitation ?? 0) > 0) return 'cloud-drizzle';
  if (dateHour >= 20 || dateHour < 6) return 'moon';
  if ((hour.cloudCover ?? 0) <= 25) return 'sun';
  return 'cloud';
}

function factorIcon(id: string): FeatherName {
  if (id === 'pressure') return 'activity';
  if (id === 'wind') return 'wind';
  if (id === 'temperature') return 'thermometer';
  if (id === 'rain') return 'cloud-rain';
  return 'activity';
}

function factorDot(score: number): string {
  if (score >= 70) return UI.green;
  if (score >= 50) return UI.amber;
  return UI.red;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function buildWeekItems(
  weather: WeatherData | null,
  primarySpecies: SpeciesId,
  hasPreciseLocation: boolean,
  hasHistory: boolean
): WeekItem[] {
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index);
    const key = localDateKey(date);
    const daily = weather?.daily.find((item) => item.date === key) ?? null;
    const dayHours = weather?.hourly.filter((hour) => hour.time.split('T')[0] === key) ?? [];
    const representative =
      dayHours.find((hour) => {
        const hourOfDay = new Date(hour.time).getHours();
        return hourOfDay >= 12 && hourOfDay <= 15;
      }) ?? dayHours[Math.floor(dayHours.length / 2)] ?? null;

    const score = weather && representative
      ? computeBiteScore(
          {
            ...weather,
            current: representative,
            hourly: dayHours.length ? dayHours : [representative],
            daily: daily ? [daily] : weather.daily,
          },
          primarySpecies,
          hasPreciseLocation,
          hasHistory
        ).score
      : null;

    return {
      day: WEEK_DAYS_FR[date.getDay()],
      date: `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`,
      icon: representative ? hourIcon(representative) : 'cloud',
      score,
      temp: daily
        ? `${Math.round(daily.maxTemp)}\u00B0\n/\n${Math.round(daily.minTemp)}\u00B0`
        : representative
          ? `${Math.round(representative.temperature)}\u00B0`
          : '',
      unavailable: score === null,
    };
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, isLoaded } = useProfile();
  const [conditions, setConditions] = useState<FishAiConditionsResponse | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const topPad = Platform.OS === 'web' ? 30 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 28 : insets.bottom;
  const displayFirstName = firstName(profile.name, profile.email);
  const displayLocation = profile.locationName?.trim() || 'Position actuelle';
  const hasPreciseLocation = profile.lat !== null && profile.lng !== null;
  const primarySpecies = useMemo<SpeciesId>(() => {
    const first = profile.targetSpecies[0];
    return first && first in SPECIES ? (first as SpeciesId) : 'brochet';
  }, [profile.targetSpecies]);

  useEffect(() => {
    if (!isLoaded) return;
    const lat = profile.lat ?? FALLBACK_CENTER.lat;
    const lng = profile.lng ?? FALLBACK_CENTER.lng;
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
  }, [displayLocation, isLoaded, profile.lat, profile.lng, profile.maxTravelKm, profile.targetSpecies]);

  const scoreResult = useMemo(() => {
    if (!weather) return null;
    return computeBiteScore(weather, primarySpecies, hasPreciseLocation, profile.catchCount > 0);
  }, [hasPreciseLocation, primarySpecies, profile.catchCount, weather]);

  const score = conditions?.score.score ?? scoreResult?.score ?? 78;
  const scoreLabel = conditions?.score.label ?? getScoreLabel(score);
  const bestWindow = conditions?.score.bestWindow.label ?? scoreResult?.bestWindows[0]?.label ?? '18:10 - 19:40';
  const bestScore = conditions?.score.bestWindow.score ?? scoreResult?.bestWindows[0]?.score ?? score;
  const current = weather?.current;
  const metrics = {
    temp: current ? `${Math.round(current.temperature)}Â°` : '14Â°',
    wind: current ? `${Math.round(current.windSpeed * 0.539957)} kts` : '7 kts',
    pressure: current ? String(Math.round(current.pressure)) : '1019',
    moon: '78%',
  };
  const hourlyItems = useMemo<HomeHourlyItem[]>(() => {
    if (conditions?.score.hourlyScores?.length) {
      return conditions.score.hourlyScores.slice(0, 8).map((item) => ({
        hour: String(new Date(item.time).getHours()).padStart(2, '0'),
        temp: `${Math.round(item.temperature)}Â°`,
        score: item.score,
        icon: hourIcon(item),
      }));
    }
    return HOURLY.map((item) => ({ ...item, temp: item.temp.replace('Ã‚', ''), icon: item.icon as FeatherName }));
  }, [conditions]);
  const factorItems = useMemo<HomeFactorItem[]>(() => {
    if (conditions?.score.factors?.length) {
      return conditions.score.factors.slice(0, 4).map((factor) => ({
        icon: factorIcon(factor.id),
        label: factor.label,
        value: String(factor.value),
        unit: factor.unit === 'C' ? 'Â°C' : factor.unit,
        dot: factorDot(factor.score),
      }));
    }
    return buildWeatherFactors(weather).slice(0, 4).map((factor) => ({
      icon: factor.icon as FeatherName,
      label: factor.label,
      value: String(factor.value),
      unit: factor.unit.replace('Ã‚', ''),
      dot: factorDot(factor.progress * 100),
    }));
  }, [conditions, weather]);
  const weekItems = useMemo(
    () => buildWeekItems(weather, primarySpecies, hasPreciseLocation, profile.catchCount > 0),
    [hasPreciseLocation, primarySpecies, profile.catchCount, weather]
  );

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 14, paddingBottom: bottomPad + 118 },
        ]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.82} style={styles.headerCopy} onPress={() => router.push('/search-place' as never)}>
            <Text style={styles.greeting}>{displayFirstName ? `Bonjour, ${displayFirstName}` : 'Bonjour'}</Text>
            <View style={styles.locationRow}>
              <Feather name="map-pin" size={16} color={UI.green} />
              <Text numberOfLines={1} style={styles.location}>{displayLocation}</Text>
              <Feather name="chevron-down" size={16} color={UI.ink3} />
            </View>
          </TouchableOpacity>
          <View style={styles.headerActions}>
            <HeaderButton icon="crosshair" onPress={() => router.push('/recommendations' as never)} />
            <HeaderButton icon="bell" alert onPress={() => router.push('/settings-notifications')} />
          </View>
        </View>

        <HeroCard score={score} scoreLabel={scoreLabel} metrics={metrics} />

        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.bestMoment}
          onPress={() => router.push('/weather-detail')}
        >
          <Feather name="droplet" size={20} color="#031C14" />
          <View style={styles.bestCopy}>
            <Text style={styles.bestLabel}>MEILLEUR MOMENT</Text>
            <Text style={styles.bestTime}>{bestWindow}</Text>
          </View>
          <Text style={styles.bestScore}>{bestScore}</Text>
          <Feather name="chevron-right" size={24} color="#031C14" />
        </TouchableOpacity>

        <SectionTitle title="PrÃ©visions horaires" action="DÃ©tail" onPress={() => router.push('/weather-detail')} />
        <HourlyCard items={hourlyItems} />

        <SectionTitle title="Facteurs dâ€™influence" action="Tout voir" onPress={() => router.push('/score-factors')} />
        <View style={styles.factorGrid}>
          {factorItems.map((factor) => (
            <FactorCard key={factor.label} {...factor} />
          ))}
        </View>

        <SectionTitle title="Solunaire" />
        <WhiteCard style={styles.solunarCard}>
          {SOLUNAR.map((row, index) => (
            <SolunarRow key={row.label} row={row} last={index === SOLUNAR.length - 1} />
          ))}
        </WhiteCard>

        <SectionTitle title="7 prochains jours" action="Calendrier" onPress={() => router.push('/calendar' as never)} />
        <WhiteCard style={styles.weekCard}>
          {weekItems.map((row, index) => (
            <WeekRow key={`${row.day}-${row.date}`} row={row} last={index === weekItems.length - 1} />
          ))}
        </WhiteCard>

        <TouchableOpacity activeOpacity={0.86} onPress={() => router.push('/recommendations' as never)}>
          <View style={styles.recommendationCard}>
            <View style={styles.recommendationIcon}>
              <Feather name="target" size={23} color="#041B14" />
            </View>
            <View style={styles.recommendationCopy}>
              <Text style={styles.recommendationTitle}>Recommandations du jour</Text>
              <Text style={styles.recommendationText}>Leurres, spots et techniques adaptÃ©es.</Text>
            </View>
            <Feather name="chevron-right" size={24} color="rgba(255,255,255,0.74)" />
          </View>
        </TouchableOpacity>

        <View style={styles.quickActions}>
          <QuickAction icon="calendar" label="Planifier" onPress={() => router.push('/planning' as never)} />
          <QuickAction icon="flag" label="EspÃ¨ces proches" onPress={() => router.push('/species-catalog')} />
        </View>
      </ScrollView>
    </View>
  );
}

function HeaderButton({
  icon,
  alert,
  onPress,
}: {
  icon: FeatherName;
  alert?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.headerButton}>
      <Feather name={icon} size={18} color={UI.green} />
      {alert ? <View style={styles.alertDot} /> : null}
    </TouchableOpacity>
  );
}

function HeroCard({
  score,
  scoreLabel,
  metrics,
}: {
  score: number;
  scoreLabel: string;
  metrics: { temp: string; wind: string; pressure: string; moon: string };
}) {
  return (
    <WhiteCard style={styles.heroCard}>
      <LinearGradient
        colors={['rgba(24,196,134,0.05)', 'rgba(24,196,134,0.11)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.heroTop}>
        <ScoreRing value={score} />
        <View style={styles.heroText}>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreBadgeText}>{scoreLabel}</Text>
          </View>
          <Text style={styles.heroTitle}>Indice de pÃªche</Text>
          <Text style={styles.heroSubtitle}>Bonnes conditions cet aprÃ¨s-midi.</Text>
        </View>
      </View>
      <View style={styles.metricRow}>
        <Metric icon="thermometer" value={metrics.temp} />
        <Metric icon="wind" value={metrics.wind} />
        <Metric icon="activity" value={metrics.pressure} />
        <Metric icon="moon" value={metrics.moon} />
      </View>
    </WhiteCard>
  );
}

function ScoreRing({ value }: { value: number }) {
  const size = 104;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (value / 100) * circumference;

  return (
    <View style={styles.scoreRing}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={52} cy={52} r={radius} stroke="#DCE7E1" strokeWidth={stroke} fill="none" />
        <Circle
          cx={52}
          cy={52}
          r={radius}
          stroke="#22A873"
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circumference - dash}`}
          strokeLinecap="round"
          fill="none"
          transform="rotate(-90 52 52)"
        />
      </Svg>
      <Text style={styles.scoreNumber}>{value}</Text>
      <Text style={styles.scoreOutOf}>/ 100</Text>
    </View>
  );
}

function Metric({ icon, value }: { icon: FeatherName; value: string }) {
  return (
    <View style={styles.metric}>
      <Feather name={icon} size={18} color="#718077" />
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function SectionTitle({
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
        <TouchableOpacity activeOpacity={0.75} onPress={onPress}>
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function HourlyCard({ items }: { items: HomeHourlyItem[] }) {
  return (
    <WhiteCard style={styles.hourlyCard}>
      <HourlyCurve items={items} />
      <View style={styles.hourlyRows}>
        {items.map((item) => {
          const strong = item.score >= 70;
          const weak = item.score < 50;
          return (
            <View key={item.hour} style={styles.hourColumn}>
              <Feather name={item.icon as FeatherName} size={15} color={strong ? UI.green : '#9DAAA3'} />
              <Text style={styles.hourTemp}>{item.temp}</Text>
              <Text style={[styles.hourScore, { color: strong ? UI.green : weak ? UI.red : UI.amber }]}>
                {item.score}
              </Text>
              <Text style={styles.hourLabel}>{item.hour}</Text>
            </View>
          );
        })}
      </View>
    </WhiteCard>
  );
}

function HourlyCurve({ items }: { items: HomeHourlyItem[] }) {
  const width = 306;
  const height = 86;
  const chartTop = 14;
  const chartHeight = 58;
  const points = items.map((item, index) => {
    const x = 17 + index * ((width - 34) / Math.max(1, items.length - 1));
    const y = chartTop + chartHeight - (item.score / 100) * chartHeight;
    return [x, y] as const;
  });
  const path = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const area = `${path} L${points[points.length - 1][0]},${height - 4} L${points[0][0]},${height - 4} Z`;

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <SvgLinearGradient id="hourlyFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={UI.green} stopOpacity="0.24" />
          <Stop offset="1" stopColor={UI.green} stopOpacity="0" />
        </SvgLinearGradient>
      </Defs>
      <Path d={area} fill="url(#hourlyFill)" />
      <Path d={path} stroke={UI.green} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function FactorCard({
  icon,
  label,
  value,
  unit,
  dot,
}: {
  icon: FeatherName;
  label: string;
  value: string;
  unit: string;
  dot: string;
}) {
  return (
    <WhiteCard style={styles.factorCard}>
      <View style={styles.factorTop}>
        <Feather name={icon} size={19} color={UI.green} />
        <View style={[styles.factorDot, { backgroundColor: dot }]} />
      </View>
      <Text style={styles.factorLabel}>{label}</Text>
      <Text style={styles.factorValue}>
        {value}
        <Text style={styles.factorUnit}> {unit}</Text>
      </Text>
    </WhiteCard>
  );
}

function SolunarRow({ row, last }: { row: (typeof SOLUNAR)[number]; last: boolean }) {
  return (
    <View style={[styles.solunarRow, !last && styles.cardDivider]}>
      <View style={[styles.solunarIcon, row.active && styles.solunarIconActive]}>
        <Feather name={row.icon as FeatherName} size={18} color={row.active ? '#041C14' : UI.green} />
      </View>
      <Text style={styles.solunarLabel}>{row.label}</Text>
      <Text style={styles.solunarValue}>{row.value}</Text>
    </View>
  );
}

function WeekRow({ row, last }: { row: WeekItem; last: boolean }) {
  const score = row.score ?? 0;
  const color = score >= 80 ? UI.green : score >= 60 ? UI.amber : UI.red;
  return (
    <View style={[styles.weekRow, !last && styles.cardDivider]}>
      <View style={styles.weekDay}>
        <Text style={styles.weekDayText}>{row.day}</Text>
        <Text style={styles.weekDate}>{row.date}</Text>
      </View>
      <Feather name={row.icon} size={18} color="#8A9790" />
      {row.unavailable ? (
        <View style={styles.lockedRow}>
          <Feather name="cloud-off" size={14} color="#A0AAA5" />
          <Text style={styles.lockedText}>Meteo indispo</Text>
        </View>
      ) : (
        <>
          <View style={styles.weekTrack}>
            <View style={[styles.weekFill, { backgroundColor: color, width: `${score}%` }]} />
          </View>
          <Text style={[styles.weekScore, { color }]}>{score}</Text>
          <Text style={styles.weekTemp}>{row.temp}</Text>
        </>
      )}
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: FeatherName; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.quickAction}>
      <Feather name={icon} size={22} color={UI.green} />
      <Text style={styles.quickActionText}>{label}</Text>
    </TouchableOpacity>
  );
}

function WhiteCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  return <View style={[styles.whiteCard, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  content: { paddingHorizontal: 24, gap: 14 },
  header: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerCopy: { flex: 1 },
  greeting: { color: UI.ink2, fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 18 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  location: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 19, letterSpacing: 0 },
  headerActions: { flexDirection: 'row', gap: 9 },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: UI.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: UI.line,
    ...Platform.select({
      ios: {
        shadowColor: UI.cardShadow,
        shadowOpacity: 0.18,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
      },
      android: { elevation: 4 },
    }),
  },
  alertDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D73535',
  },
  whiteCard: {
    backgroundColor: UI.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UI.line,
    ...Platform.select({
      ios: {
        shadowColor: UI.cardShadow,
        shadowOpacity: 0.27,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 9 },
      },
      android: { elevation: 4 },
    }),
    overflow: 'hidden',
  },
  heroCard: { minHeight: 199, padding: 17, gap: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 17 },
  scoreRing: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  scoreNumber: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 33, lineHeight: 36 },
  scoreOutOf: { color: UI.ink3, fontFamily: 'Inter_600SemiBold', fontSize: 10, marginTop: 1 },
  heroText: { flex: 1, paddingTop: 2 },
  scoreBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#D4F6E8',
    borderRadius: 7,
    paddingHorizontal: 10,
    height: 25,
    justifyContent: 'center',
    marginBottom: 8,
  },
  scoreBadgeText: { color: UI.greenDark, fontFamily: 'Inter_900Black', fontSize: 12 },
  heroTitle: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 18, lineHeight: 22 },
  heroSubtitle: { color: UI.ink2, fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 17, marginTop: 4 },
  metricRow: { flexDirection: 'row', gap: 9 },
  metric: {
    flex: 1,
    height: 59,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  metricValue: { color: UI.ink, fontFamily: 'Inter_800ExtraBold', fontSize: 13 },
  bestMoment: {
    height: 61,
    borderRadius: 14,
    backgroundColor: UI.green,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: UI.green,
        shadowOpacity: 0.23,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 5 },
    }),
  },
  bestCopy: { flex: 1 },
  bestLabel: { color: '#041C14', fontFamily: 'Inter_900Black', fontSize: 11, letterSpacing: 0.3 },
  bestTime: { color: '#041C14', fontFamily: 'Inter_900Black', fontSize: 17, marginTop: 2 },
  bestScore: { color: '#041C14', fontFamily: 'Inter_900Black', fontSize: 29, minWidth: 42, textAlign: 'right' },
  sectionHeader: {
    height: 32,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 18, letterSpacing: 0 },
  sectionAction: { color: UI.green, fontFamily: 'Inter_900Black', fontSize: 13 },
  hourlyCard: { minHeight: 157, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 10 },
  hourlyRows: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  hourColumn: { width: 35, alignItems: 'center', gap: 4 },
  hourTemp: { color: UI.ink3, fontFamily: 'Inter_500Medium', fontSize: 10 },
  hourScore: { fontFamily: 'Inter_900Black', fontSize: 12 },
  hourLabel: { color: UI.ink3, fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  factorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  factorCard: { width: '48.45%', height: 93, padding: 14, justifyContent: 'space-between' },
  factorTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  factorDot: { width: 7, height: 7, borderRadius: 4 },
  factorLabel: { color: UI.ink2, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  factorValue: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 22, lineHeight: 24 },
  factorUnit: { color: UI.ink3, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  solunarCard: { paddingHorizontal: 16, paddingVertical: 7 },
  solunarRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 13 },
  solunarIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: UI.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solunarIconActive: { backgroundColor: UI.green },
  solunarLabel: { flex: 1, color: UI.ink, fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  solunarValue: { color: UI.ink2, fontFamily: 'Inter_700Bold', fontSize: 14 },
  cardDivider: { borderBottomWidth: 1, borderBottomColor: UI.line },
  weekCard: { paddingHorizontal: 15, paddingVertical: 5 },
  weekRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 11 },
  weekDay: { width: 38 },
  weekDayText: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 13, lineHeight: 15 },
  weekDate: { color: UI.ink3, fontFamily: 'Inter_600SemiBold', fontSize: 10, marginTop: 2 },
  weekTrack: { flex: 1, maxWidth: 82, height: 5, borderRadius: 3, backgroundColor: '#E2E8E4', overflow: 'hidden' },
  weekFill: { height: '100%', borderRadius: 3 },
  weekScore: { width: 28, fontFamily: 'Inter_900Black', fontSize: 12 },
  weekTemp: { marginLeft: 'auto', color: UI.ink2, fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 14, textAlign: 'right' },
  lockedRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  lockedText: { color: UI.ink3, fontFamily: 'Inter_700Bold', fontSize: 13 },
  recommendationCard: {
    minHeight: 72,
    borderRadius: 19,
    backgroundColor: UI.darkCard,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: UI.cardShadow,
        shadowOpacity: 0.2,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 9 },
      },
      android: { elevation: 5 },
    }),
  },
  recommendationIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: UI.green, alignItems: 'center', justifyContent: 'center' },
  recommendationCopy: { flex: 1, gap: 3 },
  recommendationTitle: { color: '#FFFFFF', fontFamily: 'Inter_900Black', fontSize: 15 },
  recommendationText: { color: 'rgba(255,255,255,0.68)', fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  quickActions: { flexDirection: 'row', gap: 11, marginBottom: 8 },
  quickAction: {
    flex: 1,
    height: 76,
    borderRadius: 17,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: UI.line,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: UI.cardShadow,
        shadowOpacity: 0.22,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 4 },
    }),
  },
  quickActionText: { color: UI.ink, fontFamily: 'Inter_900Black', fontSize: 13 },
});
