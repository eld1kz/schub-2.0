-- The team room. Run once in Supabase Dashboard → SQL Editor, after rejoin-block.sql, right BEFORE deploying the app
-- version that uses it. Safe to run twice. Needs the pg_cron extension.
--
-- 1. A room belongs to a team entry. Entries get their own id, and a team can have one entry with no event (its own
--    project), with a deadline the owner sets. Only the team sees that one.
-- 2. entry_members: who is on each entry. Follows the team's owner and accepted members while the entry is going or
--    registered; frozen once it's submitted or placed, or its last day (or own deadline) has passed.
-- 3. is_entry_member() decides who gets into a room. Non-members read and write nothing. A hidden team's room is for
--    its current owner and members only; a hidden person's check-ins and activity are seen only by them and admins;
--    a suspended member reads but can't write; a deleted account's rows go, or lose its id.
-- 4. room_tasks, team_links, checkins, room_kickoffs, and room_activity (written only by triggers, never changed).
-- 5. profiles.timezone, saved from the browser. Unlike other profile columns it is NOT selectable by anyone: it's
--    personal, and only the database needs it.
-- 6. Realtime for room_tasks, checkins and room_activity.
-- 7. Two pg_cron jobs: "due within 24 hours", and the 20:00 check-in reminder.

-- 1. Entries ------------------------------------------------------------------------------------------------

alter table team_entries add column if not exists id uuid not null default gen_random_uuid();
alter table team_entries add column if not exists deadline date;

do $$
begin
  if not exists (
    select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.conrelid = 'public.team_entries'::regclass and c.contype = 'p' and a.attname = 'id'
  ) then
    alter table team_entries drop constraint team_entries_pkey;
    alter table team_entries add primary key (id);
  end if;
end;
$$;

alter table team_entries alter column opportunity_id drop not null;
-- One per event, and one own project (a null event counts as equal to another)
alter table team_entries drop constraint if exists team_entries_one_per_event;
alter table team_entries add constraint team_entries_one_per_event unique nulls not distinct (team_id, opportunity_id);
-- An own project has its own deadline; an event entry uses the event's dates
alter table team_entries drop constraint if exists team_entries_own_deadline;
alter table team_entries add constraint team_entries_own_deadline check ((opportunity_id is null) = (deadline is not null));

-- As in team-entries.sql, plus own projects
drop policy if exists "Owners enter their team in a live, upcoming event" on team_entries;
create policy "Owners enter their team in a live, upcoming event"
  on team_entries for insert to authenticated
  with check (
    exists (select 1 from teams t where t.id = team_id and t.owner_id = auth.uid())
    and (
      (opportunity_id is null and deadline >= current_date)
      or exists (
        select 1 from opportunities o
        where o.id = opportunity_id and o.status = 'live' and coalesce(o.ends_at, o.starts_at, o.deadline, current_date) >= current_date
      )
    )
  );

revoke update on team_entries from anon, authenticated;
grant update (status, deadline) on team_entries to authenticated;

-- As in team-entries.sql, but an own project notifies nobody
create or replace function notify_team_entry()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  team teams%rowtype;
  event text;
  member uuid;
begin
  if new.opportunity_id is null then
    return new;
  end if;
  select * into team from teams where id = new.team_id;
  select title into event from opportunities where id = new.opportunity_id;
  for member in select user_id from team_applications where team_id = new.team_id and status = 'accepted' and user_id <> team.owner_id loop
    perform notify(member, team.owner_id, 'team_entered', format('Your team entered %s', event), '/teams/' || team.id);
  end loop;
  return new;
end;
$$;

-- As in team-entries.sql, counting only events: an own project doesn't stop a team recording what it built
create or replace function team_project_open(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = team)
    and (
      not exists (select 1 from team_entries where team_id = team and opportunity_id is not null)
      or exists (
        select 1 from team_entries e join opportunities o on o.id = e.opportunity_id
        where e.team_id = team and coalesce(o.ends_at, o.starts_at, o.deadline, current_date - 1) < current_date
      )
    );
$$;

-- 2. Who is on an entry -------------------------------------------------------------------------------------

