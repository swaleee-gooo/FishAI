import { Feather } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppBackground,
  BrandMark,
  ChoiceRow,
  GlassPanel,
  Pill,
  PrimaryButton,
  ProgressSegments,
  SecondaryButton,
  StatusBanner,
} from '@/components/PremiumUI';
import { SPECIES_LIST } from '@/constants/species';
import { EXPERIENCE_LEVELS, FISHING_MODES, FISHING_STYLES, GEAR_ITEMS } from '@/constants/gear';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { geocodeCity } from '@/services/weather';

type PermissionState = 'idle' | 'granted' | 'denied';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=80';
const TOTAL_STEPS = 11;

function toggleValue(values: string[], id: string) {
  return values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
}

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { updateProfile } = useProfile();
  const [, requestCameraPermission] = useCameraPermissions();

  const [step, setStep] = useState(0);
  const [fishingStyles, setFishingStyles] = useState<string[]>(['carnassier']);
  const [targetSpecies, setTargetSpecies] = useState<string[]>(['brochet', 'perche', 'sandre']);
  const [level, setLevel] = useState<'debutant' | 'intermediaire' | 'avance'>('intermediaire');
  const [modes, setModes] = useState<string[]>(['bord']);
  const [gear, setGear] = useState<string[]>(['spinnerbait', 'shad_souple', 'jerkbait']);
  const [cityName, setCityName] = useState('Lyon, Rhone');
  const [privacy, setPrivacy] = useState<'private' | 'public'>('private');
  const [locationPermission, setLocationPermission] = useState<PermissionState>('idle');
  const [notificationPermission, setNotificationPermission] = useState<PermissionState>('idle');
  const [cameraPermission, setCameraPermission] = useState<PermissionState>('idle');
  const [saving, setSaving] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [resolvedLocation, setResolvedLocation] = useState<{ lat: number; lng: number; label: string } | null>(null);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  const goNext = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step < TOTAL_STEPS - 1) {
      setStep((value) => value + 1);
      return;
    }
    void finish();
  };

  const goBack = () => {
    if (step === 0) return;
    void Haptics.selectionAsync();
    setStep((value) => value - 1);
  };

  const resolveCity = async () => {
    if (!cityName.trim()) return null;
    setGeoLoading(true);
    setGeoError('');
    const geo = await geocodeCity(cityName.trim());
    setGeoLoading(false);
    if (!geo) {
      setGeoError('Ville introuvable. Vous pourrez modifier la zone depuis le profil.');
      return null;
    }
    const location = {
      lat: geo.lat,
      lng: geo.lng,
      label: `${geo.name}${geo.region ? ', ' + geo.region : ''}`,
    };
    setResolvedLocation(location);
    return location;
  };

  const requestLocation = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await Location.requestForegroundPermissionsAsync();
    if (result.status !== 'granted') {
      setLocationPermission('denied');
      return;
    }
    setLocationPermission('granted');
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setResolvedLocation({
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      label: 'Position actuelle',
    });
  };

  const requestCamera = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await requestCameraPermission();
    setCameraPermission(result.granted ? 'granted' : 'denied');
  };

  const requestNotifications = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setNotificationPermission('granted');
    await updateProfile({
      notificationBestWindows: true,
      notificationWeather: true,
      notificationReminders: true,
      notificationCoach: true,
    });
  };

  const finish = async () => {
    setSaving(true);
    const location = resolvedLocation ?? await resolveCity();
    await updateProfile({
      onboardingCompleted: true,
      fishingStyles,
      targetSpecies,
      level,
      fishingModes: modes,
      gear,
      locationName: location?.label ?? (cityName.trim() || 'Position actuelle'),
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      privacyDefault: privacy,
      maxTravelKm: 30,
    });
    setSaving(false);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)');
  };

  const footerLabel = useMemo(() => {
    if (saving) return 'Configuration...';
    if (step === 0) return 'Commencer';
    if (step === TOTAL_STEPS - 1) return 'Entrer dans BitePilot';
    return 'Continuer';
  }, [saving, step]);

  return (
    <AppBackground>
      <View style={[styles.header, { paddingTop: topPad + 10 }]}>
        <TouchableOpacity onPress={goBack} disabled={step === 0} style={styles.navButton}>
          {step > 0 ? <Feather name="arrow-left" size={22} color={colors.foreground} /> : <View style={{ width: 22 }} />}
        </TouchableOpacity>
        <Text style={[styles.stepCounter, { color: colors.mutedForeground }]}>{step === 0 ? 'Intro' : `${step}/${TOTAL_STEPS - 1}`}</Text>
        <View style={styles.navButton} />
      </View>
      <View style={styles.progressWrap}>
        <ProgressSegments value={Math.max(0, step - 1)} total={TOTAL_STEPS - 1} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 108 }]}
      >
        {step === 0 ? <IntroStep colors={colors} /> : null}
        {step === 1 ? (
          <ChoiceStep title="Type de peche" subtitle="Quel type de peche pratiquez-vous le plus souvent ?">
            {FISHING_STYLES.map((item) => (
              <ChoiceRow
                key={item.id}
                title={item.name}
                selected={fishingStyles.includes(item.id)}
                onPress={() => setFishingStyles((values) => toggleValue(values, item.id))}
              />
            ))}
          </ChoiceStep>
        ) : null}
        {step === 2 ? (
          <ChoiceStep title="Especes ciblees" subtitle="Selectionnez toutes les especes qui vous interessent.">
            <View style={styles.pillGrid}>
              {SPECIES_LIST.map((item) => (
                <Pill
                  key={item.id}
                  label={item.nameFr}
                  selected={targetSpecies.includes(item.id)}
                  onPress={() => setTargetSpecies((values) => toggleValue(values, item.id))}
                />
              ))}
            </View>
          </ChoiceStep>
        ) : null}
        {step === 3 ? (
          <ChoiceStep title="Votre niveau" subtitle="Le coach et les plans seront adaptes a votre pratique.">
            {EXPERIENCE_LEVELS.map((item) => (
              <ChoiceRow
                key={item.id}
                title={item.name}
                subtitle={item.description}
                icon={item.id === 'debutant' ? 'compass' : item.id === 'avance' ? 'award' : 'target'}
                selected={level === item.id}
                onPress={() => setLevel(item.id as typeof level)}
              />
            ))}
          </ChoiceStep>
        ) : null}
        {step === 4 ? (
          <ChoiceStep title="Mode de peche" subtitle="Comment pechez-vous en general ?">
            {FISHING_MODES.map((item) => (
              <ChoiceRow
                key={item.id}
                title={item.name}
                selected={modes.includes(item.id)}
                onPress={() => setModes((values) => toggleValue(values, item.id))}
              />
            ))}
          </ChoiceStep>
        ) : null}
        {step === 5 ? (
          <ChoiceStep title="Equipement principal" subtitle="Choisissez les leurres que vous utilisez le plus.">
            <View style={styles.pillGrid}>
              {GEAR_ITEMS.filter((item) => item.category === 'lure').map((item) => (
                <Pill
                  key={item.id}
                  label={item.name}
                  selected={gear.includes(item.id)}
                  onPress={() => setGear((values) => toggleValue(values, item.id))}
                />
              ))}
            </View>
          </ChoiceStep>
        ) : null}
        {step === 6 ? (
          <ChoiceStep title="Zone de peche" subtitle="On s'en sert pour trouver les spots, la meteo et les poissons locaux.">
            <TextInput
              style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
              placeholder="Ex: Lyon, Rhone"
              placeholderTextColor={colors.mutedForeground}
              value={cityName}
              onChangeText={(value) => {
                setCityName(value);
                setGeoError('');
                setResolvedLocation(null);
              }}
              returnKeyType="done"
              onSubmitEditing={() => void resolveCity()}
            />
            <SecondaryButton label={geoLoading ? 'Geocodage...' : 'Verifier cette ville'} icon="map-pin" onPress={() => void resolveCity()} />
            {resolvedLocation ? <StatusBanner icon="check-circle" tone="success" body={`Zone configuree: ${resolvedLocation.label}`} /> : null}
            {geoError ? <StatusBanner icon="alert-circle" tone="accent" body={geoError} /> : null}
          </ChoiceStep>
        ) : null}
        {step === 7 ? (
          <ChoiceStep title="Profil pret !" subtitle="Voici la base qui va alimenter vos scores et recommandations.">
            <GlassPanel style={styles.summaryPanel}>
              <SummaryPill label={fishingStyles.join(', ') || 'Carnassiers'} />
              <SummaryPill label={`${targetSpecies.length} especes ciblees`} />
              <SummaryPill label={EXPERIENCE_LEVELS.find((item) => item.id === level)?.name ?? 'Intermediaire'} />
              <SummaryPill label={modes.map((mode) => FISHING_MODES.find((item) => item.id === mode)?.name ?? mode).join(', ')} />
              <SummaryPill label={resolvedLocation?.label ?? cityName} />
            </GlassPanel>
            <ChoiceRow
              title="Spots prives par defaut"
              subtitle="Vos spots exacts restent uniquement sur votre appareil."
              icon="shield"
              selected={privacy === 'private'}
              onPress={() => setPrivacy('private')}
            />
          </ChoiceStep>
        ) : null}
        {step === 8 ? (
          <PermissionStep
            icon="map-pin"
            title="Localisation"
            subtitle="Autorisez l'acces a votre position pour charger les meilleurs points d'eau autour de vous."
            status={locationPermission}
            grantedLabel="Position autorisee"
            deniedLabel="Position refusee. Vous pourrez toujours utiliser une ville."
            actionLabel="Autoriser"
            onAction={requestLocation}
          />
        ) : null}
        {step === 9 ? (
          <PermissionStep
            icon="bell"
            title="Alertes utiles"
            subtitle="Recevez seulement les meilleurs creneaux, les changements meteo et les rappels importants."
            status={notificationPermission}
            grantedLabel="Alertes configurees"
            deniedLabel="Alertes ignorees pour le moment."
            actionLabel="Activer"
            onAction={requestNotifications}
          />
        ) : null}
        {step === 10 ? (
          <PermissionStep
            icon="camera"
            title="Camera requise"
            subtitle="Le scan integre identifie vos prises, detecte les nouvelles especes et complete votre collection."
            status={cameraPermission}
            grantedLabel="Camera autorisee"
            deniedLabel="Camera refusee. Le scan proposera de rouvrir les reglages plus tard."
            actionLabel="Autoriser"
            onAction={requestCamera}
          />
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottomPad + 14 }]}>
        {step >= 8 ? <SecondaryButton label="Plus tard" onPress={goNext} style={styles.footerSecondary} /> : null}
        <PrimaryButton
          label={footerLabel}
          icon={step === TOTAL_STEPS - 1 ? 'check-circle' : 'arrow-right'}
          onPress={goNext}
          loading={saving}
          disabled={saving || (step === 2 && targetSpecies.length === 0)}
          style={styles.footerPrimary}
        />
      </View>
    </AppBackground>
  );
}

