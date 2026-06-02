import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";

import {
  ActivationField,
  ActivationSafeArea,
  BackButton,
  BottomHandle,
  ErrorText,
  PrimaryActivationButton,
} from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { getActivationTexts } from "@/services/activationFlow";
import { updateSupabasePassword, type MobileAuthError } from "@/services/authApi";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { profile, resetProfile } = useProfile();
  const language = profile.language === "en" ? "en" : "fr";
  const texts = getActivationTexts(language);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<MobileAuthError | "mismatch" | "">("");
  const [loading, setLoading] = useState(false);
  const canContinue = useMemo(() => password.length >= 6 && confirm.length >= 6, [confirm, password]);

  const submit = async () => {
    if (!canContinue || loading) return;
    if (password !== confirm) {
      setError("mismatch");
      return;
    }
    setError("");
    setLoading(true);
    const result = await updateSupabasePassword({ password, sessionToken: profile.authSessionToken });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await resetProfile();
    router.replace("/sign-in" as never);
  };

  const title = language === "en" ? "New password" : "Nouveau mot de passe";
  const subtitle = language === "en" ? "Choose a new password for your account." : "Choisis un nouveau mot de passe pour ton compte.";
  const confirmLabel = language === "en" ? "Confirm password" : "Confirmer le mot de passe";
  const mismatch = language === "en" ? "Passwords do not match." : "Les mots de passe ne correspondent pas.";

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboard}>
        <BackButton onPress={() => router.replace("/auth" as never)} />
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.form}>
          <ActivationField
            label={texts.auth.passwordLabel}
            value={password}
            onChangeText={setPassword}
            placeholder={texts.auth.passwordPlaceholder}
            secureTextEntry
          />
          <ActivationField
            label={confirmLabel}
            value={confirm}
            onChangeText={setConfirm}
            placeholder={texts.auth.passwordPlaceholder}
            secureTextEntry
          />
          <Text style={styles.hint}>{texts.auth.passwordHint}</Text>
          <ErrorText>{error ? error === "mismatch" ? mismatch : texts.errors[error] : ""}</ErrorText>
        </View>
        <View style={styles.footer}>
          <PrimaryActivationButton
            label={loading ? texts.common.loading : texts.common.continue}
            disabled={!canContinue || loading}
            onPress={() => void submit()}
          />
          <BottomHandle />
        </View>
      </KeyboardAvoidingView>
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 34,
  },
  keyboard: {
    flex: 1,
  },
  header: {
    marginTop: 24,
    gap: 8,
  },
  title: {
    fontFamily: "Inter_900Black",
    fontSize: 29,
    color: "#14231E",
  },
  subtitle: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: "#72807A",
  },
  form: {
    marginTop: 33,
    gap: 16,
  },
  hint: {
    marginTop: -3,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: "#A5AEA9",
  },
  footer: {
    marginTop: "auto",
    gap: 16,
  },
});
