import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassPanel, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { fetchRemoteProStatus } from '@/services/userDataSync';

const FEATURES = [
  'Plans illimites',
  'Coach IA illimite',
  'Notifications favorables',
  'Analyse post-sortie',
  'Carte avancee verrouillee',
];

export default function PaywallScreen() {
  const colors = useColors();
  const { profile, updateProfile } = useProfile();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');

  const restore = async () => {
    setChecking(true);
    setMessage('');
    const result = await fetchRemoteProStatus(profile).catch(() => ({ isPro: false, source: 'error' }));
    await updateProfile({ isPro: result.isPro });
    setChecking(false);
    setMessage(result.isPro
      ? `Abonnement Pro restaure (${result.source}).`
      : 'Aucun abonnement Pro actif trouve pour ce compte.');
    void Haptics.notificationAsync(result.isPro ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  };

  return (
    <ScreenShell title="BitePilot Pro" subtitle="Debloquez tout le potentiel de votre peche">
      <GlassPanel style={styles.hero}>
        <View style={styles.lock}>
          <Feather name="lock" size={34} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>Analyse avancee verrouillee</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Debloquez la carte premium, les previsions detaillees, le coach complet et les plans illimites.
        </Text>
      </GlassPanel>

      <GlassPanel style={styles.features}>
        {FEATURES.map((feature) => (
          <View key={feature} style={styles.featureRow}>
            <Feather name="check-circle" size={16} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.foreground }]}>{feature}</Text>
          </View>
        ))}
      </GlassPanel>

      <View style={styles.pricing}>
        <GlassPanel style={[styles.priceCard, !profile.isPro && { borderColor: colors.primary }]}>
          <Text style={[styles.price, { color: colors.foreground }]}>7,99 EUR</Text>
          <Text style={[styles.priceMeta, { color: colors.mutedForeground }]}>/mois</Text>
        </GlassPanel>
        <GlassPanel style={styles.priceCard}>
          <Text style={[styles.price, { color: colors.foreground }]}>49 EUR</Text>
          <Text style={[styles.priceMeta, { color: colors.mutedForeground }]}>/an</Text>
        </GlassPanel>
      </View>

      {message ? <Text style={[styles.message, { color: colors.mutedForeground }]}>{message}</Text> : null}

      <PrimaryButton
        label={checking ? 'Verification...' : profile.isPro ? 'Pro actif' : 'Restaurer mes achats'}
        tone="accent"
        icon="refresh-cw"
        onPress={() => void restore()}
        disabled={checking}
      />
      <SecondaryButton label="Achat Pro bientot disponible" />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 12 },
  lock: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,179,90,0.14)' },
  title: { fontFamily: 'Inter_900Black', fontSize: 22, textAlign: 'center' },
  subtitle: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  features: { gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  featureText: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 13 },
  pricing: { flexDirection: 'row', gap: 10 },
  priceCard: { flex: 1, alignItems: 'center' },
  price: { fontFamily: 'Inter_900Black', fontSize: 21 },
  priceMeta: { fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 2 },
  message: { fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
