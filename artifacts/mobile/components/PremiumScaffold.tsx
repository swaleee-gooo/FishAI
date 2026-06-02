import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBackground, PrimaryButton, SecondaryButton } from '@/components/PremiumUI';
import { useColors } from '@/hooks/useColors';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

export function ScreenShell({
  title,
  subtitle,
  children,
  right,
  scroll = true,
  style,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  const contentStyle = [styles.content, { paddingTop: topPad + 12, paddingBottom: bottomPad + 104 }, style];

  return (
    <AppBackground>
      {scroll ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={contentStyle}>
          <ScreenHeader title={title} subtitle={subtitle} right={right} />
          {children}
        </ScrollView>
      ) : (
        <View style={contentStyle}>
          <ScreenHeader title={title} subtitle={subtitle} right={right} />
          {children}
        </View>
      )}
    </AppBackground>
  );
}

export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const colors = useColors();
  const router = useRouter();
  return (
    <View style={styles.header}>
      <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.secondary }]} onPress={() => router.back()}>
        <Feather name="arrow-left" size={20} color={colors.foreground} />
      </TouchableOpacity>
      <View style={styles.headerCopy}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      {right ?? <View style={styles.backButton} />}
    </View>
  );
}

export function SettingsRow({
  icon,
  title,
  value,
  onPress,
  danger,
}: {
  icon: FeatherName;
  title: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const colors = useColors();
  const color = danger ? colors.destructive : colors.foreground;
  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={onPress}
      disabled={!onPress}
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: (danger ? colors.destructive : colors.primary) + '16' }]}>
        <Feather name={icon} size={17} color={danger ? colors.destructive : colors.primary} />
      </View>
      <Text style={[styles.rowTitle, { color }]}>{title}</Text>
      {value ? <Text numberOfLines={1} style={[styles.rowValue, { color: colors.mutedForeground }]}>{value}</Text> : null}
      {onPress ? <Feather name="chevron-right" size={18} color={colors.mutedForeground} /> : null}
    </TouchableOpacity>
  );
}

export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
}: {
  icon: FeatherName;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.toggleRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.primary + '16' }]}>
        <Feather name={icon} size={17} color={colors.primary} />
      </View>
      <View style={styles.toggleCopy}>
        <Text style={[styles.rowTitle, { color: colors.foreground }]}>{title}</Text>
        {subtitle ? <Text style={[styles.toggleSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary + '66' }}
        thumbColor={value ? colors.primary : colors.mutedForeground}
      />
    </View>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            activeOpacity={0.84}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.segmentText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function EmptyHero({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  icon: FeatherName;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.emptyHero, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { borderColor: colors.primary + '44' }]}>
        <Feather name={icon} size={44} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
      {actionLabel ? <PrimaryButton label={actionLabel} onPress={onAction} style={styles.emptyButton} /> : null}
    </View>
  );
}

export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Annuler',
  danger,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const colors = useColors();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.dialogIcon, { borderColor: (danger ? colors.destructive : colors.primary) + '44' }]}>
            <Feather name={danger ? 'alert-triangle' : 'check-circle'} size={32} color={danger ? colors.destructive : colors.primary} />
          </View>
          <Text style={[styles.dialogTitle, { color: colors.foreground }]}>{title}</Text>
          <Text style={[styles.dialogBody, { color: colors.mutedForeground }]}>{body}</Text>
          <View style={styles.dialogActions}>
            <SecondaryButton label={cancelLabel} onPress={onCancel} style={styles.dialogButton} />
            <PrimaryButton label={confirmLabel} tone={danger ? 'danger' : 'primary'} onPress={onConfirm} style={styles.dialogButton} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  backButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  title: { fontFamily: 'Inter_900Black', fontSize: 24 },
  subtitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 17 },
  row: { minHeight: 58, borderRadius: 16, borderWidth: 1, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { flex: 1, fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  rowValue: { maxWidth: 132, fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  toggleRow: { minHeight: 68, borderRadius: 16, borderWidth: 1, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  toggleCopy: { flex: 1, gap: 3 },
  toggleSubtitle: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17 },
  segmented: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segmentText: { fontFamily: 'Inter_800ExtraBold', fontSize: 12 },
  emptyHero: { borderWidth: 1, borderRadius: 22, padding: 22, alignItems: 'center', gap: 12 },
  emptyIcon: { width: 86, height: 86, borderRadius: 43, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Inter_900Black', fontSize: 20, textAlign: 'center' },
  emptySubtitle: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyButton: { alignSelf: 'stretch', marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(1,6,12,0.72)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 380, borderRadius: 22, borderWidth: 1, padding: 18, alignItems: 'center', gap: 10 },
  dialogIcon: { width: 74, height: 74, borderRadius: 37, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { fontFamily: 'Inter_900Black', fontSize: 19, textAlign: 'center' },
  dialogBody: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  dialogActions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 6 },
  dialogButton: { flex: 1 },
});
