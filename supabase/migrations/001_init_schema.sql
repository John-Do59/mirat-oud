-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — Initial Supabase Schema & Strict RLS Policies
-- Migration: 001_init_schema.sql
-- =============================================================================

-- Non-exposed schema for internal trigger helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Utility trigger: keep updated_at synchronized on row updates
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function private.set_updated_at() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Table: public.profiles
-- 1:1 user profile linked to auth.users
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text,
  favorite_family text,
  preferred_notes text[] not null default '{}',
  olfactory_preferences jsonb not null default '{}'::jsonb,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (
    username is null or (char_length(btrim(username)) between 2 and 32)
  ),
  constraint profiles_favorite_family_valid check (
    favorite_family is null or favorite_family in (
      'amber_oriental',
      'woody_spicy',
      'floral_powdery',
      'fresh_citrus',
      'gourmand'
    )
  )
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function private.set_updated_at();

-- Automatically provision a profile row when a new auth user signs up
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Table: public.saved_perfumes ("Ma Garde-Robe Olfactive")
-- -----------------------------------------------------------------------------
create table if not exists public.saved_perfumes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  perfume_id text not null,
  perfume_name text not null,
  brand_name text not null,
  olfactory_family text,
  collection_status text not null default 'favorite',
  personal_rating smallint,
  personal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_perfumes_user_perfume_unique unique (user_id, perfume_id),
  constraint saved_perfumes_status_valid check (
    collection_status in ('favorite', 'owned', 'wishlist', 'tested')
  ),
  constraint saved_perfumes_rating_range check (
    personal_rating is null or (personal_rating between 1 and 5)
  ),
  constraint saved_perfumes_family_valid check (
    olfactory_family is null or olfactory_family in (
      'amber_oriental',
      'woody_spicy',
      'floral_powdery',
      'fresh_citrus',
      'gourmand'
    )
  )
);

create index if not exists saved_perfumes_user_id_created_at_idx
  on public.saved_perfumes (user_id, created_at desc);

drop trigger if exists saved_perfumes_set_updated_at on public.saved_perfumes;
create trigger saved_perfumes_set_updated_at
  before update on public.saved_perfumes
  for each row
  execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Table: public.saved_dupes (Reference <-> Oriental Dupe Comparisons)
-- -----------------------------------------------------------------------------
create table if not exists public.saved_dupes (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reference_perfume_id text not null,
  reference_perfume_name text not null,
  reference_brand text not null,
  dupe_perfume_id text not null,
  dupe_perfume_name text not null,
  dupe_brand text not null,
  similarity_score numeric(5, 4),
  shared_notes text[] not null default '{}',
  personal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_dupes_user_pair_unique unique (user_id, reference_perfume_id, dupe_perfume_id),
  constraint saved_dupes_similarity_range check (
    similarity_score is null or (similarity_score >= 0 and similarity_score <= 1)
  )
);

create index if not exists saved_dupes_user_id_created_at_idx
  on public.saved_dupes (user_id, created_at desc);

drop trigger if exists saved_dupes_set_updated_at on public.saved_dupes;
create trigger saved_dupes_set_updated_at
  before update on public.saved_dupes
  for each row
  execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Explicit Role Grants (Data API least-privilege access)
-- -----------------------------------------------------------------------------
revoke all on table public.profiles from anon;
revoke all on table public.saved_perfumes from anon;
revoke all on table public.saved_dupes from anon;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.saved_perfumes to authenticated;
grant select, insert, update, delete on table public.saved_dupes to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Every policy targets `authenticated` explicitly and caches `auth.uid()`
-- via `(select auth.uid())` for optimal query planning.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.saved_perfumes enable row level security;
alter table public.saved_dupes enable row level security;

-- public.profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- public.saved_perfumes policies
drop policy if exists "saved_perfumes_select_own" on public.saved_perfumes;
create policy "saved_perfumes_select_own"
  on public.saved_perfumes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_perfumes_insert_own" on public.saved_perfumes;
create policy "saved_perfumes_insert_own"
  on public.saved_perfumes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_perfumes_update_own" on public.saved_perfumes;
create policy "saved_perfumes_update_own"
  on public.saved_perfumes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_perfumes_delete_own" on public.saved_perfumes;
create policy "saved_perfumes_delete_own"
  on public.saved_perfumes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- public.saved_dupes policies
drop policy if exists "saved_dupes_select_own" on public.saved_dupes;
create policy "saved_dupes_select_own"
  on public.saved_dupes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_dupes_insert_own" on public.saved_dupes;
create policy "saved_dupes_insert_own"
  on public.saved_dupes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_dupes_update_own" on public.saved_dupes;
create policy "saved_dupes_update_own"
  on public.saved_dupes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_dupes_delete_own" on public.saved_dupes;
create policy "saved_dupes_delete_own"
  on public.saved_dupes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
