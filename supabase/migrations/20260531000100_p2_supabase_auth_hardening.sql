-- P2 decision: mobile auth uses Supabase Auth directly.
-- No custom auth_users/auth_sessions tables are created; user data stays linked to auth.users.

alter table public.fish_ai_profiles alter column location_name set default 'Position actuelle';

update public.fish_ai_profiles
set location_name = 'Position actuelle'
where location_name = 'Paris'
  and lat is null
  and lng is null;

alter table public.fish_ai_profiles enable row level security;
alter table public.fish_ai_user_settings enable row level security;
alter table public.fish_ai_catches enable row level security;
alter table public.fish_ai_collection enable row level security;
alter table public.fish_ai_species_catalog enable row level security;

revoke all on table public.fish_ai_profiles from anon, authenticated, service_role;
revoke all on table public.fish_ai_user_settings from anon, authenticated, service_role;
revoke all on table public.fish_ai_catches from anon, authenticated, service_role;
revoke all on table public.fish_ai_collection from anon, authenticated, service_role;
revoke all on table public.fish_ai_species_catalog from anon, authenticated, service_role;

grant select, insert, update on table public.fish_ai_profiles to authenticated;
grant select, insert, update on table public.fish_ai_user_settings to authenticated;
grant select, insert, update, delete on table public.fish_ai_catches to authenticated;
grant select, insert, update, delete on table public.fish_ai_collection to authenticated;
grant select on table public.fish_ai_species_catalog to anon, authenticated;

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

drop policy if exists fish_ai_user_settings_select_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_select_own on public.fish_ai_user_settings
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists fish_ai_user_settings_insert_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_insert_own on public.fish_ai_user_settings
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists fish_ai_user_settings_update_own on public.fish_ai_user_settings;
create policy fish_ai_user_settings_update_own on public.fish_ai_user_settings
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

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
