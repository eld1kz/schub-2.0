-- After the event: "Would you build with X again?". Run once in Supabase Dashboard → SQL Editor, after
-- team-ideas-room.sql, and BEFORE deploying the app version that uses it. Safe to run twice.
--
-- 1. build_again: one yes or no per rater, teammate and entry, once the entry is frozen (submitted, placed or over).
--    Only the rater reads or writes their own answers; nobody else does, admins included. Deleting an account deletes
--    its answers in both directions.
-- 2. build_again_count(): how many distinct people said yes about someone, only from 2 up. Nothing else gets out. It
--    reads a copy refreshed once a day, and leaves out the viewer's own yes, so changing an answer shows nothing.
-- 3. entry_all_yes(): whether everyone on an entry said yes to everyone else, for its members.
-- 4. A team may record its project as soon as an entry is submitted or placed, not only once an event is over.
-- 5. One prompt per member per frozen entry, by pg_cron. Entries already frozen when this first runs get none.
--
-- Don't run shared-projects.sql, team-entries.sql, team-room.sql or team-ideas.sql again after this file: they would
-- undo part of it. If one was run anyway, run this file right after it.

-- 1. Answers -------------------------------------------------------------------------------------------------

create table if not exists build_again (
  entry_id   uuid        not null references team_entries(id) on delete cascade,
  rater_id   uuid        not null default auth.uid() references profiles(id) on delete cascade,
  ratee_id   uuid        not null references profiles(id) on delete cascade,
  answer     boolean     not null,
  created_at timestamptz not null default now(),
  primary key (entry_id, rater_id, ratee_id),
  constraint build_again_not_yourself check (rater_id <> ratee_id)
);

create index if not exists build_again_ratee on build_again (ratee_id) where answer;
create index if not exists build_again_rater on build_again (rater_id);

