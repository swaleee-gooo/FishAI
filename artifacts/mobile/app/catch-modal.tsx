import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import * as ImagePicker from 'expo-image-picker';
import { useCollection } from '@/context/CollectionContext';
import { useJournal } from '@/context/JournalContext';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { SPECIES_LIST, SPECIES } from '@/constants/species';
import { GEAR_ITEMS } from '@/constants/gear';
import { extensionFromContentType, extensionFromUri, uploadCapturePhoto } from '@/services/capturePhotoStorage';
import { identifyFishImage, type FishIdentifyResult } from '@/services/fishIdentification';

const LURE_COLORS = [
  'Naturel', 'Chartreuse', 'Blanc', 'Firetiger', 'Perch', 'Bleu', 'Noir', 'Rouge', 'UV', 'Ayu',
];

interface ScanResult {
  species: string | null;
  speciesId: string | null;
  speciesKey: string | null;
  scientificName: string | null;
  displayName: string | null;
  estimatedLengthCm: number | null;
  estimatedWeightKg: number | null;
  confidence: 'high' | 'medium' | 'low';
  description: string | null;
  legalNote: string | null;
  rarityTier: FishIdentifyResult['rarityTier'];
  sourceLineage: string[];
}

interface PendingPhotoUpload {
  base64: string;
  uri: string | null;
  contentType: string | null;
  extension: string | null;
}

function legacySpeciesId(result: FishIdentifyResult): string | null {
  const haystack = [
    result.speciesKey,
    result.scientificName,
    result.displayName,
    ...result.commonNames,
  ].filter(Boolean).join(' ').toLowerCase();

  if (haystack.includes('brochet') || haystack.includes('esox lucius')) return 'brochet';
  if (haystack.includes('perche') || haystack.includes('perca fluviatilis')) return 'perche';
  if (haystack.includes('sandre') || haystack.includes('sander lucioperca')) return 'sandre';
  if (haystack.includes('truite') || haystack.includes('salmo')) return 'truite';
  return null;
}

function toScanResult(result: FishIdentifyResult): ScanResult {
  return {
    species: result.displayName,
    speciesId: legacySpeciesId(result),
    speciesKey: result.speciesKey,
    scientificName: result.scientificName,
    displayName: result.displayName,
    estimatedLengthCm: result.estimatedLengthCm,
    estimatedWeightKg: result.estimatedWeightKg,
    confidence: result.confidence,
    description: result.description,
    legalNote: result.legalNote,
    rarityTier: result.rarityTier,
    sourceLineage: result.sourceLineage,
  };
}

type ParsedMeasure = { ok: true; value: number | null } | { ok: false; error: string };

function parseOptionalPositiveMeasure(raw: string, label: string): ParsedMeasure {
  const clean = raw.trim().replace(',', '.');
  if (!clean) return { ok: true, value: null };
  const value = Number(clean);
  if (!Number.isFinite(value)) return { ok: false, error: `${label} doit etre un nombre valide.` };
  if (value <= 0) return { ok: false, error: `${label} doit etre superieur a 0 ou reste non renseigne.` };
  return { ok: true, value };
}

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

