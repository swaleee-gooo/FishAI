import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppBackground, GlassPanel, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';

export default function ProfileReadyScreen() {
  const colors = useColors();
  const router = useRouter();
  const { updateProfile } = useProfile();

  const enterApp = async () => {
    await updateProfile({ onboardingCompleted: true });
    router.replace('/(tabs)' as never);
  };

  return (
    <AppBackground style={styles.root}>
      <View style={[styles.checkPanel, { backgroundColor: colors.primary }]}>
        <Feather name="check" size={58} color={colors.primaryForeground} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>Profil pret !</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        BitePilot est calibre pour vos spots, vos especes et vos conditions locales.
      </Text>
      <View style={styles.previewList}>
        <Preview icon="activity" label="Brochet, sandre, perche" />
        <Preview icon="map" label="Carte mondiale activee" />
        <Preview icon="clock" label="Meilleurs creneaux calcules" />
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="Entrer dans BitePilot" icon="arrow-right" onPress={() => void enterApp()} />
        <SecondaryButton label="Voir Pro" icon="zap" onPress={() => router.push('/paywall')} />
      </View>
    </AppBackground>
  );
}

function Preview({ icon, label }: { icon: React.ComponentProps<typeof Feather>['name']; label: string }) {
  const colors = useColors();
  return (
    <GlassPanel style={styles.preview}>
      <Feather name={icon} size={20} color={colors.primary} />
      <Text style={[styles.previewText, { color: colors.foreground }]}>{label}</Text>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 17 },
  checkPanel: { width: 118, height: 118, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_900Black', fontSize: 31, textAlign: 'center' },
  subtitle: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 310 },
  previewList: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  previewText: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 10 },
});
