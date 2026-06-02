import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AppBackground, GlassPanel } from '@/components/PremiumUI';
import { useColors } from '@/hooks/useColors';

const STEPS = [
  'Analyse de vos reponses',
  'Calibrage du score de peche',
  'Selection de vos especes',
  'Reperage des spots autour de vous',
  'Creation du dashboard',
];

export default function GeneratingScreen() {
  const colors = useColors();
  const router = useRouter();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step < STEPS.length) {
      const timer = setTimeout(() => setStep((value) => value + 1), 520);
      return () => clearTimeout(timer);
    }
    const doneTimer = setTimeout(() => router.replace('/profile-ready' as never), 420);
    return () => clearTimeout(doneTimer);
  }, [router, step]);

  return (
    <AppBackground style={styles.root}>
      <View style={[styles.orbit, { borderColor: colors.primary + '44' }]}>
        <GlassPanel style={styles.sparkPanel}>
          <Feather name="zap" size={44} color={colors.primary} />
        </GlassPanel>
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>Preparation du profil...</Text>
      <View style={styles.steps}>
        {STEPS.map((label, index) => {
          const done = index < step;
          const active = index === step;
          return (
            <View key={label} style={[styles.stepRow, { opacity: index <= step ? 1 : 0.38 }]}>
              <View style={[styles.stepDot, { borderColor: active ? colors.primary : colors.border, backgroundColor: done ? colors.primary : 'transparent' }]}>
                {done ? <Feather name="check" size={13} color={colors.primaryForeground} /> : active ? <ActivityIndicator color={colors.primary} size="small" /> : null}
              </View>
              <Text style={[styles.stepText, { color: index <= step ? colors.foreground : colors.mutedForeground }]}>{label}</Text>
            </View>
          );
        })}
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 34, gap: 28 },
  orbit: { width: 138, height: 138, borderRadius: 69, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  sparkPanel: { width: 92, height: 92, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_900Black', fontSize: 23, textAlign: 'center' },
  steps: { alignSelf: 'stretch', gap: 14 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
});