function ScanResultCard({ result, colors, onRescan }: {
  result: ScanResult;
  colors: ReturnType<typeof useColors>;
  onRescan: () => void;
}) {
  const confidenceColor =
    result.confidence === 'high' ? colors.scoreHigh :
    result.confidence === 'medium' ? colors.scoreMedium : colors.mutedForeground;
  const confidenceLabel =
    result.confidence === 'high' ? 'Haute confiance' :
    result.confidence === 'medium' ? 'Confiance moyenne' : 'Faible confiance';

  if (!result.species) {
    return (
      <View style={[styles.scanCard, { backgroundColor: colors.muted, borderColor: colors.border }]}>
        <Text style={[styles.scanFailed, { color: colors.mutedForeground }]}>
          Impossible d'identifier le poisson. Prenez une photo plus nette.
        </Text>
        <TouchableOpacity onPress={onRescan} style={styles.rescanRow}>
          <Feather name="refresh-cw" size={13} color={colors.primary} />
          <Text style={[styles.rescanText, { color: colors.primary }]}>Reessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.scanCard, { backgroundColor: colors.primary + '12', borderColor: colors.primary + '44' }]}>
      <View style={styles.scanCardHeader}>
        <View style={styles.scanTitleRow}>
          <Feather name="check-circle" size={16} color={colors.primary} />
          <Text style={[styles.scanSpeciesName, { color: colors.primary }]}>{result.species}</Text>
        </View>
        <View style={[styles.confidencePill, { backgroundColor: confidenceColor + '22' }]}>
          <Text style={[styles.confidenceText, { color: confidenceColor }]}>{confidenceLabel}</Text>
        </View>
      </View>

      {result.estimatedLengthCm !== null && (
        <Text style={[styles.scanStats, { color: colors.foreground }]}>
          ~{result.estimatedLengthCm} cm  •  ~{result.estimatedWeightKg} kg (estimation IA)
        </Text>
      )}

      {result.legalNote && (
        <View style={[styles.legalBox, { backgroundColor: colors.accent + '18', borderColor: colors.accent + '33' }]}>
          <Feather name="alert-circle" size={12} color={colors.accent} />
          <Text style={[styles.legalText, { color: colors.accent }]}>{result.legalNote}</Text>
        </View>
      )}

      {result.description && (
        <Text style={[styles.scanDesc, { color: colors.mutedForeground }]}>{result.description}</Text>
      )}

      <View style={styles.appliedRow}>
        <Feather name="zap" size={13} color={colors.scoreHigh} />
        <Text style={[styles.appliedText, { color: colors.scoreHigh }]}>Champs remplis automatiquement</Text>
      </View>

      <TouchableOpacity onPress={onRescan} style={styles.rescanRow}>
        <Feather name="refresh-cw" size={12} color={colors.mutedForeground} />
        <Text style={[styles.rescanText, { color: colors.mutedForeground }]}>Rescanner</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function CatchModal() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addCatch, catches } = useJournal();
  const { recordCapture } = useCollection();
  const { profile, updateProfile } = useProfile();

  const [species, setSpecies] = useState(profile.targetSpecies[0] ?? 'brochet');
  const [length, setLength] = useState('');
  const [weight, setWeight] = useState('');
  const [lure, setLure] = useState(profile.gear[0] ?? '');
  const [lureColor, setLureColor] = useState('');
  const [technique, setTechnique] = useState('');
  const [notes, setNotes] = useState('');

  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState('');
  const [formError, setFormError] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<PendingPhotoUpload | null>(null);

  const handleOpenIntegratedScan = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/fish-scan');
  };

  const handleSaveFromGallery = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      router.push('/gallery-permission');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return;
    const asset = result.assets[0];
    const base64 = asset.base64;
    if (!base64) return;
    setPendingPhoto({
      base64,
      uri: asset.uri ?? null,
      contentType: asset.mimeType ?? null,
      extension: extensionFromContentType(asset.mimeType) ?? extensionFromUri(asset.uri),
    });
    setScanLoading(true);
    setScanResult(null);
    setScanError('');
    setFormError('');
    try {
      const identification = await identifyFishImage({
        imageBase64: base64,
        lat: profile.lat ?? undefined,
        lng: profile.lng ?? undefined,
        knownUserSpeciesKeys: [],
      });
      const data = toScanResult(identification);
      if (!identification.identified) throw new Error('not_identified');
      setScanResult(data);
      if (data.speciesId && SPECIES[data.speciesId]) setSpecies(data.speciesId);
      if (data.estimatedLengthCm) setLength(String(data.estimatedLengthCm));
      if (data.estimatedWeightKg) setWeight(String(data.estimatedWeightKg));
      if (data.description) setNotes(data.description);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setScanError("Impossible d'analyser l'image. Essayez le scan integre avec un cadrage plus net.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setScanLoading(false);
    }
  };

  const handleSave = async () => {
    const parsedLength = parseOptionalPositiveMeasure(length, 'La taille');
    if (!parsedLength.ok) {
      setFormError(parsedLength.error);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const parsedWeight = parseOptionalPositiveMeasure(weight, 'Le poids');
    if (!parsedWeight.ok) {
      setFormError(parsedWeight.error);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setFormError('');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const savedAt = new Date().toISOString();
    const photoUpload = pendingPhoto
      ? await uploadCapturePhoto(profile, {
          base64: pendingPhoto.base64,
          localUri: pendingPhoto.uri,
          contentType: pendingPhoto.contentType,
          extension: pendingPhoto.extension,
          capturedAt: savedAt,
        })
      : null;
    const photoStoragePath = photoUpload?.ok ? photoUpload.storagePath : null;
    const photoUri = pendingPhoto?.uri ?? null;

    if (scanResult?.speciesKey && scanResult.scientificName && scanResult.displayName && scanResult.rarityTier) {
      await recordCapture({
        speciesKey: scanResult.speciesKey,
        scientificName: scanResult.scientificName,
        displayName: scanResult.displayName,
        rarityTier: scanResult.rarityTier,
        lengthCm: parsedLength.value,
        weightKg: parsedWeight.value,
        scanConfidence: scanResult.confidence,
        photoUri: photoStoragePath ?? photoUri,
        capturedAt: savedAt,
        sourceLineage: scanResult.sourceLineage,
      });
    }
    await addCatch({
      species,
      lengthCm: parsedLength.value,
      weightKg: parsedWeight.value,
      lure,
      lureColor,
      technique,
      locationName: profile.locationName,
      notes,
      scoreAtTime: null,
      photoUri,
      photoStoragePath,
      speciesKey: scanResult?.speciesKey ?? null,
      scientificName: scanResult?.scientificName ?? null,
      displayName: scanResult?.displayName ?? null,
      rarityTier: scanResult?.rarityTier ?? null,
      scanConfidence: scanResult?.confidence ?? null,
      scanProvider: scanResult ? 'bitepilot-integrated-scan' : null,
      identificationSourceLineage: scanResult?.sourceLineage ?? [],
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

        {/* AI Scanner Section */}
        <View style={styles.formSection}>
          <Text style={[styles.formLabel, { color: colors.mutedForeground }]}>RECONNAISSANCE IA</Text>

          {!scanResult ? (
            <View style={styles.scanBtnRow}>
              <TouchableOpacity
                style={[styles.scanBtn, { backgroundColor: colors.primary + '16', borderColor: scanLoading ? colors.primary : colors.primary + '55' }]}
                onPress={handleOpenIntegratedScan}
                disabled={scanLoading}
                activeOpacity={0.8}
              >
                {scanLoading ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <Feather name="camera" size={18} color={colors.primary} />
                )}
                <Text style={[styles.scanBtnText, { color: colors.primary }]}>
                  {scanLoading ? 'Analyse IA en cours...' : 'Ouvrir le scan integre'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.galleryBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={handleSaveFromGallery}
                disabled={scanLoading}
                activeOpacity={0.8}
              >
                <Feather name="image" size={18} color={colors.foreground} />
              </TouchableOpacity>
            </View>
          ) : (
            <ScanResultCard result={scanResult} colors={colors} onRescan={handleOpenIntegratedScan} />
          )}
          {scanError ? <Text style={[styles.scanError, { color: colors.destructive }]}>{scanError}</Text> : null}
        </View>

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
                onChangeText={(value) => {
                  setLength(value);
                  setFormError('');
                }}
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
                onChangeText={(value) => {
                  setWeight(value);
                  setFormError('');
                }}
                placeholder="Ex: 3.2"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
        </FormSection>
        {formError ? <Text style={[styles.scanError, { color: colors.destructive }]}>{formError}</Text> : null}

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
  scanBtnRow: { flexDirection: 'row', gap: 10 },
  scanBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 14, borderWidth: 1.5, paddingVertical: 16, borderStyle: 'dashed' },
  scanBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  scanError: { marginTop: 8, fontSize: 12, fontFamily: 'Inter_700Bold', lineHeight: 17 },
  galleryBtn: { width: 52, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  scanCard: { borderRadius: 14, padding: 14, borderWidth: 1.5, gap: 8 },
  scanCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  scanTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  scanSpeciesName: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  confidencePill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  confidenceText: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  scanStats: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  legalBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, borderRadius: 8, padding: 8, borderWidth: 1 },
  legalText: { fontSize: 12, fontFamily: 'Inter_500Medium', flex: 1, lineHeight: 17 },
  scanDesc: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18 },
  appliedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  appliedText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  rescanRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rescanText: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  scanFailed: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 18, marginBottom: 8 },
  privacyNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, padding: 12, marginBottom: 16 },
  privacyText: { fontSize: 12, fontFamily: 'Inter_400Regular', flex: 1, lineHeight: 17 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 16 },
  saveBtnText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
