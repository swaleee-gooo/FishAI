import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useJournal } from '@/context/JournalContext';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { GEAR_ITEMS } from '@/constants/gear';

const ZONE_OPTIONS = ['Bordures', 'Herbiers', 'Cassures', 'Eau profonde', 'Courant', 'Zones ombragees', 'Points chauds', 'Zones ouvertes'];
const ACTIVITY_OPTIONS = ['Aucune activite', 'Activite en surface', 'Poissons vus mais non pris', 'Touches mais pas de prise', 'Beaucoup de pecheurs'];

function Chip({ label, selected, onPress, colors }: {
  label: string; selected: boolean; onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.8}
      style={[styles.chip, { backgroundColor: selected ? colors.scoreMedium + '22' : colors.card, borderColor: selected ? colors.scoreMedium : colors.border }]}
    >
      {selected && <Feather name="check" size={12} color={colors.scoreMedium} />}
      <Text style={[styles.chipText, { color: selected ? colors.scoreMedium : colors.foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function NoCatchModal() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addNoCatch } = useJournal();
  const { profile } = useProfile();

  const [duration, setDuration] = useState('120');
  const [triedLures, setTriedLures] = useState<string[]>([]);
  const [triedZones, setTriedZones] = useState<string[]>([]);
  const [activity, setActivity] = useState('');
  const [notes, setNotes] = useState('');

  const toggle = (arr: string[], set: (v: string[]) => void, id: string) => {
    set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  };

  const handleSave = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await addNoCatch({
      durationMinutes: parseInt(duration, 10) || 0,
      triedLures,
      triedZones,
      observedActivity: activity,
      locationName: profile.locationName,
      notes,
      scoreAtTime: null,
    });
    router.back();
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.headerBar, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="x" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Sortie bredouille</Text>
        <TouchableOpacity onPress={handleSave} activeOpacity={0.8}>
          <Text style={[styles.saveText, { color: colors.primary }]}>Enregistrer</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={[styles.encouragement, { backgroundColor: colors.primary + '18', borderColor: colors.primary + '33' }]}>
          <Feather name="info" size={15} color={colors.primary} />
          <Text style={[styles.encourageText, { color: colors.primary }]}>
            Meme une bredouille ameliore vos prochaines previsions. Chaque sortie compte.
          </Text>
        </View>

        <FormSection title="Duree de peche" colors={colors}>
          <View style={styles.durationRow}>
            {['30', '60', '90', '120', '180', '240'].map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => { setDuration(d); void Haptics.selectionAsync(); }}
                activeOpacity={0.8}
                style={[styles.durationBtn, { backgroundColor: duration === d ? colors.primary + '22' : colors.card, borderColor: duration === d ? colors.primary : colors.border }]}
              >
                <Text style={[styles.durationText, { color: duration === d ? colors.primary : colors.foreground }]}>
                  {parseInt(d) >= 60 ? `${parseInt(d) / 60}h${parseInt(d) % 60 ? (parseInt(d) % 60) + 'm' : ''}` : `${d}m`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </FormSection>

        <FormSection title="Leurres essayes" colors={colors}>
          <View style={styles.chips}>
            {GEAR_ITEMS.filter((g) => g.category === 'lure').map((g) => (
              <Chip key={g.id} label={g.name} selected={triedLures.includes(g.id)} onPress={() => toggle(triedLures, setTriedLures, g.id)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Zones essayees" colors={colors}>
          <View style={styles.chips}>
            {ZONE_OPTIONS.map((z) => (
              <Chip key={z} label={z} selected={triedZones.includes(z)} onPress={() => toggle(triedZones, setTriedZones, z)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Activite observee" colors={colors}>
          <View style={styles.chips}>
            {ACTIVITY_OPTIONS.map((a) => (
              <Chip key={a} label={a} selected={activity === a} onPress={() => setActivity(a === activity ? '' : a)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Notes" colors={colors}>
          <TextInput
            style={[styles.input, styles.multiline, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Conditions, observations, ce que vous feriez differemment..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
          />
        </FormSection>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1.5 }]}
          onPress={handleSave}
          activeOpacity={0.8}
        >
          <Feather name="save" size={18} color={colors.foreground} />
          <Text style={[styles.saveBtnText, { color: colors.foreground }]}>Enregistrer la sortie</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function FormSection({ title, children, colors }: { title: string; children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.formSection}>
      <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  saveText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  content: { padding: 16, gap: 4 },
  encouragement: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 16 },
  encourageText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1, lineHeight: 19 },
  formSection: { marginBottom: 20 },
  formLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, marginBottom: 10 },
  durationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  durationText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  input: { borderRadius: 12, borderWidth: 1.5, padding: 12, fontSize: 15, fontFamily: 'Inter_400Regular' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 16 },
  saveBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
