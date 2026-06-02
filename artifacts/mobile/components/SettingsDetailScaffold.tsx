import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const SETTINGS_UI = {
  bg: '#F4F8F5',
  ink: '#13231E',
  muted: '#6B7771',
  subtle: '#A3ADA8',
  line: '#E2EAE6',
  white: '#FFFFFF',
  green: '#19C486',
  greenSoft: '#DDF7EC',
  red: '#EF5F59',
  shadow: '#C8D6D0',
};

export function SettingsDetailShell({
  title,
  children,
  contentStyle,
}: {
  title: string;
  children: React.ReactNode;
  contentStyle?: ViewStyle;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 26 : insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad + 14, paddingBottom: bottomPad + 30 },
          contentStyle,
        ]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.84} onPress={() => router.back()} style={styles.backButton}>
            <Feather name="chevron-left" size={22} color={SETTINGS_UI.ink} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function SettingsCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SettingsDivider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SETTINGS_UI.bg,
  },
  content: {
    paddingHorizontal: 27,
  },
  header: {
    height: 38,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 0,
    top: 1,
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SETTINGS_UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.06)',
    zIndex: 2,
    ...Platform.select({
      ios: {
        shadowColor: SETTINGS_UI.shadow,
        shadowOpacity: 0.22,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
      },
      android: { elevation: 2 },
    }),
  },
  headerTitle: {
    color: SETTINGS_UI.ink,
    fontFamily: 'Inter_900Black',
    fontSize: 16,
    lineHeight: 20,
    textAlign: 'center',
  },
  card: {
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: SETTINGS_UI.white,
    borderWidth: 1,
    borderColor: 'rgba(19,35,30,0.05)',
    ...Platform.select({
      ios: {
        shadowColor: SETTINGS_UI.shadow,
        shadowOpacity: 0.26,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 3 },
    }),
  },
  divider: {
    height: 1,
    backgroundColor: SETTINGS_UI.line,
  },
});
