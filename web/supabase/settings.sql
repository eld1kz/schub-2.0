-- Settings: how your account works, apart from your profile. Run once in Supabase Dashboard → SQL Editor, after
-- onboarding.sql, and BEFORE deploying the app version that uses it. Safe to run twice.
--
-- Everything defaults to what the app did before: you show in Discover and search, connections and teammates can tag
-- you in awards, every notification arrives, and the time zone follows your browser.
--
-- 1. profiles.discoverable: "Show me in Discover and search". Public like share_photo (the queries filter on it). It
--    only keeps you out of lists that suggest people; your profile link, your team and your connections still work.
-- 2. profiles.tag_policy: 'connections' (connections and teammates, as before) or 'nobody'. Not selectable by anyone:
--    your own is read with my_settings(). The insert policy on award_teammates and tag_candidates() both honour it.
--    Tags already given stay.
-- 3. profiles.notification_mutes: the groups you turned off. notify() skips them. Groups and what they cover:
--      checkins      room_checkin
--      deadlines     room_deadline
--      teams         team_application, application_*, team_invite, invite_*
--      connections   connection_*
--      confirmations award_*, shared_project*
--    Every other kind (a team entering an event, a new owner, a picked idea, the after-event prompt) is always sent.
-- 4. profiles.username: a private handle (3-20 of a-z, 0-9, _), unique, shown only to you in Settings.
-- 5. profiles.timezone_manual: a time zone you chose yourself. The browser's saving (set_my_timezone) then stops
--    changing it; set_my_timezone_choice('') goes back to following the browser.
-- 6. my_settings(): all of your own settings in one call. Saving them doesn't count as editing the profile.

alter table profiles add column if not exists discoverable boolean not null default true;
alter table profiles add column if not exists tag_policy text not null default 'connections' check (tag_policy in ('connections', 'nobody'));
alter table profiles add column if not exists notification_mutes text[] not null default '{}'
  check (notification_mutes <@ array['checkins', 'deadlines', 'teams', 'connections', 'confirmations']);
alter table profiles add column if not exists username text unique check (username ~ '^[a-z0-9_]{3,20}$');
alter table profiles add column if not exists timezone_manual boolean not null default false;

-- Only the one the queries filter on is public (contact.sql grants select column by column)
grant select (discoverable) on profiles to anon, authenticated;

-- As in locale.sql, and none of these moves updated_at either (it orders Discover)
drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at
  before update on profiles
  for each row when (
    new.timezone is not distinct from old.timezone and new.locale is not distinct from old.locale
    and new.discoverable is not distinct from old.discoverable and new.tag_policy is not distinct from old.tag_policy
    and new.notification_mutes is not distinct from old.notification_mutes and new.username is not distinct from old.username
    and new.timezone_manual is not distinct from old.timezone_manual
  )
  execute procedure touch_updated_at();

-- Notifications ---------------------------------------------------------------------------------------------

create or replace function notification_group(kind text)
returns text language sql immutable as $$
  select case
    when kind = 'room_checkin' then 'checkins'
    when kind = 'room_deadline' then 'deadlines'
    when kind in ('team_application', 'team_invite') or kind like 'application\_%' or kind like 'invite\_%' then 'teams'
    when kind like 'connection\_%' then 'connections'
    when kind like 'award\_%' or kind like 'shared\_project%' then 'confirmations'
  end;
$$;

-- As in team-room.sql, except that a recipient who turned the kind's group off gets nothing
create or replace function notify(recipient uuid, actor uuid, kind text, message text, link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where id = recipient and notification_group(kind) = any (notification_mutes)) then
    return;
  end if;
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

-- Award tags ------------------------------------------------------------------------------------------------

-- Whether this person lets others tag them. Security definer: tag_policy isn't selectable.
create or replace function accepts_tags(person uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select tag_policy <> 'nobody' from profiles where id = person), false);
$$;

revoke execute on function accepts_tags(uuid) from public, anon;
grant execute on function accepts_tags(uuid) to authenticated;

