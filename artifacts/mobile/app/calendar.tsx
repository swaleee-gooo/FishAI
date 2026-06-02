import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { GlassPanel, PrimaryButton, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { fetchWeather, formatTemp, type WeatherData } from '@/services/weather';

function dayScore(maxTemp: number, windLike: number, index: number) {
  const tempFit = Math.max(0, 24 - Math.abs(maxTemp - 18) * 2);
  const windFit = Math.max(0, 28 - windLike * 1.2);
  return Math.max(38, Math.min(94, Math.round(42 + tempFit + windFit - index * 1.4)));
}

export default function CalendarScreen() {
  const colors = useColors();
  const router = useRouter();
  const { profile } = useProfile();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWeather(profile.lat ?? 46.603354, profile.lng ?? 1.888334, profile.locationName || 'Position actuelle')
      .then(setWeather)
      .finally(() => setLoading(false));
  }, [profile.lat, profile.lng, profile.locationName]);

  const days = useMemo(() => {
    if (!weather) return [];
    return weather.daily.slice(0, 7).map((day, index) => ({
      ...day,
      score: dayScore(day.maxTemp, weather.current.windSpeed + index, index),
      locked: !profile.isPro && index >= 3,
    }));
  }, [profile.isPro, weather]);

  return (
    <ScreenShell title="Calendrier peche" subtitle={profile.locationName || 'Votre zone'}>
      {loading ? (
        <GlassPanel style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Chargement des previsions...</Text>
        </GlassPanel>
      ) : null}

      {!loading && !weather ? (
        <StatusBanner icon="cloud-off" tone="danger" body="Previsions indisponibles. Verifiez votre connexion." />
      ) : null}

      {days.map((day, index) => {
        const scoreColor = day.score >= 75 ? colors.success : day.score >= 55 ? colors.accent : colors.destructive;
        return (
          <TouchableOpacity
            key={day.date}
            activeOpacity={0.84}
            onPress={() => day.locked ? router.push('/paywall') : router.push('/weather-detail')}
          >
            <GlassPanel style={styles.dayRow}>
              <View style={styles.dayNameWrap}>
                <Text style={[styles.dayName, { color: colors.foreground }]}>
                  {index === 0 ? 'Aujourd hui' : new Date(day.date).toLocaleDateString('fr-FR', { weekday: 'short' })}
                </Text>
                <Text style={[styles.dayDate, { color: colors.mutedForeground }]}>
                  {new Date(day.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                </Text>
              </View>
              <View style={[styles.scoreBadge, { borderColor: scoreColor }]}>
                <Text style={[styles.score, { color: scoreColor }]}>{day.score}</Text>
              </View>
              <View style={styles.dayCopy}>
                <Text style={[styles.temp, { color: colors.foreground }]}>{formatTemp(day.maxTemp)} / {formatTemp(day.minTemp)}</Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>Lever {day.sunrise.slice(11, 16)} | Coucher {day.sunset.slice(11, 16)}</Text>
              </View>
              {day.locked ? <Feather name="lock" size={17} color={colors.mutedForeground} /> : <Feather name="chevron-right" size={18} color={colors.mutedForeground} />}
            </GlassPanel>
          </TouchableOpacity>
        );
      })}

      <PrimaryButton label="Generer un plan" icon="calendar" onPress={() => router.push('/planning' as never)} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: 10 },
  loadingText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  dayRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  dayNameWrap: { width: 76 },
  dayName: { fontFamily: 'Inter_900Black', fontSize: 14, textTransform: 'capitalize' },
  dayDate: { fontFamily: 'Inter_700Bold', fontSize: 11, marginTop: 3 },
  scoreBadge: { width: 48, height: 48, borderRadius: 24, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: 'Inter_900Black', fontSize: 17 },
  dayCopy: { flex: 1, gap: 3 },
  temp: { fontFamily: 'Inter_900Black', fontSize: 15 },
  meta: { fontFamily: 'Inter_600SemiBold', fontSize: 11, lineHeight: 15 },
});
