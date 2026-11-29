-- A room for a team that has no event yet. Run once in Supabase Dashboard → SQL Editor, after team-ideas.sql, right
-- BEFORE deploying the app version that uses it. Safe to run twice.
--
-- 1. A team posted with an open idea and no event gets its own project at once (the app adds it), so it has a room for
--    its ideas. That project starts without a deadline: the owner sets one when there is one, and can't remove it.
-- 2. No check-in reminders for a project without a deadline: nobody chose to start it.
--
-- Don't run team-room.sql again after this file: it would fail on projects without a deadline. If it was run anyway,
-- run this file right after it.

-- 1. A project without a deadline -----------------------------------------------------------------------------

-- As in team-room.sql, except that an own project's deadline may be empty. Events still never have their own.
alter table team_entries drop constraint if exists team_entries_own_deadline;
alter table team_entries add constraint team_entries_own_deadline check (opportunity_id is null or deadline is null);

-- As in team-room.sql, plus: without a deadline only while the team's idea is open
drop policy if exists "Owners enter their team in a live, upcoming event" on team_entries;
create policy "Owners enter their team in a live, upcoming event"
  on team_entries for insert to authenticated
  with check (
    exists (select 1 from teams t where t.id = team_id and t.owner_id = auth.uid())
    and (
      (opportunity_id is null and (deadline >= current_date or (deadline is null and team_idea_open(team_id))))
      or exists (
        select 1 from opportunities o
        where o.id = opportunity_id and o.status = 'live' and coalesce(o.ends_at, o.starts_at, o.deadline, current_date) >= current_date
      )
    )
  );

-- Once set, a deadline can be moved but not removed
create or replace function keep_deadline()
returns trigger language plpgsql as $$
begin
  if old.deadline is not null and new.deadline is null then
    raise exception 'A deadline can be moved, not removed.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists team_entries_keep_deadline on team_entries;
create trigger team_entries_keep_deadline
  before update of deadline on team_entries
  for each row execute procedure keep_deadline();

-- 2. Reminders ---------------------------------------------------------------------------------------------

-- As in team-room.sql, plus the line about a date:
-- From 20:00 where the member is, if they haven't checked in today in an open room. One a day: the actor is the
-- member, so notify() counts all their rooms together. Nobody without a saved time zone.
create or replace function send_checkin_reminders(at timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in
    select m.user_id, t.title, '/teams/' || t.id || '/room?entry=' || e.id as link
    from team_entries e
    join teams t on t.id = e.team_id
    left join opportunities o on o.id = e.opportunity_id
    join entry_members m on m.entry_id = e.id and m.left_at is null
    join profiles p on p.id = m.user_id and p.timezone <> ''
    cross join lateral (select at at time zone p.timezone as here) l
    where extract(hour from l.here) >= 20
      and e.status in ('going', 'registered') and not entry_frozen(e.id)
      -- Not a project nobody has set a date for yet
      and (e.opportunity_id is not null or e.deadline is not null)
      and (o.id is null or o.status = 'live')
      and is_entry_member(e.id, m.user_id)
      and not exists (select 1 from checkins c where c.entry_id = e.id and c.user_id = m.user_id and c.day = l.here::date)
      and not exists (select 1 from suspensions s where s.user_id = m.user_id)
    order by m.user_id, e.created_at desc
  loop
    perform notify(r.user_id, r.user_id, 'room_checkin', format('Post today''s check-in for %s', r.title), r.link);
  end loop;
end;
$$;

revoke execute on function send_checkin_reminders(timestamptz) from public, anon, authenticated, service_role;
