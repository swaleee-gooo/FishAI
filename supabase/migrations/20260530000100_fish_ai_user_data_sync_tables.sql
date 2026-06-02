create extension if not exists pgcrypto;

create table if not exists public.fish_ai_no_catches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  location_name text,
  latitude double precision,
  longitude double precision,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  tried_lures text[] not null default '{}',
  tried_zones text[] not null default '{}',
  observed_activity text,
  notes text,
  score_at_time integer check (score_at_time is null or (score_at_time >= 0 and score_at_time <= 100)),
  fished_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fish_ai_trip_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  rank integer not null default 1 check (rank > 0),
  score integer not null check (score >= 0 and score <= 100),
  confidence text,
  best_window text,
  target_species text[] not null default '{}',
  zone_type text,
  tactic text,
  fallback text,
  checklist text[] not null default '{}',
  warnings text[] not null default '{}',
  why text[] not null default '{}',
  plan_date date,
  duration_hours integer check (duration_hours is null or duration_hours > 0),
  mode text,
  location_name text,
  latitude double precision,
  longitude double precision,
  is_favorite boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fish_ai_spot_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spot_id text not null,
  spot_name text not null,
  latitude double precision,
  longitude double precision,
  water_type text,
  score integer check (score is null or (score >= 0 and score <= 100)),
  species jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, spot_id)
);

create table if not exists public.fish_ai_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null,
  platform text,
  device_id text,
  enabled boolean not null default true,
  quiet_hours text,
  preferences jsonb not null default '{}'::jsonb,
  last_registered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

create table if not exists public.fish_ai_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('revenuecat', 'apple', 'stripe', 'manual')),
  entitlement text not null default 'pro',
  status text not null check (status in ('active', 'trialing', 'grace_period', 'expired', 'cancelled', 'unknown')),
  product_id text,
  original_transaction_id text,
  current_period_end timestamptz,
  expires_at timestamptz,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entitlement)
);

create index if not exists fish_ai_no_catches_user_fished_idx on public.fish_ai_no_catches(user_id, fished_at desc);
create index if not exists fish_ai_trip_plans_user_created_idx on public.fish_ai_trip_plans(user_id, created_at desc);
create index if not exists fish_ai_spot_favorites_user_created_idx on public.fish_ai_spot_favorites(user_id, created_at desc);
create index if not exists fish_ai_push_tokens_user_idx on public.fish_ai_push_tokens(user_id);
create index if not exists fish_ai_subscriptions_user_status_idx on public.fish_ai_subscriptions(user_id, status);

alter table public.fish_ai_no_catches enable row level security;
alter table public.fish_ai_trip_plans enable row level security;
alter table public.fish_ai_spot_favorites enable row level security;
alter table public.fish_ai_push_tokens enable row level security;
alter table public.fish_ai_subscriptions enable row level security;

grant select, insert, update, delete on public.fish_ai_no_catches to authenticated;
grant select, insert, update, delete on public.fish_ai_trip_plans to authenticated;
grant select, insert, update, delete on public.fish_ai_spot_favorites to authenticated;
grant select, insert, update, delete on public.fish_ai_push_tokens to authenticated;
grant select on public.fish_ai_subscriptions to authenticated;

create policy fish_ai_no_catches_select_own on public.fish_ai_no_catches for select to authenticated using ((select auth.uid()) = user_id);
create policy fish_ai_no_catches_insert_own on public.fish_ai_no_catches for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fish_ai_no_catches_update_own on public.fish_ai_no_catches for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy fish_ai_no_catches_delete_own on public.fish_ai_no_catches for delete to authenticated using ((select auth.uid()) = user_id);

create policy fish_ai_trip_plans_select_own on public.fish_ai_trip_plans for select to authenticated using ((select auth.uid()) = user_id);
create policy fish_ai_trip_plans_insert_own on public.fish_ai_trip_plans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fish_ai_trip_plans_update_own on public.fish_ai_trip_plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy fish_ai_trip_plans_delete_own on public.fish_ai_trip_plans for delete to authenticated using ((select auth.uid()) = user_id);

create policy fish_ai_spot_favorites_select_own on public.fish_ai_spot_favorites for select to authenticated using ((select auth.uid()) = user_id);
create policy fish_ai_spot_favorites_insert_own on public.fish_ai_spot_favorites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fish_ai_spot_favorites_update_own on public.fish_ai_spot_favorites for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy fish_ai_spot_favorites_delete_own on public.fish_ai_spot_favorites for delete to authenticated using ((select auth.uid()) = user_id);

create policy fish_ai_push_tokens_select_own on public.fish_ai_push_tokens for select to authenticated using ((select auth.uid()) = user_id);
create policy fish_ai_push_tokens_insert_own on public.fish_ai_push_tokens for insert to authenticated with check ((select auth.uid()) = user_id);
create policy fish_ai_push_tokens_update_own on public.fish_ai_push_tokens for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy fish_ai_push_tokens_delete_own on public.fish_ai_push_tokens for delete to authenticated using ((select auth.uid()) = user_id);

create policy fish_ai_subscriptions_select_own on public.fish_ai_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
