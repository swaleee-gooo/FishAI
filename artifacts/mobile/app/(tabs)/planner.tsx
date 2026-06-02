import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBackground, GlassPanel, Pill, PrimaryButton, SectionLabel, StatusBanner } from '@/components/PremiumUI';
import { TripPlan, TripPlanCard } from '@/components/TripPlanCard';
import { FISHING_MODES } from '@/constants/gear';
import { SPECIES_LIST } from '@/constants/species';
import { useProfile } from '@/context/ProfileContext';
import { apiBaseUrl } from '@/services/apiBaseUrl';
import { useColors } from '@/hooks/useColors';
import { computeBiteScore } from '@/services/scoring';
import { saveTripPlan } from '@/services/savedTripPlans';
import { fetchWeather, getCurrentSeason } from '@/services/weather';

const DURATIONS = [
  { id: '1', label: '1h' },
  { id: '2', label: '2h' },
  { id: '3', label: '3h' },
  { id: '4', label: '4h' },
  { id: '8', label: 'Journee' },
];

const PLANNER_FALLBACK_CENTER = { lat: 46.603354, lng: 1.888334 };

function plannerErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message === 'missing_species') return 'Choisissez au moins une espece ciblee pour generer un plan.';
  if (message === 'missing_api_base_url') {
    return 'API mobile non configuree. Definissez EXPO_PUBLIC_API_BASE_URL pour generer un plan.';
  }
  if (message === 'empty_plans') {
    return "Le Planner n'a renvoye aucun plan. Ajustez les especes ou reessayez.";
  }
  if (message.includes('OPENAI_API_KEY')) {
    return 'Planner IA indisponible: OPENAI_API_KEY manque cote API.';
  }
  if (message) return message;
  return 'Impossible de generer le plan. Verifiez votre connexion puis reessayez.';
}

