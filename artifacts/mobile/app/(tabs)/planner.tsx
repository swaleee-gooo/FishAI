import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { SPECIES_LIST } from '@/constants/species';
import { FISHING_MODES } from '@/constants/gear';
import { fetchWeather, getCurrentSeason } from '@/services/weather';
import { computeBiteScore } from '@/services/scoring';
import { TripPlanCard, TripPlan } from '@/components/TripPlanCard';

const DURATIONS = [
  { id: '1', label: '1h' },
  { id: '2', label: '2h' },
  { id: '3', label: '3h' },
  { id: '4', label: '4h' },
  { id: '8', label: 'Journee' },
];

function Chip({ label, selected, onPress, colors }: {
  label: string; selected: boolean; onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.8}
      style={[styles.chip, { backgroundColor: selected ? colors.primary + '22' : colors.card, borderColor: selected ? colors.primary : colors.border }]}
    >
      {selected && <Feather name="check" size={12} color={colors.primary} />}
      <Text style={[styles.chipText, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? 'localhost'}/api`;

export default function PlannerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();

  const [species, setSpecies] = useState<string[]>(profile.targetSpecies.slice(0, 2));
  const [mode, setMode] = useState(profile.fishingModes[0] ?? 'bord');
  const [duration, setDuration] = useState('3');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [plans, setPlans] = useState<TripPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleSpecies = (id: string) => {
    setSpecies((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleGenerate = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    setError('');
    setPlans([]);
    try {
      const lat = profile.lat ?? 48.8566;
      const lng = profile.lng ?? 2.3522;
      const weather = await fetchWeather(lat, lng, profile.locationName);
      const biteScore = weather
        ? computeBiteScore(weather, (species[0] ?? 'brochet') as any, !!profile.lat, profile.catchCount > 3)
        : null;

      const res = await fetch(`${API_BASE}/coach/trip-plan`, {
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

      if (!res.ok) throw new Error('Erreur serveur');
      const data = await res.json() as { plans: TripPlan[] };
      setPlans(data.plans ?? []);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setError('Impossible de generer le plan. Verifiez votre connexion.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : 0;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 8, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>Planifier une sortie</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        L'IA genere 3 plans adaptes a vos conditions et votre profil.
      </Text>

      <FormSection title="Date" colors={colors}>
        <TextInput
          style={[styles.dateInput, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
          value={dateStr}
          onChangeText={setDateStr}
          placeholder="AAAA-MM-JJ"
          placeholderTextColor={colors.mutedForeground}
        />
      </FormSection>

      <FormSection title="Duree" colors={colors}>
        <View style={styles.chips}>
          {DURATIONS.map((d) => (
            <Chip key={d.id} label={d.label} selected={duration === d.id} onPress={() => setDuration(d.id)} colors={colors} />
          ))}
        </View>
      </FormSection>

      <FormSection title="Especes cibles" colors={colors}>
        <View style={styles.chips}>
          {SPECIES_LIST.map((s) => (
            <Chip key={s.id} label={s.nameFr} selected={species.includes(s.id)} onPress={() => toggleSpecies(s.id)} colors={colors} />
          ))}
        </View>
      </FormSection>

      <FormSection title="Mode de peche" colors={colors}>
        <View style={styles.chips}>
          {FISHING_MODES.map((m) => (
            <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} colors={colors} />
          ))}
        </View>
      </FormSection>

      <TouchableOpacity
        style={[styles.generateBtn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
        onPress={handleGenerate}
        disabled={loading || species.length === 0}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <>
            <Feather name="zap" size={18} color={colors.primaryForeground} />
            <Text style={[styles.generateBtnText, { color: colors.primaryForeground }]}>Generer mes plans</Text>
          </>
        )}
      </TouchableOpacity>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.destructive + '18' }]}>
          <Feather name="alert-circle" size={14} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}

      {plans.length > 0 && (
        <View style={styles.plansSection}>
          <Text style={[styles.plansSectionTitle, { color: colors.mutedForeground }]}>VOS 3 PLANS</Text>
          {plans.map((plan) => (
            <TripPlanCard key={plan.rank} plan={plan} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function FormSection({ title, children, colors }: { title: string; children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.formSection}>
      <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16 },
  title: { fontSize: 26, fontFamily: 'Inter_700Bold', marginBottom: 6 },
  subtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 20, marginBottom: 24 },
  formSection: { marginBottom: 20 },
  formLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  dateInput: { borderRadius: 12, borderWidth: 1.5, padding: 12, fontSize: 15, fontFamily: 'Inter_400Regular' },
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 16, marginBottom: 16 },
  generateBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 12, marginBottom: 12 },
  errorText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1 },
  plansSection: { gap: 4 },
  plansSectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, marginBottom: 8 },
});