create table if not exists entry_members (
  entry_id  uuid        not null references team_entries(id) on delete cascade,
  user_id   uuid        not null references profiles(id) on delete cascade,
  role      text        not null,
  joined_at timestamptz not null default now(),
  left_at   timestamptz,
  primary key (entry_id, user_id)
);

create index if not exists entry_members_person on entry_members (user_id);

-- Submitted or placed, or over: the event's last day (as for entering it), or the own project's deadline, has passed
create or replace function entry_frozen(entry uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select e.status in ('submitted', 'placed')
      or coalesce(case when e.opportunity_id is null then e.deadline else coalesce(o.ends_at, o.starts_at, o.deadline) end < current_date, false)
    from team_entries e left join opportunities o on o.id = e.opportunity_id
    where e.id = entry
  ), true);
$$;

-- Makes the entry's members the team's owner ('Lead') and accepted members. Frozen entries don't change, except
-- for the first copy made when the entry is added.
create or replace function sync_entry_members(entry uuid, first boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  team uuid;
begin
  select team_id into team from team_entries where id = entry;
  if team is null or (not first and entry_frozen(entry)) then
    return;
  end if;

  update entry_members m set left_at = now()
  where m.entry_id = entry and m.left_at is null
    and not exists (select 1 from teams t where t.id = team and t.owner_id = m.user_id)
    and not exists (select 1 from team_applications a where a.team_id = team and a.user_id = m.user_id and a.status = 'accepted');

  insert into entry_members as m (entry_id, user_id, role)
  select entry, t.owner_id, 'Lead' from teams t where t.id = team
  union all
  select entry, a.user_id, a.role from team_applications a join teams t on t.id = a.team_id
  where a.team_id = team and a.status = 'accepted' and a.user_id <> t.owner_id
  on conflict (entry_id, user_id) do update set
    role = excluded.role,
    left_at = null,
    joined_at = case when m.left_at is null then m.joined_at else now() end
  where m.left_at is not null or m.role <> excluded.role;
end;
$$;

revoke execute on function entry_frozen(uuid) from public, anon, authenticated;
revoke execute on function sync_entry_members(uuid, boolean) from public, anon, authenticated;

-- Existing entries get today's team. Before the activity triggers, so this logs nothing; entries that already have
-- members are left alone, so running the file again can't change a frozen one.
insert into entry_members (entry_id, user_id, role, joined_at)
select p.entry_id, p.user_id, p.role, p.joined_at
from (
  select e.id as entry_id, t.owner_id as user_id, 'Lead' as role, e.created_at as joined_at
  from team_entries e join teams t on t.id = e.team_id
  union all
  select e.id, a.user_id, a.role, greatest(coalesce(a.accepted_at, a.created_at), e.created_at)
  from team_entries e join teams t on t.id = e.team_id join team_applications a on a.team_id = t.id
  where a.status = 'accepted' and a.user_id <> t.owner_id
) p
where not exists (select 1 from entry_members m where m.entry_id = p.entry_id)
on conflict do nothing;

-- 3. Who gets into a room -----------------------------------------------------------------------------------

-- Whether `person` is on the entry (and, for a hidden team, still on the team). Through the API you can only ask
-- about yourself, or about the others in a room you're in; any other question is answered "no".
create or replace function is_entry_member(entry uuid, person uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from entry_members m
    join team_entries e on e.id = m.entry_id
    join teams t on t.id = e.team_id
    where m.entry_id = entry and m.user_id = person and m.left_at is null
      and (
        t.hidden_at is null or t.owner_id = person
        or exists (select 1 from team_applications a where a.team_id = t.id and a.user_id = person and a.status = 'accepted')
      )
  ) and (
    coalesce(person = auth.uid(), false)
    or coalesce(auth.role(), '') not in ('anon', 'authenticated')
    or exists (select 1 from entry_members me where me.entry_id = entry and me.user_id = auth.uid() and me.left_at is null)
  );
$$;

-- For what belongs to the team rather than one entry (links): on one of its rooms, and still on the team
create or replace function in_team_room(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (
      exists (select 1 from teams t where t.id = team and t.owner_id = auth.uid())
      or exists (select 1 from team_applications a where a.team_id = team and a.user_id = auth.uid() and a.status = 'accepted')
    )
    and exists (select 1 from team_entries e where e.team_id = team and is_entry_member(e.id, auth.uid()));
$$;

revoke execute on function is_entry_member(uuid, uuid) from public, anon;
revoke execute on function in_team_room(uuid) from public, anon;
grant execute on function is_entry_member(uuid, uuid) to authenticated;
grant execute on function in_team_room(uuid) to authenticated;

-- An own project is the team's business: everyone still reads event entries (team-entries.sql)
drop policy if exists "Signed-out visitors see no own projects" on team_entries;
create policy "Signed-out visitors see no own projects"
  on team_entries as restrictive for select to anon using (opportunity_id is not null);
drop policy if exists "Own projects are seen only by the team" on team_entries;
create policy "Own projects are seen only by the team"
  on team_entries as restrictive for select to authenticated
  using (
    opportunity_id is not null
    or exists (select 1 from teams t where t.id = team_id and t.owner_id = auth.uid())
    or is_entry_member(id, auth.uid())
  );

-- 4. Time zones ---------------------------------------------------------------------------------------------

alter table profiles add column if not exists timezone text not null default '';

-- Only real zone names: an unknown one would stop the reminder jobs for everyone
create or replace function check_timezone()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.timezone <> '' and not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown time zone.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_check_timezone on profiles;
create trigger profiles_check_timezone
  before insert or update of timezone on profiles
  for each row execute procedure check_timezone();

-- As in schema.sql, except that saving a time zone doesn't count as updating your profile
drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at
  before update on profiles
  for each row when (new.timezone is not distinct from old.timezone) execute procedure touch_updated_at();

create or replace function set_my_timezone(zone text)
returns void language sql security definer set search_path = public as $$
  update profiles set timezone = zone
  where id = auth.uid() and timezone is distinct from zone and not is_guest() and not is_suspended();
$$;

-- Your date right now, where you are (UTC until a time zone is saved)
create or replace function my_today()
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select nullif(timezone, '') from profiles where id = auth.uid()), 'UTC'))::date;
$$;

