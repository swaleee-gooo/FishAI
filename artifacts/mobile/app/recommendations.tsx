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

import { buildTipsCards, type TipCard } from '@/services/hubPagesViewModel';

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

export default function RecommendationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cards = useMemo(() => buildTipsCards(), []);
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
          { paddingTop: topPad + 14, paddingBottom: bottomPad + 34 },
        ]}
      >
        <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={22} color={UI.ink} />
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.title}>Conseils</Text>
          <Text style={styles.subtitle}>Progresse à chaque sortie</Text>
        </View>

        <View style={styles.list}>
          {cards.map((card) => (
            <TipRow key={card.title} card={card} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function TipRow({ card }: { card: TipCard }) {
  return (
    <TouchableOpacity activeOpacity={0.86} style={styles.card}>
      <View style={styles.iconBox}>
        <Feather name={card.icon} size={27} color={UI.green} />
      </View>
      <View style={styles.cardCopy}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{card.tag}</Text>
        </View>
        <Text numberOfLines={1} style={styles.cardTitle}>{card.title}</Text>
        <View style={styles.timeRow}>
          <Feather name="clock" size={12} color={UI.subtle} />
          <Text style={styles.timeText}>{card.minutes} min</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: UI.bg,
  },
  content: {
    paddingHorizontal: 28,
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
        shadowOpacity: 0.22,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 2 },
    }),
  },
  heading: {
    marginTop: 15,
    marginBottom: 15,
  },
  title: {
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 2,
    color: UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
  },
  list: {
    gap: 13,
  },
  card: {
    minHeight: 81,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: UI.shadow,
        shadowOpacity: 0.28,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 3 },
    }),
  },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
    marginLeft: 13,
  },
  tag: {
    alignSelf: 'flex-start',
    height: 22,
    paddingHorizontal: 9,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  tagText: {
    color: UI.green,
    fontFamily: 'Inter_900Black',
    fontSize: 11,
  },
  cardTitle: {
    marginTop: 5,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    lineHeight: 19,
  },
  timeRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timeText: {
    color: UI.subtle,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
});
