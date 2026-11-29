-- Daily caps that can't be dodged. Run once in Supabase Dashboard → SQL Editor, after admin.sql. The app doesn't
-- depend on it, so it can run before or after a deploy. Safe to run twice.
--
-- 1. created_at is the database's: the caps count rows from the last day, and a client could send an older date
--    (no cap at all) or a future one (stays on top of the newest-first lists). Rows added through the API are now
--    dated now(), whatever was sent. The service role and the SQL Editor still set their own.
-- 2. Withdrawing doesn't free up the cap: connection requests and team applications now also count the people this
--    sender already notified today, as invites already do (team-invites.sql). Without it, send, withdraw and send
--    to someone new notified any number of people. Award tags count the same way.
-- 3. Requests sent at the same moment are counted one after another, so a burst can't all pass the same count.

-- 1. Dates --------------------------------------------------------------------------------------------------

create or replace function stamp_created_at()
returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.created_at := now();
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['connections', 'team_applications', 'award_teammates', 'opportunities', 'teams', 'team_entries'] loop
    execute format('drop trigger if exists %I on %I', t || '_stamp_created_at', t);
    execute format('create trigger %I before insert on %I for each row execute procedure stamp_created_at()', t || '_stamp_created_at', t);
  end loop;
end;
$$;

-- 2. Daily caps ---------------------------------------------------------------------------------------------
-- As in team-invites.sql, plus the notification counts for connection requests and applications. One notification
-- per sender, person and type a day (notify(), notification-limits.sql), and nobody can delete the ones they caused.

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
  end if;
  return new;
end;
$$;
