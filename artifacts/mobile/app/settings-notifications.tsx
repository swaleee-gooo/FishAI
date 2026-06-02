import * as Haptics from 'expo-haptics';
import React, { useMemo } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import {
  SETTINGS_UI,
  SettingsCard,
  SettingsDetailShell,
  SettingsDivider,
} from '@/components/SettingsDetailScaffold';
import { useProfile, type FisherProfile } from '@/context/ProfileContext';
import { buildNotificationRows, type NotificationRow } from '@/services/settingsDetailsViewModel';

export default function NotificationSettingsScreen() {
  const { profile, updateProfile } = useProfile();
  const rows = useMemo(() => buildNotificationRows(), []);

  const toggle = async (key: NotificationRow['key'], value: boolean) => {
    await updateProfile({ [key]: value } as Partial<FisherProfile>);
    void Haptics.selectionAsync();
  };

  return (
    <SettingsDetailShell title="Notifications">
      <SettingsCard style={styles.card}>
        {rows.map((row, index) => (
          <React.Fragment key={row.title}>
            <NotificationRowView
              row={row}
              value={profile[row.key]}
              onToggle={(value) => void toggle(row.key, value)}
            />
            {index < rows.length - 1 ? <SettingsDivider /> : null}
          </React.Fragment>
        ))}
      </SettingsCard>
    </SettingsDetailShell>
  );
}

function NotificationRowView({
  row,
  value,
  onToggle,
}: {
  row: NotificationRow;
  value: boolean;
  onToggle: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.title}>{row.title}</Text>
        {row.subtitle ? <Text style={styles.subtitle}>{row.subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: '#D7DFDA', true: SETTINGS_UI.green }}
        thumbColor={SETTINGS_UI.white}
        ios_backgroundColor="#D7DFDA"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 21,
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
  subtitle: {
    marginTop: 2,
    color: SETTINGS_UI.subtle,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },
});
