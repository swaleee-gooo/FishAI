import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassPanel, SectionLabel, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';

const ITEMS = [
  ['Reglementation locale', 'Protegez les tailles minimales et les periodes en vigueur dans votre zone.'],
  ['Taille minimale', 'Verifiez les tailles avant de conserver une prise.'],
  ['Quotas et limites', 'Respectez les limites journalieres et les zones interdites.'],
  ['Periodes de fermeture', 'Certains poissons ont des periodes de protection.'],
];

export default function RegulationsScreen() {
  const colors = useColors();
  const { profile } = useProfile();

  return (
    <ScreenShell title="Reglementation" subtitle={profile.locationName || 'Zone de peche'}>
      <StatusBanner icon="alert-triangle" tone="accent" body="BitePilot aide a verifier, mais la source officielle locale reste prioritaire." />
      <View style={styles.section}>
        <SectionLabel>Reglementation et securite</SectionLabel>
        {ITEMS.map(([title, body]) => (
          <GlassPanel key={title} style={styles.row}>
            <Feather name="info" size={18} color={colors.primary} />
            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
              <Text style={[styles.body, { color: colors.mutedForeground }]}>{body}</Text>
            </View>
          </GlassPanel>
        ))}
      </View>
      <StatusBanner icon="shield" tone="success" body="Securite avant tout: ne pechez pas dans une zone interdite, privee ou dangereuse." />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: 9 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  copy: { flex: 1, gap: 3 },
  title: { fontFamily: 'Inter_900Black', fontSize: 15 },
  body: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17 },
});
