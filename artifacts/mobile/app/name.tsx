import { Feather } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";

import {
  ACTIVATION,
  ActivationField,
  ActivationSafeArea,
  BackButton,
  BottomHandle,
  PrimaryActivationButton,
} from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { getActivationTexts } from "@/services/activationFlow";

export default function NameScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useProfile();
  const language = profile.language === "en" ? "en" : "fr";
  const texts = getActivationTexts(language);
  const [name, setName] = useState(profile.name);
  const canContinue = useMemo(() => name.trim().length >= 2, [name]);

  const submit = async () => {
    if (!canContinue) return;
    await updateProfile({ name: name.trim() });
    router.push("/language-onboarding" as never);
  };

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboard}>
        <BackButton onPress={() => router.back()} />
        <View style={styles.header}>
          <Text style={styles.title}>{texts.name.title}</Text>
          <Text style={styles.subtitle}>{texts.name.subtitle}</Text>
        </View>
        <View style={styles.avatar}>
          <Feather name="user" size={42} color={ACTIVATION.green} />
        </View>
        <ActivationField
          value={name}
          onChangeText={setName}
          placeholder={texts.name.placeholder}
          autoCapitalize="words"
          style={styles.nameField}
        />
        <View style={styles.footer}>
          <PrimaryActivationButton label={texts.common.continue} disabled={!canContinue} onPress={() => void submit()} />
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
    marginTop: 32,
    gap: 7,
  },
  title: {
    fontFamily: "Inter_900Black",
    fontSize: 28,
    color: "#14231E",
  },
  subtitle: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: "#72807A",
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 24,
    marginTop: 24,
    marginBottom: 24,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(24,197,139,0.13)",
  },
  nameField: {
    textAlign: "center",
    fontFamily: "Inter_800ExtraBold",
  },
  footer: {
    marginTop: "auto",
    gap: 16,
  },
});
