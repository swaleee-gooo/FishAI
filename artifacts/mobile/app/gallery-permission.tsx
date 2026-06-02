import { Linking } from 'react-native';
import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function GalleryPermissionScreen() {
  return (
    <ScreenShell title="Galerie refusee" subtitle="Autorisez l'acces pour importer une image">
      <EmptyHero
        icon="image"
        title="Acces galerie refuse"
        subtitle="Nous n'avons pas acces a vos photos. Autorisez l'acces pour importer une image."
        actionLabel="Ouvrir les reglages"
        onAction={() => void Linking.openSettings()}
      />
    </ScreenShell>
  );
}
