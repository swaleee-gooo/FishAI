import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassPanel, PrimaryButton, SectionLabel, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell, SettingsRow } from '@/components/PremiumScaffold';
import { useColors } from '@/hooks/useColors';

export default function SupportScreen() {
  const colors = useColors();
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const send = () => {
    setSent(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <ScreenShell title="Support" subtitle="Signaler un probleme ou poser une question">
      <View style={styles.section}>
        <SectionLabel>Raccourcis</SectionLabel>
        <SettingsRow icon="alert-circle" title="Signaler un probleme" />
        <SettingsRow icon="star" title="Demander une feature" />
        <SettingsRow icon="camera" title="Aide camera" />
        <SettingsRow icon="shield" title="Confidentialite" />
      </View>
      <GlassPanel style={styles.form}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Message</Text>
        <TextInput
          value={message}
          onChangeText={(value) => {
            setMessage(value);
            setSent(false);
          }}
          placeholder="Expliquez ce que vous rencontrez..."
          placeholderTextColor={colors.mutedForeground}
          multiline
          style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
        />
        <PrimaryButton label="Envoyer" icon="send" onPress={send} disabled={!message.trim()} />
      </GlassPanel>
      {sent ? <StatusBanner icon="check-circle" tone="success" body="Votre demande est prete a etre transmise au support." /> : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: 9 },
  form: { gap: 12 },
  label: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  input: { minHeight: 110, borderRadius: 14, borderWidth: 1, padding: 13, fontFamily: 'Inter_600SemiBold', fontSize: 14, textAlignVertical: 'top' },
});
