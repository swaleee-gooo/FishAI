import { useRouter } from 'expo-router';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function PlanSavedScreen() {
  const router = useRouter();
  return (
    <ScreenShell title="Plan sauvegarde" subtitle="Votre plan a ete enregistre avec succes">
      <EmptyHero
        icon="check-circle"
        title="Plan sauvegarde"
        subtitle="Vous pourrez le retrouver dans Mes plans avant votre prochaine sortie."
        actionLabel="Voir mes plans"
        onAction={() => router.replace('/my-plans')}
      />
    </ScreenShell>
  );
}
