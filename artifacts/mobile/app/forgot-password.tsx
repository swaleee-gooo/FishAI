import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { GlassPanel, PrimaryButton, StatusBanner } from '@/components/PremiumUI';
import { ScreenShell } from '@/components/PremiumScaffold';
import { useColors } from '@/hooks/useColors';
import { sendPasswordResetEmail } from '@/services/authApi';

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    setLoading(true);
    setError('');
    const result = await sendPasswordResetEmail(email);
    setLoading(false);
    if (result.ok) {
      setSent(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    setError(result.error === 'invalid_email' ? 'Email invalide.' : 'Impossible d’envoyer le lien pour le moment.');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  return (
    <ScreenShell title="Mot de passe oublie" subtitle="Recevez un lien de reinitialisation">
      <GlassPanel style={styles.form}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="email@gmail.com"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="email-address"
          autoCapitalize="none"
          style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
        />
        <PrimaryButton
          label={loading ? 'Envoi...' : sent ? 'Lien envoye' : 'Envoyer le lien'}
          icon={sent ? 'check-circle' : 'mail'}
          onPress={() => void handleSend()}
          disabled={loading}
        />
      </GlassPanel>
      {sent ? <StatusBanner icon="info" body="Si cet email existe dans notre base, vous recevrez un lien de reinitialisation." /> : null}
      {error ? <StatusBanner icon="alert-circle" tone="danger" body={error} /> : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  label: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 13, fontFamily: 'Inter_700Bold', fontSize: 14 },
});
