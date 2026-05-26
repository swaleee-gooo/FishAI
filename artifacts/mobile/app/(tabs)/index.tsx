import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { fetchWeather, WeatherData, getCurrentSeason } from '@/services/weather';
import { computeBiteScore, ScoreResult, getConfidenceLabel } from '@/services/scoring';
import { getSolunarInfluence } from '@/services/solunar';
import { SPECIES } from '@/constants/species';
import { ScoreRing } from '@/components/ScoreRing';
import { TimeWindowCard } from '@/components/TimeWindowCard';
import { WeatherCard } from '@/components/WeatherCard';
import { FactorsList } from '@/components/FactorsList';

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useProfile();

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [scoreResult, setScoreResult] = useState<ScoreResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const primarySpecies = profile.targetSpecies[0] ?? 'brochet';
  const speciesData = SPECIES[primarySpecies];
  const solunar = getSolunarInfluence(new Date());

  const load = useCallback(async () => {
    const lat = profile.lat ?? 48.8566;
    const lng = profile.lng ?? 2.3522;
    const w = await fetchWeather(lat, lng, profile.locationName);
    setWeather(w);
    if (w) {
      const score = computeBiteScore(w, primarySpecies as any, !!profile.lat, profile.catchCount > 3);
      setScoreResult(score);
    }
  }, [profile.lat, profile.lng, profile.locationName, primarySpecies, profile.catchCount]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : 0;

  if (loading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Chargement des conditions...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 8, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.location, { color: colors.foreground }]}>{profile.locationName || 'France'}</Text>
          <Text style={[styles.date, { color: colors.mutedForeground }]}>{today}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/profile')}
          style={[styles.profileBtn, { backgroundColor: colors.card }]}
        >
          <Feather name="user" size={18} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      {scoreResult ? (
        <>
          <View style={styles.scoreSection}>
            <ScoreRing score={scoreResult.score} size={180} species={speciesData?.nameFr} />
            <View style={styles.scoreMeta}>
              <View style={[styles.confidenceBadge, { backgroundColor: colors.muted }]}>
                <Text style={[styles.confidenceText, { color: colors.mutedForeground }]}>
                  Confiance : {getConfidenceLabel(scoreResult.confidence)}
                </Text>
              </View>
              <Text style={[styles.seasonLabel, { color: colors.mutedForeground }]}>
                {solunar.description}
              </Text>
            </View>
          </View>

          {scoreResult.bestWindows.length > 0 && (
            <Section title="Meilleurs creneaux" colors={colors}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.windowsScroll}>
                {scoreResult.bestWindows.map((w, i) => (
                  <TimeWindowCard key={i} window={w} isFirst={i === 0} />
                ))}
              </ScrollView>
            </Section>
          )}

          <Section title="Recommandation tactique" colors={colors}>
            <View style={[styles.tacticCard, { backgroundColor: colors.card }]}>
              <Feather name="target" size={16} color={colors.primary} style={{ marginTop: 2 }} />
              <Text style={[styles.tacticText, { color: colors.foreground }]}>
                {scoreResult.tacticalRecommendation}
              </Text>
            </View>
          </Section>

          {scoreResult.zoneRecommendation && (
            <Section title="Zones a prospecter" colors={colors}>
              <View style={[styles.tacticCard, { backgroundColor: colors.card }]}>
                <Feather name="map-pin" size={16} color={colors.primary} style={{ marginTop: 2 }} />
                <Text style={[styles.tacticText, { color: colors.foreground }]}>{scoreResult.zoneRecommendation}</Text>
              </View>
            </Section>
          )}

          <Section title="Facteurs" colors={colors}>
            <FactorsList
              positive={scoreResult.positiveFactors}
              negative={scoreResult.negativeFactors}
              missing={scoreResult.missingData}
            />
          </Section>

          {weather && (
            <Section title="Conditions meteo" colors={colors}>
              <WeatherCard weather={weather} />
            </Section>
          )}
        </>
      ) : (
        <View style={styles.noWeather}>
          <Feather name="cloud-off" size={36} color={colors.mutedForeground} />
          <Text style={[styles.noWeatherText, { color: colors.mutedForeground }]}>
            Impossible de charger les conditions. Verifiez votre connexion.
          </Text>
        </View>
      )}

      <View style={styles.logButtons}>
        <TouchableOpacity
          style={[styles.logBtn, { backgroundColor: colors.scoreHigh }]}
          onPress={() => router.push('/catch-modal')}
          activeOpacity={0.8}
        >
          <Feather name="plus" size={18} color="#fff" />
          <Text style={styles.logBtnText}>J'ai pris un poisson</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.logBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
          onPress={() => router.push('/no-catch-modal')}
          activeOpacity={0.8}
        >
          <Feather name="minus" size={18} color={colors.foreground} />
          <Text style={[styles.logBtnText, { color: colors.foreground }]}>Bredouille</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.disclaimer, { backgroundColor: colors.muted }]}>
        <Text style={[styles.disclaimerText, { color: colors.mutedForeground }]}>
          Les recommandations BitePilot sont indicatives. Verifiez toujours la reglementation locale avant de pecher.
        </Text>
      </View>
    </ScrollView>
  );
}

function Section({ title, children, colors }: { title: string; children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  location: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  date: { fontSize: 13, fontFamily: 'Inter_400Regular', marginTop: 2 },
  profileBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  scoreSection: { alignItems: 'center', marginBottom: 8, gap: 12 },
  scoreMeta: { alignItems: 'center', gap: 6 },
  confidenceBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  confidenceText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  seasonLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'center', paddingHorizontal: 20 },
  section: { marginTop: 20, gap: 10 },
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8 },
  windowsScroll: { marginHorizontal: -4 },
  tacticCard: { borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10 },
  tacticText: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 21 },
  logButtons: { flexDirection: 'row', gap: 10, marginTop: 24 },
  logBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 14,
  },
  logBtnText: { color: '#fff', fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  disclaimer: { borderRadius: 10, padding: 12, marginTop: 16 },
  disclaimerText: { fontSize: 11, fontFamily: 'Inter_400Regular', lineHeight: 16, textAlign: 'center' },
  noWeather: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  noWeatherText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20 },
});
