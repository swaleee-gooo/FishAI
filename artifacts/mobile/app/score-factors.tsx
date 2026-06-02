import { Feather } from '@expo/vector-icons';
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

import { useProfile } from '@/context/ProfileContext';
import { fetchFishAiConditions, type FishAiConditionsResponse } from '@/services/fishAiConditions';
import { fetchWeather, type WeatherData } from '@/services/weather';
import {
  buildWeatherFactors,
  type WeatherDetailTone,
  type WeatherFactorView,
} from '@/services/weatherDetailViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6A7770',
  subtle: '#A3ADA8',
  line: '#E5ECE8',
  white: '#FFFFFF',
  green: '#19C486',
  greenDark: '#1FA16F',
  greenSoft: '#DDF7EC',
  amber: '#DF981F',
  red: '#E25850',
  redSoft: '#FDE9E7',
  shadow: '#C8D6D0',
};

type FeatherName = React.ComponentProps<typeof Feather>['name'];

function conditionTone(score: number): WeatherDetailTone {
  if (score >= 70) return 'green';
  if (score >= 50) return 'amber';
  return 'red';
}

function conditionFactorIcon(id: string): WeatherFactorView['icon'] {
  if (id === 'pressure') return 'activity';
  if (id === 'wind') return 'wind';
  if (id === 'temperature') return 'thermometer';
  if (id === 'rain') return 'cloud-rain';
  return 'activity';
}

function conditionFactorDetail(id: string, score: number): string {
  if (id === 'pressure') return score >= 70 ? 'Stable et haute' : 'Instable';
  if (id === 'wind') return score >= 70 ? 'Favorable' : 'Difficile';
  if (id === 'temperature') return score >= 70 ? 'Dans la plage active' : 'Hors optimum';
  if (id === 'rain') return score >= 70 ? 'Faible impact' : 'A surveiller';
  return score >= 70 ? 'Signal positif' : 'Signal moyen';
}

function buildConditionFactors(conditions: FishAiConditionsResponse | null): WeatherFactorView[] | null {
  const factors = conditions?.score.factors;
  if (!factors?.length) return null;
  return factors.map((factor) => ({
    label: factor.label,
    value: factor.value,
    unit: factor.unit === 'C' ? '°C' : factor.unit,
    percentLabel: `${factor.score} %`,
    progress: factor.score / 100,
    tone: conditionTone(factor.score),
    detail: conditionFactorDetail(factor.id, factor.score),
    icon: conditionFactorIcon(factor.id),
  }));
}

export default function ScoreFactorsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [conditions, setConditions] = useState<FishAiConditionsResponse | null>(null);

  useEffect(() => {
    const lat = profile.lat ?? 46.603354;
    const lng = profile.lng ?? 1.888334;
    const location = profile.locationName?.trim() || 'Position actuelle';
    let mounted = true;

    fetchFishAiConditions({
      lat,
      lng,
      locationName: location,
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
      const nextWeather = await fetchWeather(lat, lng, location);
      if (mounted) {
        setConditions(null);
        setWeather(nextWeather);
      }
    });

    return () => {
      mounted = false;
    };
  }, [profile.lat, profile.lng, profile.locationName, profile.maxTravelKm, profile.targetSpecies]);

  const factors = useMemo(() => buildConditionFactors(conditions) ?? buildWeatherFactors(weather), [conditions, weather]);
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 12, paddingBottom: bottomPad + 26 },
        ]}
      >
        <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={23} color={UI.ink} />
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.title}>Facteurs</Text>
          <Text style={styles.subtitle}>Ce qui influence l’activité des poissons</Text>
        </View>

        <View style={styles.cards}>
          {factors.map((factor) => (
            <FactorCard key={factor.label} factor={factor} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function FactorCard({ factor }: { factor: WeatherFactorView }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.iconBox}>
          <Feather name={factor.icon as FeatherName} size={20} color={UI.green} />
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={1} style={styles.factorTitle}>{factor.label}</Text>
          <Text numberOfLines={1} style={styles.factorDetail}>{factor.detail}</Text>
        </View>
        <View style={styles.valueWrap}>
          <Text style={styles.value}>{factor.value}</Text>
          <Text style={styles.unit}>{factor.unit}</Text>
        </View>
      </View>

      <View style={styles.cardBottom}>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.max(10, Math.min(100, factor.progress * 100))}%`,
                backgroundColor: toneColor(factor.tone),
              },
            ]}
          />
        </View>
        <View style={[styles.badge, { backgroundColor: toneSoftColor(factor.tone) }]}>
          <Text style={[styles.badgeText, { color: toneColor(factor.tone) }]}>{factor.percentLabel}</Text>
        </View>
      </View>
    </View>
  );
}

function toneColor(tone: WeatherDetailTone): string {
  if (tone === 'green') return UI.greenDark;
  if (tone === 'amber') return UI.amber;
  return UI.red;
}

function toneSoftColor(tone: WeatherDetailTone): string {
  if (tone === 'green') return UI.greenSoft;
  if (tone === 'amber') return '#FFF1D5';
  return UI.redSoft;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  content: {
    paddingHorizontal: 20,
  },
  backButton: {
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
        shadowOpacity: 0.24,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 3 },
    }),
  },
  heading: {
    marginTop: 14,
    marginBottom: 17,
  },
  title: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 3,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  cards: {
    gap: 13,
  },
  card: {
    minHeight: 102,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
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
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  copy: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },
  factorTitle: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    lineHeight: 19,
  },
  factorDetail: {
    marginTop: 2,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 15,
  },
  valueWrap: {
    minWidth: 72,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
  },
  value: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: 0,
  },
  unit: {
    marginLeft: 3,
    color: UI.subtle,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
  },
  cardBottom: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  track: {
    flex: 1,
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
    backgroundColor: '#EDF2EF',
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
  badge: {
    minWidth: 42,
    height: 24,
    marginLeft: 10,
    paddingHorizontal: 9,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: 'Inter_900Black',
    fontSize: 11,
  },
});
