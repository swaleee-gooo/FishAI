export type CoachSuggestion = {
  label: string;
};

export type CoachModel = {
  title: 'Coach IA';
  status: 'En ligne';
  greeting: string;
  suggestions: readonly CoachSuggestion[];
};

export type TipCard = {
  tag: 'Météo' | 'Solunaire' | 'Carnassier' | 'Saison';
  title: string;
  minutes: number;
  icon: 'wind' | 'moon' | 'flag' | 'thermometer';
};

export type SettingsRowModel = {
  title: string;
  icon: 'user' | 'shield' | 'bell' | 'globe' | 'sliders' | 'moon' | 'info' | 'log-out';
  route?: string;
  toggle?: boolean;
  danger?: boolean;
};

export type SettingsGroupModel = {
  title: 'COMPTE' | 'PRÉFÉRENCES' | 'APPLICATION';
  rows: readonly SettingsRowModel[];
};

const coachSuggestions = [
  { label: "Quel leurre pour le brochet aujourd'hui ?" },
  { label: 'Meilleur créneau ce soir ?' },
  { label: 'Comment pêcher par vent fort ?' },
] as const;

const tipsCards = [
  { tag: 'Météo', title: 'Pêcher par vent fort', minutes: 4, icon: 'wind' },
  { tag: 'Solunaire', title: 'Comprendre les phases de lune', minutes: 6, icon: 'moon' },
  { tag: 'Carnassier', title: 'Animer un leurre souple', minutes: 5, icon: 'flag' },
  { tag: 'Saison', title: "Température de l'eau et activité", minutes: 3, icon: 'thermometer' },
] as const satisfies readonly TipCard[];

const settingsGroups = [
  {
    title: 'COMPTE',
    rows: [
      { title: 'Profil & infos', icon: 'user', route: '/profile-basics' },
      { title: 'Confidentialité', icon: 'shield', route: '/privacy' },
    ],
  },
  {
    title: 'PRÉFÉRENCES',
    rows: [
      { title: 'Notifications', icon: 'bell', route: '/settings-notifications' },
      { title: 'Langue', icon: 'globe', route: '/settings-language' },
      { title: 'Unités', icon: 'sliders', route: '/settings-units' },
      { title: 'Thème sombre', icon: 'moon', toggle: true },
    ],
  },
  {
    title: 'APPLICATION',
    rows: [
      { title: 'À propos · v1.0', icon: 'info', route: '/support' },
      { title: 'Déconnexion', icon: 'log-out', route: '/auth', danger: true },
    ],
  },
] as const satisfies readonly SettingsGroupModel[];

export function buildCoachModel(userName = '', locationName = 'ta zone'): CoachModel {
  const displayName = userName.trim() || 'toi';
  const displayLocation = locationName.trim() || 'ta zone';
  return {
    title: 'Coach IA',
    status: 'En ligne',
    greeting: `Salut ${displayName} ! Les conditions sont bonnes aujourd'hui à ${displayLocation}. Le pic est à 18h10. Sur quoi veux-tu des conseils ?`,
    suggestions: coachSuggestions,
  };
}

export function buildTipsCards() {
  return tipsCards;
}

export function buildSettingsGroups() {
  return settingsGroups;
}
