import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBackground, BrandMark, GlassPanel, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { useCollection } from '@/context/CollectionContext';
import { useColors } from '@/hooks/useColors';

export default function ScannerTabScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { capturedCount, rarestEntry } = useCollection();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  const openScan = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/fish-scan');
  };

  return (
    <AppBackground>
      <View style={[styles.content, { paddingTop: topPad + 22, paddingBottom: bottomPad + 96 }]}>
        <View style={styles.hero}>
          <BrandMark size={86} />
          <Text style={[styles.title, { color: colors.foreground }]}>Scanner une prise</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Identification IA, rarete, collection et journal depuis un vrai scan integre.
          </Text>
        </View>

        <GlassPanel style={styles.scanPanel}>
          <View style={styles.viewfinder}>
            <View style={[styles.corner, styles.cornerTopLeft]} />
            <View style={[styles.corner, styles.cornerTopRight]} />
            <Feather name="camera" size={54} color={colors.primary} />
            <View style={[styles.corner, styles.cornerBottomLeft]} />
            <View style={[styles.corner, styles.cornerBottomRight]} />
          </View>
          <PrimaryButton label="Ouvrir le scan integre" icon="camera" onPress={openScan} />
          <SecondaryButton label="Ajouter une capture manuelle" icon="edit-3" onPress={() => router.push('/catch-modal')} />
          <SecondaryButton label="Catalogue especes" icon="book-open" onPress={() => router.push('/species-catalog')} />
        </GlassPanel>

        <View style={styles.statsRow}>
          <GlassPanel style={styles.statBox}>
            <Text style={[styles.statValue, { color: colors.primary }]}>{capturedCount}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>especes</Text>
          </GlassPanel>
          <GlassPanel style={styles.statBox}>
            <Text numberOfLines={1} style={[styles.statValueSmall, { color: colors.accent }]}>
              {rarestEntry?.rarityTier ?? 'Aucune'}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>plus rare</Text>
          </GlassPanel>
        </View>
      </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 20, gap: 18 },
  hero: { alignItems: 'center', gap: 11, marginTop: 6 },
  title: { fontFamily: 'Inter_900Black', fontSize: 28, textAlign: 'center' },
  subtitle: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 310 },
  scanPanel: { gap: 16 },
  viewfinder: {
    height: 250,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(4, 11, 18, 0.46)',
    overflow: 'hidden',
  },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: '#28E6D2' },
  cornerTopLeft: { left: 18, top: 18, borderLeftWidth: 3, borderTopWidth: 3, borderTopLeftRadius: 12 },
  cornerTopRight: { right: 18, top: 18, borderRightWidth: 3, borderTopWidth: 3, borderTopRightRadius: 12 },
  cornerBottomLeft: { left: 18, bottom: 18, borderLeftWidth: 3, borderBottomWidth: 3, borderBottomLeftRadius: 12 },
  cornerBottomRight: { right: 18, bottom: 18, borderRightWidth: 3, borderBottomWidth: 3, borderBottomRightRadius: 12 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statBox: { flex: 1, minHeight: 96, justifyContent: 'center' },
  statValue: { fontFamily: 'Inter_900Black', fontSize: 34 },
  statValueSmall: { fontFamily: 'Inter_900Black', fontSize: 24 },
  statLabel: { fontFamily: 'Inter_700Bold', fontSize: 12, marginTop: 2 },
});
