import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useJournal } from '@/context/JournalContext';
import {
  buildJournalViewEntries,
  formatWeight,
  type JournalViewEntry,
} from '@/services/journalViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6D7A73',
  subtle: '#A4AEA9',
  line: '#E0E8E4',
  white: '#FFFFFF',
  green: '#19C486',
  red: '#DC5C53',
  shadow: '#C8D6D0',
  overlay: 'rgba(55,86,70,0.58)',
};

export default function CatchDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const { catches } = useJournal();
  const [favorite, setFavorite] = useState(true);

  const entries = useMemo(() => buildJournalViewEntries(catches), [catches]);
  const entry = useMemo(
    () => entries.find((item) => item.id === params.id) ?? entries[0],
    [entries, params.id]
  );

  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  if (!entry) return null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={[entry.color, '#EEF5F1', UI.bg]}
        locations={[0, 0.42, 1]}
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
        <View style={styles.header}>
          <RoundButton icon="chevron-left" onPress={() => router.back()} />
          <View style={styles.headerActions}>
            <RoundButton
              icon="heart"
              filled={favorite}
              onPress={() => setFavorite((current) => !current)}
            />
            <RoundButton
              icon="share"
              onPress={() => {
                void Share.share({ message: `${entry.species} - ${entry.lengthLabel} - ${entry.weightLabel}` });
              }}
            />
          </View>
        </View>

        <View style={styles.heroMark}>
          <FishMark width={18} height={12} color="rgba(19,35,30,0.14)" />
          <Text style={styles.heroLabel}>PHOTO  -  CAPTURE</Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>{entry.species}</Text>
          <Text style={styles.date}>{entry.dateLabel}</Text>
        </View>

        <View style={styles.metrics}>
          <ValueCard
            icon="edit-2"
            value={entry.lengthCm === null ? 'Non renseigne' : `${entry.lengthCm}`}
            unit={entry.lengthCm === null ? '' : 'cm'}
            label="Taille"
          />
          <ValueCard
            icon="briefcase"
            value={entry.weightKg === null ? 'Non renseigne' : formatWeight(entry.weightKg)}
            unit={entry.weightKg === null ? '' : 'kg'}
            label="Poids"
          />
        </View>

        <View style={styles.infoCard}>
          <InfoRow icon="map-pin" label="Lieu" value={entry.location} />
          <InfoRow icon="target" label="Technique" value={entry.technique} />
          <InfoRow icon="flag" label="Espèce" value={entry.species} last />
        </View>

        <View style={styles.notesCard}>
          <Text style={styles.notesLabel}>NOTES</Text>
          <Text style={styles.notesText}>{entry.notes}</Text>
        </View>

        <View style={styles.actions}>
          <ActionButton icon="edit-2" label="Modifier" onPress={() => router.push('/catch-modal')} />
          <ActionButton
            icon="book-open"
            label="Fiche espèce"
            onPress={() => router.push({ pathname: '/species-detail', params: { id: entry.speciesKey } })}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function RoundButton({
  icon,
  filled,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  filled?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.roundButton}>
      <Feather name={icon} size={20} color={UI.white} fill={filled ? UI.white : 'transparent'} />
    </TouchableOpacity>
  );
}

function ValueCard({
  icon,
  value,
  unit,
  label,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  value: string;
  unit: string;
  label: string;
}) {
  return (
    <View style={styles.valueCard}>
      <Feather name={icon} size={15} color={UI.green} />
      <View style={styles.valueLine}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>{value}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
      <Text style={styles.valueLabel}>{label}</Text>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last ? styles.infoBorder : null]}>
      <Feather name={icon} size={16} color={UI.green} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={styles.actionButton}>
      <Feather name={icon} size={17} color={UI.ink} />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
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
    paddingHorizontal: 30,
  },
  header: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  roundButton: {
    width: 35,
    height: 35,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.overlay,
  },
  heroMark: {
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    marginTop: 12,
    color: 'rgba(19,35,30,0.14)',
    fontFamily: 'Inter_900Black',
    fontSize: 9,
    letterSpacing: 0,
  },
  titleBlock: {
    marginTop: 4,
    marginBottom: 26,
  },
  title: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 27,
    lineHeight: 31,
  },
  date: {
    marginTop: 2,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
  },
  metrics: {
    flexDirection: 'row',
    gap: 10,
  },
  valueCard: {
    flex: 1,
    height: 88,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.28,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 3 },
    }),
  },
  valueLine: {
    marginTop: 11,
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 18,
  },
  unit: {
    marginLeft: 6,
    color: UI.ink,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  valueLabel: {
    marginTop: 1,
    color: UI.subtle,
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  infoCard: {
    marginTop: 14,
    borderRadius: 17,
    paddingHorizontal: 16,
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
  infoRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoBorder: {
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  infoLabel: {
    width: 102,
    marginLeft: 13,
    color: UI.muted,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
  infoValue: {
    flex: 1,
    color: UI.ink,
    textAlign: 'right',
    fontFamily: 'Inter_900Black',
    fontSize: 13,
  },
  notesCard: {
    marginTop: 12,
    borderRadius: 17,
    padding: 15,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
  },
  notesLabel: {
    color: UI.subtle,
    fontFamily: 'Inter_900Black',
    fontSize: 12,
  },
  notesText: {
    marginTop: 8,
    color: UI.ink,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  actions: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    height: 58,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(255,255,255,0.32)',
  },
  actionText: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
  },
});
