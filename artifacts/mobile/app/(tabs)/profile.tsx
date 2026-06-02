import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCollection } from '@/context/CollectionContext';
import { useJournal } from '@/context/JournalContext';
import { useProfile } from '@/context/ProfileContext';
import {
  buildProfileMenu,
  buildProfileSummary,
  type ProfileMenuItem,
} from '@/services/profileViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E2EAE6',
  white: '#FFFFFF',
  green: '#19C486',
  greenSoft: '#DDF7EC',
  shadow: '#C8D6D0',
};

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { catches, noCatches } = useJournal();
  const { capturedCount } = useCollection();

  const summary = useMemo(
    () =>
      buildProfileSummary({
        name: profile.name,
        level: profile.level,
        isPro: profile.isPro,
        catchesCount: catches.length,
        spotsCount: catches.length + noCatches.length,
        speciesCount: capturedCount,
      }),
    [capturedCount, catches.length, noCatches.length, profile.isPro, profile.level, profile.name]
  );
  const menu = useMemo(() => buildProfileMenu(), []);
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
          { paddingTop: topPad + 18, paddingBottom: bottomPad + 112 },
        ]}
      >
        <View style={styles.profileCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{summary.initial}</Text>
            </View>
            <View style={styles.identityCopy}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={styles.name}>{summary.name}</Text>
                <View style={styles.proBadge}>
                  <Feather name="tag" size={10} color={UI.white} />
                  <Text style={styles.proText}>PRO</Text>
                </View>
              </View>
              <Text numberOfLines={1} style={styles.subtitle}>Pêcheur · {summary.levelLabel}</Text>
            </View>
            <TouchableOpacity activeOpacity={0.84} onPress={() => router.push('/settings' as never)} style={styles.editButton}>
              <Feather name="edit-2" size={16} color={UI.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.cardDivider} />

          <View style={styles.statsRow}>
            <ProfileStat value={summary.catches} label="Prises" />
            <View style={styles.statDivider} />
            <ProfileStat value={summary.spots} label="Spots" />
            <View style={styles.statDivider} />
            <ProfileStat value={summary.species} label="Espèces" />
          </View>
        </View>

        <View style={styles.menuCard}>
          {menu.map((item, index) => (
            <MenuRow
              key={item.title}
              item={item}
              last={index === menu.length - 1}
              onPress={() => router.push(item.route as never)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function ProfileStat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuRow({
  item,
  last,
  onPress,
}: {
  item: ProfileMenuItem;
  last: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={[styles.menuRow, !last ? styles.menuBorder : null]}>
      <View style={styles.menuIcon}>
        <Feather name={item.icon} size={19} color={UI.green} />
      </View>
      <Text style={styles.menuTitle}>{item.title}</Text>
      <Feather name="chevron-right" size={21} color={UI.subtle} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  content: {
    paddingHorizontal: 23,
  },
  profileCard: {
    borderRadius: 17,
    paddingHorizontal: 17,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.32,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: 4 },
    }),
  },
  identityRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#48D39B',
  },
  avatarText: {
    color: '#071C14',
    fontFamily: 'Inter_900Black',
    fontSize: 24,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
    marginRight: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  name: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 20,
    lineHeight: 24,
  },
  proBadge: {
    height: 21,
    paddingHorizontal: 8,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: UI.green,
  },
  proText: {
    color: UI.white,
    fontFamily: 'Inter_900Black',
    fontSize: 10,
  },
  subtitle: {
    marginTop: 4,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF3F0',
  },
  cardDivider: {
    height: 1,
    marginTop: 14,
    marginBottom: 8,
    backgroundColor: UI.line,
  },
  statsRow: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 18,
    lineHeight: 21,
  },
  statLabel: {
    marginTop: 3,
    color: UI.subtle,
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: UI.line,
  },
  menuCard: {
    marginTop: 14,
    borderRadius: 17,
    paddingHorizontal: 16,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.27,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 4 },
    }),
  },
  menuRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  menuTitle: {
    flex: 1,
    marginLeft: 14,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 15,
  },
});
