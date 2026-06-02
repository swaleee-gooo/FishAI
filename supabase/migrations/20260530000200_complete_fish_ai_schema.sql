create extension if not exists pgcrypto;

create table if not exists public.fish_ai_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  language text not null default 'fr' check (language in ('fr', 'en')),
  auth_provider text not null default 'email' check (auth_provider in ('email', 'apple', 'google')),
  location_name text not null default 'Position actuelle',
  lat double precision,
  lng double precision,
  preferences jsonb not null default '{}'::jsonb,
  activation_completed boolean not null default false,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fish_ai_user_settings (
  id uuid primary key references auth.users(id) on delete cascade,
  privacy jsonb not null default '{"shareLocation": true, "publicProfile": false}'::jsonb,
  notifications jsonb not null default '{"activityPeak": true, "dailyWeather": true, "tripReminders": true, "community": false}'::jsonb,
  units jsonb not null default '{"length": "cm", "temperature": "c", "wind": "kts", "weight": "kg"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fish_ai_catches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  species_key text not null,
  species_common_name text,
  species_scientific_name text,
  spot_name text,
  latitude double precision,
  longitude double precision,
  length_cm numeric,
  weight_kg numeric,
  technique text,
  notes text,
  photo_path text,
  is_favorite boolean not null default false,
  caught_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fish_ai_collection (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  species_key text not null,
  common_name text not null,
  scientific_name text,
  rarity text not null default 'common' check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic')),
  first_caught_at timestamptz,
  catch_count integer not null default 0 check (catch_count >= 0),
  best_length_cm numeric,
  best_weight_kg numeric,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, species_key)
);

