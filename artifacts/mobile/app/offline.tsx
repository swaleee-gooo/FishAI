import React from 'react';

import { EmptyHero, ScreenShell } from '@/components/PremiumScaffold';

export default function OfflineScreen() {
  return (
    <ScreenShell title="Hors ligne" subtitle="Certaines fonctionnalites sont limitees">
      <EmptyHero
        icon="wifi-off"
        title="Connexion indisponible"
        subtitle="Vous etes hors ligne. Les cartes et donnees mises en cache restent disponibles."
        actionLabel="Reessayer"
        onAction={() => {}}
      />
    </ScreenShell>
  );
}
