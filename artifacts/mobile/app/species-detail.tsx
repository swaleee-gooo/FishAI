import { Feather } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { fetchSpeciesCatalogItem } from '@/services/speciesCatalogBackend';
import type { SpeciesCatalogItem } from '@/services/speciesCatalogViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6A7770',
  subtle: '#9FAAA4',
  line: '#DDE8E3',
  white: '#FFFFFF',
  green: '#19C486',
  greenDark: '#16AC75',
  greenSoft: '#DDF7EC',
  shadow: '#C8D6D0',
  overlay: 'rgba(55,86,70,0.58)',
};

type SpeciesTab = 'infos' | 'habitat' | 'technique';

interface SpeciesUiData {
  id: string;
  name: string;
  scientificName: string;
  color: string;
  imageUrl?: string | null;
  maxLengthCm: number;
  maxWeightKg: number;
  rarity: string;
  season: string;
  info: string;
  habitat: string;
  technique: string;
}

const SPECIES_UI: Record<string, SpeciesUiData> = {
  brochet: {
    id: 'brochet',
    name: 'Brochet',
    scientificName: 'Esox lucius',
    color: '#A9C7B6',
    maxLengthCm: 120,
    maxWeightKg: 15,
    rarity: '3/5',
    season: 'Automne-\nHiver',
    info: 'Le brochet est un poisson carnassier très recherché. Il atteint jusqu’à 120 cm pour 15 kg. Meilleure saison : automne-hiver.',
    habitat: 'Lacs et rivières lentes, herbiers',
    technique: 'Leurres souples près des bordures à l’aube.',
  },
  perche: {
    id: 'perche',
    name: 'Perche',
    scientificName: 'Perca fluviatilis',
    color: '#9FC6B6',
    maxLengthCm: 50,
    maxWeightKg: 3,
    rarity: '2/5',
    season: 'Printemps-\nÉté',
    info: 'La perche chasse souvent en bancs près des bordures, pontons et herbiers.',
    habitat: 'Bordures, herbiers, zones d’ombre',
    technique: 'Petits shads, dropshot et animations lentes.',
  },
  carpe: {
    id: 'carpe',
    name: 'Carpe',
    scientificName: 'Cyprinus carpio',
    color: '#CAB28B',
    maxLengthCm: 110,
    maxWeightKg: 30,
    rarity: '3/5',
    season: 'Printemps-\nAutomne',
    info: 'La carpe fréquente les zones calmes riches en nourriture naturelle.',
    habitat: 'Étangs, anses calmes, fonds meubles',
    technique: 'Amorçage précis, maïs, bouillettes et discrétion.',
  },
  sandre: {
    id: 'sandre',
    name: 'Sandre',
    scientificName: 'Sander lucioperca',
    color: '#B2C0A5',
    maxLengthCm: 100,
    maxWeightKg: 12,
    rarity: '4/5',
    season: 'Automne-\nHiver',
    info: 'Le sandre aime les cassures, fonds durs et zones à faible luminosité.',
    habitat: 'Cassures, fonds durs, structures',
    technique: 'Shad naturel près du fond, animation lente.',
  },
  truite: {
    id: 'truite',
    name: 'Truite',
    scientificName: 'Salmo trutta',
    color: '#C8A180',
    maxLengthCm: 80,
    maxWeightKg: 6,
    rarity: '3/5',
    season: 'Printemps-\nÉté',
    info: 'La truite recherche les eaux fraîches, oxygénées et les veines de courant.',
    habitat: 'Courants, caches, zones fraîches',
    technique: 'Cuillères, petits poissons nageurs et dérive naturelle.',
  },
};

function seasonLabel(seasons?: string[]): string {
  if (!seasons || seasons.length === 0) return 'Toute\nSaison';
  const labels: Record<string, string> = {
    spring: 'Printemps',
    summer: 'Ete',
    autumn: 'Automne',
    winter: 'Hiver',
  };
  return seasons.slice(0, 2).map((season) => labels[season] ?? season).join('-\n');
}

function rarityLabel(rarity?: string | null): string {
  if (rarity === 'rare') return '4/5';
  if (rarity === 'uncommon') return '3/5';
  if (rarity === 'common') return '2/5';
  return '3/5';
}

