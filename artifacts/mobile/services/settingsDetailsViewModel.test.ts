import {
  buildAccountRows,
  buildLanguageOptions,
  buildNotificationRows,
  buildPrivacyRows,
  buildUnitRows,
} from './settingsDetailsViewModel';

const accountRows = buildAccountRows({
  email: '',
  name: '',
  level: 'avance',
});
const privacyRows = buildPrivacyRows();
const notificationRows = buildNotificationRows();
const languageOptions = buildLanguageOptions('fr');
const unitRows = buildUnitRows({
  lengthUnit: 'cm',
  temperatureUnit: 'c',
  windUnit: 'kts',
});

accountRows satisfies readonly {
  label: 'Email' | 'Prénom' | 'Niveau' | 'Membre depuis';
  value: string;
}[];

privacyRows satisfies readonly {
  title: 'Partager ma position' | 'Profil public' | "Conditions d'utilisation" | 'Supprimer mon compte';
  kind: 'switch' | 'link' | 'danger';
}[];

notificationRows satisfies readonly {
  title: "Pic d'activité" | 'Météo du jour' | 'Rappels de sortie' | 'Communauté';
  subtitle?: string;
  key: 'notificationBestWindows' | 'notificationWeather' | 'notificationReminders' | 'notificationCommunity';
}[];

languageOptions satisfies readonly {
  label: 'Français' | 'English';
  value: 'fr' | 'en';
  selected: boolean;
}[];

unitRows satisfies readonly {
  label: 'Longueur' | 'Température' | 'Vent';
  value: string;
  options: readonly { label: string; value: string; selected: boolean }[];
}[];
