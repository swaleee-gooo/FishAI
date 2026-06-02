import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';
import { PrimaryButton } from '@/components/PremiumUI';
import { TripPlanCard } from '@/components/TripPlanCard';
import { useProfile } from '@/context/ProfileContext';
import {
  deleteSavedTripPlan,
  loadSavedTripPlans,
  type SavedTripPlan,
} from '@/services/savedTripPlans';

export default function MyPlansScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const [plans, setPlans] = useState<SavedTripPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setLoading(true);
    loadSavedTripPlans(profile)
      .then(setPlans)
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, [profile]);

  useFocusEffect(refresh);

  const removePlan = (plan: SavedTripPlan) => {
    Alert.alert('Supprimer ce plan ?', 'Cette action retire le plan de vos sorties sauvegardees.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void deleteSavedTripPlan(profile, plan.id).then(refresh);
        },
      },
    ]);
  };

  return (
    <ScreenShell title="Mes plans" subtitle="Sorties sauvegardees et synchronisees">
      {plans.map((plan) => (
        <TripPlanCard
          key={plan.id}
          plan={plan}
          saveLabel="Supprimer"
          onSave={() => removePlan(plan)}
        />
      ))}

      {!loading && plans.length === 0 ? (
        <EmptyHero
          icon="calendar"
          title="Aucun plan sauvegarde"
          subtitle="Generez un plan depuis Planifier pour le retrouver ici, meme apres redemarrage."
          actionLabel="Generer un plan"
          onAction={() => router.push('/(tabs)/planner')}
        />
      ) : null}

      <PrimaryButton label="Nouveau plan" icon="plus-circle" onPress={() => router.push('/(tabs)/planner')} />
    </ScreenShell>
  );
}
