import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  type StyleProp,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useColors } from '@/hooks/useColors';

type Colors = ReturnType<typeof useColors>;
type FeatherName = React.ComponentProps<typeof Feather>['name'];

export function AppBackground({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient
      colors={['#071725', '#06111D', '#06111D']}
      locations={[0, 0.48, 1]}
      style={[styles.background, style]}
    >
      {children}
    </LinearGradient>
  );
}

export function BrandMark({ size = 72 }: { size?: number }) {
  return (
    <View style={[styles.brandMark, { width: size, height: size, borderRadius: size / 2 }]}>
      <Svg width={size * 0.68} height={size * 0.68} viewBox="0 0 64 64">
        <Circle cx="32" cy="32" r="27" fill="none" stroke="#28E6D2" strokeWidth="3.2" opacity="0.88" />
        <Path
          d="M43.7 27.8c0 8.3-9.2 15.1-20.5 15.1-5.2 0-10-1.5-13.6-4L4.3 43c-1 .7-2.2-.4-1.7-1.5l4-9.6-4-9.6c-.5-1.1.8-2.2 1.7-1.5l5.4 4.2c3.7-2.5 8.4-4 13.6-4 11.3 0 20.4 6.7 20.4 14.8Z"
          fill="#F8FBFF"
        />
        <Path
          d="M49.4 23.7 61 32l-11.6 8.3c-1.4 1-3.3 0-3.3-1.7V25.4c0-1.7 1.9-2.7 3.3-1.7Z"
          fill="#28E6D2"
        />
        <Circle cx="21.8" cy="27.5" r="2.8" fill="#06111D" />
        <Path d="M34.2 16.2c4.2-5.2 9.4-6.6 15.5-4.2-1.3 5-4.8 8.1-10.6 9.4" fill="none" stroke="#28E6D2" strokeWidth="3" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function SectionLabel({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionLabel, { color: muted ? colors.mutedForeground : colors.foreground }]}>
      {children}
    </Text>
  );
}

export function Panel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function GlassPanel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.glassPanel, style]}>
      {children}
    </View>
  );
}

