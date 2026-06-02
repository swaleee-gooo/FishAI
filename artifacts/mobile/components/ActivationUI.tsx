import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

export const ACTIVATION = {
  dark: "#071014",
  dark2: "#0B1519",
  green: "#18C58B",
  greenDark: "#0EA875",
  ink: "#14231E",
  muted: "#73817C",
  bg: "#F4F8F5",
  card: "#FFFFFF",
  line: "#DFE7E2",
};

type FeatherName = React.ComponentProps<typeof Feather>["name"];

export function ActivationSafeArea({
  children,
  dark,
  style,
}: {
  children: React.ReactNode;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const top = Platform.OS === "web" ? 38 : insets.top;
  const bottom = Platform.OS === "web" ? 18 : insets.bottom;
  return (
    <View
      style={[
        styles.safe,
        {
          paddingTop: top + 14,
          paddingBottom: bottom + 12,
          backgroundColor: dark ? ACTIVATION.dark : ACTIVATION.bg,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function FishLogo({ size = 58, labelSize = 33, compact = false }: { size?: number; labelSize?: number; compact?: boolean }) {
  return (
    <View style={[styles.logoRow, compact && { alignSelf: "flex-start" }]}>
      <View style={[styles.logoMark, { width: size, height: size, borderRadius: Math.round(size * 0.27) }]}>
        <FishGlyph color="#06110E" size={Math.round(size * 0.57)} />
      </View>
      <Text style={[styles.logoText, { fontSize: labelSize }]}>
        Fish <Text style={styles.logoAccent}>AI</Text>
      </Text>
    </View>
  );
}

export function FishGlyph({ color = "#FFFFFF", size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path
        d="M8 24c9 0 14 4 20 8-6 4-11 8-20 8V24Z"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Path
        d="M26 32c7-8 18-10 30-2-12 8-23 6-30 2Z"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Path d="M18 24v16" stroke={color} strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}

export function PrimaryActivationButton({
  label,
  onPress,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, disabled && styles.primaryDisabled, style]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function GhostButton({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.ghostButton, style]}>
      <Text style={styles.ghostText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function BackButton({ onPress, dark = false }: { onPress?: () => void; dark?: boolean }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      style={[styles.backButton, { backgroundColor: dark ? "rgba(255,255,255,0.09)" : "#FFFFFF" }]}
    >
      <Feather name="chevron-left" size={24} color={dark ? "#FFFFFF" : ACTIVATION.ink} />
    </TouchableOpacity>
  );
}

export function IntroArt({
  accent,
  icon,
  label,
}: {
  accent: string;
  icon: FeatherName;
  label: string;
}) {
  return (
    <LinearGradient colors={[accent, ACTIVATION.dark]} locations={[0, 1]} style={styles.introArt}>
      <View style={styles.stripes}>
        {Array.from({ length: 20 }).map((_, index) => (
          <View key={index} style={[styles.stripe, { left: index * 23 }]} />
        ))}
      </View>
      <Feather name={icon} size={39} color="#FFFFFF" />
      <Text style={styles.introArtLabel}>{label}</Text>
    </LinearGradient>
  );
}

export function Dots({ active, total }: { active: number; total: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: total }).map((_, index) => (
        <View key={index} style={[styles.dot, index === active && styles.dotActive]} />
      ))}
    </View>
  );
}

export function AuthButton({
  icon,
  label,
  onPress,
  primary,
}: {
  icon: FeatherName | "apple" | "google";
  label: string;
  onPress?: () => void;
  primary?: boolean;
}) {
  return (
    <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={[styles.authButton, primary && styles.authButtonPrimary]}>
      <View style={[styles.authIcon, primary && styles.authIconPrimary]}>
        {icon === "apple" ? (
          <Text style={[styles.authIconText, primary && styles.authIconTextPrimary]}></Text>
        ) : icon === "google" ? (
          <Text style={[styles.authIconText, primary && styles.authIconTextPrimary]}>G</Text>
        ) : (
          <Feather name={icon} size={19} color={primary ? "#06110E" : ACTIVATION.ink} />
        )}
      </View>
      <Text style={[styles.authButtonText, primary && styles.authButtonTextPrimary]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ActivationField({
  label,
  keyboardType,
  ...props
}: TextInputProps & { label?: string; keyboardType?: KeyboardTypeOptions }) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        {...props}
        keyboardType={keyboardType}
        placeholderTextColor="#8A958F"
        style={[styles.field, props.style]}
      />
    </View>
  );
}

export function ErrorText({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <Text style={styles.errorText}>{children}</Text>;
}

export function BottomHandle({ dark = false }: { dark?: boolean }) {
  return <View style={[styles.bottomHandle, { backgroundColor: dark ? "rgba(255,255,255,0.55)" : "#B7BDBA" }]} />;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: 31,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  logoMark: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACTIVATION.green,
    ...Platform.select({
      ios: {
        shadowColor: ACTIVATION.green,
        shadowOpacity: 0.55,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 9 },
      },
      android: { elevation: 7 },
    }),
  },
  logoText: {
    fontFamily: "Inter_900Black",
    color: "#FFFFFF",
    letterSpacing: 0,
  },
  logoAccent: {
    color: ACTIVATION.green,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ACTIVATION.green,
    ...Platform.select({
      ios: {
        shadowColor: ACTIVATION.green,
        shadowOpacity: 0.35,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 9 },
      },
      android: { elevation: 5 },
    }),
  },
  primaryDisabled: {
    opacity: 0.45,
  },
  primaryText: {
    fontFamily: "Inter_800ExtraBold",
    fontSize: 16,
    color: "#06110E",
  },
  ghostButton: {
    minHeight: 34,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  ghostText: {
    fontFamily: "Inter_800ExtraBold",
    fontSize: 13,
    color: "rgba(255,255,255,0.82)",
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  introArt: {
    height: 436,
    marginHorizontal: -24,
    marginTop: -10,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  stripes: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.16,
  },
  stripe: {
    position: "absolute",
    top: -120,
    width: 1,
    height: 760,
    backgroundColor: "#FFFFFF",
    transform: [{ rotate: "31deg" }],
  },
  introArtLabel: {
    marginTop: 22,
    fontFamily: "Inter_900Black",
    fontSize: 11,
    letterSpacing: 0,
    color: "rgba(255,255,255,0.56)",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  dotActive: {
    width: 24,
    backgroundColor: ACTIVATION.green,
  },
  authButton: {
    minHeight: 49,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ACTIVATION.line,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  authButtonPrimary: {
    minHeight: 53,
    backgroundColor: ACTIVATION.green,
    borderColor: ACTIVATION.green,
    ...Platform.select({
      ios: {
        shadowColor: ACTIVATION.green,
        shadowOpacity: 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 5 },
    }),
  },
  authIcon: {
    width: 21,
    height: 21,
    borderRadius: 6,
    backgroundColor: "#EEF4F0",
    alignItems: "center",
    justifyContent: "center",
  },
  authIconPrimary: {
    backgroundColor: "transparent",
  },
  authIconText: {
    fontFamily: "Inter_900Black",
    fontSize: 13,
    color: ACTIVATION.ink,
  },
  authIconTextPrimary: {
    color: "#06110E",
    fontSize: 16,
  },
  authButtonText: {
    minWidth: 74,
    textAlign: "left",
    fontFamily: "Inter_800ExtraBold",
    fontSize: 16,
    color: ACTIVATION.ink,
  },
  authButtonTextPrimary: {
    color: "#06110E",
  },
  fieldWrap: {
    gap: 9,
  },
  fieldLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: "#69756F",
  },
  field: {
    minHeight: 51,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ACTIVATION.line,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: ACTIVATION.ink,
  },
  errorText: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    lineHeight: 17,
    color: "#D7473D",
  },
  bottomHandle: {
    alignSelf: "center",
    width: 121,
    height: 5,
    borderRadius: 3,
    marginTop: 14,
  },
});
