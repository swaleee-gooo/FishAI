import type { FisherProfile } from '@/context/ProfileContext';

export type AccountRow = {
  label: 'Email' | 'Prénom' | 'Niveau' | 'Membre depuis';
  value: string;
};

export type PrivacyRow = {
  title: 'Partager ma position' | 'Profil public' | "Conditions d'utilisation" | 'Supprimer mon compte';
  kind: 'switch' | 'link' | 'danger';
};

export type NotificationRow = {
  title: "Pic d'activité" | 'Météo du jour' | 'Rappels de sortie' | 'Communauté';
  subtitle?: string;
  key: 'notificationBestWindows' | 'notificationWeather' | 'notificationReminders' | 'notificationCommunity';
};

export type LanguageOption = {
  label: 'Français' | 'English';
  value: 'fr' | 'en';
  selected: boolean;
};

export type UnitRow = {
  label: 'Longueur' | 'Température' | 'Vent';
  value: 'lengthUnit' | 'temperatureUnit' | 'windUnit';
  options: readonly { label: string; value: string; selected: boolean }[];
};

const levelLabels: Record<Exclude<FisherProfile['level'], ''>, string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Confirmé',
};

export function buildAccountRows(profile: Pick<FisherProfile, 'email' | 'name' | 'level'>): readonly AccountRow[] {
  return [
    { label: 'Email', value: profile.email || 'Non renseigné' },
    { label: 'Prénom', value: profile.name || 'Non renseigné' },
    { label: 'Niveau', value: profile.level ? levelLabels[profile.level] : 'Confirmé' },
    { label: 'Membre depuis', value: '2026' },
  ];
}

export function buildPrivacyRows(): readonly PrivacyRow[] {
  return [
    { title: 'Partager ma position', kind: 'switch' },
    { title: 'Profil public', kind: 'switch' },
    { title: "Conditions d'utilisation", kind: 'link' },
    { title: 'Supprimer mon compte', kind: 'danger' },
  ];
}

export function buildNotificationRows(): readonly NotificationRow[] {
  return [
    { title: "Pic d'activité", subtitle: 'Quand le score grimpe', key: 'notificationBestWindows' },
    { title: 'Météo du jour', key: 'notificationWeather' },
    { title: 'Rappels de sortie', key: 'notificationReminders' },
    { title: 'Communauté', key: 'notificationCommunity' },
  ];
}

export function buildLanguageOptions(language: FisherProfile['language']): readonly LanguageOption[] {
  return [
    { label: 'Français', value: 'fr', selected: language === 'fr' },
    { label: 'English', value: 'en', selected: language === 'en' },
  ];
}

export function buildUnitRows(profile: Pick<FisherProfile, 'lengthUnit' | 'temperatureUnit' | 'windUnit'>): readonly UnitRow[] {
  return [
    {
      label: 'Longueur',
      value: 'lengthUnit',
      options: [
        { label: 'cm', value: 'cm', selected: profile.lengthUnit === 'cm' },
        { label: 'in', value: 'in', selected: profile.lengthUnit === 'in' },
      ],
    },
    {
      label: 'Température',
      value: 'temperatureUnit',
      options: [
        { label: '°C', value: 'c', selected: profile.temperatureUnit === 'c' },
        { label: '°F', value: 'f', selected: profile.temperatureUnit === 'f' },
      ],
    },
    {
      label: 'Vent',
      value: 'windUnit',
      options: [
        { label: 'kts', value: 'kts', selected: profile.windUnit === 'kts' },
        { label: 'km/h', value: 'kmh', selected: profile.windUnit === 'kmh' },
      ],
    },
  ];
}