export function IconBadge({
  icon,
  tone = 'primary',
  size = 40,
}: {
  icon: FeatherName;
  tone?: 'primary' | 'accent' | 'success' | 'danger' | 'muted';
  size?: number;
}) {
  const colors = useColors();
  const color =
    tone === 'accent' ? colors.accent :
    tone === 'success' ? colors.success :
    tone === 'danger' ? colors.destructive :
    tone === 'muted' ? colors.mutedForeground :
    colors.primary;

  return (
    <View style={[styles.iconBadge, { width: size, height: size, borderRadius: size / 2, backgroundColor: color + '18' }]}>
      <Feather name={icon} size={Math.round(size * 0.48)} color={color} />
    </View>
  );
}

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  loading,
  tone = 'primary',
  style,
}: {
  label: string;
  icon?: FeatherName;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'primary' | 'accent' | 'danger';
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const background =
    tone === 'accent' ? colors.accent :
    tone === 'danger' ? colors.destructive :
    colors.primary;
  const foreground =
    tone === 'danger' ? colors.destructiveForeground :
    tone === 'accent' ? colors.accentForeground :
    colors.primaryForeground;

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.primaryButton, { backgroundColor: background, opacity: disabled ? 0.46 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={foreground} /> : icon ? <Feather name={icon} size={18} color={foreground} /> : null}
      <Text style={[styles.primaryButtonText, { color: foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function SecondaryButton({
  label,
  icon,
  onPress,
  danger,
  style,
}: {
  label: string;
  icon?: FeatherName;
  onPress?: () => void;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const color = danger ? colors.destructive : colors.foreground;
  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={onPress}
      style={[styles.secondaryButton, { backgroundColor: colors.secondary, borderColor: colors.border }, style]}
    >
      {icon ? <Feather name={icon} size={17} color={color} /> : null}
      <Text style={[styles.secondaryButtonText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ChoiceRow({
  title,
  subtitle,
  selected,
  onPress,
  icon,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  icon?: FeatherName;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={onPress}
      style={[
        styles.choiceRow,
        {
          backgroundColor: selected ? colors.primary + '18' : colors.card,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      {icon ? <IconBadge icon={icon} size={34} tone={selected ? 'primary' : 'muted'} /> : null}
      <View style={styles.choiceCopy}>
        <Text style={[styles.choiceTitle, { color: selected ? colors.primary : colors.foreground }]}>{title}</Text>
        {subtitle ? <Text style={[styles.choiceSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      <Feather name={selected ? 'check-circle' : 'circle'} size={20} color={selected ? colors.primary : colors.mutedForeground} />
    </TouchableOpacity>
  );
}

export function Pill({
  label,
  selected,
  onPress,
  icon,
  tone = 'primary',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: FeatherName;
  tone?: 'primary' | 'accent' | 'success' | 'muted';
}) {
  const colors = useColors();
  const color =
    tone === 'accent' ? colors.accent :
    tone === 'success' ? colors.success :
    tone === 'muted' ? colors.mutedForeground :
    colors.primary;
  const content = (
    <>
      {icon ? <Feather name={icon} size={13} color={selected ? color : colors.mutedForeground} /> : null}
      <Text style={[styles.pillText, { color: selected ? color : colors.foreground }]}>{label}</Text>
      {selected ? <Feather name="check-circle" size={13} color={color} /> : null}
    </>
  );
  const style = [
    styles.pill,
    {
      backgroundColor: selected ? color + '18' : colors.secondary,
      borderColor: selected ? color : colors.border,
    },
  ];
  if (onPress) {
    return <TouchableOpacity activeOpacity={0.84} onPress={onPress} style={style}>{content}</TouchableOpacity>;
  }
  return <View style={style}>{content}</View>;
}

export function MetricTile({
  label,
  value,
  detail,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon?: FeatherName;
  tone?: 'primary' | 'accent' | 'success' | 'danger';
}) {
  const colors = useColors();
  const color =
    tone === 'accent' ? colors.accent :
    tone === 'success' ? colors.success :
    tone === 'danger' ? colors.destructive :
    colors.primary;
  return (
    <Panel style={styles.metricTile}>
      <View style={styles.metricTop}>
        <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{label}</Text>
        {icon ? <Feather name={icon} size={15} color={color} /> : null}
      </View>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      {detail ? <Text style={[styles.metricDetail, { color: colors.mutedForeground }]}>{detail}</Text> : null}
    </Panel>
  );
}

export function StatusBanner({
  icon,
  title,
  body,
  tone = 'primary',
}: {
  icon: FeatherName;
  title?: string;
  body: string;
  tone?: 'primary' | 'accent' | 'danger' | 'success';
}) {
  const colors = useColors();
  const color =
    tone === 'accent' ? colors.accent :
    tone === 'danger' ? colors.destructive :
    tone === 'success' ? colors.success :
    colors.primary;
  return (
    <View style={[styles.banner, { backgroundColor: color + '14', borderColor: color + '44' }]}>
      <Feather name={icon} size={16} color={color} />
      <View style={styles.bannerCopy}>
        {title ? <Text style={[styles.bannerTitle, { color }]}>{title}</Text> : null}
        <Text style={[styles.bannerBody, { color: colors.foreground }]}>{body}</Text>
      </View>
    </View>
  );
}

export function ProgressSegments({ value, total }: { value: number; total: number }) {
  const colors = useColors();
  return (
    <View style={styles.progressRow}>
      {Array.from({ length: total }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.progressSegment,
            { backgroundColor: index <= value ? colors.primary : colors.secondary },
          ]}
        />
      ))}
    </View>
  );
}

export function LoadingState({ label }: { label: string }) {
  const colors = useColors();
  return (
    <AppBackground style={styles.loadingState}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.loadingLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  brandMark: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(40,230,210,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(40,230,210,0.26)',
  },
  sectionLabel: {
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 11,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  panel: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
  },
  glassPanel: {
    borderRadius: 18,
    padding: 16,
    backgroundColor: 'rgba(14,34,52,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(125,211,252,0.14)',
  },
  iconBadge: { alignItems: 'center', justifyContent: 'center' },
  primaryButton: {
    minHeight: 54,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryButtonText: { fontFamily: 'Inter_800ExtraBold', fontSize: 15 },
  secondaryButton: {
    minHeight: 50,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  choiceRow: {
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  choiceCopy: { flex: 1, gap: 3 },
  choiceTitle: { fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  choiceSubtitle: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 16 },
  pill: {
    minHeight: 36,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  metricTile: { flex: 1, minHeight: 104 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  metricLabel: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  metricValue: { fontFamily: 'Inter_900Black', fontSize: 31, marginTop: 8 },
  metricDetail: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 2 },
  banner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bannerCopy: { flex: 1, gap: 3 },
  bannerTitle: { fontFamily: 'Inter_800ExtraBold', fontSize: 13 },
  bannerBody: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 17 },
  progressRow: { flexDirection: 'row', gap: 5 },
  progressSegment: { flex: 1, height: 4, borderRadius: 2 },
  loadingState: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
