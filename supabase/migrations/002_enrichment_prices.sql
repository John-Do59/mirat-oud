-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — Brick 2 E-Commerce Pricing & Savings Columns
-- Migration: 002_enrichment_prices.sql
-- =============================================================================
-- Adds optional price comparison telemetry to `public.saved_dupes` so users
-- can track estimated savings and price ratio on saved Oriental alternatives.
-- All columns remain nullable (never fabricate prices when unavailable).

alter table public.saved_dupes
  add column if not exists estimated_savings_eur numeric(8, 2),
  add column if not exists price_ratio numeric(6, 2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'saved_dupes_price_ratio_positive'
      and conrelid = 'public.saved_dupes'::regclass
  ) then
    alter table public.saved_dupes
      add constraint saved_dupes_price_ratio_positive
      check (price_ratio is null or price_ratio > 0);
  end if;
end $$;
