import { Feather } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { GlassPanel, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { fetchWeather, formatTemp, type WeatherData } from '@/services/weather';

export default function WeekForecastScreen() {
  const colors = useColors();
  const { profile } = useProfile();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWeather(profile.lat ?? 46.603354, profile.lng ?? 1.888334, profile.locationName || 'Position actuelle').then(setWeather).finally(() => setLoading(false));
  }, [profile.lat, profile.lng, profile.locationName]);

  return (
    <ScreenShell title="Previsions semaine" subtitle={profile.locationName || 'Votre zone'}>
      {loading ? (
        <GlassPanel style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Chargement...</Text>
        </GlassPanel>
      ) : null}
      {weather ? weather.daily.map((day, index) => (
        <GlassPanel key={day.date} style={styles.row}>
          <Text style={[styles.day, { color: colors.foreground }]}>{index === 0 ? 'Aujourd hui' : new Date(day.date).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit' })}</Text>
          <Feather name={index === 0 ? 'sun' : 'cloud'} size={18} color={index === 0 ? colors.primary : colors.accent} />
          <Text style={[styles.temp, { color: colors.foreground }]}>{formatTemp(day.maxTemp)} / {formatTemp(day.minTemp)}</Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>Lever {day.sunrise.slice(11, 16)}</Text>
        </GlassPanel>
      )) : null}
      {!loading && !weather ? <StatusBanner icon="cloud-off" tone="danger" body="Previsions indisponibles." /> : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 10 },
  loadingText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 13 },
  day: { width: 92, fontFamily: 'Inter_900Black', fontSize: 14, textTransform: 'capitalize' },
  temp: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  meta: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
});
