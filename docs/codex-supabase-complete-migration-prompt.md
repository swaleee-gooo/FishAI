Goal:
- Implement the complete Supabase migration history needed by the Fish AI mobile app and Edge Function so the repository can reproduce all Fish AI Supabase tables, grants, indexes, and RLS policies used by the current code.

Context:
- Work in this repository root: `C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff`.
- The working tree is dirty and contains user/untracked work. Inspect before editing, do not revert anything, and keep changes tightly scoped.
- Existing Supabase migration: `supabase/migrations/20260530000100_fish_ai_user_data_sync_tables.sql`.
- That migration already creates `public.fish_ai_no_catches`, `public.fish_ai_trip_plans`, `public.fish_ai_spot_favorites`, `public.fish_ai_push_tokens`, and `public.fish_ai_subscriptions`.
- Missing tables expected by the app:
  - `artifacts/mobile/services/authApi.ts` expects `public.fish_ai_profiles` and `public.fish_ai_user_settings`.
  - `artifacts/mobile/services/userDataSync.ts` expects `public.fish_ai_catches` and `public.fish_ai_collection`.
  - `artifacts/mobile/services/speciesCatalogBackend.ts` and `supabase/functions/fish-ai-conditions/index.ts` expect `public.fish_ai_species_catalog`.
- `docs/auth-production-configuration.md` says the production project has Fish AI tables already; this task is to make the repo migrations complete and reproducible.
- Current Supabase guidance to honor: public-schema tables exposed to the Data API need explicit grants plus RLS; policies should specify roles; user-owned update policies need select policies; do not use user_metadata/JWT claims for authorization; never expose service-role keys to clients.

Constraints:
- First inspect the referenced files and the current migration. Also check current Supabase docs/changelog if web/search/curl is available, especially RLS and Data API grants.
- If the Supabase CLI is available in this environment, discover commands via `supabase --help` and create the migration with `supabase migration new complete_fish_ai_schema`. If it is not available, create a new migration file manually with a timestamp greater than `20260530000100`, for example `supabase/migrations/20260530000200_complete_fish_ai_schema.sql`.
- Do not run `supabase db push`, `supabase db reset`, `supabase migration repair`, or any command that mutates a linked/remote database. This task should only edit local repo files.
- Prefer adding a new migration that completes the existing schema instead of rewriting the existing partial migration.
- Only touch `supabase/migrations/*.sql` unless a tiny documentation note is clearly required. Do not edit app/API code unless you find a hard schema mismatch that cannot be solved safely in SQL; if so, explain it instead of broad refactoring.
- Keep SQL idempotent where practical: use `create extension if not exists`, `create table if not exists`, `create index if not exists`, `grant`, and `alter table ... enable row level security`. For policies, use stable names and avoid duplicate policy creation problems.
- Enable RLS on every new public table. Grant the minimum privileges needed for `anon`, `authenticated`, and `service_role`.
- User-owned tables must allow authenticated users to select/insert/update/delete only their own rows, using `(select auth.uid())` and explicit `to authenticated` policies. Include both `using` and `with check` for updates.
- The species catalog is public read-only reference data: allow `anon` and `authenticated` SELECT via RLS and grants; only service-side code should write it.
- Avoid destructive git commands. Do not commit.

Required schema compatibility:
- `public.fish_ai_profiles` must support the row written in `syncFishAiProfile`:
  - `id uuid primary key references auth.users(id) on delete cascade`
  - `email text`, `name text`, `language text`, `auth_provider text`
  - `location_name text`, `lat double precision`, `lng double precision`
  - `preferences jsonb`, `activation_completed boolean`, `onboarding_completed boolean`
  - `created_at` and `updated_at` timestamptz defaults
  - RLS ownership is `id = auth.uid()`.
- `public.fish_ai_user_settings` must support the row written in `syncFishAiProfile`:
  - `id uuid primary key references auth.users(id) on delete cascade`
  - `privacy jsonb`, `notifications jsonb`, `units jsonb`
  - `created_at` and `updated_at` timestamptz defaults
  - RLS ownership is `id = auth.uid()`.
- `public.fish_ai_catches` must support `catchEntryToRemote` / `RemoteCatchRow`:
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid references auth.users(id) on delete cascade`
  - `species_key text`, `species_common_name text`, `species_scientific_name text`
  - `spot_name text`, `latitude double precision`, `longitude double precision`
  - `length_cm numeric`, `weight_kg numeric`, `technique text`, `notes text`, `photo_path text`
  - `is_favorite boolean`, `caught_at timestamptz`, `metadata jsonb`, `created_at`, `updated_at`
  - indexes for `(user_id, caught_at desc)` and `(user_id, species_key)`.
- `public.fish_ai_collection` must support `collectionEntryToRemote` / `RemoteCollectionRow`:
  - `user_id uuid references auth.users(id) on delete cascade`
  - `species_key text`
  - `common_name text`, `scientific_name text`, `rarity text`
  - `first_caught_at timestamptz`, `catch_count integer`, `best_length_cm numeric`, `best_weight_kg numeric`
  - `metadata jsonb`, `created_at`, `updated_at`
  - primary key or unique constraint on `(user_id, species_key)` so REST upsert `on_conflict=user_id,species_key` works.
- `public.fish_ai_species_catalog` must support the selected columns in `speciesCatalogBackend.ts` and `fish-ai-conditions/index.ts`:
  - `species_key text primary key`
  - `taxon_key text`, `scientific_name text`, `canonical_name text`, `display_name_fr text`, `display_name_en text`
  - `common_names` array-like value, `family text`, `habitats` array-like value, `water_types` array-like value
  - `max_length_cm numeric`, `max_weight_kg numeric`, `rarity_base text`, `active_seasons` array-like value, `spawning_months` integer array-like value, `techniques` array-like value
  - `habitat_text_fr text`, `technique_text_fr text`, `description_fr text`, `image_url text`, `source_lineage` array-like value
  - `created_at` and `updated_at` timestamptz defaults
  - indexes that support ordering/filtering by `display_name_fr` and species lookup
  - if no existing catalog seed exists, add a conservative `insert ... on conflict` seed for the five local fallback species in `SPECIES_CATALOG_ITEMS` (`brochet`, `sandre`, `perche`, `carpe`, `truite`), with ASCII-safe text if needed.

Done when:
- A local migration exists that completes the missing Supabase schema and does not mutate a remote database.
- The SQL includes explicit grants and RLS policies for all new public tables.
- REST upserts used by the app have matching primary/unique constraints (`id` for profiles/settings/catches, `(user_id,species_key)` for collection).
- `pnpm run typecheck` is run from the repo root if possible. Also run any safe Supabase/local migration listing command only if available and non-mutating.
- Show `git diff -- supabase/migrations` and review it for accidental unrelated changes.
- Final response in French: summarize the migration file created/edited, verification run, any command unavailable (for example Supabase CLI), and any remaining manual step.
