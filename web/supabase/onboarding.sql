-- The new onboarding. Run once in Supabase Dashboard → SQL Editor, after attachments.sql, and BEFORE deploying the
-- app version that uses it. Safe to run twice.
--
-- 1. profiles.intent: the answer to "What brings you here?" (the same list as INTENTS in src/lib/onboarding.ts).
-- 2. onboarding_steps: when each person first reached and first finished each step. Written only by
--    onboarding_step(); nobody reads it through the API.
-- 3. admin_overview(): as in admin.sql, plus the counts per step.

-- 1. The goal -----------------------------------------------------------------------------------------------

alter table profiles
  add column if not exists intent text not null default '';
alter table profiles drop constraint if exists profiles_intent_known;
alter table profiles add constraint profiles_intent_known check (intent in ('', 'find', 'build', 'browse'));

-- contact.sql made profile columns readable one by one, so new ones need their own grant
grant select (intent) on profiles to authenticated;

-- 2. Steps --------------------------------------------------------------------------------------------------

-- Steps 1 to 3 are the questions, 4 is "You're in". One row per person and step, so reloading and Back don't count twice.
create table if not exists onboarding_steps (
  user_id     uuid        not null references profiles(id) on delete cascade,
  step        smallint    not null check (step between 1 and 4),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  primary key (user_id, step)
);

alter table onboarding_steps enable row level security;
-- No policy allows anything: only the functions below (security definer) touch it
revoke all on onboarding_steps from anon, authenticated;

-- Every table has these (admin.sql)
drop policy if exists "Suspended members can't add" on onboarding_steps;
drop policy if exists "Suspended members can't edit" on onboarding_steps;
drop policy if exists "Suspended members can't delete" on onboarding_steps;
create policy "Suspended members can't add" on onboarding_steps as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on onboarding_steps as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on onboarding_steps as restrictive for delete to authenticated using (not is_suspended());

-- You reached a step, or finished it. Anything else (signed out, a guest, suspended, no such step) does nothing.
create or replace function onboarding_step(which int, done boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_guest() or is_suspended() or which is null or which not between 1 and 4 then
    return;
  end if;
  insert into onboarding_steps (user_id, step, finished_at)
  values (auth.uid(), which, case when done then now() end)
  on conflict (user_id, step) do update
    set finished_at = coalesce(onboarding_steps.finished_at, excluded.finished_at);
end;
$$;

revoke execute on function onboarding_step(int, boolean) from public, anon;
grant execute on function onboarding_step(int, boolean) to authenticated;

-- 3. Overview -----------------------------------------------------------------------------------------------

create or replace function admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard('', false);
  return jsonb_build_object(
    'signups', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'count', coalesce(n.count, 0)) order by d.day)
      from (select g::date as day from generate_series(current_date - 29, current_date, interval '1 day') g) d
      left join (
        select created_at::date as day, count(*) as count from auth.users
        where not coalesce(is_anonymous, false) and created_at >= current_date - 29
        group by 1
      ) n on n.day = d.day
    ),
    'members', (select count(*) from profiles p join auth.users u on u.id = p.id where not coalesce(u.is_anonymous, false)),
    'profiles_completed', (
      select count(*) from profiles p join auth.users u on u.id = p.id
      where not coalesce(u.is_anonymous, false) and p.university <> '' and cardinality(p.skills) > 0
    ),
    'teams', (select count(*) from teams),
    'teams_formed', (select count(*) from teams t where exists (select 1 from team_applications a where a.team_id = t.id and a.status = 'accepted')),
    'applications_accepted', (select count(*) from team_applications where direction = 'application' and status = 'accepted'),
    'invites_accepted', (select count(*) from team_applications where direction = 'invite' and status = 'accepted'),
    'visits', jsonb_build_object(
      'story', (select coalesce(sum(count), 0) from visits where ref = 'story' and day >= current_date - 29),
      'link', (select coalesce(sum(count), 0) from visits where ref = 'link' and day >= current_date - 29)
    ),
    'open_reports', (select count(*) from reports where status = 'open'),
    'suspended', (select count(*) from suspensions),
    -- How many people reached and finished each onboarding step
    'onboarding', (
      select jsonb_agg(jsonb_build_object('step', n.step, 'started', count_started, 'finished', count_finished) order by n.step)
      from (
        select g as step, count(s.user_id) as count_started, count(s.finished_at) as count_finished
        from generate_series(1, 4) g
        left join onboarding_steps s on s.step = g
        group by g
      ) n
    )
  );
end;
$$;