-- As in moderation.sql (only people you can see), minus the people who turned tagging off
create or replace function tag_candidates()
returns table (id uuid) language sql stable security definer set search_path = public as $$
  with members as (
    select id as team_id, owner_id as user_id from teams
    union
    select team_id, user_id from team_applications where status = 'accepted'
  ), everyone as (
    select case when sender_id = auth.uid() then receiver_id else sender_id end as id
    from connections
    where status = 'accepted' and (sender_id = auth.uid() or receiver_id = auth.uid())
    union
    select m2.user_id
    from members m1 join members m2 on m1.team_id = m2.team_id
    where m1.user_id = auth.uid() and m2.user_id <> auth.uid()
  )
  select everyone.id from everyone where person_visible(everyone.id) and accepts_tags(everyone.id);
$$;

revoke execute on function tag_candidates() from public, anon;
grant execute on function tag_candidates() to authenticated;

drop policy if exists "Owners tag connections and teammates on their own awards" on award_teammates;
drop policy if exists "Owners tag people who accept tags on their own awards" on award_teammates;
create policy "Owners tag people who accept tags on their own awards"
  on award_teammates for insert to authenticated
  with check (
    status = 'pending'
    and user_id <> auth.uid()
    and exists (select 1 from awards w where w.id = award_id and w.user_id = auth.uid())
    and (is_connected(auth.uid(), user_id) or are_teammates(auth.uid(), user_id))
    and accepts_tags(user_id)
  );

-- Your settings ---------------------------------------------------------------------------------------------

create or replace function my_settings()
returns table (username text, timezone text, timezone_manual boolean, tag_policy text, notification_mutes text[])
language sql stable security definer set search_path = public as $$
  select p.username, p.timezone, p.timezone_manual, p.tag_policy, p.notification_mutes
  from profiles p where p.id = auth.uid();
$$;

-- '' clears it. A taken handle fails with a unique violation (23505), which the app words.
create or replace function set_my_username(handle text)
returns void language sql security definer set search_path = public as $$
  update profiles set username = nullif(handle, '')
  where id = auth.uid() and not is_guest() and not is_suspended();
$$;

create or replace function set_my_tag_policy(choice text)
returns void language sql security definer set search_path = public as $$
  update profiles set tag_policy = choice
  where id = auth.uid() and choice in ('connections', 'nobody') and not is_guest() and not is_suspended();
$$;

-- `groups` are the ones to turn OFF; anything unknown is refused by the column's check
create or replace function set_my_notification_mutes(groups text[])
returns void language sql security definer set search_path = public as $$
  update profiles set notification_mutes = coalesce(groups, '{}')
  where id = auth.uid() and not is_guest() and not is_suspended();
$$;

-- A zone you chose yourself ('' goes back to following the browser). check_timezone() refuses unknown names.
create or replace function set_my_timezone_choice(zone text)
returns void language sql security definer set search_path = public as $$
  update profiles set timezone = case when zone = '' then timezone else zone end, timezone_manual = (zone <> '')
  where id = auth.uid() and not is_guest() and not is_suspended();
$$;

-- As in team-room.sql, except that the browser doesn't overwrite a zone you chose
create or replace function set_my_timezone(zone text)
returns void language sql security definer set search_path = public as $$
  update profiles set timezone = zone
  where id = auth.uid() and timezone is distinct from zone and not timezone_manual and not is_guest() and not is_suspended();
$$;

revoke execute on function my_settings() from public, anon;
revoke execute on function set_my_username(text) from public, anon;
revoke execute on function set_my_tag_policy(text) from public, anon;
revoke execute on function set_my_notification_mutes(text[]) from public, anon;
revoke execute on function set_my_timezone_choice(text) from public, anon;
grant execute on function my_settings() to authenticated;
grant execute on function set_my_username(text) to authenticated;
grant execute on function set_my_tag_policy(text) to authenticated;
grant execute on function set_my_notification_mutes(text[]) to authenticated;
grant execute on function set_my_timezone_choice(text) to authenticated;
