import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import {
  ActivationSafeArea,
  AuthButton,
  BottomHandle,
  ErrorText,
  FishLogo,
} from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { getActivationTexts } from "@/services/activationFlow";
import {
  fetchAuthProviderConfig,
  signInWithOAuth,
  type AuthProviderConfig,
  type MobileAuthError,
  type MobileAuthResult,
} from "@/services/authApi";

export default function AuthLandingScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useProfile();
  const language = profile.language === "en" ? "en" : "fr";
  const texts = getActivationTexts(language);
  const [error, setError] = useState<MobileAuthError | "">("");
  const [loadingProvider, setLoadingProvider] = useState<"apple" | "google" | "">("");
  const [providerConfig, setProviderConfig] = useState<AuthProviderConfig | null>(null);

  useEffect(() => {
    fetchAuthProviderConfig().then(setProviderConfig).catch(() => setProviderConfig(null));
  }, []);

  const completeAuth = async (result: MobileAuthResult) => {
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
    router.push(result.user.name ? "/language-onboarding" as never : "/name" as never);
  };

  const social = async (provider: "apple" | "google") => {
    if (providerConfig && !providerConfig[provider].enabled) {
      setError("provider_unavailable");
      return;
    }
    setError("");
    setLoadingProvider(provider);
    const result = await signInWithOAuth(provider, language);
    setLoadingProvider("");
    await completeAuth(result);
  };

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <FishLogo size={38} labelSize={23} compact />
      <View style={styles.spacer} />
      <View style={styles.content}>
        <Text style={styles.title}>{texts.auth.title}</Text>
        <Text style={styles.subtitle}>{texts.auth.subtitle}</Text>
        <View style={styles.actions}>
          <AuthButton
            icon="apple"
            label={loadingProvider === "apple" ? texts.common.loading : texts.auth.appleButton}
            onPress={() => void social("apple")}
          />
          <AuthButton
            icon="google"
            label={loadingProvider === "google" ? texts.common.loading : texts.auth.googleButton}
            onPress={() => void social("google")}
          />
          <View style={styles.separator}>
            <View style={styles.line} />
            <Text style={styles.or}>ou</Text>
            <View style={styles.line} />
          </View>
          <AuthButton icon="message-square" label={texts.auth.emailButton} primary onPress={() => router.push("/create-account" as never)} />
        </View>
        <ErrorText>{error ? texts.errors[error] : ""}</ErrorText>
        <View style={styles.memberRow}>
          <Text style={styles.memberText}>{texts.auth.alreadyMember} </Text>
          <TouchableOpacity onPress={() => router.push("/sign-in" as never)}>
            <Text style={styles.memberLink}>{texts.auth.signIn}</Text>
          </TouchableOpacity>
        </View>
      </View>
      <BottomHandle />
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 42,
  },
  spacer: {
    flex: 1,
  },
  content: {
    gap: 10,
  },
  title: {
    fontFamily: "Inter_900Black",
    fontSize: 28,
    color: "#14231E",
  },
  subtitle: {
    marginBottom: 12,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: "#6F7B76",
  },
  actions: {
    gap: 12,
  },
  separator: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: "#DDE6E1",
  },
  or: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: "#A0AAA5",
  },
  memberRow: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "center",
  },
  memberText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: "#7D8782",
  },
  memberLink: {
    fontFamily: "Inter_900Black",
    fontSize: 13,
    color: "#10B87F",
  },
});
