-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — Saved AI Performance Predictions (Studio /predicteur)
-- Migration: 004_saved_predictions.sql
-- =============================================================================
-- Stores user-initiated Studio AI simulations (Longevity, Sillage, Seasonality)
-- with strict RLS, DB-level deduplication (user_id, formula_hash), and automatic
-- ON DELETE CASCADE cleanup via public.delete_my_account() (Art. 17 RGPD).

create table if not exists public.saved_predictions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  formula_hash text not null,
  formula_label text not null,
  olfactory_family text not null check (
    olfactory_family in (
      'amber_oriental',
      'woody_spicy',
      'floral_powdery',
      'fresh_citrus',
      'gourmand'
    )
  ),
  concentration_type text not null default 'edp' check (
    concentration_type in (
      'extrait',
      'parfum',
      'elixir',
      'edp_intense',
      'edp',
      'edt',
      'edc',
      'oil_attar',
      'mist',
      'unknown'
    )
  ),
  gender text not null default 'unisex' check (gender in ('male', 'female', 'unisex')),
  top_notes text[] not null default '{}',
  middle_notes text[] not null default '{}',
  base_notes text[] not null default '{}',
  accords jsonb not null default '{}'::jsonb,
  longevity_score numeric(4, 2) not null check (longevity_score >= 1 and longevity_score <= 5),
  longevity_label text not null,
  sillage_score numeric(4, 2) not null check (sillage_score >= 1 and sillage_score <= 4),
  sillage_label text not null,
  dominant_season text not null,
  dominant_daypart text not null,
  created_at timestamptz not null default now(),
  constraint saved_predictions_user_formula_unique unique (user_id, formula_hash)
);

create index if not exists idx_saved_predictions_user_created
  on public.saved_predictions (user_id, created_at desc);

alter table public.saved_predictions enable row level security;

revoke all on public.saved_predictions from public, anon;
grant select, insert, update, delete on public.saved_predictions to authenticated;

drop policy if exists "saved_predictions_select_own" on public.saved_predictions;
create policy "saved_predictions_select_own"
  on public.saved_predictions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_predictions_insert_own" on public.saved_predictions;
create policy "saved_predictions_insert_own"
  on public.saved_predictions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_predictions_update_own" on public.saved_predictions;
create policy "saved_predictions_update_own"
  on public.saved_predictions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_predictions_delete_own" on public.saved_predictions;
create policy "saved_predictions_delete_own"
  on public.saved_predictions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
