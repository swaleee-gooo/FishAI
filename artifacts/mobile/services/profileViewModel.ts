export interface ProfileSummaryInput {
  name: string;
  level: string;
  isPro: boolean;
  catchesCount: number;
  spotsCount: number;
  speciesCount: number;
}

export interface ProfileSummary {
  name: string;
  initial: string;
  levelLabel: string;
  isPro: boolean;
  catches: number;
  spots: number;
  species: number;
}

export interface ProfileMenuItem {
  title: string;
  icon: 'crosshair' | 'flag' | 'book-open' | 'shield' | 'settings';
  route: string;
}

const LEVEL_LABELS: Record<string, string> = {
  debutant: 'Niveau débutant',
  intermediaire: 'Niveau confirmé',
  avance: 'Niveau avancé',
};

export function buildProfileSummary(input: ProfileSummaryInput): ProfileSummary {
  const name = input.name.trim() || 'Mon profil';
  return {
    name,
    initial: name.slice(0, 1).toUpperCase(),
    levelLabel: LEVEL_LABELS[input.level] ?? 'Niveau confirmé',
    isPro: input.isPro,
    catches: input.catchesCount,
    spots: input.spotsCount,
    species: input.speciesCount,
  };
}

export function buildProfileMenu(): ProfileMenuItem[] {
  return [
    { title: 'Coach IA', icon: 'crosshair', route: '/coach' },
    { title: 'Catalogue d’espèces', icon: 'flag', route: '/species-catalog' },
    { title: 'Conseils de pêche', icon: 'book-open', route: '/recommendations' },
    { title: 'Réglementation', icon: 'shield', route: '/regulations' },
    { title: 'Paramètres', icon: 'settings', route: '/settings' },
  ];
}
