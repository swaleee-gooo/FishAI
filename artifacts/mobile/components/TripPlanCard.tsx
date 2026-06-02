import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { getScoreColor } from '@/services/scoring';

export interface TripPlan {
  rank: number;
  title: string;
  score: number;
  confidence: string;
  bestWindow: string;
  targetSpecies: string[];
  zoneType: string;
  tactic: string;
  fallback: string;
  checklist: string[];
  warnings: string[];
  why: string[];
}

interface Props {
  plan: TripPlan;
  onSave?: () => void;
  saveLabel?: string;
}

export function TripPlanCard({ plan, onSave, saveLabel = 'Sauvegarder ce plan' }: Props) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(plan.rank === 1);
  const scoreColor = getScoreColor(plan.score);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: plan.rank === 1 ? scoreColor + '66' : colors.border }]}>
      <TouchableOpacity onPress={() => setExpanded((v) => !v)} activeOpacity={0.8}>
        <View style={styles.header}>
          <View style={[styles.rankBadge, { backgroundColor: scoreColor }]}>
            <Text style={styles.rankText}>{plan.rank}</Text>
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.foreground }]}>{plan.title}</Text>
            <Text style={[styles.window, { color: colors.mutedForeground }]}>{plan.bestWindow}</Text>
          </View>
          <View style={styles.scoreContainer}>
            <Text style={[styles.score, { color: scoreColor }]}>{plan.score}</Text>
            <Text style={[styles.scoreLabel, { color: colors.mutedForeground }]}>/100</Text>
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <InfoRow icon="map-pin" label="Zone" value={plan.zoneType} colors={colors} />
          <InfoRow icon="target" label="Tactique" value={plan.tactic} colors={colors} />
          <InfoRow icon="rotate-ccw" label="Plan B" value={plan.fallback} colors={colors} />

          {plan.why.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.primary }]}>Pourquoi</Text>
              {plan.why.map((w, i) => (
                <Text key={i} style={[styles.bullet, { color: colors.foreground }]}>+ {w}</Text>
              ))}
            </View>
          )}

          {plan.checklist.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.primary }]}>Checklist</Text>
              <View style={styles.checklistGrid}>
                {plan.checklist.map((item, i) => (
                  <View key={i} style={[styles.checkItem, { backgroundColor: colors.muted }]}>
                    <Feather name="check" size={12} color={colors.scoreHigh} />
                    <Text style={[styles.checkText, { color: colors.foreground }]}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {plan.warnings.length > 0 && (
            <View style={[styles.warnings, { backgroundColor: colors.accent + '18', borderColor: colors.accent + '44' }]}>
              {plan.warnings.map((w, i) => (
                <View key={i} style={styles.warningRow}>
                  <Feather name="alert-triangle" size={12} color={colors.accent} />
                  <Text style={[styles.warningText, { color: colors.accent }]}>{w}</Text>
                </View>
              ))}
            </View>
          )}

          {onSave && (
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={onSave}
              activeOpacity={0.8}
            >
              <Feather name="bookmark" size={16} color={colors.primaryForeground} />
              <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>{saveLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

function InfoRow({ icon, label, value, colors }: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.infoRow}>
      <Feather name={icon} size={14} color={colors.primary} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: colors.foreground }]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    color: '#fff',
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_900Black',
  },
  window: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 1,
    marginRight: 4,
  },
  score: {
    fontSize: 22,
    fontFamily: 'Inter_900Black',
  },
  scoreLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  body: {
    marginTop: 12,
    gap: 12,
  },
  divider: {
    height: 1,
    marginBottom: 4,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bullet: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  infoLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  infoValue: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    lineHeight: 20,
  },
  checklistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  checkText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  warnings: {
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    gap: 6,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
