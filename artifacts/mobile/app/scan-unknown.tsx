import { useRouter } from 'expo-router';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function ScanUnknownScreen() {
  const router = useRouter();
  return (
    <ScreenShell title="Poisson non confirme" subtitle="Confiance IA faible">
      <EmptyHero
        icon="eye-off"
        title="Identification insuffisante"
        subtitle="Reprenez une photo nette du poisson entier, de cote, avec une bonne lumiere."
        actionLabel="Reprendre une photo"
        onAction={() => router.replace('/fish-scan')}
      />
    </ScreenShell>
  );
}
