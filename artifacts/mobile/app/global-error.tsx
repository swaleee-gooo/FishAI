import { useRouter } from 'expo-router';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function GlobalErrorScreen() {
  const router = useRouter();
  return (
    <ScreenShell title="Erreur" subtitle="Un probleme technique est survenu">
      <EmptyHero
        icon="alert-triangle"
        title="Une erreur est survenue"
        subtitle="Nous rencontrons un probleme technique inattendu. Reessayez ou revenez a l'accueil."
        actionLabel="Retour accueil"
        onAction={() => router.replace('/(tabs)')}
      />
    </ScreenShell>
  );
}
