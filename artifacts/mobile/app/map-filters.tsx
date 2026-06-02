import * as Haptics from 'expo-haptics';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Pill, PrimaryButton, SectionLabel } from '@/components/PremiumUI';
import { ScreenShell, SegmentedControl } from '@/components/PremiumScaffold';
import { FISHING_MODES } from '@/constants/gear';
import { SPECIES_LIST } from '@/constants/species';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';

const DISTANCES = [10, 20, 30, 50] as const;
const WATER_TYPES = ['Lac', 'Riviere', 'Canal', 'Cote'];

export default function MapFiltersScreen() {
  const colors = useColors();
  const { profile, updateProfile } = useProfile();

  const toggleArray = async (key: 'targetSpecies' | 'fishingModes', id: string) => {
    const current = profile[key];
    const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
    await updateProfile({ [key]: next });
    void Haptics.selectionAsync();
  };

  return (
    <ScreenShell title="Filtres de carte" subtitle="Affinez les zones, especes et confiance minimum">
      <View style={styles.section}>
        <SectionLabel>Especes ciblees</SectionLabel>
        <View style={styles.pills}>
          {SPECIES_LIST.map((species) => (
            <Pill
              key={species.id}
              label={species.nameFr}
              selected={profile.targetSpecies.includes(species.id)}
              onPress={() => void toggleArray('targetSpecies', species.id)}
              tone="accent"
            />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <SectionLabel>Distance</SectionLabel>
        <SegmentedControl
          value={String(profile.maxTravelKm) as '10' | '20' | '30' | '50'}
          onChange={(value) => void updateProfile({ maxTravelKm: Number(value) })}
          options={DISTANCES.map((distance) => ({ value: String(distance) as '10' | '20' | '30' | '50', label: `${distance} km` }))}
        />
      </View>
      <View style={styles.section}>
        <SectionLabel>Mode de peche</SectionLabel>
        <View style={styles.pills}>
          {FISHING_MODES.map((mode) => (
            <Pill key={mode.id} label={mode.name} selected={profile.fishingModes.includes(mode.id)} onPress={() => void toggleArray('fishingModes', mode.id)} />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <SectionLabel>Type d'eau</SectionLabel>
        <View style={styles.pills}>
          {WATER_TYPES.map((type, index) => <Pill key={type} label={type} selected={index < 3} />)}
        </View>
      </View>
      <View style={[styles.confidence, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.confidenceLabel, { color: colors.mutedForeground }]}>Confiance minimale</Text>
        <Text style={[styles.confidenceValue, { color: colors.primary }]}>60%</Text>
      </View>
      <PrimaryButton label="Appliquer filtres" icon="filter" onPress={() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  confidence: { borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  confidenceLabel: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  confidenceValue: { fontFamily: 'Inter_900Black', fontSize: 20 },
});
