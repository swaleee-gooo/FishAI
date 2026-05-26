import React, { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCollection } from '@/context/CollectionContext';
import { useProfile } from '@/context/ProfileContext';
import { useJournal } from '@/context/JournalContext';
import { useColors } from '@/hooks/useColors';
import { SPECIES_LIST } from '@/constants/species';
import { GEAR_ITEMS, FISHING_MODES, EXPERIENCE_LEVELS } from '@/constants/gear';
import { geocodeCity } from '@/services/weather';

function Chip({ label, selected, onPress, colors }: {
  label: string; selected: boolean; onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.8}
      style={[styles.chip, { backgroundColor: selected ? colors.primary + '22' : colors.card, borderColor: selected ? colors.primary : colors.border }]}
    >
      {selected && <Feather name="check" size={12} color={colors.primary} />}
      <Text style={[styles.chipText, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Section({ title, children, colors }: { title: string; children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, updateProfile, resetProfile } = useProfile();
  const { catches, noCatches } = useJournal();
  const { capturedCount, rarestEntry } = useCollection();

  const [cityInput, setCityInput] = useState(profile.locationName);
  const [geoLoading, setGeoLoading] = useState(false);

  const toggle = (arr: string[], setter: (v: string[]) => void, id: string) => {
    setter(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  };

  const handleSaveCity = async () => {
    if (!cityInput.trim()) return;
    setGeoLoading(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const geo = await geocodeCity(cityInput.trim());
    if (geo) {
      await updateProfile({
        locationName: `${geo.name}${geo.region ? ', ' + geo.region : ''}`,
        lat: geo.lat,
        lng: geo.lng,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setGeoLoading(false);
  };

  const handleReset = () => {
    Alert.alert(
      'Reinitialiser le profil',
      'Cette action supprimera toutes vos preferences. Etes-vous sur ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Reinitialiser',
          style: 'destructive',
          onPress: () => { void resetProfile(); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); },
        },
      ]
    );
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : 0;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 8, paddingBottom: bottomPad + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>Mon Profil</Text>

      <View style={[styles.statsRow]}>
        <StatCard label="Captures" value={catches.length} icon="check-circle" colors={colors} />
        <StatCard label="Bredouilles" value={noCatches.length} icon="x-circle" colors={colors} />
        <StatCard label="Total sorties" value={catches.length + noCatches.length} icon="calendar" colors={colors} />
        <StatCard label="Collection" value={capturedCount} icon="award" colors={colors} />
      </View>

      <Section title="Collection" colors={colors}>
        <View style={[styles.settingRow, { backgroundColor: colors.card }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: colors.foreground }]}>Espece la plus rare</Text>
            <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
              {rarestEntry ? `${rarestEntry.displayName} | ${rarestEntry.rarityTier}` : 'Aucune espece debloquee'}
            </Text>
          </View>
          <Feather name="award" size={20} color={colors.primary} />
        </View>
      </Section>

      <Section title="Zone de peche" colors={colors}>
        <View style={styles.cityRow}>
          <TextInput
            style={[styles.cityInput, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border, flex: 1 }]}
            value={cityInput}
            onChangeText={setCityInput}
            placeholder="Ville ou departement"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
            onSubmitEditing={handleSaveCity}
          />
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: geoLoading ? 0.6 : 1 }]}
            onPress={handleSaveCity}
            disabled={geoLoading}
            activeOpacity={0.8}
          >
            <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
              {geoLoading ? '...' : 'OK'}
            </Text>
          </TouchableOpacity>
        </View>
      </Section>

      <Section title="Niveau" colors={colors}>
        <View style={styles.chips}>
          {EXPERIENCE_LEVELS.map((l) => (
            <Chip
              key={l.id}
              label={l.name}
              selected={profile.level === l.id}
              onPress={() => updateProfile({ level: l.id as any })}
              colors={colors}
            />
          ))}
        </View>
      </Section>

      <Section title="Especes ciblees" colors={colors}>
        <View style={styles.chips}>
          {SPECIES_LIST.map((s) => (
            <Chip
              key={s.id}
              label={s.nameFr}
              selected={profile.targetSpecies.includes(s.id)}
              onPress={() => {
                const next = profile.targetSpecies.includes(s.id)
                  ? profile.targetSpecies.filter((x) => x !== s.id)
                  : [...profile.targetSpecies, s.id];
                void updateProfile({ targetSpecies: next });
              }}
              colors={colors}
            />
          ))}
        </View>
      </Section>

      <Section title="Mode de peche" colors={colors}>
        <View style={styles.chips}>
          {FISHING_MODES.map((m) => (
            <Chip
              key={m.id}
              label={m.name}
              selected={profile.fishingModes.includes(m.id)}
              onPress={() => {
                const next = profile.fishingModes.includes(m.id)
                  ? profile.fishingModes.filter((x) => x !== m.id)
                  : [...profile.fishingModes, m.id];
                void updateProfile({ fishingModes: next });
              }}
              colors={colors}
            />
          ))}
        </View>
      </Section>

      <Section title="Equipement" colors={colors}>
        <View style={styles.chips}>
          {GEAR_ITEMS.filter((g) => g.category === 'lure').map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              selected={profile.gear.includes(g.id)}
              onPress={() => {
                const next = profile.gear.includes(g.id)
                  ? profile.gear.filter((x) => x !== g.id)
                  : [...profile.gear, g.id];
                void updateProfile({ gear: next });
              }}
              colors={colors}
            />
          ))}
        </View>
      </Section>

      <Section title="Confidentialite" colors={colors}>
        <View style={[styles.settingRow, { backgroundColor: colors.card }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingLabel, { color: colors.foreground }]}>Spots prives par defaut</Text>
            <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>Vos spots ne sont jamais partages</Text>
          </View>
          <Switch
            value={profile.privacyDefault === 'private'}
            onValueChange={(v) => void updateProfile({ privacyDefault: v ? 'private' : 'public' })}
            trackColor={{ false: colors.border, true: colors.primary + '66' }}
            thumbColor={profile.privacyDefault === 'private' ? colors.primary : colors.mutedForeground}
          />
        </View>
      </Section>

      <Section title="Abonnement" colors={colors}>
        <View style={[styles.proCard, { backgroundColor: profile.isPro ? colors.primary + '18' : colors.card, borderColor: profile.isPro ? colors.primary : colors.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.proTitle, { color: profile.isPro ? colors.primary : colors.foreground }]}>
              {profile.isPro ? 'BitePilot Pro' : 'Plan Gratuit'}
            </Text>
            {!profile.isPro && (
              <Text style={[styles.proDesc, { color: colors.mutedForeground }]}>
                Plans illimites, coach IA illimite, notifications, analyse post-sortie.
              </Text>
            )}
          </View>
          {!profile.isPro && (
            <TouchableOpacity
              style={[styles.proBtn, { backgroundColor: colors.accent }]}
              activeOpacity={0.8}
              onPress={() => Alert.alert('BitePilot Pro', '7,99 €/mois ou 49 €/an. Bientot disponible !')}
            >
              <Text style={[styles.proBtnText, { color: colors.accentForeground }]}>Passer Pro</Text>
            </TouchableOpacity>
          )}
        </View>
      </Section>

      <TouchableOpacity style={[styles.resetBtn, { borderColor: colors.destructive + '55' }]} onPress={handleReset} activeOpacity={0.8}>
        <Feather name="trash-2" size={15} color={colors.destructive} />
        <Text style={[styles.resetText, { color: colors.destructive }]}>Reinitialiser le profil</Text>
      </TouchableOpacity>

      <View style={[styles.legalNote, { backgroundColor: colors.muted }]}>
        <Text style={[styles.legalText, { color: colors.mutedForeground }]}>
          BitePilot ne vend jamais vos donnees. Vos spots prives restent uniquement sur votre appareil.
          Les recommandations sont indicatives — verifiez toujours la reglementation locale.
        </Text>
      </View>
    </ScrollView>
  );
}

