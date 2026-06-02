import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buildSettingsGroups,
  type SettingsGroupModel,
  type SettingsRowModel,
} from '@/services/hubPagesViewModel';

const UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E2EAE6',
  white: '#FFFFFF',
  green: '#19C486',
  greenSoft: '#DDF7EC',
  red: '#EF5F59',
  redSoft: '#FCE4E3',
  shadow: '#C8D6D0',
};

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const groups = useMemo(() => buildSettingsGroups(), []);
  const [darkMode, setDarkMode] = useState(false);
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  const openRow = (row: SettingsRowModel) => {
    if (!row.route) return;
    router.push(row.route as never);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 14, paddingBottom: bottomPad + 30 },
        ]}
      >
        <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={22} color={UI.ink} />
        </TouchableOpacity>

        <Text style={styles.title}>Paramètres</Text>

        <View style={styles.groups}>
          {groups.map((group) => (
            <SettingsGroup
              key={group.title}
              group={group}
              darkMode={darkMode}
              onToggleDark={setDarkMode}
              onPressRow={openRow}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function SettingsGroup({
  group,
  darkMode,
  onToggleDark,
  onPressRow,
}: {
  group: SettingsGroupModel;
  darkMode: boolean;
  onToggleDark: (enabled: boolean) => void;
  onPressRow: (row: SettingsRowModel) => void;
}) {
  return (
    <View style={styles.groupWrap}>
      <Text style={styles.groupTitle}>{group.title}</Text>
      <View style={styles.groupCard}>
        {group.rows.map((row, index) => (
          <SettingsRow
            key={row.title}
            row={row}
            last={index === group.rows.length - 1}
            darkMode={darkMode}
            onToggleDark={onToggleDark}
            onPress={() => onPressRow(row)}
          />
        ))}
      </View>
    </View>
  );
}

function SettingsRow({
  row,
  last,
  darkMode,
  onToggleDark,
  onPress,
}: {
  row: SettingsRowModel;
  last: boolean;
  darkMode: boolean;
  onToggleDark: (enabled: boolean) => void;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={row.toggle ? 1 : 0.84}
      onPress={row.toggle ? undefined : onPress}
      style={[styles.row, !last ? styles.rowBorder : null]}
    >
      <View style={[styles.rowIcon, row.danger ? styles.rowIconDanger : null]}>
        <Feather name={row.icon} size={17} color={row.danger ? UI.red : UI.green} />
      </View>
      <Text style={[styles.rowTitle, row.danger ? styles.rowTitleDanger : null]}>{row.title}</Text>
      {row.toggle ? (
        <Switch
          value={darkMode}
          onValueChange={onToggleDark}
          trackColor={{ false: '#D7DFDA', true: '#96E7CA' }}
          thumbColor={UI.white}
          ios_backgroundColor="#D7DFDA"
        />
      ) : (
        <Feather name="chevron-right" size={21} color={UI.subtle} />
      )}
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
  title: {
    marginTop: 15,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 29,
    lineHeight: 35,
    letterSpacing: 0,
  },
  groups: {
    marginTop: 14,
    gap: 17,
  },
  groupWrap: {
    gap: 8,
  },
  groupTitle: {
    marginLeft: 3,
    color: UI.subtle,
    fontFamily: 'Inter_900Black',
    fontSize: 12,
    letterSpacing: 0.8,
  },
  groupCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    overflow: 'hidden',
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
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  rowIcon: {
    width: 31,
    height: 31,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.greenSoft,
  },
  rowIconDanger: {
    backgroundColor: UI.redSoft,
  },
  rowTitle: {
    flex: 1,
    marginLeft: 13,
    color: UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 15,
  },
  rowTitleDanger: {
    color: UI.ink,
  },
});
