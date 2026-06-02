import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  SETTINGS_UI,
  SettingsCard,
  SettingsDetailShell,
  SettingsDivider,
} from '@/components/SettingsDetailScaffold';
import { useProfile } from '@/context/ProfileContext';
import { buildAccountRows, type AccountRow } from '@/services/settingsDetailsViewModel';

export default function ProfileBasicsRoute() {
  const { profile } = useProfile();
  const rows = useMemo(() => buildAccountRows(profile), [profile]);

  return (
    <SettingsDetailShell title="Compte">
      <SettingsCard style={styles.card}>
        {rows.map((row, index) => (
          <React.Fragment key={row.label}>
            <AccountRowView row={row} />
            {index < rows.length - 1 ? <SettingsDivider /> : null}
          </React.Fragment>
        ))}
      </SettingsCard>
    </SettingsDetailShell>
  );
}

function AccountRowView({ row }: { row: AccountRow }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{row.label}</Text>
      <Text numberOfLines={1} style={styles.value}>{row.value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 20,
  },
  row: {
    height: 47,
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
  value: {
    flexShrink: 1,
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    textAlign: 'right',
  },
});
