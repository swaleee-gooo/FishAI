import { buildCoachModel, buildSettingsGroups, buildTipsCards } from './hubPagesViewModel';

const coach = buildCoachModel('Alex', 'Saint-Cassien');
const tips = buildTipsCards();
const settings = buildSettingsGroups();

type AssertNever<T extends never> = T;
type SettingsRowTitle = ReturnType<typeof buildSettingsGroups>[number]['rows'][number]['title'];
type _NoReplayOnboarding = AssertNever<Extract<SettingsRowTitle, "Rejouer l'onboarding" | 'Rejouer l’onboarding'>>;

coach satisfies {
  title: 'Coach IA';
  status: 'En ligne';
  greeting: string;
  suggestions: readonly { label: string }[];
};

tips satisfies readonly {
  tag: 'Météo' | 'Solunaire' | 'Carnassier' | 'Saison';
  title: string;
  minutes: number;
  icon: 'wind' | 'moon' | 'flag' | 'thermometer';
}[];

settings satisfies readonly {
  title: 'COMPTE' | 'PRÉFÉRENCES' | 'APPLICATION';
  rows: readonly {
    title: string;
    icon: 'user' | 'shield' | 'bell' | 'globe' | 'sliders' | 'moon' | 'info' | 'log-out';
    route?: string;
    toggle?: boolean;
    danger?: boolean;
  }[];
}[];

const settingsTitles = settings.flatMap((group) => group.rows.map((row) => row.title));

settingsTitles.length satisfies number;
