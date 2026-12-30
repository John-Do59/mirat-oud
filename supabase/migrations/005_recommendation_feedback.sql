-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — Community Recommendation Feedback & Data Flywheel
-- Migration: 005_recommendation_feedback.sql
-- =============================================================================
-- 1. `public.recommendation_feedback`: per-user votes (+1 faithful / -1 different)
--    with optional olfactory nuance tag for both Oriental dupe comparisons and
--    layering simulations. Strict RLS (`(select auth.uid()) = user_id`), explicit
--    UPDATE `USING` + `WITH CHECK`, and `ON DELETE CASCADE` (Art. 17 RGPD).
-- 2. `public.recommendation_feedback_aggregates`: zero-PII, read-only public
--    counters maintained atomically by an internal trigger in the non-exposed
--    `private` schema (no SECURITY DEFINER functions in `public`, no views
--    bypassing RLS, O(1) indexed reads).

-- -----------------------------------------------------------------------------
-- Table 1: public.recommendation_feedback (Per-user votes, strict RLS)
-- -----------------------------------------------------------------------------
create table if not exists public.recommendation_feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  feedback_type text not null check (feedback_type in ('dupe', 'layering')),
  reference_perfume_id text not null,
  target_perfume_id text not null,
  vote smallint not null check (vote in (-1, 1)),
  reason_tag text check (
    reason_tag is null or reason_tag in (
      'exact_match',
      'better_longevity',
      'sweeter_twist',
      'different_opening',
      'too_different',
      'great_synergy',
      'too_heavy'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recommendation_feedback_unique_vote
    unique (user_id, feedback_type, reference_perfume_id, target_perfume_id),
  constraint recommendation_feedback_valid_ids
    check (
      char_length(btrim(reference_perfume_id)) between 1 and 64
      and char_length(btrim(target_perfume_id)) between 1 and 64
      and reference_perfume_id <> target_perfume_id
    ),
  constraint recommendation_feedback_tag_matches_type
    check (
      reason_tag is null
      or (
        feedback_type = 'dupe'
        and reason_tag in (
          'exact_match',
          'better_longevity',
          'sweeter_twist',
          'different_opening',
          'too_different'
        )
      )
      or (
        feedback_type = 'layering'
        and reason_tag in (
          'great_synergy',
          'better_longevity',
          'too_heavy',
          'too_different'
        )
      )
    )
);

-- Composite indexes supporting RLS owner lookups and aggregate maintenance
create index if not exists idx_recommendation_feedback_user_ref
  on public.recommendation_feedback (user_id, feedback_type, reference_perfume_id);

create index if not exists idx_recommendation_feedback_pair
  on public.recommendation_feedback (feedback_type, reference_perfume_id, target_perfume_id);

drop trigger if exists recommendation_feedback_set_updated_at on public.recommendation_feedback;
create trigger recommendation_feedback_set_updated_at
  before update on public.recommendation_feedback
  for each row
  execute function private.set_updated_at();

alter table public.recommendation_feedback enable row level security;

revoke all on public.recommendation_feedback from public, anon;
grant select, insert, update, delete on public.recommendation_feedback to authenticated;

drop policy if exists "recommendation_feedback_select_own" on public.recommendation_feedback;
create policy "recommendation_feedback_select_own"
  on public.recommendation_feedback
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "recommendation_feedback_insert_own" on public.recommendation_feedback;
create policy "recommendation_feedback_insert_own"
  on public.recommendation_feedback
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "recommendation_feedback_update_own" on public.recommendation_feedback;
create policy "recommendation_feedback_update_own"
  on public.recommendation_feedback
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "recommendation_feedback_delete_own" on public.recommendation_feedback;
create policy "recommendation_feedback_delete_own"
  on public.recommendation_feedback
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Table 2: public.recommendation_feedback_aggregates (Anonymous public counters)
-- -----------------------------------------------------------------------------
create table if not exists public.recommendation_feedback_aggregates (
  feedback_type text not null check (feedback_type in ('dupe', 'layering')),
  reference_perfume_id text not null,
  target_perfume_id text not null,
  up_votes integer not null default 0 check (up_votes >= 0),
  down_votes integer not null default 0 check (down_votes >= 0),
  updated_at timestamptz not null default now(),
  primary key (feedback_type, reference_perfume_id, target_perfume_id)
);

alter table public.recommendation_feedback_aggregates enable row level security;

revoke all on public.recommendation_feedback_aggregates from public, anon, authenticated;
grant select on public.recommendation_feedback_aggregates to anon, authenticated;

drop policy if exists "recommendation_feedback_aggregates_public_read"
  on public.recommendation_feedback_aggregates;
create policy "recommendation_feedback_aggregates_public_read"
  on public.recommendation_feedback_aggregates
  for select
  to anon, authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- Internal trigger (non-exposed private schema) keeping aggregates atomic
-- -----------------------------------------------------------------------------
create or replace function private.apply_feedback_aggregate_delta(
  p_feedback_type text,
  p_reference_perfume_id text,
  p_target_perfume_id text,
  p_up_delta integer,
  p_down_delta integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_up_delta = 0 and p_down_delta = 0 then
    return;
  end if;

  if p_up_delta > 0 or p_down_delta > 0 then
    insert into public.recommendation_feedback_aggregates (
      feedback_type,
      reference_perfume_id,
      target_perfume_id,
      up_votes,
      down_votes,
      updated_at
    )
    values (
      p_feedback_type,
      p_reference_perfume_id,
      p_target_perfume_id,
      greatest(0, p_up_delta),
      greatest(0, p_down_delta),
      now()
    )
    on conflict (feedback_type, reference_perfume_id, target_perfume_id)
    do update set
      up_votes = greatest(0, public.recommendation_feedback_aggregates.up_votes + p_up_delta),
      down_votes = greatest(0, public.recommendation_feedback_aggregates.down_votes + p_down_delta),
      updated_at = now();
  else
    update public.recommendation_feedback_aggregates
    set
      up_votes = greatest(0, up_votes + p_up_delta),
      down_votes = greatest(0, down_votes + p_down_delta),
      updated_at = now()
    where feedback_type = p_feedback_type
      and reference_perfume_id = p_reference_perfume_id
      and target_perfume_id = p_target_perfume_id;
  end if;

  delete from public.recommendation_feedback_aggregates
  where feedback_type = p_feedback_type
    and reference_perfume_id = p_reference_perfume_id
    and target_perfume_id = p_target_perfume_id
    and up_votes = 0
    and down_votes = 0;
end;
$$;

revoke all on function private.apply_feedback_aggregate_delta(text, text, text, integer, integer)
  from public, anon, authenticated;

create or replace function private.sync_recommendation_feedback_aggregates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.apply_feedback_aggregate_delta(
      new.feedback_type,
      new.reference_perfume_id,
      new.target_perfume_id,
      case when new.vote = 1 then 1 else 0 end,
      case when new.vote = -1 then 1 else 0 end
    );
    return new;
  elsif tg_op = 'DELETE' then
    perform private.apply_feedback_aggregate_delta(
      old.feedback_type,
      old.reference_perfume_id,
      old.target_perfume_id,
      case when old.vote = 1 then -1 else 0 end,
      case when old.vote = -1 then -1 else 0 end
    );
    return old;
  elsif tg_op = 'UPDATE' then
    if old.feedback_type = new.feedback_type
      and old.reference_perfume_id = new.reference_perfume_id
      and old.target_perfume_id = new.target_perfume_id then
      if old.vote <> new.vote then
        perform private.apply_feedback_aggregate_delta(
          new.feedback_type,
          new.reference_perfume_id,
          new.target_perfume_id,
          (case when new.vote = 1 then 1 else 0 end) - (case when old.vote = 1 then 1 else 0 end),
          (case when new.vote = -1 then 1 else 0 end) - (case when old.vote = -1 then 1 else 0 end)
        );
      end if;
    else
      perform private.apply_feedback_aggregate_delta(
        old.feedback_type,
        old.reference_perfume_id,
        old.target_perfume_id,
        case when old.vote = 1 then -1 else 0 end,
        case when old.vote = -1 then -1 else 0 end
      );
      perform private.apply_feedback_aggregate_delta(
        new.feedback_type,
        new.reference_perfume_id,
        new.target_perfume_id,
        case when new.vote = 1 then 1 else 0 end,
        case when new.vote = -1 then 1 else 0 end
      );
    end if;
    return new;
  end if;
  return null;
end;
$$;

revoke all on function private.sync_recommendation_feedback_aggregates()
  from public, anon, authenticated;

drop trigger if exists recommendation_feedback_sync_aggregates on public.recommendation_feedback;
create trigger recommendation_feedback_sync_aggregates
  after insert or update or delete on public.recommendation_feedback
  for each row
  execute function private.sync_recommendation_feedback_aggregates();
