-- Moderation that holds in the database. Run once in Supabase Dashboard → SQL Editor, after daily-caps.sql, right
-- BEFORE deploying the app version that uses it. Safe to run twice.
--
-- Then, once, so story and shared-link visits are counted again: make a long random secret, set it as VISIT_SECRET
-- where the app is hosted (server only), and run here
--   insert into app_secrets (name, value) values ('visits', 'THE SECRET')
--   on conflict (name) do update set value = excluded.value;
--
-- 1. hidden_at is enforced by row level security, not only by the app. A hidden person is seen by themselves and
--    admins; a hidden team by its owner, its accepted members and admins. Everything of theirs follows. Accepted
--    memberships of a hidden person stay readable, so the role still shows as taken, with nobody in it.
-- 2. Reports hide an event only when 3 come from accounts older than 7 days; featured events are never hidden by
--    reports. 20 reports a day each.
-- 3. 10 event entries a day for each team owner, across their teams.
-- 4. admin_restore dismisses the open reports about what it restores.
-- 5. Hidden or removed content can't be deleted by its owner, which would take its reports with it.
-- 6. A suspended member's account photo no longer follows their sign-in account.
-- 7. count_visit needs the secret above, so only the app's server can count.

-- 1. Hidden people and teams --------------------------------------------------------------------------------
-- These run as their owner, so the policies that call them can't recurse into each other

