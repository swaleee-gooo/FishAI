import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useCollection } from '@/context/CollectionContext';
import { useJournal } from '@/context/JournalContext';
import {
  buildCollectionViewEntries,
  buildJournalViewEntries,
  buildNoCatchViewEntries,
  formatWeight,
  getJournalMetrics,
  type CollectionViewEntry,
  type JournalViewEntry,
  type NoCatchViewEntry,
} from '@/services/journalViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E5ECE8',
  white: '#FFFFFF',
  green: '#19C486',
  red: '#DC5C53',
  shadow: '#C8D6D0',
};

type ViewMode = 'list' | 'grid';
type Tab = 'all' | 'favorites' | 'no_catches' | 'collection';

export default function JournalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { catches, noCatches } = useJournal();
  const { entries: collection } = useCollection();
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [activeTab, setActiveTab] = useState<Tab>('all');

  const entries = useMemo(() => buildJournalViewEntries(catches), [catches]);
  const noCatchEntries = useMemo(() => buildNoCatchViewEntries(noCatches), [noCatches]);
  const collectionEntries = useMemo(() => buildCollectionViewEntries(collection), [collection]);
  const visibleEntries = useMemo(
    () => (activeTab === 'favorites' ? entries.filter((entry) => entry.favorite) : entries),
    [activeTab, entries]
  );
  const metrics = useMemo(() => getJournalMetrics(entries), [entries]);
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 30 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 12, paddingBottom: bottomPad + 112 },
        ]}
      >
        <View style={styles.header}>
          <IconButton icon="chevron-left" onPress={() => router.back()} />
          <IconButton
            icon={viewMode === 'list' ? 'grid' : 'list'}
            onPress={() => setViewMode((current) => (current === 'list' ? 'grid' : 'list'))}
          />
        </View>

        <Text style={styles.title}>Journal</Text>

        <View style={styles.metrics}>
          <MetricCard value={`${metrics.catches}`} label="Prises" />
          <MetricCard value={`${metrics.recordCm}`} unit="cm" label="Record" />
          <MetricCard value={formatWeight(metrics.totalKg)} unit="kg" label="Total" />
        </View>

        <View style={styles.segment}>
          <SegmentButton label="Toutes" active={activeTab === 'all'} onPress={() => setActiveTab('all')} />
          <SegmentButton label="Favoris" active={activeTab === 'favorites'} onPress={() => setActiveTab('favorites')} />
          <SegmentButton label="Bredouilles" active={activeTab === 'no_catches'} onPress={() => setActiveTab('no_catches')} />
          <SegmentButton label="Collection" active={activeTab === 'collection'} onPress={() => setActiveTab('collection')} />
        </View>

        {(activeTab === 'all' || activeTab === 'favorites') && visibleEntries.length === 0 ? (
          <EmptyJournalState
            icon="book-open"
            title={activeTab === 'favorites' ? 'Aucun favori' : 'Aucune capture'}
            subtitle="Scannez ou ajoutez une prise pour construire votre journal reel."
          />
        ) : null}

        {(activeTab === 'all' || activeTab === 'favorites') && viewMode === 'list' ? (
          <View style={styles.list}>
            {visibleEntries.map((entry) => (
              <ListEntry key={entry.id} entry={entry} />
            ))}
          </View>
        ) : null}

        {(activeTab === 'all' || activeTab === 'favorites') && viewMode === 'grid' ? (
          <View style={styles.grid}>
            {visibleEntries.map((entry) => (
              <GridEntry key={entry.id} entry={entry} />
            ))}
          </View>
        ) : null}

        {activeTab === 'no_catches' ? (
          noCatchEntries.length > 0 ? (
            <View style={styles.list}>
              {noCatchEntries.map((entry) => <NoCatchCard key={entry.id} entry={entry} />)}
            </View>
          ) : (
            <EmptyJournalState
              icon="slash"
              title="Aucune bredouille"
              subtitle="Enregistrez aussi les sorties sans prise: elles ameliorent les recommandations."
            />
          )
        ) : null}

        {activeTab === 'collection' ? (
          collectionEntries.length > 0 ? (
            <View style={styles.grid}>
              {collectionEntries.map((entry) => <CollectionCard key={entry.id} entry={entry} />)}
            </View>
          ) : (
            <EmptyJournalState
              icon="award"
              title="Collection vide"
              subtitle="Chaque nouvelle espece scannee debloque une fiche et vos records."
            />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function IconButton({
  icon,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.iconButton}>
      <Feather name={icon} size={21} color={UI.ink} />
    </TouchableOpacity>
  );
}

function MetricCard({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={styles.metricCard}>
      <View style={styles.metricValueRow}>
        <Text style={styles.metricValue}>{value}</Text>
        {unit ? <Text style={styles.metricUnit}>{unit}</Text> : null}
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function SegmentButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={[styles.segmentButton, active ? styles.segmentButtonActive : null]}>
      <Text style={[styles.segmentText, active ? styles.segmentTextActive : null]}>{label}</Text>
    </TouchableOpacity>
  );
}

function ListEntry({ entry }: { entry: JournalViewEntry }) {
  const router = useRouter();
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={styles.listCard}
      onPress={() => router.push(`/catch-detail?id=${encodeURIComponent(entry.id)}` as never)}
    >
      <FishThumb color={entry.color} style={styles.thumb} />
      <View style={styles.listCopy}>
        <View style={styles.listNameRow}>
          <Text numberOfLines={1} style={styles.entryName}>{entry.species}</Text>
          {entry.favorite ? <Feather name="heart" size={12} color={UI.red} fill={UI.red} /> : null}
        </View>
        <Text numberOfLines={1} style={styles.entryLocation}>{entry.location}</Text>
        <Text numberOfLines={1} style={styles.entryMeta}>
          {entry.lengthLabel}  ·  {entry.weightLabel}  ·  {entry.dateLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function GridEntry({ entry }: { entry: JournalViewEntry }) {
  const router = useRouter();
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.gridCard, { backgroundColor: entry.color }]}
      onPress={() => router.push(`/catch-detail?id=${encodeURIComponent(entry.id)}` as never)}
    >
      <PatternOverlay opacity={0.17} />
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(19,35,30,0.46)']}
        start={{ x: 0.5, y: 0.2 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {entry.favorite ? (
        <Feather name="heart" size={13} color={UI.white} fill={UI.white} style={styles.gridHeart} />
      ) : null}
      <View style={styles.gridFish}>
        <FishMark width={58} height={34} color="rgba(255,255,255,0.9)" />
      </View>
      <View style={styles.gridCopy}>
        <Text numberOfLines={1} style={styles.gridName}>{entry.species}</Text>
        <Text numberOfLines={1} style={styles.gridMeta}>
          {entry.lengthLabel}  ·  {entry.weightLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function NoCatchCard({ entry }: { entry: NoCatchViewEntry }) {
  return (
    <View style={styles.noCatchCard}>
      <View style={styles.noCatchIcon}>
        <Feather name="slash" size={18} color={UI.green} />
      </View>
      <View style={styles.listCopy}>
        <Text numberOfLines={1} style={styles.entryName}>Sortie bredouille</Text>
        <Text numberOfLines={1} style={styles.entryLocation}>{entry.location} - {entry.durationLabel}</Text>
        <Text numberOfLines={1} style={styles.entryMeta}>{entry.activity} - {entry.dateLabel}</Text>
      </View>
    </View>
  );
}

function CollectionCard({ entry }: { entry: CollectionViewEntry }) {
  const router = useRouter();
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.gridCard, { backgroundColor: entry.color }]}
      onPress={() => router.push({ pathname: '/species-detail', params: { id: entry.id } })}
    >
      <PatternOverlay opacity={0.17} />
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(19,35,30,0.46)']}
        start={{ x: 0.5, y: 0.2 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.collectionBadge}>{entry.rarity}</Text>
      <View style={styles.gridFish}>
        <FishMark width={58} height={34} color="rgba(255,255,255,0.9)" />
      </View>
      <View style={styles.gridCopy}>
        <Text numberOfLines={1} style={styles.gridName}>{entry.species}</Text>
        <Text numberOfLines={1} style={styles.gridMeta}>
          {entry.captures} prises - {entry.bestLengthLabel} - {entry.bestWeightLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function EmptyJournalState({
  icon,
  title,
  subtitle,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.emptyCard}>
      <Feather name={icon} size={28} color={UI.subtle} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
    </View>
  );
}

function FishThumb({ color, style }: { color: string; style?: ViewStyle }) {
  return (
    <View style={[styles.fishThumb, { backgroundColor: color }, style]}>
      <PatternOverlay opacity={0.16} />
      <FishMark width={36} height={24} color="rgba(255,255,255,0.88)" />
    </View>
  );
}

function PatternOverlay({ opacity }: { opacity: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 15 }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.patternLine,
            {
              left: index * 12 - 42,
              opacity,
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
    paddingHorizontal: 20,
  },
  header: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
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
  title: {
    marginTop: 14,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: 0,
  },
  metrics: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 11,
  },
  metricCard: {
    flex: 1,
    height: 61,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.04)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.27,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 3 },
    }),
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  metricValue: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 18,
    lineHeight: 21,
  },
  metricUnit: {
    marginLeft: 5,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
  metricLabel: {
    marginTop: 4,
    color: UI.subtle,
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  segment: {
    height: 36,
    marginTop: 18,
    marginBottom: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  segmentButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  segmentButtonActive: {
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.26,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 2 },
    }),
  },
  segmentText: {
    color: UI.subtle,
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 11,
  },
  segmentTextActive: {
    color: UI.ink,
  },
  list: {
    gap: 10,
  },
  listCard: {
    minHeight: 72,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
      },
      android: { elevation: 3 },
    }),
  },
  noCatchCard: {
    minHeight: 72,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.24,
        shadowRadius: 13,
        shadowOffset: { width: 0, height: 7 },
      },
      android: { elevation: 3 },
    }),
  },
  noCatchIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DDF7EC',
  },
  thumb: {
    width: 50,
    height: 50,
    borderRadius: 14,
  },
  fishThumb: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCopy: {
    flex: 1,
    marginLeft: 13,
    minWidth: 0,
  },
  listNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  entryName: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    lineHeight: 18,
  },
  entryLocation: {
    marginTop: 3,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 15,
  },
  entryMeta: {
    marginTop: 4,
    color: UI.subtle,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    lineHeight: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  gridCard: {
    width: '48.6%',
    height: 164,
    borderRadius: 15,
    overflow: 'hidden',
    padding: 12,
    justifyContent: 'flex-end',
  },
  gridHeart: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
  },
  collectionBadge: {
    position: 'absolute',
    top: 11,
    right: 11,
    zIndex: 2,
    color: UI.white,
    fontFamily: 'Inter_900Black',
    fontSize: 10,
  },
  gridFish: {
    position: 'absolute',
    top: 46,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  gridCopy: {
    zIndex: 2,
  },
  gridName: {
    color: UI.white,
    fontFamily: 'Inter_900Black',
    fontSize: 15,
    lineHeight: 18,
  },
  gridMeta: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.88)',
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 11,
    lineHeight: 14,
  },
  patternLine: {
    position: 'absolute',
    top: -32,
    width: 1,
    height: 250,
    backgroundColor: UI.white,
    transform: [{ rotate: '28deg' }],
  },
  emptyCard: {
    minHeight: 190,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
  },
  emptyTitle: {
    marginTop: 12,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 17,
  },
  emptySubtitle: {
    marginTop: 6,
    color: UI.muted,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
});