-- You and `ratee` are both still on this entry, and it's frozen
create or replace function can_rate(entry uuid, ratee uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(is_entry_member(entry, auth.uid()), false) and entry_frozen(entry)
    and exists (select 1 from entry_members m where m.entry_id = entry and m.user_id = ratee and m.left_at is null);
$$;

revoke execute on function can_rate(uuid, uuid) from public, anon;
grant execute on function can_rate(uuid, uuid) to authenticated;

alter table build_again enable row level security;
revoke all on build_again from anon;
revoke insert, update, delete, truncate on build_again from authenticated;
grant insert (entry_id, ratee_id, answer) on build_again to authenticated;
grant update (answer) on build_again to authenticated;

drop policy if exists "Raters read their own answers" on build_again;
create policy "Raters read their own answers" on build_again for select to authenticated using (rater_id = auth.uid());
drop policy if exists "Members answer about teammates" on build_again;
create policy "Members answer about teammates" on build_again for insert to authenticated
  with check (rater_id = auth.uid() and can_rate(entry_id, ratee_id));
drop policy if exists "Raters change their answers" on build_again;
create policy "Raters change their answers" on build_again for update to authenticated
  using (rater_id = auth.uid() and can_rate(entry_id, ratee_id))
  with check (rater_id = auth.uid() and can_rate(entry_id, ratee_id));

-- Suspended members and old guest sessions can't write (admin.sql, auth.sql)
drop policy if exists "Suspended members can't add" on build_again;
drop policy if exists "Suspended members can't edit" on build_again;
drop policy if exists "Suspended members can't delete" on build_again;
create policy "Suspended members can't add" on build_again as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on build_again as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on build_again as restrictive for delete to authenticated using (not is_suspended());
drop policy if exists "Guests can't add" on build_again;
drop policy if exists "Guests can't edit" on build_again;
drop policy if exists "Guests can't delete" on build_again;
create policy "Guests can't add" on build_again as restrictive for insert to authenticated with check (not is_guest());
create policy "Guests can't edit" on build_again as restrictive for update to authenticated using (not is_guest());
create policy "Guests can't delete" on build_again as restrictive for delete to authenticated using (not is_guest());

-- 2. The public count ----------------------------------------------------------------------------------------

-- Who said yes about whom, as of the last refresh. Closed to the API: only the two functions below use it.
create table if not exists build_again_daily (
  ratee_id uuid not null references profiles(id) on delete cascade,
  rater_id uuid not null references profiles(id) on delete cascade,
  primary key (ratee_id, rater_id)
);

create index if not exists build_again_daily_rater on build_again_daily (rater_id);

alter table build_again_daily enable row level security;
revoke all on build_again_daily from anon, authenticated;

create or replace function refresh_build_again_counts()
returns void language sql security definer set search_path = public as $$
  delete from build_again_daily;
  insert into build_again_daily (ratee_id, rater_id) select distinct ratee_id, rater_id from build_again where answer;
$$;

revoke execute on function refresh_build_again_counts() from public, anon, authenticated, service_role;

select cron.schedule('build-again-counts', '17 0 * * *', 'select public.refresh_build_again_counts()');
select refresh_build_again_counts();

-- How many others said yes: never counting the viewer, and null below 2 of those. Null for a hidden person (except to
-- themselves and admins). A hidden person's yes isn't counted, for anyone. Hiding and account deletion apply at once.
create or replace function build_again_count(person uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when c.n >= 2 and person_visible(person) then c.n end
  from (
    select count(*)::integer as n
    from build_again_daily b join profiles p on p.id = b.rater_id and p.hidden_at is null
    where b.ratee_id = person and b.rater_id is distinct from auth.uid()
  ) c;
$$;

revoke execute on function build_again_count(uuid) from public;
grant execute on function build_again_count(uuid) to anon, authenticated;

-- 3. Everyone said yes ---------------------------------------------------------------------------------------

-- False for anyone not on the entry, for a team of one, and until the last yes is in: "no" and "not answered yet"
-- look the same
create or replace function entry_all_yes(entry uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with members as (select user_id from entry_members where entry_id = entry and left_at is null)
  select coalesce(is_entry_member(entry, auth.uid()), false) and entry_frozen(entry)
    and (select count(*) from members) >= 2
    and not exists (
      select 1 from members a join members b on a.user_id <> b.user_id
      where not exists (
        select 1 from build_again v
        where v.entry_id = entry and v.rater_id = a.user_id and v.ratee_id = b.user_id and v.answer
      )
    );
$$;

revoke execute on function entry_all_yes(uuid) from public, anon;
grant execute on function entry_all_yes(uuid) to authenticated;

-- 4. Recording the project -----------------------------------------------------------------------------------

-- As in team-room.sql, plus the line about a submitted or placed entry
create or replace function team_project_open(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = team)
    and (
      not exists (select 1 from team_entries where team_id = team and opportunity_id is not null)
      or exists (select 1 from team_entries where team_id = team and status in ('submitted', 'placed'))
      or exists (
        select 1 from team_entries e join opportunities o on o.id = e.opportunity_id
        where e.team_id = team and coalesce(o.ends_at, o.starts_at, o.deadline, current_date - 1) < current_date
      )
    );
$$;

-- 5. The prompt ----------------------------------------------------------------------------------------------

-- When someone was prompted about an entry. Added once: what is frozen at that moment counts as already prompted.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'entry_members' and column_name = 'prompted_at'
  ) then
    alter table entry_members add column prompted_at timestamptz;
    update entry_members set prompted_at = now() where entry_frozen(entry_id);
  end if;
end;
$$;

-- Every type so far (team-ideas.sql), plus the prompt
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check check (type in (
  'team_application', 'application_accepted', 'application_declined', 'connection_request', 'connection_accepted',
  'award_tag', 'award_changed', 'team_owner_changed', 'team_invite', 'invite_accepted', 'invite_declined',
  'shared_project', 'shared_project_changed', 'team_entered', 'team_role_removed', 'room_deadline', 'room_checkin',
  'team_idea_picked', 'after_event'
));

-- Marks and notifies in one statement, so nobody is prompted twice. Not through notify(): its daily quiet time would
-- swallow the prompt for a second entry. A suspended member is prompted once the suspension ends.
create or replace function send_after_event_prompts()
returns void language sql security definer set search_path = public as $$
  with due as (
    update entry_members m set prompted_at = now()
    from team_entries e
    join teams t on t.id = e.team_id
    left join opportunities o on o.id = e.opportunity_id
    where e.id = m.entry_id and m.left_at is null and m.prompted_at is null
      and entry_frozen(e.id)
      and (o.id is null or o.status = 'live')
      and is_entry_member(e.id, m.user_id)
      and not exists (select 1 from suspensions s where s.user_id = m.user_id)
    returning m.user_id, coalesce(o.title, t.title) as title, '/teams/' || t.id || '/room?entry=' || e.id as link
  )
  insert into notifications (user_id, actor_id, type, message, link)
  select user_id, null, 'after_event', format('Wrap up %s: say who you''d build with again', title), link from due;
$$;

revoke execute on function send_after_event_prompts() from public, anon, authenticated, service_role;

select cron.schedule('after-event-prompts', '*/15 * * * *', 'select public.send_after_event_prompts()');
