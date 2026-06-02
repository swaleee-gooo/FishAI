import { buildProfileMenu, buildProfileSummary } from './profileViewModel';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const summary = buildProfileSummary({
  name: '',
  level: 'intermediaire',
  isPro: true,
  catchesCount: 0,
  spotsCount: 0,
  speciesCount: 0,
});

const menu = buildProfileMenu();

summary satisfies {
  name: string;
  initial: string;
  levelLabel: string;
  isPro: boolean;
  catches: number;
  spots: number;
  species: number;
};

menu satisfies Array<{
  title: string;
  icon: 'crosshair' | 'flag' | 'book-open' | 'shield' | 'settings';
  route: string;
}>;

assert(summary.catches === 0, 'profile should show real zero catch count');
assert(summary.spots === 0, 'profile should show real zero spot count');
assert(summary.species === 0, 'profile should show real zero species count');
