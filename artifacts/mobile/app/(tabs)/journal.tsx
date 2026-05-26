import React, { useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCollection } from '@/context/CollectionContext';
import { useJournal, JournalEntry } from '@/context/JournalContext';
import { useColors } from '@/hooks/useColors';
import { CatchCard } from '@/components/CatchCard';
import { EmptyState } from '@/components/EmptyState';

type Tab = 'all' | 'catch' | 'no_catch' | 'collection';

export default function JournalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { entries, catches, noCatches, deleteEntry } = useJournal();
  const { entries: collectionEntries } = useCollection();
  const [activeTab, setActiveTab] = useState<Tab>('all');

  const data: JournalEntry[] =
    activeTab === 'catch' ? catches : activeTab === 'no_catch' ? noCatches : entries;

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : 0;

  const tabLabel = { all: 'Tout', catch: 'Captures', no_catch: 'Bredouilles', collection: 'Collection' };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>Journal</Text>
          <View style={styles.stats}>
            <View style={[styles.statPill, { backgroundColor: colors.scoreHigh + '22' }]}>
              <Text style={[styles.statText, { color: colors.scoreHigh }]}>{catches.length} prises</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: colors.muted }]}>
              <Text style={[styles.statText, { color: colors.mutedForeground }]}>{noCatches.length} bredouilles</Text>
            </View>
          </View>
        </View>
        <View style={[styles.tabs, { backgroundColor: colors.muted }]}>
          {(['all', 'catch', 'no_catch', 'collection'] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => { void Haptics.selectionAsync(); setActiveTab(t); }}
              style={[styles.tab, { backgroundColor: activeTab === t ? colors.card : 'transparent' }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, { color: activeTab === t ? colors.foreground : colors.mutedForeground }]}>
                {tabLabel[t]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {activeTab === 'collection' ? (
        <FlatList
          data={collectionEntries}
          keyExtractor={(item) => item.speciesKey}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad + 100 },
            collectionEntries.length === 0 && { flex: 1 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="award"
              title="Collection vide"
              subtitle="Scannez votre premiere prise pour debloquer une espece."
            />
          }
          renderItem={({ item }) => (
            <View style={[styles.collectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.collectionHeader}>
                <Text style={[styles.collectionName, { color: colors.foreground }]}>{item.displayName}</Text>
                <View style={[styles.rarityPill, { backgroundColor: colors.accent + '22' }]}>
                  <Text style={[styles.rarityText, { color: colors.accent }]}>{item.rarityTier}</Text>
                </View>
              </View>
              <Text style={[styles.collectionMeta, { color: colors.mutedForeground }]}>
                {item.captureCount} capture(s) | meilleur {item.bestLengthCm ?? '-'} cm | {item.bestWeightKg ?? '-'} kg
              </Text>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad + 100 },
            data.length === 0 && { flex: 1 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon={activeTab === 'catch' ? 'anchor' : activeTab === 'no_catch' ? 'minus-circle' : 'book'}
              title="Aucune entree"
              subtitle="Ajoutez votre premiere sortie depuis l'ecran d'accueil."
            />
          }
          renderItem={({ item }) => (
            <CatchCard
              entry={item}
              onDelete={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                void deleteEntry(item.id);
              }}
            />
          )}
        />
      )}

      {activeTab !== 'collection' ? <View style={[styles.fab, { bottom: bottomPad + 90 }]}>
        <TouchableOpacity
          style={[styles.fabBtn, { backgroundColor: colors.scoreHigh }]}
          onPress={() => router.push('/catch-modal')}
          activeOpacity={0.8}
        >
          <Feather name="plus" size={22} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.fabBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
          onPress={() => router.push('/no-catch-modal')}
          activeOpacity={0.8}
        >
          <Feather name="minus" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 26, fontFamily: 'Inter_700Bold' },
  stats: { flexDirection: 'row', gap: 6 },
  statPill: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  statText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  tabs: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  tabText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  list: { padding: 16, gap: 0 },
  collectionCard: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10 },
  collectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  collectionName: { fontSize: 16, fontFamily: 'Inter_700Bold', flex: 1 },
  collectionMeta: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 6 },
  rarityPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  rarityText: { fontSize: 11, fontFamily: 'Inter_700Bold' },
  fab: {
    position: 'absolute',
    right: 16,
    flexDirection: 'column',
    gap: 8,
  },
  fabBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
});
