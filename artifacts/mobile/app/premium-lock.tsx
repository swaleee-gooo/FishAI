import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassPanel, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useColors } from '@/hooks/useColors';

export default function PremiumLockScreen() {
  const colors = useColors();
  const router = useRouter();

  return (
    <ScreenShell title="Fonction Pro" subtitle="Cette analyse fait partie de BitePilot Pro">
      <GlassPanel style={styles.card}>
        <View style={styles.icon}>
          <Feather name="lock" size={44} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>Analyse avancee verrouillee</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          Passez Pro pour acceder aux tendances, aux previsions detaillees et aux zones premium.
        </Text>
        <PrimaryButton label="Debloquer Pro" icon="zap" onPress={() => router.push('/paywall')} />
        <SecondaryButton label="Retour" onPress={() => router.back()} />
      </GlassPanel>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'stretch', gap: 14 },
  icon: { alignSelf: 'center', width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(40,230,210,0.12)' },
  title: { fontFamily: 'Inter_900Black', fontSize: 22, textAlign: 'center' },
  body: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
