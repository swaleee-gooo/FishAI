import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { getScoreColor, getScoreLabel } from '@/services/scoring';
import { useColors } from '@/hooks/useColors';

interface Props {
  score: number;
  size?: number;
  species?: string;
  confidence?: string;
}

export function ScoreRing({ score, size = 160, species, confidence }: Props) {
  const colors = useColors();
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const scoreColor = getScoreColor(score);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.scoreRing}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={scoreColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${progress} ${circumference - progress}`}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.inner}>
        <Text style={[styles.score, { color: scoreColor }]}>{score}</Text>
        <Text style={[styles.outOf, { color: colors.mutedForeground }]}>/100</Text>
        <Text style={[styles.label, { color: scoreColor }]}>{getScoreLabel(score)}</Text>
      </View>
      {species && (
        <Text style={[styles.species, { color: colors.mutedForeground }]}>{species}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    alignItems: 'center',
  },
  score: {
    fontSize: 48,
    fontFamily: 'Inter_700Bold',
    lineHeight: 54,
  },
  outOf: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 2,
  },
  species: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    position: 'absolute',
    bottom: 8,
  },
});
