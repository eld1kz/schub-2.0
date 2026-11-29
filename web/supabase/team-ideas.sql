-- Teams without an idea yet. Run once in Supabase Dashboard → SQL Editor, after team-room.sql, right BEFORE
-- deploying the app version that uses it (its pages select the new columns). Safe to run twice.
--
-- 1. teams.idea_status: 'set' (the title is the pitch) or 'open' (the title is the team's name and they'll decide
--    together), and focus_areas from a fixed list (lib/ideas.ts has the same one). A team is posted either way; after
--    that only picking an idea changes idea_status.
-- 2. team_ideas and team_idea_votes, in the room: while the team's idea is open, anyone in the room proposes ideas
--    and votes, once per idea, for as many as they like.
-- 3. The owner picks one by setting its picked_at. It becomes the team's title and description, idea_status becomes
--    'set', accepted members are notified, and the room's activity log records it.

-- 1. Teams --------------------------------------------------------------------------------------------------

alter table teams add column if not exists idea_status text not null default 'set';
alter table teams add column if not exists focus_areas text[] not null default '{}';

alter table teams drop constraint if exists teams_idea_status_known;
alter table teams add constraint teams_idea_status_known check (idea_status in ('set', 'open'));
alter table teams drop constraint if exists teams_focus_areas_known;
alter table teams add constraint teams_focus_areas_known check (
  focus_areas <@ array['AI', 'Fintech', 'Health', 'Education', 'Social', 'Climate', 'Hardware', 'Games', 'Developer tools', 'Other']
  and no_repeats(focus_areas)
);

-- As in team-edit.sql, plus the focus areas. Not idea_status.
grant update (focus_areas) on teams to authenticated;

-- 2. Ideas and votes ----------------------------------------------------------------------------------------

create table if not exists team_ideas (
  id         uuid        primary key default gen_random_uuid(),
  team_id    uuid        not null references teams(id) on delete cascade,
  -- An idea stays when its author's account goes
  author_id  uuid        default auth.uid() references profiles(id) on delete set null,
  -- Becomes teams.title and teams.description when picked, so within their limits
  title      text        not null check (length(trim(title)) between 3 and 120 and length(title) <= 120),
  pitch      text        not null default '' check (length(pitch) <= 300),
  picked_at  timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists team_ideas_team on team_ideas (team_id);

create table if not exists team_idea_votes (
  idea_id    uuid        not null references team_ideas(id) on delete cascade,
  user_id    uuid        not null default auth.uid() references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  -- One vote per idea per person
  primary key (idea_id, user_id)
);

-- Runs as its owner, so policies can ask without depending on what the caller may read. It filters for itself
-- (moderation.sql): about a hidden team it answers only its owner, members and admins.
create or replace function team_idea_open(team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select team_visible(team) and exists (select 1 from teams where id = team and idea_status = 'open');
$$;
revoke execute on function team_idea_open(uuid) from public, anon;
grant execute on function team_idea_open(uuid) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['team_ideas', 'team_idea_votes'] loop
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
end;
$$;

grant insert (team_id, author_id, title, pitch) on team_ideas to authenticated;
grant update (picked_at) on team_ideas to authenticated;

drop policy if exists "Room members read ideas" on team_ideas;
create policy "Room members read ideas" on team_ideas for select to authenticated using (in_team_room(team_id));
drop policy if exists "Room members propose ideas" on team_ideas;
create policy "Room members propose ideas" on team_ideas for insert to authenticated
  with check (author_id = auth.uid() and in_team_room(team_id) and team_idea_open(team_id));
drop policy if exists "Owners pick an idea" on team_ideas;
create policy "Owners pick an idea" on team_ideas for update to authenticated
  using (
    picked_at is null and in_team_room(team_id) and team_idea_open(team_id)
    and exists (select 1 from teams t where t.id = team_id and t.owner_id = auth.uid())
  )
  with check (picked_at is not null);
drop policy if exists "Hidden people are left out" on team_ideas;
create policy "Hidden people are left out" on team_ideas as restrictive for select to authenticated using (person_visible(author_id));

grant insert (idea_id, user_id) on team_idea_votes to authenticated;
grant delete on team_idea_votes to authenticated;

-- Whoever may read the idea (the subquery runs under the policies above)
drop policy if exists "Room members read votes" on team_idea_votes;
create policy "Room members read votes" on team_idea_votes for select to authenticated
  using (exists (select 1 from team_ideas i where i.id = idea_id));
drop policy if exists "Room members vote as themselves" on team_idea_votes;
create policy "Room members vote as themselves" on team_idea_votes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from team_ideas i where i.id = idea_id and team_idea_open(i.team_id)));
drop policy if exists "Members take back their own vote" on team_idea_votes;
create policy "Members take back their own vote" on team_idea_votes for delete to authenticated
  using (user_id = auth.uid() and exists (select 1 from team_ideas i where i.id = idea_id and team_idea_open(i.team_id)));