create table if not exists public.fish_ai_species_catalog (
  species_key text primary key,
  provider text not null default 'local',
  taxon_key text,
  scientific_name text not null,
  canonical_name text not null,
  display_name_fr text not null,
  display_name_en text not null,
  common_names jsonb not null default '[]'::jsonb,
  family text,
  habitats text[] not null default '{}',
  water_types text[] not null default '{}',
  max_length_cm numeric,
  max_weight_kg numeric,
  rarity_base text not null default 'common',
  active_seasons text[] not null default '{}',
  spawning_months integer[] not null default '{}',
  techniques jsonb not null default '[]'::jsonb,
  habitat_text_fr text,
  technique_text_fr text,
  description_fr text,
  image_url text,
  image_source text,
  source_lineage jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.fish_ai_collection
  drop constraint if exists fish_ai_collection_rarity_check;

alter table public.fish_ai_collection
  add constraint fish_ai_collection_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'));

create index if not exists fish_ai_catches_user_caught_at_idx on public.fish_ai_catches(user_id, caught_at desc);
create index if not exists fish_ai_catches_user_species_idx on public.fish_ai_catches(user_id, species_key);
create index if not exists fish_ai_collection_user_species_idx on public.fish_ai_collection(user_id, species_key);
create index if not exists fish_ai_collection_species_idx on public.fish_ai_collection(species_key);
create index if not exists fish_ai_species_catalog_display_name_fr_idx on public.fish_ai_species_catalog(display_name_fr);
create index if not exists fish_ai_species_catalog_taxon_key_idx on public.fish_ai_species_catalog(taxon_key) where taxon_key is not null;
create index if not exists fish_ai_species_catalog_canonical_name_idx on public.fish_ai_species_catalog(canonical_name);
create index if not exists fish_ai_species_catalog_water_types_idx on public.fish_ai_species_catalog using gin (water_types);
create index if not exists fish_ai_species_catalog_habitats_idx on public.fish_ai_species_catalog using gin (habitats);

alter table public.fish_ai_no_catches enable row level security;
alter table public.fish_ai_trip_plans enable row level security;
alter table public.fish_ai_spot_favorites enable row level security;
alter table public.fish_ai_push_tokens enable row level security;
alter table public.fish_ai_subscriptions enable row level security;
alter table public.fish_ai_profiles enable row level security;
alter table public.fish_ai_user_settings enable row level security;
alter table public.fish_ai_catches enable row level security;
alter table public.fish_ai_collection enable row level security;
alter table public.fish_ai_species_catalog enable row level security;

revoke all on table public.fish_ai_no_catches from anon, authenticated, service_role;
revoke all on table public.fish_ai_trip_plans from anon, authenticated, service_role;
revoke all on table public.fish_ai_spot_favorites from anon, authenticated, service_role;
revoke all on table public.fish_ai_push_tokens from anon, authenticated, service_role;
revoke all on table public.fish_ai_subscriptions from anon, authenticated, service_role;
revoke all on table public.fish_ai_profiles from anon, authenticated, service_role;
revoke all on table public.fish_ai_user_settings from anon, authenticated, service_role;
revoke all on table public.fish_ai_catches from anon, authenticated, service_role;
revoke all on table public.fish_ai_collection from anon, authenticated, service_role;
revoke all on table public.fish_ai_species_catalog from anon, authenticated, service_role;

grant select, insert, update, delete on table public.fish_ai_no_catches to authenticated;
grant select, insert, update, delete on table public.fish_ai_trip_plans to authenticated;
grant select, insert, update, delete on table public.fish_ai_spot_favorites to authenticated;
grant select, insert, update, delete on table public.fish_ai_push_tokens to authenticated;
grant select on table public.fish_ai_subscriptions to authenticated;
grant select, insert, update on table public.fish_ai_profiles to authenticated;
grant select, insert, update on table public.fish_ai_user_settings to authenticated;
grant select, insert, update, delete on table public.fish_ai_catches to authenticated;
grant select, insert, update, delete on table public.fish_ai_collection to authenticated;
grant select on table public.fish_ai_species_catalog to anon, authenticated;

grant select, insert, update, delete on table public.fish_ai_no_catches to service_role;
grant select, insert, update, delete on table public.fish_ai_trip_plans to service_role;
grant select, insert, update, delete on table public.fish_ai_spot_favorites to service_role;
grant select, insert, update, delete on table public.fish_ai_push_tokens to service_role;
grant select, insert, update, delete on table public.fish_ai_subscriptions to service_role;
grant select, insert, update, delete on table public.fish_ai_profiles to service_role;
grant select, insert, update, delete on table public.fish_ai_user_settings to service_role;
grant select, insert, update, delete on table public.fish_ai_catches to service_role;
grant select, insert, update, delete on table public.fish_ai_collection to service_role;
grant select, insert, update, delete on table public.fish_ai_species_catalog to service_role;

drop policy if exists fish_ai_profiles_select_own on public.fish_ai_profiles;
create policy fish_ai_profiles_select_own on public.fish_ai_profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists fish_ai_profiles_insert_own on public.fish_ai_profiles;
create policy fish_ai_profiles_insert_own on public.fish_ai_profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists fish_ai_profiles_update_own on public.fish_ai_profiles;
create policy fish_ai_profiles_update_own on public.fish_ai_profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists fish_ai_profiles_delete_own on public.fish_ai_profiles;

drop policy if exists fish_ai_settings_select_own on public.fish_ai_user_settings;
drop policy if exists fish_ai_user_settings_select_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_select_own on public.fish_ai_user_settings
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists fish_ai_settings_insert_own on public.fish_ai_user_settings;
drop policy if exists fish_ai_user_settings_insert_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_insert_own on public.fish_ai_user_settings
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists fish_ai_settings_update_own on public.fish_ai_user_settings;
drop policy if exists fish_ai_user_settings_update_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_update_own on public.fish_ai_user_settings
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists fish_ai_user_settings_delete_own on public.fish_ai_user_settings;

drop policy if exists fish_ai_catches_select_own on public.fish_ai_catches;
create policy fish_ai_catches_select_own on public.fish_ai_catches
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists fish_ai_catches_insert_own on public.fish_ai_catches;
create policy fish_ai_catches_insert_own on public.fish_ai_catches
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists fish_ai_catches_update_own on public.fish_ai_catches;
create policy fish_ai_catches_update_own on public.fish_ai_catches
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists fish_ai_catches_delete_own on public.fish_ai_catches;
create policy fish_ai_catches_delete_own on public.fish_ai_catches
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists fish_ai_collection_select_own on public.fish_ai_collection;
create policy fish_ai_collection_select_own on public.fish_ai_collection
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists fish_ai_collection_insert_own on public.fish_ai_collection;
create policy fish_ai_collection_insert_own on public.fish_ai_collection
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists fish_ai_collection_update_own on public.fish_ai_collection;
create policy fish_ai_collection_update_own on public.fish_ai_collection
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists fish_ai_collection_delete_own on public.fish_ai_collection;
create policy fish_ai_collection_delete_own on public.fish_ai_collection
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists fish_ai_species_catalog_select_public on public.fish_ai_species_catalog;
drop policy if exists "Fish AI species catalog is public readable" on public.fish_ai_species_catalog;
create policy fish_ai_species_catalog_select_public on public.fish_ai_species_catalog
  for select to anon, authenticated
  using (true);

drop policy if exists fish_ai_species_catalog_service_select on public.fish_ai_species_catalog;
create policy fish_ai_species_catalog_service_select on public.fish_ai_species_catalog
  for select to service_role
  using (true);

drop policy if exists fish_ai_species_catalog_service_insert on public.fish_ai_species_catalog;
create policy fish_ai_species_catalog_service_insert on public.fish_ai_species_catalog
  for insert to service_role
  with check (true);

drop policy if exists fish_ai_species_catalog_service_update on public.fish_ai_species_catalog;
create policy fish_ai_species_catalog_service_update on public.fish_ai_species_catalog
  for update to service_role
  using (true)
  with check (true);

drop policy if exists fish_ai_species_catalog_service_delete on public.fish_ai_species_catalog;
create policy fish_ai_species_catalog_service_delete on public.fish_ai_species_catalog
  for delete to service_role
  using (true);

insert into public.fish_ai_species_catalog (
  species_key,
  provider,
  taxon_key,
  scientific_name,
  canonical_name,
  display_name_fr,
  display_name_en,
  common_names,
  family,
  habitats,
  water_types,
  max_length_cm,
  max_weight_kg,
  rarity_base,
  active_seasons,
  spawning_months,
  techniques,
  habitat_text_fr,
  technique_text_fr,
  description_fr,
  image_url,
  image_source,
  source_lineage
)
values
  (
    'brochet',
    'local',
    null,
    'Esox lucius',
    'Esox lucius',
    'Brochet',
    'Northern pike',
    '["Brochet", "Northern pike"]'::jsonb,
    'Carnassier',
    array['lakes', 'rivers', 'canals', 'weed beds']::text[],
    array['fresh']::text[],
    120,
    15,
    'common',
    array['spring', 'autumn', 'winter']::text[],
    array[2, 3, 4]::integer[],
    '["spinnerbait", "jerkbait", "soft shad"]'::jsonb,
    'Bordures, herbiers, baies abritees et structures immergees.',
    'Spinnerbait, jerkbait et shad souple avec animations lentes a moyennes.',
    'Carnassier embusque des eaux douces calmes ou lentes.',
    null,
    null,
    '["local:SPECIES_CATALOG_ITEMS"]'::jsonb
  ),
  (
    'sandre',
    'local',
    null,
    'Sander lucioperca',
    'Sander lucioperca',
    'Sandre',
    'Zander',
    '["Sandre", "Zander", "Pike-perch"]'::jsonb,
    'Carnassier',
    array['rivers', 'canals', 'lakes', 'deep structures']::text[],
    array['fresh']::text[],
    100,
    10,
    'common',
    array['spring', 'summer', 'autumn', 'winter']::text[],
    array[4, 5, 6]::integer[],
    '["soft shad", "jig", "dropshot"]'::jsonb,
    'Cassures, fonds durs, structures et zones a faible luminosite.',
    'Shad souple, jig et dropshot pres du fond.',
    'Carnassier de fond actif dans les eaux douces profondes et courantes.',
    null,
    null,
    '["local:SPECIES_CATALOG_ITEMS"]'::jsonb
  ),
  (
    'perche',
    'local',
    null,
    'Perca fluviatilis',
    'Perca fluviatilis',
    'Perche',
    'European perch',
    '["Perche", "European perch"]'::jsonb,
    'Carnassier',
    array['lakes', 'rivers', 'ponds', 'shore structures']::text[],
    array['fresh']::text[],
    50,
    2.5,
    'common',
    array['spring', 'summer', 'autumn', 'winter']::text[],
    array[3, 4, 5, 6]::integer[],
    '["small shad", "dropshot", "spinner"]'::jsonb,
    'Bordures, pontons, herbiers et zones a poissons-fourrage.',
    'Petits shads, dropshot et cuillere avec animations fines.',
    'Poisson gregaire frequent pres des bordures et des structures.',
    null,
    null,
    '["local:SPECIES_CATALOG_ITEMS"]'::jsonb
  ),
  (
    'carpe',
    'local',
    null,
    'Cyprinus carpio',
    'Cyprinus carpio',
    'Carpe',
    'Common carp',
    '["Carpe", "Common carp"]'::jsonb,
    'Paisible',
    array['lakes', 'ponds', 'slow rivers', 'muddy bottoms']::text[],
    array['fresh']::text[],
    120,
    30,
    'common',
    array['spring', 'summer', 'autumn']::text[],
    array[5, 6, 7]::integer[],
    '["feeder", "boilies", "corn"]'::jsonb,
    'Zones calmes, fonds meubles et secteurs riches en nourriture naturelle.',
    'Peche au feeder, graines ou bouillettes sur amorcage precis.',
    'Grand cyprinide d eau douce recherche dans les plans d eau calmes.',
    null,
    null,
    '["local:SPECIES_CATALOG_ITEMS"]'::jsonb
  ),
  (
    'truite',
    'local',
    null,
    'Salmo trutta',
    'Salmo trutta',
    'Truite',
    'Brown trout',
    '["Truite", "Brown trout"]'::jsonb,
    'Salmonide',
    array['streams', 'rivers', 'cold oxygenated water']::text[],
    array['fresh']::text[],
    70,
    5,
    'common',
    array['spring', 'summer', 'autumn']::text[],
    array[10, 11, 12, 1, 2]::integer[],
    '["spinner", "fly", "small soft lure"]'::jsonb,
    'Eaux fraiches, oxygenees, veines de courant et caches naturelles.',
    'Cuillere, mouche ou petit leurre souple en derive controlee.',
    'Salmonide des cours d eau frais et bien oxygenes.',
    null,
    null,
    '["local:SPECIES_CATALOG_ITEMS"]'::jsonb
  )
on conflict (species_key) do nothing;
