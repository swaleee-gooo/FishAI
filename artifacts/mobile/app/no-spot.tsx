import { useRouter } from 'expo-router';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function NoSpotScreen() {
  const router = useRouter();
  return (
    <ScreenShell title="Aucun spot" subtitle="Aucun point d'eau credible dans cette zone">
      <EmptyHero
        icon="map-pin"
        title="Aucun point d'eau credible"
        subtitle="Essayez de deplacer la carte ou d'elargir votre recherche vers un lac, une riviere, un canal ou une zone cotiere."
        actionLabel="Ma position"
        onAction={() => router.replace('/(tabs)/carte')}
      />
    </ScreenShell>
  );
}
