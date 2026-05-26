import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import { fetchWeather } from '@/services/weather';
import { computeBiteScore, getScoreColor } from '@/services/scoring';
import { SPECIES_LIST } from '@/constants/species';

const SVG_SIZE = 340;
const HALF = SVG_SIZE / 2;
const SCALE = 5800;

interface Spot {
  id: number;
  name: string;
  lat: number;
  lng: number;
  score: number;
  distKm: number;
  dlat: number;
  dlng: number;
}

const OFFSETS = [
  { id: 1, dlat: 0.010, dlng: -0.007, name: 'Herbiers nord' },
  { id: 2, dlat: -0.008, dlng: 0.013, name: 'Cassure est' },
  { id: 3, dlat: -0.014, dlng: -0.005, name: 'Zone profonde' },
  { id: 4, dlat: 0.004, dlng: -0.016, name: 'Bras mort' },
  { id: 5, dlat: 0.018, dlng: 0.009, name: 'Point chaud' },
  { id: 6, dlat: -0.019, dlng: 0.011, name: 'Bordure sud-est' },
  { id: 7, dlat: 0.007, dlng: 0.019, name: 'Anse abritee' },
  { id: 8, dlat: -0.003, dlng: -0.022, name: 'Fond rocheux' },
];

function generateSpots(lat: number, lng: number, baseScore: number): Spot[] {
  const seed = Math.abs(Math.round(lat * 97 + lng * 83)) % 997;
  return OFFSETS.map((o, i) => {
    const v = ((seed * (i + 3) * 13) % 30) - 15;
    const score = Math.max(12, Math.min(99, Math.round(baseScore + v)));
    const distKm = Math.round(Math.sqrt(o.dlat ** 2 + o.dlng ** 2) * 111 * 10) / 10;
    return { id: o.id, name: o.name, lat: lat + o.dlat, lng: lng + o.dlng, score, distKm, dlat: o.dlat, dlng: o.dlng };
  });
}

function toSVG(dlat: number, dlng: number) {
  return { x: HALF + dlng * SCALE, y: HALF - dlat * SCALE };
}

function getSpeciesInSeason(): { id: string; nameFr: string }[] {
  const month = new Date().getMonth() + 1;
  return SPECIES_LIST.filter((s) => s.activeMonths.includes(month)).slice(0, 4);
}

function RadarMap({ spots, selected, onSelect, colors }: {
  spots: Spot[];
  selected: Spot | null;
  onSelect: (s: Spot) => void;
  colors: ReturnType<typeof useColors>;
}) {
  const maxScore = Math.max(...spots.map((s) => s.score));

  return (
    <Svg width={SVG_SIZE} height={SVG_SIZE} viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}>
      <Defs>
        <RadialGradient id="bgGrad" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#1A3654" />
          <Stop offset="100%" stopColor="#0D1B2A" />
        </RadialGradient>
        <RadialGradient id="glow1" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
          <Stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="glow2" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.3" />
          <Stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="glowMed" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#3B82F6" stopOpacity="0.3" />
          <Stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* Background */}
      <Rect width={SVG_SIZE} height={SVG_SIZE} fill="url(#bgGrad)" rx={16} />

      {/* Terrain shapes (dark land masses) */}
      <Path d="M 0 20 Q 60 0 100 40 Q 130 70 90 90 Q 50 110 0 80 Z" fill="#152235" opacity={0.8} />
      <Path d="M 260 0 Q 340 10 340 80 Q 340 130 290 110 Q 260 95 255 55 Z" fill="#152235" opacity={0.7} />
      <Path d="M 0 260 Q 40 240 80 270 Q 110 290 90 340 L 0 340 Z" fill="#152235" opacity={0.8} />
      <Path d="M 220 280 Q 270 260 320 300 Q 340 320 340 340 L 200 340 Z" fill="#1A2E44" opacity={0.6} />
      <Path d="M 130 280 Q 160 310 140 340 L 110 340 Z" fill="#152235" opacity={0.5} />

      {/* Grid circles */}
      {[60, 110, 160].map((r) => (
        <Circle key={r} cx={HALF} cy={HALF} r={r} stroke="#1E3249" strokeWidth={1} fill="none" strokeDasharray="4 6" />
      ))}

      {/* Spot glow + markers */}
      {spots.map((spot) => {
        const { x, y } = toSVG(spot.dlat, spot.dlng);
        const isTop = spot.score === maxScore;
        const isSelected = selected?.id === spot.id;
        const inBounds = x > 20 && x < SVG_SIZE - 20 && y > 20 && y < SVG_SIZE - 20;
        if (!inBounds) return null;
        const glowId = isTop ? 'glow1' : spot.score >= 60 ? 'glowMed' : 'glow2';
        const glowR = isTop ? 36 : 22;

        return (
          <G key={spot.id} onPress={() => { void Haptics.selectionAsync(); onSelect(spot); }}>
            {/* Glow */}
            <Circle cx={x} cy={y} r={glowR} fill={`url(#${glowId})`} />

            {/* Bubble */}
            {isTop ? (
              <>
                <Rect x={x - 26} y={y - 14} width={52} height={28} rx={14} fill="#F59E0B" />
                {isSelected && <Rect x={x - 28} y={y - 16} width={56} height={32} rx={16} fill="none" stroke="#fff" strokeWidth={2} />}
                <SvgText x={x} y={y + 5} textAnchor="middle" fontSize={15} fontWeight="bold" fill="white">{spot.score}</SvgText>
              </>
            ) : (
              <>
                <Rect x={x - 18} y={y - 10} width={36} height={20} rx={10} fill={isSelected ? '#2DD4BF' : 'rgba(255,255,255,0.92)'} />
                {isSelected && <Rect x={x - 20} y={y - 12} width={40} height={24} rx={12} fill="none" stroke="#2DD4BF" strokeWidth={1.5} />}
                <SvgText x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight="bold" fill={isSelected ? '#0D1B2A' : '#1E293B'}>{spot.score}</SvgText>
              </>
            )}
          </G>
        );
      })}

      {/* User location */}
      <Circle cx={HALF} cy={HALF} r={18} fill="#2DD4BF" opacity={0.18} />
      <Circle cx={HALF} cy={HALF} r={10} fill="#2DD4BF" opacity={0.35} />
      <Circle cx={HALF} cy={HALF} r={6} fill="#2DD4BF" />
      <Circle cx={HALF} cy={HALF} r={6} stroke="white" strokeWidth={2} fill="none" />
    </Svg>
  );
}

