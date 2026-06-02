import { Feather } from '@expo/vector-icons';
import { useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassPanel, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';

const PERMISSIONS = [
  {
    id: 'location',
    icon: 'map-pin',
    title: 'Localisation',
    body: 'Trouver les meilleurs spots, la meteo locale et les conditions en temps reel.',
  },
  {
    id: 'notifications',
    icon: 'bell',
    title: 'Alertes utiles',
    body: 'Recevoir uniquement les meilleurs creneaux, changements meteo et rappels importants.',
  },
  {
    id: 'camera',
    icon: 'camera',
    title: 'Camera',
    body: 'Scanner une capture directement dans BitePilot pour identifier et debloquer les especes.',
  },
] as const;

export default function PermissionsScreen() {
  const colors = useColors();
  const router = useRouter();
  const { updateProfile } = useProfile();
  const [, requestCameraPermission] = useCameraPermissions();
  const [index, setIndex] = useState(0);
  const current = PERMISSIONS[index];

  const next = () => {
    if (index < PERMISSIONS.length - 1) {
      setIndex((value) => value + 1);
      return;
    }
    router.push('/generating' as never);
  };

  const requestCurrent = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (current.id === 'location') {
      const result = await Location.requestForegroundPermissionsAsync();
      if (result.status === 'granted') {
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await updateProfile({ lat: position.coords.latitude, lng: position.coords.longitude, locationName: 'Position actuelle' });
      }
    }
    if (current.id === 'notifications') {
      await updateProfile({
        notificationBestWindows: true,
        notificationWeather: true,
        notificationReminders: true,
        notificationCoach: true,
      });
    }
    if (current.id === 'camera') {
      await requestCameraPermission();
    }
    next();
  };

  return (
    <ScreenShell title="Activation" subtitle={`${index + 1}/${PERMISSIONS.length}`} scroll={false}>
      <View style={styles.progress}>
        {PERMISSIONS.map((permission, itemIndex) => (
          <View
            key={permission.id}
            style={[styles.progressSegment, { backgroundColor: itemIndex <= index ? colors.primary : colors.secondary }]}
          />
        ))}
      </View>
      <View style={styles.center}>
        <GlassPanel style={styles.iconPanel}>
          <Feather name={current.icon} size={54} color={colors.primary} />
        </GlassPanel>
        <Text style={[styles.title, { color: colors.foreground }]}>{current.title}</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>{current.body}</Text>
      </View>
      <View style={styles.footer}>
        <PrimaryButton label="Autoriser" icon={current.icon} onPress={() => void requestCurrent()} />
        <SecondaryButton label="Plus tard" onPress={next} />
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6 },
  progressSegment: { flex: 1, height: 5, borderRadius: 3 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  iconPanel: { width: 116, height: 116, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_900Black', fontSize: 28, textAlign: 'center' },
  body: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 310 },
  footer: { gap: 10 },
});