function catalogItemToUi(item: SpeciesCatalogItem): SpeciesUiData {
  return {
    id: item.id,
    name: item.name,
    scientificName: item.scientificName,
    color: item.color,
    imageUrl: item.imageUrl,
    maxLengthCm: item.maxLengthCm || 0,
    maxWeightKg: item.maxWeightKg || 0,
    rarity: rarityLabel(item.rarity),
    season: seasonLabel(item.activeSeasons),
    info:
      item.description ||
      `${item.name} est reference dans le catalogue Fish AI avec ses donnees techniques, habitats et sources ouvertes.`,
    habitat: item.habitat || item.commonNames?.slice(0, 3).join(', ') || 'Habitat precise selon les donnees locales.',
    technique: item.technique || 'Technique a adapter aux conditions du spot et a la saison.',
  };
}

export default function SpeciesDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const [activeTab, setActiveTab] = useState<SpeciesTab>('infos');
  const [backendSpecies, setBackendSpecies] = useState<SpeciesCatalogItem | null>(null);

  useEffect(() => {
    const id = String(params.id ?? 'brochet');
    let mounted = true;
    fetchSpeciesCatalogItem(id).then((item) => {
      if (mounted) setBackendSpecies(item);
    });
    return () => {
      mounted = false;
    };
  }, [params.id]);

  const species = useMemo(() => {
    if (backendSpecies) return catalogItemToUi(backendSpecies);
    const key = String(params.id ?? 'brochet').split(':').pop() ?? 'brochet';
    return SPECIES_UI[key] ?? SPECIES_UI.brochet;
  }, [backendSpecies, params.id]);

  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={[species.color, '#EFF6F2', UI.bg]}
        locations={[0, 0.44, 1]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 12, paddingBottom: bottomPad + 28 },
        ]}
      >
        <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={22} color={UI.white} />
        </TouchableOpacity>

        <View style={styles.heroMark}>
          {species.imageUrl ? (
            <ExpoImage source={{ uri: species.imageUrl }} style={styles.heroImage} contentFit="contain" transition={160} />
          ) : (
            <FishMark width={18} height={12} color="rgba(19,35,30,0.14)" />
          )}
          <Text style={styles.heroLabel}>ILLUSTRATION  -  {species.name.toUpperCase()}</Text>
        </View>

        <View style={styles.titleBlock}>
          <View style={styles.nearPill}>
            <Feather name="map-pin" size={10} color={UI.white} />
            <Text style={styles.nearText}>Près de toi</Text>
          </View>
          <Text style={styles.title}>{species.name}</Text>
          <Text style={styles.scientific}>{species.scientificName}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.stats}>
          <StatCard icon="edit-2" value={`${species.maxLengthCm}`} unit="cm" />
          <StatCard icon="briefcase" value={`${species.maxWeightKg}`} unit="kg" />
          <StatCard icon="star" value={species.rarity} />
          <StatCard icon="calendar" value={species.season} />
        </View>

        <View style={styles.tabs}>
          <TabButton label="Infos" tab="infos" active={activeTab === 'infos'} onPress={setActiveTab} />
          <TabButton label="Habitat" tab="habitat" active={activeTab === 'habitat'} onPress={setActiveTab} />
          <TabButton label="Technique" tab="technique" active={activeTab === 'technique'} onPress={setActiveTab} />
        </View>

        <InfoPanel species={species} activeTab={activeTab} />

        <Text style={styles.sectionTitle}>Où le trouver</Text>
        <View style={styles.spots}>
          <SpotRow name="Lac de Saint-Cassien" meta="12  km · Lac" score={88} />
          <SpotRow name="Réservoir Sainte-Croix" meta="44  km · Réservoir" score={79} />
        </View>

        <TouchableOpacity activeOpacity={0.86} onPress={() => router.push('/fish-scan')} style={styles.scanButton}>
          <Feather name="maximize" size={18} color="#041C14" />
          <Text style={styles.scanText}>Scanner cette espèce</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function StatCard({
  icon,
  value,
  unit,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  value: string;
  unit?: string;
}) {
  return (
    <View style={styles.statCard}>
      <Feather name={icon} size={15} color={UI.green} />
      <View style={styles.statValueLine}>
        <Text style={styles.statValue}>{value}</Text>
        {unit ? <Text style={styles.statUnit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

function TabButton({
  label,
  tab,
  active,
  onPress,
}: {
  label: string;
  tab: SpeciesTab;
  active: boolean;
  onPress: (tab: SpeciesTab) => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={() => onPress(tab)}
      style={[styles.tabButton, active ? styles.tabButtonActive : null]}
    >
      <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>{label}</Text>
    </TouchableOpacity>
  );
}

function InfoPanel({ species, activeTab }: { species: SpeciesUiData; activeTab: SpeciesTab }) {
  if (activeTab === 'infos') {
    return (
      <View style={styles.textPanel}>
        <Text style={styles.panelText}>{species.info}</Text>
      </View>
    );
  }

  const icon = activeTab === 'habitat' ? 'navigation' : 'target';
  const text = activeTab === 'habitat' ? species.habitat : species.technique;
  return (
    <View style={styles.compactPanel}>
      <Feather name={icon} size={19} color={UI.green} />
      <Text style={styles.compactPanelText}>{text}</Text>
    </View>
  );
}

function SpotRow({ name, meta, score }: { name: string; meta: string; score: number }) {
  return (
    <View style={styles.spotRow}>
      <View style={styles.spotIcon}>
        <Feather name="map-pin" size={17} color={UI.green} />
      </View>
      <View style={styles.spotCopy}>
        <Text numberOfLines={1} style={styles.spotName}>{name}</Text>
        <Text numberOfLines={1} style={styles.spotMeta}>{meta}</Text>
      </View>
      <View style={styles.spotScore}>
        <Text style={styles.spotScoreText}>{score}</Text>
      </View>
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
    paddingHorizontal: 24,
  },
  backButton: {
    width: 35,
    height: 35,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.overlay,
  },
  heroMark: {
    height: 60,
    marginTop: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    width: 112,
    height: 46,
    opacity: 0.76,
  },
  heroLabel: {
    marginTop: 12,
    color: 'rgba(19,35,30,0.14)',
    fontFamily: 'Inter_900Black',
    fontSize: 9,
    letterSpacing: 0,
  },
  titleBlock: {
    marginTop: 21,
  },
  nearPill: {
    alignSelf: 'flex-start',
    height: 22,
    paddingHorizontal: 9,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: UI.green,
  },
  nearText: {
    color: UI.white,
    fontFamily: 'Inter_900Black',
    fontSize: 11,
  },
  title: {
    marginTop: 12,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 27,
    lineHeight: 31,
  },
  scientific: {
    marginTop: 1,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    marginHorizontal: -24,
    marginTop: 12,
    backgroundColor: UI.line,
  },
  stats: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    height: 73,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.18,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 2 },
    }),
  },
  statValueLine: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  statValue: {
    color: UI.ink,
    textAlign: 'center',
    fontFamily: 'Inter_900Black',
    fontSize: 13,
    lineHeight: 15,
  },
  statUnit: {
    marginLeft: 1,
    color: UI.muted,
    fontFamily: 'Inter_700Bold',
    fontSize: 8,
  },
  tabs: {
    height: 38,
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  tabButtonActive: {
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.25,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 2 },
    }),
  },
  tabText: {
    color: UI.subtle,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 13,
  },
  tabTextActive: {
    color: UI.ink,
  },
  textPanel: {
    marginTop: 17,
    minHeight: 93,
    borderRadius: 16,
    padding: 15,
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
  },
  panelText: {
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 22,
  },
  compactPanel: {
    marginTop: 17,
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
  },
  compactPanelText: {
    flex: 1,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  sectionTitle: {
    marginTop: 20,
    marginBottom: 11,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 18,
  },
  spots: {
    gap: 10,
  },
  spotRow: {
    minHeight: 61,
    borderRadius: 17,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
  },
  spotIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  spotCopy: {
    flex: 1,
    marginLeft: 13,
  },
  spotName: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 15,
  },
  spotMeta: {
    marginTop: 2,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },
  spotScore: {
    minWidth: 31,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  spotScoreText: {
    color: UI.greenDark,
    fontFamily: 'Inter_900Black',
    fontSize: 12,
  },
  scanButton: {
    height: 49,
    marginTop: 21,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: UI.green,
    ...Platform.select({
      ios: {
        shadowColor: UI.green,
        shadowOpacity: 0.35,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 9 },
      },
      android: { elevation: 4 },
    }),
  },
  scanText: {
    color: '#041C14',
    fontFamily: 'Inter_900Black',
    fontSize: 16,
  },
});
