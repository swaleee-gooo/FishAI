import { Linking } from 'react-native';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function LocationUnavailableScreen() {
  return (
    <ScreenShell title="Position indisponible" subtitle="Nous ne pouvons pas acceder a votre position">
      <EmptyHero
        icon="navigation"
        title="Localisation refusee"
        subtitle="Autorisez l'acces a la position pour trouver les meilleurs spots autour de vous."
        actionLabel="Ouvrir les reglages"
        onAction={() => void Linking.openSettings()}
      />
    </ScreenShell>
  );
}
