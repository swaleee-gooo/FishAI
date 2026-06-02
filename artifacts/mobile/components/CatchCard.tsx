import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { CatchEntry, NoCatchEntry } from '@/context/JournalContext';
import { useColors } from '@/hooks/useColors';
import { SPECIES } from '@/constants/species';

interface Props {
  entry: CatchEntry | NoCatchEntry;
  onDelete?: () => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CatchCard({ entry, onDelete }: Props) {
  const colors = useColors();
  const isCatch = entry.type === 'catch';

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.typeBadge, { backgroundColor: isCatch ? colors.scoreHigh + '18' : colors.scoreMedium + '18', borderColor: isCatch ? colors.scoreHigh + '44' : colors.scoreMedium + '44' }]}>
          <Feather
            name={isCatch ? 'check-circle' : 'x-circle'}
            size={14}
            color={isCatch ? colors.scoreHigh : colors.scoreMedium}
          />
          <Text style={[styles.typeText, { color: isCatch ? colors.scoreHigh : colors.scoreMedium }]}>
            {isCatch ? 'Capture' : 'Bredouille'}
          </Text>
        </View>
        <Text style={[styles.date, { color: colors.mutedForeground }]}>{formatDate(entry.date)}</Text>
        {onDelete && (
          <TouchableOpacity onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Feather name="trash-2" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      {isCatch ? (
        <CatchDetails entry={entry as CatchEntry} colors={colors} />
      ) : (
        <NoCatchDetails entry={entry as NoCatchEntry} colors={colors} />
      )}

      {entry.locationName && (
        <View style={styles.location}>
          <Feather name="map-pin" size={12} color={colors.mutedForeground} />
          <Text style={[styles.locationText, { color: colors.mutedForeground }]}>{entry.locationName}</Text>
        </View>
      )}
    </View>
  );
}

function CatchDetails({ entry, colors }: { entry: CatchEntry; colors: ReturnType<typeof useColors> }) {
  const speciesName = SPECIES[entry.species]?.nameFr ?? entry.species;
  return (
    <View style={styles.body}>
      <Text style={[styles.speciesName, { color: colors.foreground }]}>{speciesName}</Text>
      <View style={styles.statsRow}>
        {entry.lengthCm && (
          <StatChip label={`${entry.lengthCm} cm`} icon="maximize-2" colors={colors} />
        )}
        {entry.weightKg && (
          <StatChip label={`${entry.weightKg} kg`} icon="package" colors={colors} />
        )}
        {entry.lure && (
          <StatChip label={entry.lure} icon="anchor" colors={colors} />
        )}
      </View>
      {entry.notes ? (
        <Text style={[styles.notes, { color: colors.mutedForeground }]}>{entry.notes}</Text>
      ) : null}
    </View>
  );
}

function NoCatchDetails({ entry, colors }: { entry: NoCatchEntry; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.body}>
      {entry.durationMinutes > 0 && (
        <Text style={[styles.duration, { color: colors.foreground }]}>
          {entry.durationMinutes} min de peche
        </Text>
      )}
      {entry.triedLures.length > 0 && (
        <Text style={[styles.notes, { color: colors.mutedForeground }]}>
          Leurres essayes : {entry.triedLures.join(', ')}
        </Text>
      )}
      {entry.notes ? (
        <Text style={[styles.notes, { color: colors.mutedForeground }]}>{entry.notes}</Text>
      ) : null}
    </View>
  );
}

function StatChip({ label, icon, colors }: {
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statChip, { backgroundColor: colors.muted }]}>
      <Feather name={icon} size={12} color={colors.primary} />
      <Text style={[styles.statLabel, { color: colors.foreground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 10,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  typeText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  date: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  body: {
    gap: 6,
  },
  speciesName: {
    fontSize: 18,
    fontFamily: 'Inter_900Black',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  duration: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  notes: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
