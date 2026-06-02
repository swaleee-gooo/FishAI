import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  SETTINGS_UI,
  SettingsCard,
  SettingsDetailShell,
  SettingsDivider,
} from '@/components/SettingsDetailScaffold';
import { useProfile } from '@/context/ProfileContext';
import { buildLanguageOptions, type LanguageOption } from '@/services/settingsDetailsViewModel';

export default function LanguageScreen() {
  const { profile, updateProfile } = useProfile();
  const options = useMemo(() => buildLanguageOptions(profile.language), [profile.language]);

  const select = async (language: LanguageOption['value']) => {
    await updateProfile({ language });
    void Haptics.selectionAsync();
  };

  return (
    <SettingsDetailShell title="Langue">
      <SettingsCard style={styles.card}>
        {options.map((option, index) => (
          <React.Fragment key={option.value}>
            <TouchableOpacity activeOpacity={0.84} onPress={() => void select(option.value)} style={styles.row}>
              <Text style={styles.label}>{option.label}</Text>
              {option.selected ? <Feather name="check" size={17} color={SETTINGS_UI.green} /> : null}
            </TouchableOpacity>
            {index < options.length - 1 ? <SettingsDivider /> : null}
          </React.Fragment>
        ))}
      </SettingsCard>
    </SettingsDetailShell>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 27,
  },
  row: {
    height: 51,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    flex: 1,
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
});
