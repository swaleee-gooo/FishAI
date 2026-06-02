import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ActivationSafeArea, BottomHandle, FishLogo, PrimaryActivationButton } from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";

export default function ActivationSplashScreen() {
  const router = useRouter();
  const { profile, isLoaded } = useProfile();

  useEffect(() => {
    if (isLoaded && profile.onboardingCompleted) {
      router.replace("/(tabs)" as never);
    }
  }, [isLoaded, profile.onboardingCompleted, router]);

  return (
    <ActivationSafeArea dark style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.center}>
        <FishLogo />
        <Text style={styles.subtitle}>Ta météo de pêche, tes spots et l’IA{"\n"}qui identifie tes prises.</Text>
      </View>
      <View style={styles.footer}>
        <PrimaryActivationButton label="Commencer" onPress={() => router.push("/intro" as never)} />
        <BottomHandle dark />
      </View>
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    justifyContent: "space-between",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 26,
  },
  subtitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    lineHeight: 24,
    color: "rgba(255,255,255,0.62)",
    textAlign: "center",
  },
  footer: {
    gap: 18,
  },
});
