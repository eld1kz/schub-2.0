-- Anyone can leave, and the evidence stays. Run once in Supabase Dashboard → SQL Editor, after moderation.sql, right
-- BEFORE deploying the app version that uses it. Safe to run twice.
--
-- 1. A person an admin hid, or who owns a hidden team, can delete their account again. A suspended one still can't
--    (admin.sql).
-- 2. Deleting an account no longer deletes reports. Reports they sent stay with no reporter. Reports about them stay,
--    and so do reports about a team that goes with the account.
-- 3. Their id is replaced, in reports about them and in the admin log, by a random one that stands for nobody: the
--    same one everywhere, so those records still belong together. Reasons and notes stay as they were written.
--    This is the only change the log accepts.

-- 1. Leaving ------------------------------------------------------------------------------------------------
-- As in moderation.sql, without the hidden check

create or replace function account_deletion_blocker(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from suspensions where user_id = uid)
    then 'Your account is suspended, so it can''t be deleted right now.'
    when exists (select 1 from admins where user_id = uid)
     and not exists (
       select 1 from admins a join auth.users u on u.id = a.user_id
       where a.user_id <> uid and not coalesce(u.is_anonymous, false)
     )
    then 'You''re the only admin. Make someone else an admin before deleting your account.'
    else ''
  end;
$$;

-- 2. Reports stay -------------------------------------------------------------------------------------------

alter table reports alter column reporter_id drop not null;
alter table reports drop constraint if exists reports_reporter_id_fkey;
alter table reports add constraint reports_reporter_id_fkey
  foreign key (reporter_id) references profiles(id) on delete set null;

-- Replaced below: reports about a person are kept
drop trigger if exists profiles_forget_reports on profiles;

-- As in admin.sql: reports about something deleted go with it. Except a team that goes because its owner is
-- leaving (through delete_my_account, or the account removed in the dashboard), and a hidden team however it goes.
create or replace function forget_reports()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_argv[0] = 'team' then
    if old.hidden_at is not null
      or coalesce(current_setting('schub.leaving', true), '') = 'on'
      or not exists (select 1 from profiles where id = old.owner_id) then
      return old;
    end if;
  end if;
  delete from reports where target_type = tg_argv[0] and target_id = old.id;
  return old;
end;
$$;

-- As in delete-account.sql, plus the schub.leaving line
create or replace function delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  blocker text;
  t record;
  heir record;
  leaving text;
begin
  -- A token outlives its account for a while; it can't be used to delete anything else
  if me is null or is_guest() or not exists (select 1 from auth.users where id = me) then
    raise exception 'Sign in to delete your account.' using errcode = '42501';
  end if;
  blocker := account_deletion_blocker(me);
  if blocker <> '' then
    raise exception '%', blocker using errcode = 'P0001';
  end if;
  leaving := display_name(me);
  -- Read by forget_reports above, until this transaction ends
  perform set_config('schub.leaving', 'on', true);

  -- Teams: to the member accepted earliest, or gone when nobody else is on them
  for t in select id, title, roles from teams where owner_id = me for update loop
    select a.id, a.user_id, a.role into heir
    from team_applications a
    where a.team_id = t.id and a.status = 'accepted' and a.user_id <> me
    order by a.accepted_at nulls last, a.created_at, a.id
    limit 1;

    if not found then
      delete from teams where id = t.id;
    else
      -- The new owner runs the team rather than filling a role on it
      delete from team_applications where id = heir.id;
      update teams set owner_id = heir.user_id, roles = array_remove(roles, heir.role) where id = t.id;
      insert into notifications (user_id, actor_id, type, message, link)
      values (heir.user_id, null, 'team_owner_changed',
              format('%s deleted their account, so you now run %s', leaving, t.title), '/teams/' || t.id);
      insert into notifications (user_id, actor_id, type, message, link)
      select a.user_id, heir.user_id, 'team_owner_changed',
             format('%s deleted their account. %s now runs %s', leaving, display_name(heir.user_id), t.title), '/teams/' || t.id
      from team_applications a
      where a.team_id = t.id and a.status = 'accepted' and a.user_id not in (me, heir.user_id);
    end if;
  end loop;

  update opportunities set submitted_by = null where submitted_by = me;
  delete from awards where user_id = me;
  delete from award_teammates where user_id = me;
  delete from notifications where user_id = me or actor_id = me;

  -- Cascades to profiles and everything that references it
  delete from auth.users where id = me;
end;
$$;
revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

-- 3. The id goes --------------------------------------------------------------------------------------------

-- As in admin.sql: nobody changes the log. Except that the trigger below may replace the id of a profile that no
-- longer exists, and nothing else about the row.
create or replace function refuse_log_change()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    if to_jsonb(new) - 'admin_id' - 'target_id' = to_jsonb(old) - 'admin_id' - 'target_id'
      and (new.admin_id = old.admin_id or not exists (select 1 from profiles where id = old.admin_id))
      and (new.target_id = old.target_id
        or (old.target_type = 'person' and not exists (select 1 from profiles where id = old.target_id))) then
      return new;
    end if;
  end if;
  raise exception 'The admin log can''t be changed.' using errcode = '42501';
end;
$$;

create or replace function anonymize_records()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  stand_in uuid := gen_random_uuid();
begin
  update reports set target_id = stand_in where target_type = 'person' and target_id = old.id;
  update admin_actions set
    admin_id  = case when admin_id = old.id then stand_in else admin_id end,
    target_id = case when target_type = 'person' and target_id = old.id then stand_in else target_id end
  where admin_id = old.id or (target_type = 'person' and target_id = old.id);
  return old;
end;
$$;

drop trigger if exists profiles_anonymize_records on profiles;
create trigger profiles_anonymize_records
  after delete on profiles
  for each row execute procedure anonymize_records();
