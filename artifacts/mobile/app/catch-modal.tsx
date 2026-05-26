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
import { SPECIES_LIST } from '@/constants/species';
import { GEAR_ITEMS } from '@/constants/gear';

const LURE_COLORS = [
  'Naturel', 'Chartreuse', 'Blanc', 'Firetiger', 'Perch', 'Bleu', 'Noir', 'Rouge', 'UV', 'Ayu',
];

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

export default function CatchModal() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addCatch, catches } = useJournal();
  const { profile, updateProfile } = useProfile();

  const [species, setSpecies] = useState(profile.targetSpecies[0] ?? 'brochet');
  const [length, setLength] = useState('');
  const [weight, setWeight] = useState('');
  const [lure, setLure] = useState(profile.gear[0] ?? '');
  const [lureColor, setLureColor] = useState('');
  const [technique, setTechnique] = useState('');
  const [notes, setNotes] = useState('');

  const handleSave = async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await addCatch({
      species,
      lengthCm: length ? parseFloat(length) : null,
      weightKg: weight ? parseFloat(weight) : null,
      lure,
      lureColor,
      technique,
      locationName: profile.locationName,
      notes,
      scoreAtTime: null,
      photoUri: null,
    });
    await updateProfile({ catchCount: catches.length + 1 });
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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Ajouter une capture</Text>
        <TouchableOpacity onPress={handleSave} activeOpacity={0.8}>
          <Text style={[styles.saveText, { color: colors.primary }]}>Enregistrer</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]} showsVerticalScrollIndicator={false}>
        <FormSection title="Espece" colors={colors}>
          <View style={styles.chips}>
            {SPECIES_LIST.map((s) => (
              <Chip key={s.id} label={s.nameFr} selected={species === s.id} onPress={() => setSpecies(s.id)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Taille et poids" colors={colors}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Taille (cm)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
                value={length}
                onChangeText={setLength}
                placeholder="Ex: 72"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Poids (kg)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
                value={weight}
                onChangeText={setWeight}
                placeholder="Ex: 3.2"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
        </FormSection>

        <FormSection title="Leurre utilise" colors={colors}>
          <View style={styles.chips}>
            {GEAR_ITEMS.filter((g) => g.category === 'lure').map((g) => (
              <Chip key={g.id} label={g.name} selected={lure === g.id} onPress={() => setLure(g.id)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Couleur du leurre" colors={colors}>
          <View style={styles.chips}>
            {LURE_COLORS.map((c) => (
              <Chip key={c} label={c} selected={lureColor === c} onPress={() => setLureColor(c)} colors={colors} />
            ))}
          </View>
        </FormSection>

        <FormSection title="Technique" colors={colors}>
          <TextInput
            style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            value={technique}
            onChangeText={setTechnique}
            placeholder="Ex: Recuperation lente, dropshot..."
            placeholderTextColor={colors.mutedForeground}
          />
        </FormSection>

        <FormSection title="Notes" colors={colors}>
          <TextInput
            style={[styles.input, styles.multiline, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Conditions, observations, spot..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
          />
        </FormSection>

        <View style={[styles.privacyNote, { backgroundColor: colors.muted }]}>
          <Feather name="lock" size={13} color={colors.mutedForeground} />
          <Text style={[styles.privacyText, { color: colors.mutedForeground }]}>
            Votre spot reste prive. BitePilot ne partage jamais votre localisation exacte.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.scoreHigh }]}
          onPress={handleSave}
          activeOpacity={0.8}
        >
          <Feather name="check" size={18} color="#fff" />
          <Text style={styles.saveBtnText}>Enregistrer la capture</Text>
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
  content: { padding: 16 },
  formSection: { marginBottom: 20 },
  formLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  row: { flexDirection: 'row', gap: 12 },
  inputLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', marginBottom: 6 },
  input: { borderRadius: 12, borderWidth: 1.5, padding: 12, fontSize: 15, fontFamily: 'Inter_400Regular' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, padding: 12, marginBottom: 16 },
  privacyText: { fontSize: 12, fontFamily: 'Inter_400Regular', flex: 1, lineHeight: 17 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 16 },
  saveBtnText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