drop policy if exists "Hidden people are left out" on team_idea_votes;
create policy "Hidden people are left out" on team_idea_votes as restrictive for select to authenticated using (person_visible(user_id));

-- 3. Picking ------------------------------------------------------------------------------------------------

-- Every kind so far (team-room.sql), plus the idea ones
alter table room_activity drop constraint if exists room_activity_kind_check;
alter table room_activity add constraint room_activity_kind_check check (kind in (
  'joined', 'left', 'status', 'deadline', 'task_added', 'task_done', 'task_reopened', 'task_assigned', 'task_removed',
  'checkin', 'checkin_edited', 'link_added', 'link_removed', 'kickoff', 'idea_added', 'idea_picked'
));

-- Every type so far (team-room.sql), plus team_idea_picked
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check check (type in (
  'team_application', 'application_accepted', 'application_declined', 'connection_request', 'connection_accepted',
  'award_tag', 'award_changed', 'team_owner_changed', 'team_invite', 'invite_accepted', 'invite_declined',
  'shared_project', 'shared_project_changed', 'team_entered', 'team_role_removed', 'room_deadline', 'room_checkin',
  'team_idea_picked'
));

-- The time is the database's
create or replace function stamp_pick()
returns trigger language plpgsql as $$
begin
  if old.picked_at is null and new.picked_at is not null then
    new.picked_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists team_ideas_stamp_pick on team_ideas;
create trigger team_ideas_stamp_pick
  before update of picked_at on team_ideas
  for each row execute procedure stamp_pick();

-- Logged in each of the team's rooms that's still open (as links are), which also refreshes them live. A new idea:
-- logged. A picked one: copied to the team, members told, logged.
create or replace function after_team_idea()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  team teams%rowtype;
  member uuid;
begin
  if tg_op = 'UPDATE' then
    if old.picked_at is not null or new.picked_at is null then
      return new;
    end if;
    -- Two picks at once: the second finds the idea set, and is undone
    update teams set title = new.title, description = new.pitch, idea_status = 'set'
    where id = new.team_id and idea_status = 'open'
    returning * into team;
    if not found then
      raise exception 'This team already has its idea.' using errcode = 'P0001';
    end if;
    for member in select user_id from team_applications where team_id = team.id and status = 'accepted' and user_id <> team.owner_id loop
      perform notify(member, team.owner_id, 'team_idea_picked', format('Your team picked its idea: %s', team.title), '/teams/' || team.id);
    end loop;
  end if;

  perform log_room(e.id, case when tg_op = 'INSERT' then 'idea_added' else 'idea_picked' end, auth.uid(), null,
    jsonb_build_object('idea_id', new.id, 'title', new.title))
  from team_entries e where e.team_id = new.team_id and not entry_frozen(e.id);
  return new;
end;
$$;

drop trigger if exists team_ideas_after on team_ideas;
create trigger team_ideas_after
  after insert or update of picked_at on team_ideas
  for each row execute procedure after_team_idea();
