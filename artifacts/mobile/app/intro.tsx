import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  ActivationSafeArea,
  BottomHandle,
  Dots,
  GhostButton,
  IntroArt,
  PrimaryActivationButton,
} from "@/components/ActivationUI";
import { getActivationIntroSlides } from "@/services/activationFlow";

const slides = getActivationIntroSlides();

export default function IntroScreen() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const slide = slides[index] ?? slides[0];
  const isLast = index === slides.length - 1;

  const next = () => {
    if (isLast) {
      router.push("/auth" as never);
      return;
    }
    setIndex((value) => Math.min(value + 1, slides.length - 1));
  };

  return (
    <ActivationSafeArea dark style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <GhostButton label="Passer" onPress={() => router.push("/auth" as never)} />
      </View>
      <IntroArt accent={slide.accent} icon={slide.icon} label={slide.imageLabel} />
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>{slide.eyebrow}</Text>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </View>
      <View style={styles.bottom}>
        <Dots active={index} total={slides.length} />
        <PrimaryActivationButton label={slide.cta} onPress={next} />
        <BottomHandle dark />
      </View>
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 28,
  },
  topBar: {
    minHeight: 38,
    alignItems: "flex-start",
    justifyContent: "center",
    zIndex: 2,
  },
  copy: {
    paddingTop: 19,
    gap: 13,
  },
  eyebrow: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(24,197,139,0.18)",
    fontFamily: "Inter_900Black",
    fontSize: 12,
    color: "#19D99B",
  },
  title: {
    maxWidth: 315,
    fontFamily: "Inter_900Black",
    fontSize: 29,
    lineHeight: 31,
    letterSpacing: 0,
    color: "#FFFFFF",
  },
  body: {
    maxWidth: 306,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    lineHeight: 24,
    color: "rgba(255,255,255,0.62)",
  },
  bottom: {
    marginTop: "auto",
    gap: 19,
  },
});