export default function PlannerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useProfile();

  const [species, setSpecies] = useState<string[]>(profile.targetSpecies.slice(0, 3));
  const [mode, setMode] = useState(profile.fishingModes[0] ?? 'bord');
  const [duration, setDuration] = useState('3');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [plans, setPlans] = useState<TripPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingPlanKey, setSavingPlanKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  const toggleSpecies = (id: string) => {
    setError('');
    setSpecies((values) => values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  };

  const handleGenerate = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (species.length === 0) {
      setPlans([]);
      setError(plannerErrorMessage(new Error('missing_species')));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setLoading(true);
    setError('');
    setPlans([]);
    try {
      const hasPreciseLocation = profile.lat !== null && profile.lng !== null;
      const lat = profile.lat ?? PLANNER_FALLBACK_CENTER.lat;
      const lng = profile.lng ?? PLANNER_FALLBACK_CENTER.lng;
      const weather = await fetchWeather(lat, lng, profile.locationName || 'Position actuelle');
      const biteScore = weather
        ? computeBiteScore(weather, (species[0] ?? 'brochet') as any, hasPreciseLocation, profile.catchCount > 3)
        : null;

      const baseUrl = apiBaseUrl();
      if (!baseUrl) throw new Error('missing_api_base_url');

      const res = await fetch(`${baseUrl}/coach/trip-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            level: profile.level,
            targetSpecies: species,
            gear: profile.gear,
            locationName: profile.locationName,
            fishingModes: [mode],
          },
          weatherContext: weather
            ? {
                temperature: weather.current.temperature,
                windSpeed: weather.current.windSpeed,
                cloudCover: weather.current.cloudCover,
                pressure: weather.current.pressure,
                pressureTrend: weather.pressureTrend,
                season: getCurrentSeason(),
              }
            : null,
          tripRequest: {
            date: dateStr,
            durationHours: parseInt(duration, 10),
            species,
            mode,
          },
          biteScore: biteScore?.score ?? null,
        }),
      });

      const data = await res.json().catch(() => ({})) as { plans?: TripPlan[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'server');
      if (!Array.isArray(data.plans) || data.plans.length === 0) throw new Error('empty_plans');
      setPlans(data.plans);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (generateError) {
      setError(plannerErrorMessage(generateError));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async (plan: TripPlan) => {
    const key = `${plan.rank}-${plan.title}`;
    setSavingPlanKey(key);
    try {
      await saveTripPlan(profile, plan, {
        planDate: dateStr,
        durationHours: parseInt(duration, 10) || null,
        mode,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push('/plan-saved');
    } catch {
      setError('Impossible de sauvegarder ce plan. Reessayez dans quelques secondes.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSavingPlanKey(null);
    }
  };

  return (
    <AppBackground>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: topPad + 12, paddingBottom: bottomPad + 104 }]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>Planifier</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Generez 3 sorties adaptees a vos poissons, votre mode et les conditions.
          </Text>
        </View>

        <GlassPanel style={styles.form}>
          <FormBlock title="Date">
            <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border }]}>
              <Feather name="calendar" size={17} color={colors.primary} />
              <TextInput
                value={dateStr}
                onChangeText={setDateStr}
                placeholder="AAAA-MM-JJ"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.input, { color: colors.foreground }]}
              />
            </View>
          </FormBlock>

          <FormBlock title="Duree">
            <View style={styles.pills}>
              {DURATIONS.map((item) => (
                <Pill key={item.id} label={item.label} selected={duration === item.id} onPress={() => setDuration(item.id)} />
              ))}
            </View>
          </FormBlock>

          <FormBlock title="Especes ciblees">
            <View style={styles.pills}>
              {SPECIES_LIST.map((item) => (
                <Pill
                  key={item.id}
                  label={item.nameFr}
                  selected={species.includes(item.id)}
                  onPress={() => toggleSpecies(item.id)}
                  tone="accent"
                />
              ))}
            </View>
          </FormBlock>

          <FormBlock title="Mode de peche">
            <View style={styles.pills}>
              {FISHING_MODES.map((item) => (
                <Pill key={item.id} label={item.name} selected={mode === item.id} onPress={() => setMode(item.id)} />
              ))}
            </View>
          </FormBlock>

          <PrimaryButton
            label={loading ? 'Generation en cours...' : 'Generer mes plans'}
            icon="zap"
            onPress={handleGenerate}
            loading={loading}
            disabled={loading}
          />
        </GlassPanel>

        {error ? <StatusBanner icon="alert-circle" tone="danger" body={error} /> : null}

        {loading ? (
          <GlassPanel style={styles.loadingPanel}>
            <Text style={[styles.loadingTitle, { color: colors.foreground }]}>Generation de 3 plans adaptes...</Text>
            <View style={styles.skeletonList}>
              {[0, 1, 2].map((item) => (
                <View key={item} style={[styles.skeleton, { backgroundColor: colors.secondary }]} />
              ))}
            </View>
          </GlassPanel>
        ) : null}

        {plans.length > 0 ? (
          <View style={styles.plans}>
            <SectionLabel>Mes plans</SectionLabel>
            {plans.map((plan) => (
              <TripPlanCard
                key={`${plan.rank}-${plan.title}`}
                plan={plan}
                saveLabel={savingPlanKey === `${plan.rank}-${plan.title}` ? 'Sauvegarde...' : 'Sauvegarder ce plan'}
                onSave={() => void handleSavePlan(plan)}
              />
            ))}
          </View>
        ) : null}

        {!loading && plans.length === 0 && !error ? (
          <TouchableOpacity activeOpacity={0.84} style={[styles.hintCard, { backgroundColor: colors.secondary, borderColor: colors.border }]} onPress={handleGenerate}>
            <Feather name="compass" size={18} color={colors.primary} />
            <Text style={[styles.hintText, { color: colors.foreground }]}>Lancez une generation pour obtenir vos meilleurs creneaux et zones.</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </AppBackground>
  );
}

function FormBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.formBlock}>
      <SectionLabel muted>{title}</SectionLabel>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 16 },
  header: { gap: 5 },
  title: { fontFamily: 'Inter_900Black', fontSize: 28 },
  subtitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13, lineHeight: 19 },
  form: { gap: 18 },
  formBlock: { gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputWrap: { minHeight: 52, borderWidth: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12 },
  input: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 14, paddingVertical: 10 },
  loadingPanel: { gap: 12 },
  loadingTitle: { fontFamily: 'Inter_800ExtraBold', fontSize: 15 },
  skeletonList: { gap: 10 },
  skeleton: { height: 54, borderRadius: 14 },
  plans: { gap: 10 },
  hintCard: { borderWidth: 1, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  hintText: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 18 },
});