function IntroStep({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.intro}>
      <View style={styles.heroImageWrap}>
        <ExpoImage source={{ uri: HERO_IMAGE }} cachePolicy="memory-disk" style={styles.heroImage} contentFit="cover" />
        <View style={styles.heroImageOverlay} />
      </View>
      <BrandMark size={74} />
      <Text style={[styles.title, { color: colors.foreground }]}>Votre copilote peche</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Score, spots, scan IA et plans de sortie dans une experience mobile rapide et claire.
      </Text>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={[styles.dot, { backgroundColor: item === 0 ? colors.primary : colors.secondary }]} />
        ))}
      </View>
    </View>
  );
}

function ChoiceStep({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.step}>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
      <View style={styles.choiceList}>{children}</View>
    </View>
  );
}

function PermissionStep({
  icon,
  title,
  subtitle,
  status,
  grantedLabel,
  deniedLabel,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
  status: PermissionState;
  grantedLabel: string;
  deniedLabel: string;
  actionLabel: string;
  onAction: () => void | Promise<void>;
}) {
  const colors = useColors();
  return (
    <View style={styles.permission}>
      <View style={[styles.permissionIcon, { borderColor: colors.primary + '55', backgroundColor: colors.primary + '12' }]}>
        <Feather name={icon} size={52} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
      {status === 'granted' ? <StatusBanner icon="check-circle" tone="success" body={grantedLabel} /> : null}
      {status === 'denied' ? <StatusBanner icon="alert-circle" tone="accent" body={deniedLabel} /> : null}
      <PrimaryButton label={actionLabel} icon={icon} onPress={() => void onAction()} />
    </View>
  );
}