revoke execute on function set_my_timezone(text) from public, anon;
revoke execute on function my_today() from public, anon;
grant execute on function set_my_timezone(text) to authenticated;
grant execute on function my_today() to authenticated;

-- 5. The room -----------------------------------------------------------------------------------------------

-- Template tasks are written in the app (lib/room.ts); a row appears here once someone ticks, assigns or removes
-- one. Removing marks the row, so realtime never announces a deletion and a removed template stays removed.
create table if not exists room_tasks (
  id           uuid        primary key default gen_random_uuid(),
  entry_id     uuid        not null references team_entries(id) on delete cascade,
  title        text        not null default '',
  done         boolean     not null default false,
  assignee     uuid        references profiles(id) on delete set null,
  position     integer     not null default 0,
  source       text        not null default 'custom' check (source in ('template', 'custom')),
  template_key text        check (template_key ~ '^[a-z_]{1,40}$'),
  removed      boolean     not null default false,
  created_at   timestamptz not null default now(),
  unique (entry_id, template_key),
  constraint room_tasks_template check ((source = 'template') = (template_key is not null)),
  constraint room_tasks_title check (case when source = 'custom' then length(trim(title)) between 1 and 200 else title = '' end)
);

create table if not exists team_links (
  id         uuid        primary key default gen_random_uuid(),
  team_id    uuid        not null references teams(id) on delete cascade,
  title      text        not null check (length(trim(title)) between 1 and 80),
  url        text        not null check (url ~* '^https?://[^[:space:]]+$' and length(url) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists team_links_team on team_links (team_id);

create table if not exists checkins (
  id         uuid        primary key default gen_random_uuid(),
  entry_id   uuid        not null references team_entries(id) on delete cascade,
  user_id    uuid        not null default auth.uid() references profiles(id) on delete cascade,
  -- The writer's own date; people can't send another one (no grant)
  day        date        not null default my_today(),
  done       text        not null default '' check (length(done) <= 500),
  next       text        not null default '' check (length(next) <= 500),
  stuck      text        not null default '' check (length(stuck) <= 500),
  created_at timestamptz not null default now(),
  unique (entry_id, user_id, day),
  constraint checkins_say_something check (trim(done || next || stuck) <> '')
);

-- The kickoff card: who decides, the group chat, the next meeting. Not on team_entries, which everyone can read.
create table if not exists room_kickoffs (
  entry_id        uuid        primary key references team_entries(id) on delete cascade,
  decider_id      uuid        references profiles(id) on delete set null,
  chat_url        text        not null default '' check (chat_url = '' or (chat_url ~* '^https?://[^[:space:]]+$' and length(chat_url) <= 500)),
  next_meeting_at timestamptz
);

-- Ids and task or link titles only, never names: an account's id here goes null when it's deleted
create table if not exists room_activity (
  id         uuid        primary key default gen_random_uuid(),
  entry_id   uuid        not null references team_entries(id) on delete cascade,
  actor_id   uuid        references profiles(id) on delete set null,
  -- Someone else it's about (the new assignee); never the same as the actor
  subject_id uuid        references profiles(id) on delete set null,
  kind       text        not null check (kind in (
    'joined', 'left', 'status', 'deadline', 'task_added', 'task_done', 'task_reopened', 'task_assigned', 'task_removed',
    'checkin', 'checkin_edited', 'link_added', 'link_removed', 'kickoff'
  )),
  details    jsonb       not null default '{}',
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists room_activity_newest on room_activity (entry_id, created_at desc);

do $$
declare
  t text;
begin
  foreach t in array array['entry_members', 'room_tasks', 'team_links', 'checkins', 'room_kickoffs', 'room_activity'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('revoke insert, update, delete, truncate on %I from authenticated', t);
    -- Suspended members and old guest sessions can't write (admin.sql, auth.sql)
    execute format('drop policy if exists "Suspended members can''t add" on %I', t);
    execute format('drop policy if exists "Suspended members can''t edit" on %I', t);
    execute format('drop policy if exists "Suspended members can''t delete" on %I', t);
    execute format('create policy "Suspended members can''t add" on %I as restrictive for insert to authenticated with check (not is_suspended())', t);
    execute format('create policy "Suspended members can''t edit" on %I as restrictive for update to authenticated using (not is_suspended())', t);
    execute format('create policy "Suspended members can''t delete" on %I as restrictive for delete to authenticated using (not is_suspended())', t);
    execute format('drop policy if exists "Guests can''t add" on %I', t);
    execute format('drop policy if exists "Guests can''t edit" on %I', t);
    execute format('drop policy if exists "Guests can''t delete" on %I', t);
    execute format('create policy "Guests can''t add" on %I as restrictive for insert to authenticated with check (not is_guest())', t);
    execute format('create policy "Guests can''t edit" on %I as restrictive for update to authenticated using (not is_guest())', t);
    execute format('create policy "Guests can''t delete" on %I as restrictive for delete to authenticated using (not is_guest())', t);
  end loop;

  foreach t in array array['entry_members', 'room_tasks', 'checkins', 'room_kickoffs', 'room_activity'] loop
    execute format('drop policy if exists "Room members read" on %I', t);
    execute format('create policy "Room members read" on %I for select to authenticated using (is_entry_member(entry_id, auth.uid()))', t);
  end loop;
end;
$$;

-- Nobody writes the log or the member lists; only the triggers do
revoke insert, update, delete, truncate on room_activity from service_role;

grant insert (entry_id, title, done, assignee, position, source, template_key, removed) on room_tasks to authenticated;
grant update (done, assignee, position, removed) on room_tasks to authenticated;
drop policy if exists "Room members add tasks" on room_tasks;
create policy "Room members add tasks" on room_tasks for insert to authenticated with check (is_entry_member(entry_id, auth.uid()));
drop policy if exists "Room members change tasks" on room_tasks;
create policy "Room members change tasks" on room_tasks for update to authenticated
  using (is_entry_member(entry_id, auth.uid())) with check (is_entry_member(entry_id, auth.uid()));

grant insert (entry_id, user_id, done, next, stuck) on checkins to authenticated;
grant update (done, next, stuck) on checkins to authenticated;
drop policy if exists "Room members check in as themselves" on checkins;
create policy "Room members check in as themselves" on checkins for insert to authenticated
  with check (user_id = auth.uid() and is_entry_member(entry_id, auth.uid()));
drop policy if exists "Members edit today's check-in" on checkins;
create policy "Members edit today's check-in" on checkins for update to authenticated
  using (user_id = auth.uid() and day = my_today() and is_entry_member(entry_id, auth.uid()))
  with check (user_id = auth.uid() and is_entry_member(entry_id, auth.uid()));
drop policy if exists "Hidden people are left out" on checkins;
create policy "Hidden people are left out" on checkins as restrictive for select to authenticated using (person_visible(user_id));

drop policy if exists "Hidden people are left out" on room_activity;
create policy "Hidden people are left out" on room_activity as restrictive for select to authenticated
  using (person_visible(actor_id) and person_visible(subject_id));

grant insert (entry_id, decider_id, chat_url, next_meeting_at) on room_kickoffs to authenticated;
grant update (decider_id, chat_url, next_meeting_at) on room_kickoffs to authenticated;
drop policy if exists "Room members start the kickoff card" on room_kickoffs;
create policy "Room members start the kickoff card" on room_kickoffs for insert to authenticated
  with check (is_entry_member(entry_id, auth.uid()));
drop policy if exists "Room members change the kickoff card" on room_kickoffs;
create policy "Room members change the kickoff card" on room_kickoffs for update to authenticated
  using (is_entry_member(entry_id, auth.uid())) with check (is_entry_member(entry_id, auth.uid()));

grant insert (team_id, title, url) on team_links to authenticated;
grant delete on team_links to authenticated;
drop policy if exists "Room members read links" on team_links;
create policy "Room members read links" on team_links for select to authenticated using (in_team_room(team_id));
drop policy if exists "Room members add links" on team_links;
create policy "Room members add links" on team_links for insert to authenticated with check (in_team_room(team_id));
drop policy if exists "Room members remove links" on team_links;
create policy "Room members remove links" on team_links for delete to authenticated using (in_team_room(team_id));

-- 6. Keeping members in step with the team ------------------------------------------------------------------

create or replace function sync_new_entry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform sync_entry_members(new.id, tg_op = 'INSERT');
  return new;
end;
$$;

drop trigger if exists team_entries_members on team_entries;
create trigger team_entries_members
  after insert or update of status, deadline on team_entries
  for each row execute procedure sync_new_entry();

-- An event whose dates move can open its entries again
create or replace function sync_event_entries()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform sync_entry_members(id) from team_entries where opportunity_id = new.id;
  return new;
end;
$$;

drop trigger if exists opportunities_entry_members on opportunities;
create trigger opportunities_entry_members
  after update of starts_at, ends_at, deadline on opportunities
  for each row execute procedure sync_event_entries();

create or replace function sync_team_entries()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  team uuid;
begin
  if tg_table_name = 'teams' then
    team := new.id;
  elsif tg_op = 'DELETE' then
    team := old.team_id;
  else
    team := new.team_id;
  end if;
  perform sync_entry_members(id) from team_entries where team_id = team;
  return null;
end;
$$;

-- Deferred to the end of the transaction: when a leaving owner's team is handed over (delete_my_account), the new
-- owner's application goes before the owner changes, and in between they'd look like they left
drop trigger if exists team_applications_entry_members on team_applications;
create constraint trigger team_applications_entry_members
  after insert or update or delete on team_applications
  deferrable initially deferred
  for each row execute procedure sync_team_entries();

drop trigger if exists teams_entry_members on teams;
create constraint trigger teams_entry_members
  after update on teams
  deferrable initially deferred
  for each row when (old.owner_id is distinct from new.owner_id) execute procedure sync_team_entries();

-- 7. The activity log ---------------------------------------------------------------------------------------

-- Skips an entry that's being deleted, and drops ids of accounts that are
create or replace function log_room(entry uuid, kind text, actor uuid, subject uuid default null, details jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into room_activity (entry_id, kind, actor_id, subject_id, details)
  select entry, kind,
         (select p.id from profiles p where p.id = actor),
         (select p.id from profiles p where p.id = subject and subject is distinct from actor),
         details
  where exists (select 1 from team_entries e where e.id = entry);
$$;

revoke execute on function log_room(uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;

create or replace function log_entry_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    -- Only an account being deleted: otherwise rows go with their entry
    if old.left_at is null and not exists (select 1 from profiles where id = old.user_id) then
      perform log_room(old.entry_id, 'left', null);
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' or (old.left_at is not null and new.left_at is null) then
    perform log_room(new.entry_id, 'joined', new.user_id);
  elsif old.left_at is null and new.left_at is not null then
    perform log_room(new.entry_id, 'left', new.user_id);
    -- What they hadn't finished is nobody's now
    update room_tasks set assignee = null where entry_id = new.entry_id and assignee = new.user_id and not done;
  end if;
  return new;
end;
$$;

drop trigger if exists entry_members_log on entry_members;
create trigger entry_members_log
  after insert or update or delete on entry_members
  for each row execute procedure log_entry_member();

create or replace function log_entry_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    perform log_room(new.id, 'status', auth.uid(), null, jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.deadline is distinct from old.deadline then
    perform log_room(new.id, 'deadline', auth.uid(), null, jsonb_build_object('from', old.deadline, 'to', new.deadline));
  end if;
  return new;
end;
$$;

drop trigger if exists team_entries_log on team_entries;
create trigger team_entries_log
  after update of status, deadline on team_entries
  for each row execute procedure log_entry_change();

-- Runs after row level security, so a non-member can't learn who is in a room from which error they get
create or replace function log_room_task()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  about jsonb := jsonb_build_object('task_id', new.id, 'title', new.title, 'template_key', new.template_key);
  assigned boolean;
begin
  if tg_op = 'INSERT' then
    assigned := new.assignee is not null;
  else
    -- Not the assignee being cleared because their account is going
    assigned := new.assignee is distinct from old.assignee
      and (old.assignee is null or exists (select 1 from profiles where id = old.assignee));
  end if;
  if assigned and new.assignee is not null
    and not exists (select 1 from entry_members where entry_id = new.entry_id and user_id = new.assignee and left_at is null) then
    raise exception 'Only someone in the room can be assigned.' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' and new.source = 'custom' then
    perform log_room(new.entry_id, 'task_added', auth.uid(), null, about);
  end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then
    perform log_room(new.entry_id, 'task_done', auth.uid(), null, about);
  elsif tg_op = 'UPDATE' and old.done and not new.done then
    perform log_room(new.entry_id, 'task_reopened', auth.uid(), null, about);
  end if;
  if assigned then
    perform log_room(new.entry_id, 'task_assigned', auth.uid(), new.assignee,
      about || jsonb_build_object('to_self', coalesce(new.assignee = auth.uid(), false), 'unassigned', new.assignee is null));
  end if;
  if new.removed and (tg_op = 'INSERT' or not old.removed) then
    perform log_room(new.entry_id, 'task_removed', auth.uid(), null, about);
  end if;
  return new;
end;
$$;

drop trigger if exists room_tasks_log on room_tasks;
create trigger room_tasks_log
  after insert or update on room_tasks
  for each row execute procedure log_room_task();

create or replace function log_checkin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or (new.done, new.next, new.stuck) is distinct from (old.done, old.next, old.stuck) then
    perform log_room(new.entry_id, case when tg_op = 'INSERT' then 'checkin' else 'checkin_edited' end, new.user_id, null,
      jsonb_build_object('checkin_id', new.id, 'stuck', new.stuck <> ''));
  end if;
  return new;
end;
$$;

drop trigger if exists checkins_log on checkins;
create trigger checkins_log
  after insert or update on checkins
  for each row execute procedure log_checkin();

create or replace function log_kickoff()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  decider_changed boolean := true;
begin
  if tg_op = 'UPDATE' then
    decider_changed := new.decider_id is distinct from old.decider_id;
    -- Cleared because their account is going
    if decider_changed and new.decider_id is null and not exists (select 1 from profiles where id = old.decider_id) then
      return new;
    end if;
  end if;
  if decider_changed and new.decider_id is not null
    and not exists (select 1 from entry_members where entry_id = new.entry_id and user_id = new.decider_id and left_at is null) then
    raise exception 'Only someone in the room can decide.' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' or new is distinct from old then
    perform log_room(new.entry_id, 'kickoff', auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists room_kickoffs_log on room_kickoffs;
create trigger room_kickoffs_log
  after insert or update on room_kickoffs
  for each row execute procedure log_kickoff();

-- Links belong to the team: logged in each of its rooms that's still open
create or replace function log_team_link()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  link team_links%rowtype;
begin
  if tg_op = 'DELETE' then
    link := old;
  else
    link := new;
  end if;
  if exists (select 1 from teams where id = link.team_id) then
    perform log_room(e.id, case when tg_op = 'DELETE' then 'link_removed' else 'link_added' end, auth.uid(), null,
      jsonb_build_object('link_id', link.id, 'title', link.title))
    from team_entries e where e.team_id = link.team_id and not entry_frozen(e.id);
  end if;
  return link;
end;
$$;

drop trigger if exists team_links_log on team_links;
create trigger team_links_log
  after insert or delete on team_links
  for each row execute procedure log_team_link();

-- 8. Realtime -----------------------------------------------------------------------------------------------
-- Row level security applies to what each subscriber receives

do $$
declare
  t text;
begin
  foreach t in array array['room_tasks', 'checkins', 'room_activity'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- 9. Reminders ----------------------------------------------------------------------------------------------

-- Every type so far (team-edit.sql), plus the two reminders
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check check (type in (
  'team_application', 'application_accepted', 'application_declined', 'connection_request', 'connection_accepted',
  'award_tag', 'award_changed', 'team_owner_changed', 'team_invite', 'invite_accepted', 'invite_declined',
  'shared_project', 'shared_project_changed', 'team_entered', 'team_role_removed', 'room_deadline', 'room_checkin'
));

-- As in notification-limits.sql, except that the daily check-in reminder's quiet time is 20 hours: with a full day,
-- yesterday's 20:00 reminder would block today's after a clock change, or if the job ran a moment earlier
create or replace function notify(recipient uuid, actor uuid, kind text, message text, link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from notifications
    where user_id = recipient and actor_id = actor and type = kind
      and created_at > now() - case when kind = 'room_checkin' then interval '20 hours' else interval '1 day' end
  ) then
    return;
  end if;
  insert into notifications (user_id, actor_id, type, message, link) values (recipient, actor, kind, message, link);
end;
$$;

revoke execute on function notify(uuid, uuid, text, text, text) from public, anon, authenticated;

-- On the day something is due where the member is (UTC until their time zone is saved), once per entry. Due: the own
-- project's deadline; for an event, the day to apply by while the team is only going, else the event's last day.
create or replace function send_deadline_reminders(at timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in
    select m.user_id, t.owner_id, coalesce(o.title, t.title) as title, '/teams/' || t.id || '/room?entry=' || e.id as link
    from team_entries e
    join teams t on t.id = e.team_id
    left join opportunities o on o.id = e.opportunity_id
    join entry_members m on m.entry_id = e.id and m.left_at is null
    join profiles p on p.id = m.user_id
    cross join lateral (select (at at time zone coalesce(nullif(p.timezone, ''), 'UTC'))::date as today) d
    where e.status in ('going', 'registered')
      and (o.id is null or o.status = 'live')
      and d.today = case
        when e.opportunity_id is null then e.deadline
        when e.status = 'going' and o.deadline >= d.today then o.deadline
        else coalesce(o.ends_at, o.deadline, o.starts_at)
      end
      and is_entry_member(e.id, m.user_id)
      and not exists (select 1 from suspensions s where s.user_id = m.user_id)
  loop
    if not exists (
      select 1 from notifications n
      where n.user_id = r.user_id and n.type = 'room_deadline' and n.link = r.link and n.created_at > now() - interval '2 days'
    ) then
      perform notify(r.user_id, r.owner_id, 'room_deadline', format('Due within 24 hours: %s', r.title), r.link);
    end if;
  end loop;
end;
$$;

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

revoke execute on function send_deadline_reminders(timestamptz) from public, anon, authenticated, service_role;
revoke execute on function send_checkin_reminders(timestamptz) from public, anon, authenticated, service_role;

-- Every 15 minutes, for time zones on the half and quarter hour. cron.schedule replaces a job of the same name.
create extension if not exists pg_cron;
select cron.schedule('room-deadline-reminders', '*/15 * * * *', 'select public.send_deadline_reminders()');
select cron.schedule('room-checkin-reminders', '*/15 * * * *', 'select public.send_checkin_reminders()');
