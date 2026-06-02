import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { GlassPanel, PrimaryButton } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useColors } from '@/hooks/useColors';

export default function TermsScreen() {
  const colors = useColors();

  return (
    <ScreenShell title="Conditions" subtitle="Derniere mise a jour: 28/05/2026">
      <GlassPanel style={styles.card}>
        <Text style={[styles.heading, { color: colors.foreground }]}>Bienvenue sur BitePilot AI.</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          En utilisant cette application, vous acceptez les presentes conditions. Les scores, previsions et conseils sont indicatifs et ne remplacent jamais la reglementation locale.
        </Text>
        <Text style={[styles.heading, { color: colors.foreground }]}>Utilisation de l'application</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          Vous restez responsable de votre securite, de vos autorisations d'acces et du respect des tailles, quotas, saisons et zones interdites.
        </Text>
        <Text style={[styles.heading, { color: colors.foreground }]}>Donnees et confidentialite</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          Vos spots prives sont conserves localement par defaut. Les donnees partagees peuvent etre generalisees afin de proteger les lieux sensibles.
        </Text>
      </GlassPanel>
      <PrimaryButton label="J'accepte" icon="check-circle" onPress={() => {}} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  heading: { fontFamily: 'Inter_900Black', fontSize: 16 },
  body: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 20 },
});
