import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { WeatherData, formatTemp, getWindDirectionLabel } from '@/services/weather';
import { useColors } from '@/hooks/useColors';

interface Props {
  weather: WeatherData;
}

function WeatherItem({ icon, label, value, colors }: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.item}>
      <Feather name={icon} size={16} color={colors.primary} />
      <Text style={[styles.itemValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.itemLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

export function WeatherCard({ weather }: Props) {
  const colors = useColors();
  const w = weather.current;

  const trendLabel = {
    stable: 'Stable',
    rising: 'En hausse',
    falling: 'En baisse',
    rapid_drop: 'Chute rapide',
  }[weather.pressureTrend];

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.row}>
        <WeatherItem icon="thermometer" label="Temp." value={formatTemp(w.temperature)} colors={colors} />
        <WeatherItem icon="wind" label={getWindDirectionLabel(w.windDirection)} value={`${Math.round(w.windSpeed)} km/h`} colors={colors} />
        <WeatherItem icon="cloud" label="Nuages" value={`${Math.round(w.cloudCover)}%`} colors={colors} />
        <WeatherItem icon="activity" label="Pression" value={trendLabel} colors={colors} />
        {w.precipitation > 0 && (
          <WeatherItem icon="droplet" label="Pluie" value={`${w.precipitation.toFixed(1)} mm`} colors={colors} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  item: {
    alignItems: 'center',
    gap: 3,
  },
  itemValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  itemLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