function SummaryPill({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View style={[styles.summaryPill, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      <Text numberOfLines={1} style={[styles.summaryText, { color: colors.foreground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: { width: 44, height: 38, alignItems: 'center', justifyContent: 'center' },
  stepCounter: { fontFamily: 'Inter_800ExtraBold', fontSize: 12 },
  progressWrap: { paddingHorizontal: 22, paddingTop: 8 },
  scroll: { paddingHorizontal: 20, paddingTop: 18 },
  intro: { alignItems: 'center', gap: 13 },
  heroImageWrap: { width: '100%', height: 250, borderRadius: 24, overflow: 'hidden', marginBottom: 2 },
  heroImage: { width: '100%', height: '100%' },
  heroImageOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6, 17, 29, 0.25)' },
  title: { fontFamily: 'Inter_900Black', fontSize: 27, lineHeight: 33, textAlign: 'left', alignSelf: 'stretch' },
  subtitle: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 21, alignSelf: 'stretch' },
  dots: { flexDirection: 'row', gap: 7, marginTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  step: { gap: 12 },
  choiceList: { gap: 10, marginTop: 8 },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  input: { minHeight: 54, borderWidth: 1.5, borderRadius: 15, paddingHorizontal: 14, fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  permission: { alignItems: 'stretch', gap: 14, paddingTop: 36 },
  permissionIcon: { width: 100, height: 100, borderRadius: 50, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 4 },
  summaryPanel: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryPill: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, maxWidth: '100%' },
  summaryText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(6, 17, 29, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(125,211,252,0.12)',
  },
  footerSecondary: { flex: 0.44 },
  footerPrimary: { flex: 1 },
});
