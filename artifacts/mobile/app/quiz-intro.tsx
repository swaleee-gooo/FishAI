import { Feather } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import {
  ACTIVATION,
  ActivationSafeArea,
  BackButton,
  BottomHandle,
  PrimaryActivationButton,
} from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { getActivationTexts } from "@/services/activationFlow";

const icons: React.ComponentProps<typeof Feather>["name"][] = ["target", "droplet", "flag"];

export default function QuizIntroScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const language = profile.language === "en" ? "en" : "fr";
  const texts = getActivationTexts(language);

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <BackButton onPress={() => router.back()} />
      <View style={styles.center}>
        <View style={styles.heroIcon}>
          <Feather name="star" size={42} color="#07110E" />
        </View>
        <Text style={styles.title}>{texts.quizIntro.title}</Text>
        <Text style={styles.subtitle}>{texts.quizIntro.subtitle}</Text>
        <View style={styles.features}>
          {texts.quizIntro.items.map((item, index) => (
            <View key={item} style={styles.feature}>
              <View style={styles.featureIcon}>
                <Feather name={icons[index] ?? "circle"} size={21} color={ACTIVATION.green} />
              </View>
              <Text style={styles.featureText}>{item}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.footer}>
        <PrimaryActivationButton label={texts.quizIntro.cta} onPress={() => router.push("/onboarding" as never)} />
        <BottomHandle />
      </View>
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 27,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 64,
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACTIVATION.green,
    ...Platform.select({
      ios: {
        shadowColor: ACTIVATION.green,
        shadowOpacity: 0.34,
        shadowRadius: 28,
        shadowOffset: { width: 0, height: 12 },
      },
      android: { elevation: 7 },
    }),
  },
  title: {
    maxWidth: 315,
    marginTop: 31,
    fontFamily: "Inter_900Black",
    fontSize: 28,
    lineHeight: 31,
    textAlign: "center",
    color: "#14231E",
  },
  subtitle: {
    maxWidth: 286,
    marginTop: 18,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    color: "#77827D",
  },
  features: {
    marginTop: 27,
    flexDirection: "row",
    justifyContent: "center",
    gap: 26,
  },
  feature: {
    width: 76,
    alignItems: "center",
    gap: 10,
  },
  featureIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: ACTIVATION.line,
  },
  featureText: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    color: "#7B8781",
  },
  footer: {
    gap: 16,
  },
});
