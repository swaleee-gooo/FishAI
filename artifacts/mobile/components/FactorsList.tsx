import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';

interface Props {
  positive: string[];
  negative: string[];
  missing?: string[];
}

function FactorChip({ text, type, colors }: {
  text: string;
  type: 'positive' | 'negative' | 'missing';
  colors: ReturnType<typeof useColors>;
}) {
  const color = type === 'positive' ? colors.scoreHigh : type === 'negative' ? colors.scoreLow : colors.mutedForeground;
  const icon = type === 'positive' ? 'trending-up' : type === 'negative' ? 'trending-down' : 'alert-circle';
  return (
    <View style={[styles.chip, { backgroundColor: color + '18', borderColor: color + '44' }]}>
      <Feather name={icon} size={12} color={color} />
      <Text style={[styles.chipText, { color }]}>{text}</Text>
    </View>
  );
}

export function FactorsList({ positive, negative, missing = [] }: Props) {
  const colors = useColors();
  return (
    <View style={styles.container}>
      {positive.map((f, i) => (
        <FactorChip key={`p${i}`} text={f} type="positive" colors={colors} />
      ))}
      {negative.map((f, i) => (
        <FactorChip key={`n${i}`} text={f} type="negative" colors={colors} />
      ))}
      {missing.map((f, i) => (
        <FactorChip key={`m${i}`} text={f} type="missing" colors={colors} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    flexShrink: 1,
  },
});
