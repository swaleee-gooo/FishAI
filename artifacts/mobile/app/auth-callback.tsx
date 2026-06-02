import { useLocalSearchParams, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ACTIVATION } from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { completeSupabaseAuthRedirect } from "@/services/authApi";
import { parseSupabaseCallbackUrl } from "@/services/supabaseAuthRest";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { profile, updateProfile } = useProfile();

  useEffect(() => {
    let mounted = true;
    const language = profile.language === "en" ? "en" : "fr";

    resolveCallbackUrl(params).then(async (callbackUrl) => {
      if (!mounted) return;
      const parsed = parseSupabaseCallbackUrl(callbackUrl);
      if ("error" in parsed) {
        router.replace("/auth" as never);
        return;
      }

      const result = await completeSupabaseAuthRedirect(callbackUrl, language);
      if (!mounted) return;
      if (!result.ok) {
        router.replace("/auth" as never);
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
      router.replace(parsed.type === "recovery" ? "/reset-password" as never : result.user.name ? "/language-onboarding" as never : "/name" as never);
    }).catch(() => router.replace("/auth" as never));

    return () => {
      mounted = false;
    };
  }, [params, profile.language, profile.name, router, updateProfile]);

  return (
    <View style={styles.root}>
      <ActivityIndicator color={ACTIVATION.green} size="large" />
      <Text style={styles.text}>Connexion...</Text>
    </View>
  );
}

async function resolveCallbackUrl(params: ReturnType<typeof useLocalSearchParams>) {
  const initialUrl = await Linking.getInitialURL().catch(() => null);
  if (initialUrl?.includes("auth-callback")) return initialUrl;

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
  }
  return `bitepilot://auth-callback?${query.toString()}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 13,
    backgroundColor: ACTIVATION.bg,
  },
  text: {
    fontFamily: "Inter_800ExtraBold",
    fontSize: 14,
    color: ACTIVATION.ink,
  },
});
