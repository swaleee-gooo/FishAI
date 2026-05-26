import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TimeWindow, getScoreColor } from '@/services/scoring';
import { useColors } from '@/hooks/useColors';

interface Props {
  window: TimeWindow;
  isFirst?: boolean;
}

export function TimeWindowCard({ window, isFirst }: Props) {
  const colors = useColors();
  const scoreColor = getScoreColor(window.score);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: isFirst ? scoreColor : colors.border }]}>
      {isFirst && (
        <Text style={[styles.badge, { color: scoreColor }]}>Meilleur</Text>
      )}
      <Text style={[styles.time, { color: colors.foreground }]}>{window.label}</Text>
      <View style={[styles.scorePill, { backgroundColor: scoreColor + '22' }]}>
        <Text style={[styles.scoreText, { color: scoreColor }]}>{window.score}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 14,
    marginRight: 10,
    minWidth: 130,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  badge: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  time: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 6,
  },
  scorePill: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  scoreText: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
});
