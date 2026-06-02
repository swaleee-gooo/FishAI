import { Feather } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useProfile } from '@/context/ProfileContext';
import { fetchFishAiConditions } from '@/services/fishAiConditions';
import {
  conditionSpeciesToCatalogItem,
  fetchSpeciesCatalogItems,
} from '@/services/speciesCatalogBackend';
import {
  filterSpeciesCatalogItems,
  formatSpeciesMeta,
  SPECIES_CATALOG_ITEMS,
  type SpeciesCatalogItem,
  type SpeciesFilter,
} from '@/services/speciesCatalogViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E2EAE6',
  white: '#FFFFFF',
  green: '#19C486',
  greenDark: '#14A874',
  greenSoft: '#DDF7EC',
  shadow: '#C8D6D0',
};

const FILTERS: SpeciesFilter[] = ['À proximité', 'Tous', 'Eau douce', 'Eau salé'];

export default function SpeciesCatalogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, isLoaded } = useProfile();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SpeciesFilter>('À proximité');
  const [catalogItems, setCatalogItems] = useState<SpeciesCatalogItem[]>(SPECIES_CATALOG_ITEMS);
  const [nearbyItems, setNearbyItems] = useState<SpeciesCatalogItem[]>([]);

  useEffect(() => {
    let mounted = true;
    fetchSpeciesCatalogItems().then((items) => {
      if (mounted && items.length > 0) setCatalogItems(items);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || typeof profile.lat !== 'number' || typeof profile.lng !== 'number') return;
    let mounted = true;
    fetchFishAiConditions({
      lat: profile.lat,
      lng: profile.lng,
      locationName: profile.locationName || 'Position actuelle',
      radiusKm: profile.maxTravelKm,
      targetSpecies: profile.targetSpecies,
      limit: 30,
    }).then((conditions) => {
      if (mounted && conditions) setNearbyItems(conditions.species.map(conditionSpeciesToCatalogItem));
    });
    return () => {
      mounted = false;
    };
  }, [isLoaded, profile.lat, profile.lng, profile.locationName, profile.maxTravelKm, profile.targetSpecies]);

  const items = useMemo(() => {
    const source = filter === 'À proximité' && nearbyItems.length > 0 ? nearbyItems : catalogItems;
    return filterSpeciesCatalogItems(source, query, filter);
  }, [catalogItems, filter, nearbyItems, query]);
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 12, paddingBottom: bottomPad + 28 },
        ]}
      >
        <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={22} color={UI.ink} />
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.title}>Espèces</Text>
          <Text style={styles.subtitle}>Catalogue & espèces locales</Text>
        </View>

        <View style={styles.searchBox}>
          <Feather name="search" size={18} color={UI.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un poisson..."
            placeholderTextColor={UI.muted}
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map((item) => (
            <TouchableOpacity
              key={item}
              activeOpacity={0.84}
              onPress={() => setFilter(item)}
              style={[styles.filterPill, filter === item ? styles.filterPillActive : null]}
            >
              <Text style={[styles.filterText, filter === item ? styles.filterTextActive : null]}>{item}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.list}>
          {items.map((item) => (
            <SpeciesRow
              key={item.id}
              item={item}
              onPress={() => router.push(`/species-detail?id=${encodeURIComponent(item.id)}` as never)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function SpeciesRow({ item, onPress }: { item: SpeciesCatalogItem; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.86} onPress={onPress} style={styles.card}>
      {item.imageUrl ? (
        <ExpoImage source={{ uri: item.imageUrl }} style={styles.thumbImage} contentFit="cover" transition={120} />
      ) : (
        <FishThumb color={item.color} style={styles.thumb} />
      )}
      <View style={styles.copy}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
          <View style={styles.nearBadge}>
            <Feather name="map-pin" size={9} color={UI.greenDark} />
          </View>
        </View>
        <Text numberOfLines={1} style={styles.scientific}>{item.scientificName}</Text>
        <Text numberOfLines={1} style={styles.meta}>{formatSpeciesMeta(item)}</Text>
      </View>
      <Feather name="chevron-right" size={22} color={UI.subtle} />
    </TouchableOpacity>
  );
}

function FishThumb({ color, style }: { color: string; style?: ViewStyle }) {
  return (
    <View style={[styles.fishThumb, { backgroundColor: color }, style]}>
      <PatternOverlay />
      <FishMark width={39} height={25} color="rgba(255,255,255,0.9)" />
    </View>
  );
}

function PatternOverlay() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 12 }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.patternLine,
            {
              left: index * 12 - 34,
            },
          ]}
        />
      ))}
    </View>
  );
}

function FishMark({ width, height, color }: { width: number; height: number; color: string }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 64 36">
      <Path
        d="M12 18c10-9 27-12 39 0-12 12-29 9-39 0Zm0 0L2 10v16l10-8Z"
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M46 18h1" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  content: {
    paddingHorizontal: 27,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.24,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 3 },
    }),
  },
  heading: {
    marginTop: 16,
    marginBottom: 14,
  },
  title: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 29,
    lineHeight: 33,
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 2,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
  },
  searchBox: {
    height: 43,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
  },
  searchInput: {
    flex: 1,
    height: 40,
    paddingVertical: 0,
    color: UI.ink,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  filters: {
    gap: 8,
    paddingTop: 13,
    paddingBottom: 17,
  },
  filterPill: {
    height: 35,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.42)',
    borderWidth: 1,
    borderColor: UI.line,
  },
  filterPillActive: {
    backgroundColor: UI.green,
    borderColor: UI.green,
  },
  filterText: {
    color: UI.muted,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  filterTextActive: {
    color: UI.ink,
  },
  list: {
    gap: 10,
  },
  card: {
    minHeight: 78,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.27,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
      },
      android: { elevation: 3 },
    }),
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  thumbImage: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: UI.greenSoft,
  },
  fishThumb: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
    marginRight: 7,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    lineHeight: 19,
  },
  nearBadge: {
    width: 27,
    height: 21,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  scientific: {
    marginTop: 1,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 15,
  },
  meta: {
    marginTop: 4,
    color: UI.subtle,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    lineHeight: 14,
  },
  patternLine: {
    position: 'absolute',
    top: -24,
    width: 1,
    height: 128,
    opacity: 0.16,
    backgroundColor: UI.white,
    transform: [{ rotate: '28deg' }],
  },
});