export default function CarteScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();

  const [spots, setSpots] = useState<Spot[]>([]);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [currentTemp, setCurrentTemp] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const sheetAnim = useRef(new Animated.Value(0)).current;

  const lat = profile.lat ?? 48.8566;
  const lng = profile.lng ?? 2.3522;
  const speciesInSeason = getSpeciesInSeason();

  const load = useCallback(async () => {
    const weather = await fetchWeather(lat, lng, profile.locationName);
    const base = weather
      ? computeBiteScore(weather, (profile.targetSpecies[0] ?? 'brochet') as any, !!profile.lat, false).score
      : 58;
    setCurrentTemp(weather?.current.temperature ?? null);
    setSpots(generateSpots(lat, lng, base));
    setLoading(false);
  }, [lat, lng, profile.locationName, profile.targetSpecies, profile.lat]);

  useEffect(() => { void load(); }, [load]);

  const handleSelect = (spot: Spot) => {
    setSelectedSpot(spot);
    Animated.spring(sheetAnim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 10 }).start();
  };

  const handleDeselect = () => {
    Animated.timing(sheetAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setSelectedSpot(null));
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : 0;
  const sortedSpots = [...spots].sort((a, b) => b.score - a.score);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <View style={[styles.locationPill, { backgroundColor: colors.card }]}>
          <Feather name="map-pin" size={14} color={colors.primary} />
          <Text style={[styles.locationText, { color: colors.foreground }]}>{profile.locationName || 'France'}</Text>
        </View>
        {loading && (
          <View style={[styles.loadingPill, { backgroundColor: colors.muted }]}>
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Chargement...</Text>
          </View>
        )}
      </View>

      {/* Radar Map */}
      <View style={styles.mapContainer}>
        <RadarMap spots={spots} selected={selectedSpot} onSelect={handleSelect} colors={colors} />

        {/* Scale hint */}
        <View style={[styles.scaleLegend, { backgroundColor: colors.card + 'cc' }]}>
          <Text style={[styles.scaleText, { color: colors.mutedForeground }]}>rayon ~2 km</Text>
        </View>
      </View>

      {/* Bottom Sheet */}
      <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: bottomPad + 100 }]}>
        {selectedSpot ? (
          <SpotDetail spot={selectedSpot} temp={currentTemp} speciesInSeason={speciesInSeason} colors={colors} onClose={handleDeselect} />
        ) : (
          <SpotList spots={sortedSpots} onSelect={handleSelect} colors={colors} />
        )}
      </View>
    </View>
  );
}

