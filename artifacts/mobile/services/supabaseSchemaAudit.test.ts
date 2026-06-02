import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const migrationsDir = path.resolve(process.cwd(), "../../supabase/migrations");
const sql = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(path.join(migrationsDir, file), "utf8"))
  .join("\n");

for (const table of [
  "fish_ai_profiles",
  "fish_ai_user_settings",
  "fish_ai_catches",
  "fish_ai_collection",
  "fish_ai_species_catalog",
]) {
  assert(sql.includes(`alter table public.${table} enable row level security`), `${table} should enable RLS`);
}

assert(sql.includes("id uuid primary key references auth.users(id) on delete cascade"), "profile/settings should reference auth.users");
assert(sql.includes("user_id uuid not null references auth.users(id) on delete cascade"), "user-owned rows should cascade from auth.users");

assert(sql.includes("grant select, insert, update on table public.fish_ai_profiles to authenticated"), "profiles grants should expose direct Supabase auth writes");
assert(sql.includes("grant select, insert, update on table public.fish_ai_user_settings to authenticated"), "settings grants should expose direct Supabase auth writes");
assert(sql.includes("grant select, insert, update, delete on table public.fish_ai_catches to authenticated"), "catches grants should expose authenticated CRUD");
assert(sql.includes("grant select, insert, update, delete on table public.fish_ai_collection to authenticated"), "collection grants should expose authenticated CRUD");
assert(sql.includes("grant select on table public.fish_ai_species_catalog to anon, authenticated"), "species catalog should be public read-only");

assert(sql.includes("fish_ai_profiles_select_own"), "profiles own-row select policy should exist");
assert(sql.includes("fish_ai_user_settings_update_own"), "settings own-row update policy should exist");
assert(sql.includes("fish_ai_catches_delete_own"), "catches own-row delete policy should exist");
assert(sql.includes("fish_ai_collection_update_own"), "collection own-row update policy should exist");
assert(sql.includes("fish_ai_species_catalog_select_public"), "species catalog public read policy should exist");
assert(sql.includes("fish-ai-catch-photos"), "capture photo storage bucket should exist");
assert(sql.includes("fish_ai_catch_photos_insert_own"), "capture photo storage insert policy should exist");
assert(sql.includes("fish_ai_catch_photos_select_own"), "capture photo storage select policy should exist");

assert(!sql.includes("default 'Paris'"), "profiles should not default to Paris");
assert(!/create table\s+(if not exists\s+)?public\.auth_users/i.test(sql), "custom auth_users migrations should not exist");
assert(!/create table\s+(if not exists\s+)?public\.auth_sessions/i.test(sql), "custom auth_sessions migrations should not exist");

console.log("supabase schema audit tests passed");
