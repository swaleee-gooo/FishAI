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
import { registerWithEmail, type MobileAuthError } from "@/services/authApi";

export default function CreateAccountScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useProfile();
  const language = profile.language === "en" ? "en" : "fr";
  const texts = getActivationTexts(language);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<MobileAuthError | "">("");
  const [loading, setLoading] = useState(false);

  const canContinue = useMemo(() => email.trim().includes("@") && password.length >= 6, [email, password]);

  const submit = async () => {
    if (!canContinue || loading) return;
    setError("");
    setLoading(true);
    const result = await registerWithEmail({ email, password, language });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await updateProfile({
      authUserId: result.user.id,
      authProvider: result.user.authProvider,
      authSessionToken: result.sessionToken,
      authRefreshToken: result.refreshToken ?? "",
      authSessionExpiresAt: result.expiresAt,
      email: result.user.email,
      name: result.user.name ?? profile.name,
      language: result.user.language,
    });
    router.push("/name" as never);
  };

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboard}>
        <BackButton onPress={() => router.back()} />
        <View style={styles.header}>
          <Text style={styles.title}>{texts.auth.createTitle}</Text>
          <Text style={styles.subtitle}>{texts.auth.createSubtitle}</Text>
        </View>
        <View style={styles.form}>
          <ActivationField
            label={texts.auth.emailLabel}
            value={email}
            onChangeText={setEmail}
            placeholder={texts.auth.emailPlaceholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ActivationField
            label={texts.auth.passwordLabel}
            value={password}
            onChangeText={setPassword}
            placeholder={texts.auth.passwordPlaceholder}
            secureTextEntry
          />
          <Text style={styles.hint}>{texts.auth.passwordHint}</Text>
          <ErrorText>{error ? texts.errors[error] : ""}</ErrorText>
        </View>
        <View style={styles.footer}>
          <PrimaryActivationButton
            label={loading ? texts.common.loading : texts.auth.createCta}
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
