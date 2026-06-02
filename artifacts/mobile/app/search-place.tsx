import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { GlassPanel, PrimaryButton, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { geocodeCity } from '@/services/weather';

const RECENT_PLACES = ['Lyon, Rhone', 'Martigues, Region PACA', 'Rock Island Lake', 'Stockholm, Sweden'];

export default function SearchPlaceScreen() {
  const colors = useColors();
  const router = useRouter();
  const { profile, updateProfile } = useProfile();
  const [query, setQuery] = useState(profile.locationName || '');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return RECENT_PLACES;
    const merged = Array.from(new Set([query.trim(), ...RECENT_PLACES])).filter(Boolean);
    return merged.filter((place) => place.toLowerCase().includes(q) || place === query.trim()).slice(0, 6);
  }, [query]);

  const savePlace = async (place: string) => {
    if (!place.trim()) return;
    setError('');
    setLoading(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const geo = await geocodeCity(place.trim());
    setLoading(false);
    if (!geo) {
      setError('Lieu introuvable. Essayez une ville, une region ou un pays plus precis.');
      return;
    }
    await updateProfile({
      locationName: `${geo.name}${geo.region ? ', ' + geo.region : ''}`,
      lat: geo.lat,
      lng: geo.lng,
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const useCurrentLocation = async () => {
    setLocating(true);
    setError('');
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      setLocating(false);
      setError('Position refusee. Vous pouvez entrer une ville manuellement.');
      return;
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    await updateProfile({
      locationName: 'Position actuelle',
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    });
    setLocating(false);
    router.back();
  };

  return (
    <ScreenShell title="Chercher un lieu" subtitle="Ville, region, lac ou point de depart">
      <View style={[styles.searchBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Lieu, ville, spot..."
          placeholderTextColor={colors.mutedForeground}
          style={[styles.input, { color: colors.foreground }]}
          returnKeyType="search"
          onSubmitEditing={() => void savePlace(query)}
        />
        {loading ? <ActivityIndicator color={colors.primary} /> : null}
      </View>

      <TouchableOpacity activeOpacity={0.84} onPress={() => void useCurrentLocation()}>
        <GlassPanel style={styles.locationButton}>
          {locating ? <ActivityIndicator color={colors.primary} /> : <Feather name="navigation" size={19} color={colors.primary} />}
          <Text style={[styles.locationText, { color: colors.primary }]}>
            {locating ? 'Localisation...' : 'Utiliser ma position'}
          </Text>
        </GlassPanel>
      </TouchableOpacity>

      {error ? <StatusBanner icon="alert-circle" tone="accent" body={error} /> : null}

      <View style={styles.results}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Suggestions</Text>
        {results.map((place) => (
          <TouchableOpacity key={place} activeOpacity={0.84} onPress={() => void savePlace(place)}>
            <GlassPanel style={styles.resultRow}>
              <Feather name="map-pin" size={18} color={colors.mutedForeground} />
              <Text numberOfLines={1} style={[styles.resultText, { color: colors.foreground }]}>{place}</Text>
              <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
            </GlassPanel>
          </TouchableOpacity>
        ))}
      </View>

      <PrimaryButton label="Valider ce lieu" icon="check-circle" onPress={() => void savePlace(query)} loading={loading} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 15 },
  locationButton: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 14 },
  locationText: { fontFamily: 'Inter_900Black', fontSize: 14 },
  results: { gap: 9 },
  sectionTitle: { fontFamily: 'Inter_800ExtraBold', fontSize: 11, textTransform: 'uppercase' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  resultText: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 15 },
});
