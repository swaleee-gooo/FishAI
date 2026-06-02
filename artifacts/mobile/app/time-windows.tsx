import { Feather } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { GlassPanel, Pill, SectionLabel, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { SPECIES } from '@/constants/species';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { computeBiteScore, type ScoreResult } from '@/services/scoring';
import { fetchWeather } from '@/services/weather';

const LABELS = ['Aube', 'Matin', 'Midi', 'Apres-midi', 'Soir', 'Nuit'];

export default function TimeWindowsScreen() {
  const colors = useColors();
  const { profile } = useProfile();
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [loading, setLoading] = useState(true);
  const speciesId = profile.targetSpecies[0] ?? 'brochet';

  useEffect(() => {
    fetchWeather(profile.lat ?? 46.603354, profile.lng ?? 1.888334, profile.locationName || 'Position actuelle')
      .then((weather) => setScore(weather ? computeBiteScore(weather, speciesId as keyof typeof SPECIES, profile.lat !== null && profile.lng !== null, profile.catchCount > 3) : null))
      .finally(() => setLoading(false));
  }, [profile.catchCount, profile.lat, profile.lng, profile.locationName, speciesId]);

  return (
    <ScreenShell title="Fenetres horaires" subtitle="Dites quand aller au bord de l'eau">
      {loading ? (
        <GlassPanel style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Analyse des creneaux...</Text>
        </GlassPanel>
      ) : null}
      <View style={styles.section}>
        <SectionLabel>Aujourd'hui</SectionLabel>
        {LABELS.map((label, index) => {
          const best = score?.bestWindows[index % Math.max(1, score.bestWindows.length)];
          const scoreValue = Math.max(38, Math.min(94, (best?.score ?? 56) - index * 3));
          return (
            <GlassPanel key={label} style={styles.windowRow}>
              <Feather name={scoreValue > 70 ? 'check-circle' : 'clock'} size={17} color={scoreValue > 70 ? colors.primary : colors.accent} />
              <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
              <Text style={[styles.time, { color: colors.mutedForeground }]}>{best ? `${best.startHour}:00 - ${best.endHour}:00` : 'A definir'}</Text>
              <Pill label={scoreValue > 75 ? 'Excellente' : scoreValue > 62 ? 'Bonne' : 'Faible'} selected={scoreValue > 62} tone={scoreValue > 75 ? 'success' : 'accent'} />
            </GlassPanel>
          );
        })}
      </View>
      {!loading && !score ? <StatusBanner icon="cloud-off" tone="danger" body="Fenetres indisponibles sans meteo." /> : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 10 },
  loadingText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  section: { gap: 9 },
  windowRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  label: { width: 86, fontFamily: 'Inter_900Black', fontSize: 14 },
  time: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