function StatCard({ label, value, icon, colors }: {
  label: string; value: number; icon: React.ComponentProps<typeof Feather>['name'];
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card }]}>
      <Feather name={icon} size={18} color={colors.primary} />
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16 },
  title: { fontSize: 26, fontFamily: 'Inter_700Bold', marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  statCard: { flex: 1, borderRadius: 14, padding: 14, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 24, fontFamily: 'Inter_700Bold' },
  statLabel: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  section: { marginTop: 20, gap: 10 },
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  cityRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  cityInput: { borderRadius: 12, borderWidth: 1.5, padding: 12, fontSize: 15, fontFamily: 'Inter_400Regular' },
  saveBtn: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  saveBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  settingRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 16, gap: 12 },
  settingLabel: { fontSize: 15, fontFamily: 'Inter_500Medium', marginBottom: 2 },
  settingDesc: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  proCard: { borderRadius: 16, padding: 16, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 12 },
  proTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 4 },
  proDesc: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 18 },
  proBtn: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  proBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 14, borderWidth: 1.5, marginTop: 24 },
  resetText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  legalNote: { borderRadius: 10, padding: 12, marginTop: 16 },
  legalText: { fontSize: 11, fontFamily: 'Inter_400Regular', lineHeight: 16, textAlign: 'center' },
});
