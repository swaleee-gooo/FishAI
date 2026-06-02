import * as Haptics from 'expo-haptics';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  SETTINGS_UI,
  SettingsCard,
  SettingsDetailShell,
  SettingsDivider,
} from '@/components/SettingsDetailScaffold';
import { useProfile, type FisherProfile } from '@/context/ProfileContext';
import { buildUnitRows, type UnitRow } from '@/services/settingsDetailsViewModel';

export default function UnitsScreen() {
  const { profile, updateProfile } = useProfile();
  const rows = useMemo(() => buildUnitRows(profile), [profile]);

  const select = async (row: UnitRow, value: string) => {
    await updateProfile({ [row.value]: value } as Partial<FisherProfile>);
    void Haptics.selectionAsync();
  };

  return (
    <SettingsDetailShell title="Unités" contentStyle={styles.shellContent}>
      <SettingsCard style={styles.card}>
        {rows.map((row, index) => (
          <React.Fragment key={row.label}>
            <UnitRowView row={row} onSelect={(value) => void select(row, value)} />
            {index < rows.length - 1 ? <SettingsDivider /> : null}
          </React.Fragment>
        ))}
      </SettingsCard>
    </SettingsDetailShell>
  );
}

function UnitRowView({ row, onSelect }: { row: UnitRow; onSelect: (value: string) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{row.label}</Text>
      <View style={styles.segment}>
        {row.options.map((option) => (
          <TouchableOpacity
            key={option.value}
            activeOpacity={0.84}
            onPress={() => onSelect(option.value)}
            style={[styles.segmentOption, option.selected ? styles.segmentOptionActive : null]}
          >
            <Text style={[styles.segmentText, option.selected ? styles.segmentTextActive : null]}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shellContent: {
    paddingHorizontal: 34,
  },
  card: {
    marginTop: 27,
  },
  row: {
    height: 68,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  label: {
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
  segment: {
    width: 108,
    height: 38,
    borderRadius: 10,
    padding: 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF3F0',
  },
  segmentOption: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOptionActive: {
    backgroundColor: SETTINGS_UI.white,
    ...Platform.select({
      ios: {
        shadowColor: SETTINGS_UI.shadow,
        shadowOpacity: 0.35,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 2 },
    }),
  },
  segmentText: {
    color: SETTINGS_UI.subtle,
    fontFamily: 'Inter_900Black',
    fontSize: 12,
  },
  segmentTextActive: {
    color: SETTINGS_UI.ink,
  },
});
