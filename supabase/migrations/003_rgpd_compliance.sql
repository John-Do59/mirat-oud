-- =============================================================================
-- Mir'at Oud (مِرْآة العُود) — RGPD Compliance (Consent Proof + Right to Erasure)
-- Migration: 003_rgpd_compliance.sql
-- =============================================================================
-- 1. Stores explicit consent timestamp & version on public.profiles (Art. 7 RGPD).
-- 2. Adds secure RPC `public.delete_my_account()` allowing an authenticated user
--    to permanently erase their account and all associated rows via ON DELETE CASCADE
--    (Art. 17 RGPD — Right to Erasure).

alter table public.profiles
  add column if not exists consent_accepted_at timestamptz,
  add column if not exists consent_version text;

-- Keep signup trigger synced with RGPD consent metadata
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consent_at timestamptz;
begin
  begin
    v_consent_at := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'consent_accepted_at', '')), '')::timestamptz;
  exception when others then
    v_consent_at := null;
  end;

  insert into public.profiles (id, display_name, consent_accepted_at, consent_version)
  values (
    new.id,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    v_consent_at,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'consent_version', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

-- Authenticated self-service account erasure (Art. 17 RGPD)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required to delete account.' using errcode = '42501';
  end if;

  -- Deleting from auth.users cascades cleanly to public.profiles,
  -- public.saved_perfumes, and public.saved_dupes (ON DELETE CASCADE).
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
