import { Feather } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import {
  ACTIVATION,
  ActivationSafeArea,
  BackButton,
  BottomHandle,
  PrimaryActivationButton,
} from "@/components/ActivationUI";
import { useProfile } from "@/context/ProfileContext";
import { activationLanguages, getActivationTexts, type ActivationLanguage } from "@/services/activationFlow";

export default function LanguageOnboardingScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useProfile();
  const initial = profile.language === "en" ? "en" : "fr";
  const [selected, setSelected] = useState<ActivationLanguage>(initial);
  const texts = getActivationTexts(selected);
  const languages = activationLanguages(selected);

  const submit = async () => {
    await updateProfile({ language: selected });
    router.push("/quiz-intro" as never);
  };

  return (
    <ActivationSafeArea style={styles.root}>
      <StatusBar style="dark" />
      <BackButton onPress={() => router.back()} />
      <View style={styles.header}>
        <Text style={styles.title}>{texts.language.title}</Text>
        <Text style={styles.subtitle}>{texts.language.subtitle}</Text>
      </View>
      <View style={styles.list}>
        {languages.map((language) => (
          <TouchableOpacity
            key={language.code}
            activeOpacity={0.84}
            onPress={() => setSelected(language.code)}
            style={[styles.row, language.selected && styles.rowSelected]}
          >
            <View style={[styles.codeBox, language.selected && styles.codeBoxSelected]}>
              <Text style={[styles.codeText, language.selected && styles.codeTextSelected]}>{language.label}</Text>
            </View>
            <Text style={styles.rowText}>{language.nativeLabel}</Text>
            {language.selected ? <Feather name="check" size={22} color={ACTIVATION.green} /> : null}
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.footer}>
        <PrimaryActivationButton label={texts.common.continue} onPress={() => void submit()} />
        <BottomHandle />
      </View>
    </ActivationSafeArea>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 37,
  },
  header: {
    marginTop: 30,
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
  list: {
    marginTop: 27,
    gap: 10,
  },
  row: {
    minHeight: 66,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ACTIVATION.line,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#FFFFFF",
  },
  rowSelected: {
    borderColor: ACTIVATION.green,
    backgroundColor: "rgba(24,197,139,0.13)",
  },
  codeBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF4F1",
  },
  codeBoxSelected: {
    backgroundColor: ACTIVATION.green,
  },
  codeText: {
    fontFamily: "Inter_900Black",
    fontSize: 12,
    color: "#7B8781",
  },
  codeTextSelected: {
    color: "#06110E",
  },
  rowText: {
    flex: 1,
    fontFamily: "Inter_800ExtraBold",
    fontSize: 16,
    color: "#24312C",
  },
  footer: {
    marginTop: "auto",
    gap: 16,
  },
});
