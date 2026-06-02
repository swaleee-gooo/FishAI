import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

import {
  SETTINGS_UI,
  SettingsCard,
  SettingsDetailShell,
  SettingsDivider,
} from '@/components/SettingsDetailScaffold';
import { useProfile } from '@/context/ProfileContext';
import { deleteSupabaseAccount } from '@/services/authApi';
import { buildPrivacyRows, type PrivacyRow } from '@/services/settingsDetailsViewModel';

export default function PrivacyScreen() {
  const router = useRouter();
  const { profile, resetProfile, updateProfile } = useProfile();
  const rows = useMemo(() => buildPrivacyRows(), []);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const toggleShareLocation = async (value: boolean) => {
    await updateProfile({ shareLocation: value });
    void Haptics.selectionAsync();
  };

  const togglePublicProfile = async (value: boolean) => {
    await updateProfile({ publicProfile: value, privacyDefault: value ? 'public' : 'private' });
    void Haptics.selectionAsync();
  };

  const valueFor = (row: PrivacyRow) => {
    if (row.title === 'Partager ma position') return profile.shareLocation;
    if (row.title === 'Profil public') return profile.publicProfile;
    return false;
  };

  const onToggle = (row: PrivacyRow, value: boolean) => {
    if (row.title === 'Partager ma position') void toggleShareLocation(value);
    if (row.title === 'Profil public') void togglePublicProfile(value);
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Supprimer le compte',
      'Cette action supprime ton compte Supabase et tes donnees Fish AI liees.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => void deleteAccount() },
      ],
    );
  };

  const deleteAccount = async () => {
    if (deleting) return;
    setDeleteError('');
    setDeleting(true);
    const result = await deleteSupabaseAccount(profile.authSessionToken);
    setDeleting(false);
    if (!result.ok) {
      setDeleteError(result.error === 'provider_unavailable'
        ? 'Suppression de compte non configuree cote Supabase.'
        : 'Impossible de supprimer le compte pour le moment.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    await resetProfile();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/auth' as never);
  };

  return (
    <SettingsDetailShell title="Confidentialité">
      <SettingsCard style={styles.infoCard}>
        <Text style={styles.infoText}>
          Fish AI respecte ta vie privée. Tes données de captures et de localisation restent privées par défaut et ne sont jamais partagées sans ton accord.
        </Text>
      </SettingsCard>

      <SettingsCard style={styles.rowsCard}>
        {rows.map((row, index) => (
          <React.Fragment key={row.title}>
            <PrivacyRowView
              row={row}
              value={valueFor(row)}
              onToggle={(value) => onToggle(row, value)}
              onPressLink={() => router.push('/terms' as never)}
              onPressDanger={confirmDeleteAccount}
              dangerBusy={deleting}
            />
            {index < rows.length - 1 ? <SettingsDivider /> : null}
          </React.Fragment>
        ))}
      </SettingsCard>
      {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
    </SettingsDetailShell>
  );
}

function PrivacyRowView({
  row,
  value,
  onToggle,
  onPressLink,
  onPressDanger,
  dangerBusy,
}: {
  row: PrivacyRow;
  value: boolean;
  onToggle: (value: boolean) => void;
  onPressLink: () => void;
  onPressDanger: () => void;
  dangerBusy: boolean;
}) {
  if (row.kind === 'link') {
    return (
      <TouchableOpacity activeOpacity={0.84} onPress={onPressLink} style={styles.row}>
        <Text style={styles.rowTitle}>{row.title}</Text>
        <Feather name="chevron-right" size={21} color={SETTINGS_UI.subtle} />
      </TouchableOpacity>
    );
  }

  if (row.kind === 'danger') {
    return (
      <TouchableOpacity activeOpacity={0.84} onPress={onPressDanger} disabled={dangerBusy} style={styles.row}>
        <Text style={styles.dangerTitle}>{dangerBusy ? 'Suppression...' : row.title}</Text>
        <Feather name="trash-2" size={19} color={SETTINGS_UI.red} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>{row.title}</Text>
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
  infoCard: {
    marginTop: 21,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  infoText: {
    color: SETTINGS_UI.muted,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 22,
  },
  rowsCard: {
    marginTop: 12,
  },
  row: {
    minHeight: 53,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowTitle: {
    flex: 1,
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
  dangerTitle: {
    flex: 1,
    color: SETTINGS_UI.red,
    fontFamily: 'Inter_900Black',
    fontSize: 14,
  },
  errorText: {
    marginTop: 10,
    color: SETTINGS_UI.red,
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    lineHeight: 17,
  },
});
