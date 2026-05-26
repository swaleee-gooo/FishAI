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
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { SPECIES_LIST } from '@/constants/species';
import { GEAR_ITEMS, FISHING_MODES, EXPERIENCE_LEVELS, FISHING_STYLES } from '@/constants/gear';
import { geocodeCity } from '@/services/weather';

const TOTAL_STEPS = 7;

function ProgressBar({ step, total, colors }: { step: number; total: number; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.progressRow}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.progressSegment,
            { backgroundColor: i <= step ? colors.primary : colors.muted },
          ]}
        />
      ))}
    </View>
  );
}

function SelectChip({ label, selected, onPress, colors }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.8}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary + '22' : colors.card,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      {selected && <Feather name="check" size={13} color={colors.primary} />}
      <Text style={[styles.chipText, { color: selected ? colors.primary : colors.foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { updateProfile } = useProfile();

  const [step, setStep] = useState(0);
  const [fishingStyles, setFishingStyles] = useState<string[]>(['carnassier']);
  const [targetSpecies, setTargetSpecies] = useState<string[]>(['brochet', 'perche', 'sandre']);
  const [level, setLevel] = useState('intermediaire');
  const [modes, setModes] = useState<string[]>(['bord']);
  const [gear, setGear] = useState<string[]>(['spinnerbait', 'shad_souple', 'jerkbait']);
  const [cityName, setCityName] = useState('');
  const [privacy, setPrivacy] = useState<'private' | 'public'>('private');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');

  const toggle = (arr: string[], setArr: (v: string[]) => void, id: string) => {
    setArr(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setStep((s) => s + 1);
    } else {
      handleFinish();
    }
  };

  const handleFinish = async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setGeoLoading(true);
    let lat = 48.8566;
    let lng = 2.3522;
    let locationName = cityName || 'France';
    if (cityName.trim()) {
      const geo = await geocodeCity(cityName.trim());
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
        locationName = `${geo.name}${geo.region ? ', ' + geo.region : ''}`;
      } else {
        setGeoError('Ville introuvable, position par defaut utilisee');
      }
    }
    setGeoLoading(false);
    await updateProfile({
      onboardingCompleted: true,
      fishingStyles,
      targetSpecies,
      level: level as 'debutant' | 'intermediaire' | 'avance',
      fishingModes: modes,
      gear,
      locationName,
      lat,
      lng,
      privacyDefault: privacy,
    });
    router.replace('/(tabs)');
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <StepContainer title="Type de peche" subtitle="Choisissez votre pratique principale" colors={colors}>
            {FISHING_STYLES.map((s) => (
              <SelectChip
                key={s.id}
                label={s.name}
                selected={fishingStyles.includes(s.id)}
                onPress={() => toggle(fishingStyles, setFishingStyles, s.id)}
                colors={colors}
              />
            ))}
          </StepContainer>
        );
      case 1:
        return (
          <StepContainer title="Especes ciblees" subtitle="Selectionnez les especes que vous recherchez" colors={colors}>
            {SPECIES_LIST.map((s) => (
              <SelectChip
                key={s.id}
                label={s.nameFr}
                selected={targetSpecies.includes(s.id)}
                onPress={() => toggle(targetSpecies, setTargetSpecies, s.id)}
                colors={colors}
              />
            ))}
          </StepContainer>
        );
      case 2:
        return (
          <StepContainer title="Votre niveau" subtitle="Pour des recommandations adaptees" colors={colors}>
            {EXPERIENCE_LEVELS.map((l) => (
              <TouchableOpacity
                key={l.id}
                onPress={() => { setLevel(l.id); void Haptics.selectionAsync(); }}
                activeOpacity={0.8}
                style={[
                  styles.levelCard,
                  {
                    backgroundColor: level === l.id ? colors.primary + '18' : colors.card,
                    borderColor: level === l.id ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.levelName, { color: level === l.id ? colors.primary : colors.foreground }]}>
                    {l.name}
                  </Text>
                  <Text style={[styles.levelDesc, { color: colors.mutedForeground }]}>{l.description}</Text>
                </View>
                {level === l.id && <Feather name="check-circle" size={20} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </StepContainer>
        );
      case 3:
        return (
          <StepContainer title="Mode de peche" subtitle="Comment pecheriez-vous principalement ?" colors={colors}>
            {FISHING_MODES.map((m) => (
              <SelectChip
                key={m.id}
                label={m.name}
                selected={modes.includes(m.id)}
                onPress={() => toggle(modes, setModes, m.id)}
                colors={colors}
              />
            ))}
          </StepContainer>
        );
      case 4:
        return (
          <StepContainer title="Votre equipement" subtitle="Leurres et techniques disponibles" colors={colors}>
            {GEAR_ITEMS.filter((g) => g.category === 'lure').map((g) => (
              <SelectChip
                key={g.id}
                label={g.name}
                selected={gear.includes(g.id)}
                onPress={() => toggle(gear, setGear, g.id)}
                colors={colors}
              />
            ))}
          </StepContainer>
        );
      case 5:
        return (
          <StepContainer title="Votre zone de peche" subtitle="Entrez votre ville ou departement" colors={colors}>
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
              placeholder="Ex: Lyon, Rhone"
              placeholderTextColor={colors.mutedForeground}
              value={cityName}
              onChangeText={(t) => { setCityName(t); setGeoError(''); }}
              autoCapitalize="words"
              returnKeyType="done"
            />
            {geoError ? <Text style={[styles.geoError, { color: colors.scoreLow }]}>{geoError}</Text> : null}
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Votre position exacte n'est jamais partagee. Vous pouvez aussi ignorer et utiliser la position par defaut.
            </Text>
          </StepContainer>
        );
      case 6:
        return (
          <StepContainer title="Confidentialite" subtitle="Vos spots restent prives par defaut" colors={colors}>
            <PrivacyOption
              title="Spots prives (recommande)"
              desc="Vos spots ne sont jamais partages. Seul vous pouvez les voir."
              selected={privacy === 'private'}
              onPress={() => { setPrivacy('private'); void Haptics.selectionAsync(); }}
              colors={colors}
            />
            <PrivacyOption
              title="Partage ouvert"
              desc="Vos captures peuvent etre partagees avec la communaute."
              selected={privacy === 'public'}
              onPress={() => { setPrivacy('public'); void Haptics.selectionAsync(); }}
              colors={colors}
            />
            <View style={[styles.notice, { backgroundColor: colors.primary + '18', borderColor: colors.primary + '33' }]}>
              <Feather name="shield" size={14} color={colors.primary} />
              <Text style={[styles.noticeText, { color: colors.primary }]}>
                BitePilot ne vend jamais vos donnees de localisation.
              </Text>
            </View>
          </StepContainer>
        );
      default:
        return null;
    }
  };

  const isLastStep = step === TOTAL_STEPS - 1;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <View style={styles.topRow}>
          {step > 0 ? (
            <TouchableOpacity onPress={() => setStep((s) => s - 1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather name="arrow-left" size={22} color={colors.foreground} />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 22 }} />
          )}
          <Text style={[styles.stepCounter, { color: colors.mutedForeground }]}>
            {step + 1} / {TOTAL_STEPS}
          </Text>
          <View style={{ width: 22 }} />
        </View>
        <ProgressBar step={step} total={TOTAL_STEPS} colors={colors} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {renderStep()}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.nextBtn, { backgroundColor: colors.primary, opacity: geoLoading ? 0.7 : 1 }]}
          onPress={handleNext}
          disabled={geoLoading}
          activeOpacity={0.8}
        >
          <Text style={[styles.nextBtnText, { color: colors.primaryForeground }]}>
            {geoLoading ? 'Chargement...' : isLastStep ? 'Commencer' : 'Continuer'}
          </Text>
          {!geoLoading && <Feather name="arrow-right" size={18} color={colors.primaryForeground} />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function StepContainer({ title, subtitle, children, colors }: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.stepSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
      <View style={styles.chipsWrap}>{children}</View>
    </View>
  );
}

function PrivacyOption({ title, desc, selected, onPress, colors }: {
  title: string;
  desc: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.levelCard,
        { backgroundColor: selected ? colors.primary + '18' : colors.card, borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.levelName, { color: selected ? colors.primary : colors.foreground }]}>{title}</Text>
        <Text style={[styles.levelDesc, { color: colors.mutedForeground }]}>{desc}</Text>
      </View>
      {selected && <Feather name="check-circle" size={20} color={colors.primary} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { paddingHorizontal: 20, paddingBottom: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  stepCounter: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  progressRow: { flexDirection: 'row', gap: 4 },
  progressSegment: { flex: 1, height: 4, borderRadius: 2 },
  scroll: { paddingBottom: 20 },
  stepContainer: { paddingHorizontal: 20, paddingTop: 8 },
  stepTitle: { fontSize: 26, fontFamily: 'Inter_700Bold', marginBottom: 6 },
  stepSubtitle: { fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 22, marginBottom: 24 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
  chipText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    width: '100%',
    marginBottom: 10,
  },
  levelName: { fontSize: 16, fontFamily: 'Inter_600SemiBold', marginBottom: 2 },
  levelDesc: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  input: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    marginBottom: 12,
    width: '100%',
  },
  geoError: { fontSize: 12, fontFamily: 'Inter_400Regular', marginBottom: 8 },
  hint: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 8,
    width: '100%',
  },
  noticeText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1, lineHeight: 18 },
  footer: { paddingHorizontal: 20, borderTopWidth: 1, paddingTop: 16 },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 16,
  },
  nextBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