function SpotDetail({ spot, temp, speciesInSeason, colors, onClose }: {
  spot: Spot;
  temp: number | null;
  speciesInSeason: { id: string; nameFr: string }[];
  colors: ReturnType<typeof useColors>;
  onClose: () => void;
}) {
  const scoreColor = getScoreColor(spot.score);
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.sheetHandle}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
      </View>
      <View style={styles.spotDetailHeader}>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.spotName, { color: colors.foreground }]}>{spot.name}</Text>
        <View style={[styles.distBadge, { backgroundColor: colors.muted }]}>
          <Text style={[styles.distText, { color: colors.mutedForeground }]}>{spot.distKm} km</Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: colors.muted }]}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Score Morsure</Text>
          <Text style={[styles.statValue, { color: scoreColor }]}>{spot.score}</Text>
        </View>
        {temp !== null && (
          <View style={[styles.statBox, { backgroundColor: colors.muted }]}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Temperature</Text>
            <Text style={[styles.statValue, { color: colors.foreground }]}>{Math.round(temp)}°C</Text>
          </View>
        )}
        <View style={[styles.statBox, { backgroundColor: colors.muted }]}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Distance</Text>
          <Text style={[styles.statValue, { color: colors.foreground }]}>{spot.distKm} km</Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ESPECES EN SAISON</Text>
      <View style={styles.speciesRow}>
        {speciesInSeason.map((s) => (
          <View key={s.id} style={[styles.speciesCard, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <Feather name="anchor" size={16} color={colors.primary} />
            <Text style={[styles.speciesName, { color: colors.foreground }]}>{s.nameFr}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.disclaimer, { backgroundColor: colors.muted }]}>
        <Feather name="info" size={12} color={colors.mutedForeground} />
        <Text style={[styles.disclaimerText, { color: colors.mutedForeground }]}>
          Spots generes depuis votre zone. Aucune donnee privee partagee.
        </Text>
      </View>
    </ScrollView>
  );
}

function SpotList({ spots, onSelect, colors }: {
  spots: Spot[];
  onSelect: (s: Spot) => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <>
      <View style={styles.sheetHandle}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
      </View>
      <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Spots proches</Text>
      {spots.slice(0, 6).map((spot, i) => {
        const scoreColor = getScoreColor(spot.score);
        return (
          <TouchableOpacity
            key={spot.id}
            onPress={() => { void Haptics.selectionAsync(); onSelect(spot); }}
            activeOpacity={0.8}
            style={[styles.spotRow, { borderBottomColor: colors.border }]}
          >
            <View>
              <Text style={[styles.spotRowName, { color: colors.foreground }]}>{spot.name}</Text>
              <Text style={[styles.spotRowDist, { color: colors.mutedForeground }]}>{spot.distKm} km</Text>
            </View>
            <View style={styles.spotRowRight}>
              {i === 0 && (
                <View style={[styles.topBadge, { backgroundColor: colors.accent + '22' }]}>
                  <Feather name="star" size={10} color={colors.accent} />
                </View>
              )}
              <Text style={[styles.spotRowScore, { color: scoreColor }]}>{spot.score}</Text>
              <Text style={[styles.spotRowScoreLabel, { color: colors.mutedForeground }]}>Score</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  locationPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  locationText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  loadingPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  loadingText: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  mapContainer: { alignItems: 'center', paddingHorizontal: 16, position: 'relative' },
  scaleLegend: { position: 'absolute', bottom: 8, right: 24, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  scaleText: { fontSize: 10, fontFamily: 'Inter_400Regular' },
  sheet: { flex: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 4, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 12 },
  sheetHandle: { alignItems: 'center', paddingVertical: 8 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  sheetTitle: { fontSize: 17, fontFamily: 'Inter_700Bold', marginBottom: 12 },
  spotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  spotRowName: { fontSize: 15, fontFamily: 'Inter_600SemiBold', marginBottom: 2 },
  spotRowDist: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  spotRowRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  topBadge: { borderRadius: 10, padding: 4 },
  spotRowScore: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  spotRowScoreLabel: { fontSize: 10, fontFamily: 'Inter_400Regular', alignSelf: 'flex-end', marginBottom: 3 },
  spotDetailHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  spotName: { fontSize: 18, fontFamily: 'Inter_700Bold', flex: 1 },
  distBadge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  distText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statBox: { flex: 1, borderRadius: 12, padding: 14, alignItems: 'center' },
  statLabel: { fontSize: 11, fontFamily: 'Inter_400Regular', marginBottom: 4 },
  statValue: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, marginBottom: 10 },
  speciesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  speciesCard: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  speciesName: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  disclaimer: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', borderRadius: 10, padding: 10 },
  disclaimerText: { fontSize: 11, fontFamily: 'Inter_400Regular', flex: 1, lineHeight: 16 },
});