create or replace function person_visible(person uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select person = auth.uid() or is_admin()
    or not exists (select 1 from profiles where id = person and hidden_at is not null);
$$;

create or replace function is_team_member(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_applications where team_id = team and user_id = auth.uid() and status = 'accepted');
$$;

create or replace function team_visible(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or is_team_member(team)
    or not exists (select 1 from teams where id = team and hidden_at is not null and owner_id is distinct from auth.uid());
$$;

drop policy if exists "Everyone can read profiles" on profiles;
drop policy if exists "Hidden profiles are seen only by their owner and admins" on profiles;
drop policy if exists "Everyone can read visible profiles" on profiles;
create policy "Everyone can read visible profiles"
  on profiles for select to anon, authenticated
  using (hidden_at is null or id = (select auth.uid()) or (select is_admin()));

-- The row's own columns come first: a new team is read back before anything else can find it
drop policy if exists "Everyone can read teams" on teams;
drop policy if exists "Everyone can read visible teams" on teams;
create policy "Everyone can read visible teams"
  on teams for select to anon, authenticated
  using (hidden_at is null or owner_id = (select auth.uid()) or (select is_admin()) or is_team_member(id));

-- A person's rows. Restrictive: each table's own read policy still applies.
do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('experiences', 'user_id'), ('projects', 'user_id'), ('awards', 'user_id'), ('award_teammates', 'user_id'),
      ('opportunity_participants', 'user_id'), ('team_project_members', 'user_id'), ('posts', 'author_id'), ('ideas', 'author_id')
    ) as v(name, person)
  loop
    execute format('drop policy if exists "Hidden people are left out" on %I', t.name);
    execute format('create policy "Hidden people are left out" on %I as restrictive for select to anon, authenticated using (person_visible(%I))', t.name, t.person);
  end loop;
end;
$$;

-- Applications and invitations: an accepted one stays, as the role it fills is taken
drop policy if exists "Hidden people are left out" on team_applications;
create policy "Hidden people are left out"
  on team_applications as restrictive for select to anon, authenticated
  using (status = 'accepted' or person_visible(user_id));

do $$
declare
  t text;
begin
  foreach t in array array['team_applications', 'team_entries', 'team_projects'] loop
    execute format('drop policy if exists "Hidden teams are left out" on %I', t);
    execute format('create policy "Hidden teams are left out" on %I as restrictive for select to anon, authenticated using (team_visible(team_id))', t);
  end loop;
end;
$$;

-- Its project is read through team_projects' own policies
drop policy if exists "Hidden teams are left out" on team_project_members;
create policy "Hidden teams are left out"
  on team_project_members as restrictive for select to anon, authenticated
  using (exists (select 1 from team_projects p where p.id = project_id));

-- A hidden team can't invite anyone
drop policy if exists "Hidden teams can't invite" on team_applications;
create policy "Hidden teams can't invite"
  on team_applications as restrictive for insert to authenticated
  with check (direction <> 'invite' or not exists (select 1 from teams t where t.id = team_id and t.hidden_at is not null));

-- "Owners delete their team's project until someone else confirms" (shared-projects.sql) asked as the owner, who
-- no longer sees a hidden member's confirmation
create or replace function others_confirmed(project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_project_members where project_id = project and status = 'confirmed' and user_id <> auth.uid());
$$;

drop policy if exists "Owners delete their team's project until someone else confirms" on team_projects;
create policy "Owners delete their team's project until someone else confirms"
  on team_projects for delete to authenticated
  using (exists (select 1 from teams t where t.id = team_id and t.owner_id = auth.uid()) and not others_confirmed(id));

-- The functions that skip row level security filter for themselves

-- As in connections-list.sql, plus: only people you can see, and nothing about a person you can't
create or replace function connections_of(profile_id uuid)
returns table (id uuid, name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.avatar_url
  from connections c
  join profiles p on p.id = case when c.sender_id = profile_id then c.receiver_id else c.sender_id end
  where c.status = 'accepted'
    and (c.sender_id = profile_id or c.receiver_id = profile_id)
    and person_visible(profile_id) and person_visible(p.id)
  order by c.created_at desc;
$$;

-- As in team-contact.sql, plus: not for a hidden person
create or replace function contact_for(profile_id uuid)
returns table (telegram text, email text)
language sql stable security definer set search_path = public as $$
  with members as (
    select t.id as team_id, t.owner_id as user_id from teams t
    union
    select a.team_id, a.user_id from team_applications a where a.status = 'accepted'
  )
  select p.telegram, p.email
  from profiles p
  where p.id = profile_id
    and person_visible(p.id)
    and (
      p.id = auth.uid()
      or exists (
        select 1 from connections c
        where c.status = 'accepted'
          and ((c.sender_id = auth.uid() and c.receiver_id = p.id)
            or (c.sender_id = p.id and c.receiver_id = auth.uid()))
      )
      or exists (
        select 1 from members me join members them on them.team_id = me.team_id
        where me.user_id = auth.uid() and them.user_id = p.id
      )
    );
$$;

-- As in notification-limits.sql, plus: only people you can see
create or replace function tag_candidates()
returns table (id uuid) language sql stable security definer set search_path = public as $$
  with members as (
    select id as team_id, owner_id as user_id from teams
    union
    select team_id, user_id from team_applications where status = 'accepted'
  ),
  candidates as (
    select case when sender_id = auth.uid() then receiver_id else sender_id end as id
    from connections
    where status = 'accepted' and (sender_id = auth.uid() or receiver_id = auth.uid())
    union
    select m2.user_id
    from members m1 join members m2 on m1.team_id = m2.team_id
    where m1.user_id = auth.uid() and m2.user_id <> auth.uid()
  )
  select c.id from candidates c where person_visible(c.id);
$$;

-- A hidden person's name isn't put into notifications, or given out by calling this
create or replace function display_name(profile_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when hidden_at is null then coalesce(nullif(name, ''), 'Someone') else 'Someone' end
  from profiles where id = profile_id;
$$;

-- 2. Reports ------------------------------------------------------------------------------------------------

create or replace function hide_reported_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.target_type = 'event' and (
    select count(*) from reports r join auth.users u on u.id = r.reporter_id
    where r.target_type = 'event' and r.target_id = new.target_id and r.status = 'open'
      and u.created_at < now() - interval '7 days'
  ) >= 3 then
    update opportunities set status = 'hidden' where id = new.target_id and status = 'live' and not featured;
  end if;
  return new;
end;
$$;

-- 2 and 3. Daily caps ---------------------------------------------------------------------------------------
-- As in daily-caps.sql, plus reports and team entries. Reports can't be taken back, so counting rows is enough.
-- A withdrawn entry stops counting, and also stops being on the event's page.

create or replace function check_daily_cap()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  sent integer;
  inviter uuid;
begin
  -- Held until the insert is saved: this sender's next one waits, then counts it
  perform pg_advisory_xact_lock(hashtextextended('daily-cap:' || coalesce(auth.uid()::text, ''), 0));
  if tg_table_name = 'connections' then
    select greatest(
      (select count(*) from connections where sender_id = new.sender_id and created_at > now() - interval '1 day'),
      (select count(*) from notifications
       where actor_id = new.sender_id and type = 'connection_request' and created_at > now() - interval '1 day')
    ) into sent;
    if sent >= 20 then
      raise exception 'You can send up to 20 connection requests a day. Try again tomorrow.';
    end if;
  elsif tg_table_name = 'team_applications' then
    -- Nested: other tables' rows have no direction column
    if new.direction = 'invite' then
      select owner_id into inviter from teams where id = new.team_id;
      select greatest(
        (select count(*) from team_applications a join teams t on t.id = a.team_id
         where a.direction = 'invite' and t.owner_id = inviter and a.created_at > now() - interval '1 day'),
        (select count(*) from notifications
         where actor_id = inviter and type = 'team_invite' and created_at > now() - interval '1 day')
      ) into sent;
      if sent >= 10 then
        raise exception 'You can send up to 10 invitations a day. Try again tomorrow.';
      end if;
    else
      select greatest(
        (select count(*) from team_applications
         where user_id = new.user_id and direction = 'application' and created_at > now() - interval '1 day'),
        (select count(*) from notifications
         where actor_id = new.user_id and type = 'team_application' and created_at > now() - interval '1 day')
      ) into sent;
      if sent >= 10 then
        raise exception 'You can apply to up to 10 teams a day. Try again tomorrow.';
      end if;
    end if;
  elsif tg_table_name = 'award_teammates' then
    select user_id into inviter from awards where id = new.award_id;
    select greatest(
      (select count(*) from award_teammates t join awards w on w.id = t.award_id
       where w.user_id = inviter and t.created_at > now() - interval '1 day'),
      (select count(*) from notifications
       where actor_id = inviter and type = 'award_tag' and created_at > now() - interval '1 day')
    ) into sent;
    if sent >= 20 then
      raise exception 'You can tag up to 20 people a day. Try again tomorrow.';
    end if;
  elsif tg_table_name = 'reports' then
    select count(*) into sent from reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day';
    if sent >= 20 then
      raise exception 'You can send up to 20 reports a day. Try again tomorrow.';
    end if;
  elsif tg_table_name = 'team_entries' then
    select count(*) into sent from team_entries e join teams t on t.id = e.team_id
    where t.owner_id = (select owner_id from teams where id = new.team_id) and e.created_at > now() - interval '1 day';
    if sent >= 10 then
      raise exception 'You can enter up to 10 events a day. Try again tomorrow.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reports_daily_cap on reports;
create trigger reports_daily_cap before insert on reports
  for each row execute procedure check_daily_cap();

drop trigger if exists team_entries_daily_cap on team_entries;
create trigger team_entries_daily_cap before insert on team_entries
  for each row execute procedure check_daily_cap();

-- 4. Restoring closes the reports ---------------------------------------------------------------------------

create or replace function admin_restore(kind text, target uuid, reason text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  why text := admin_guard(reason, false);
  before text := set_hidden(kind, target, false);
  closed uuid[] := close_reports(kind, target, 'dismissed');
begin
  perform log_admin_action('restore', kind, target, why, jsonb_build_object(
    'before', before, 'after', case when kind = 'event' then 'live' else 'visible' end, 'reports', to_jsonb(closed)));
end;
$$;

-- 5. Hidden content stays -----------------------------------------------------------------------------------

drop policy if exists "Hidden teams stay" on teams;
create policy "Hidden teams stay"
  on teams as restrictive for delete to authenticated using (hidden_at is null);

drop policy if exists "Hidden and removed events stay" on opportunities;
create policy "Hidden and removed events stay"
  on opportunities as restrictive for delete to authenticated using (status = 'live');

-- As in admin.sql, plus: deleting your account would delete your hidden profile or team. Events you added stay
-- when you leave (delete-account.sql), so they don't block it.
create or replace function account_deletion_blocker(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from suspensions where user_id = uid)
    then 'Your account is suspended, so it can''t be deleted right now.'
    when exists (select 1 from profiles where id = uid and hidden_at is not null)
      or exists (select 1 from teams where owner_id = uid and hidden_at is not null)
    then 'An admin has hidden your profile or one of your teams, so your account can''t be deleted right now.'
    when exists (select 1 from admins where user_id = uid)
     and not exists (
       select 1 from admins a join auth.users u on u.id = a.user_id
       where a.user_id <> uid and not coalesce(u.is_anonymous, false)
     )
    then 'You''re the only admin. Make someone else an admin before deleting your account.'
    else ''
  end;
$$;

-- 6. Account photos -----------------------------------------------------------------------------------------
-- As in account-photos.sql, plus: not while suspended

create or replace function sync_account_photo()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  photo text := account_photo(new.raw_user_meta_data);
begin
  if photo <> '' and not exists (select 1 from suspensions where user_id = new.id) then
    update profiles set avatar_url = photo
    where id = new.id and avatar_url <> photo and (avatar_url = '' or is_account_photo(avatar_url));
  end if;
  return new;
end;
$$;

-- 7. Visit counts -------------------------------------------------------------------------------------------
-- Read only by count_visit; written only here in the SQL Editor

create table if not exists app_secrets (
  name  text primary key,
  value text not null check (length(value) >= 16)
);

alter table app_secrets enable row level security;
revoke all on app_secrets from anon, authenticated;

-- Every table has these (admin.sql)
drop policy if exists "Suspended members can't add" on app_secrets;
drop policy if exists "Suspended members can't edit" on app_secrets;
drop policy if exists "Suspended members can't delete" on app_secrets;
create policy "Suspended members can't add" on app_secrets as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on app_secrets as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on app_secrets as restrictive for delete to authenticated using (not is_suspended());

drop function if exists count_visit(text);

create or replace function count_visit(source text, secret text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from app_secrets s where s.name = 'visits' and s.value = secret) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  insert into visits (day, ref, count)
  select current_date, source, 1 where source in ('story', 'link')
  on conflict (day, ref) do update set count = visits.count + 1;
end;
$$;

revoke execute on function count_visit(text, text) from public;
grant execute on function count_visit(text, text) to anon, authenticated;
