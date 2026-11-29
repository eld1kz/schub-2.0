-- Suspended members can leave too, without coming back clean. Run once in Supabase Dashboard → SQL Editor, after
-- leaving.sql, right BEFORE deploying the app version that uses it. Safe to run twice.
--
-- 1. Deleting a suspended account keeps one thing: a keyed hash of each Google, GitHub or Kakao account id it
--    signed in with, for a year. No email, name, user id or reason. The key is made here, once, in app_secrets.
--    The same happens to a sign-in a suspended member unlinks.
-- 2. An account that signs in with one of those starts suspended. admin_unsuspend lifts that and forgets the
--    hashes of the person's sign-ins. In the SQL Editor: delete from blocked_identities where ...
-- 3. A suspended member can delete their account, and their own files with it.
-- 4. Fixes deleting an account whose team goes to someone filling its only role, or a role with a note: that failed.
--
-- Emailed sign-in links have no account id, so an account that only used those isn't recognised.

-- The blocklist ---------------------------------------------------------------------------------------------

-- Never replaced: a new key would forget everyone already on the list
insert into app_secrets (name, value)
values ('identity_key', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

create table if not exists blocked_identities (
  hash       text        primary key,
  expires_at timestamptz not null default now() + interval '1 year'
);

alter table blocked_identities enable row level security;
revoke all on blocked_identities from anon, authenticated;

-- Every table has these (admin.sql)
drop policy if exists "Suspended members can't add" on blocked_identities;
drop policy if exists "Suspended members can't edit" on blocked_identities;
drop policy if exists "Suspended members can't delete" on blocked_identities;
create policy "Suspended members can't add" on blocked_identities as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on blocked_identities as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on blocked_identities as restrictive for delete to authenticated using (not is_suspended());

-- HMAC-SHA256 of "provider:account id"; null for email and phone sign-ins
create or replace function identity_hash(provider text, account text)
returns text language sql stable security definer set search_path = public, extensions as $$
  select encode(hmac(provider || ':' || account, s.value, 'sha256'), 'hex')
  from app_secrets s
  where s.name = 'identity_key' and provider not in ('email', 'phone');
$$;

-- Puts a person's sign-ins on the list for a year from now
create or replace function block_identities(person uuid)
returns void language sql security definer set search_path = public as $$
  insert into blocked_identities (hash)
  select identity_hash(i.provider, i.provider_id) from auth.identities i
  where i.user_id = person and identity_hash(i.provider, i.provider_id) is not null
  on conflict (hash) do update set expires_at = excluded.expires_at;
$$;

revoke execute on function identity_hash(text, text) from public, anon, authenticated;
revoke execute on function block_identities(uuid) from public, anon, authenticated;

-- A suspended account being deleted, from the app or the dashboard. Before: its sign-ins go with it.
create or replace function block_suspended_account()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from blocked_identities where expires_at <= now();
  if exists (select 1 from suspensions where user_id = old.id) then
    perform block_identities(old.id);
  end if;
  return old;
end;
$$;

drop trigger if exists on_suspended_user_deleted on auth.users;
create trigger on_suspended_user_deleted
  before delete on auth.users
  for each row execute procedure block_suspended_account();

-- Unlinking a sign-in while suspended, so it isn't there when the account is deleted
create or replace function block_unlinked_identity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from suspensions where user_id = old.user_id) then
    insert into blocked_identities (hash)
    select identity_hash(old.provider, old.provider_id)
    where identity_hash(old.provider, old.provider_id) is not null
    on conflict (hash) do update set expires_at = excluded.expires_at;
  end if;
  return old;
end;
$$;

drop trigger if exists on_suspended_identity_unlinked on auth.identities;
create trigger on_suspended_identity_unlinked
  before delete on auth.identities
  for each row execute procedure block_unlinked_identity();

-- A new account, or a sign-in linked to one, that's on the list
create or replace function suspend_returning_identity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Expired entries are removed as people sign up
  delete from blocked_identities where expires_at <= now();
  if exists (select 1 from blocked_identities where hash = identity_hash(new.provider, new.provider_id)) then
    insert into suspensions (user_id, reason)
    select p.id, 'This sign-in belonged to an account that was deleted while suspended.'
    from profiles p
    where p.id = new.user_id and not exists (select 1 from admins a where a.user_id = p.id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_identity_added on auth.identities;
create trigger on_identity_added
  after insert on auth.identities
  for each row execute procedure suspend_returning_identity();

-- As in admin.sql, plus: their sign-ins come off the list
create or replace function admin_unsuspend(person uuid, reason text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  why text := admin_guard(reason, false);
  was text;
begin
  delete from suspensions where user_id = person returning suspensions.reason into was;
  if not found then
    raise exception 'Not suspended.' using errcode = '22023';
  end if;
  delete from blocked_identities
  where hash in (select identity_hash(i.provider, i.provider_id) from auth.identities i where i.user_id = person);
  perform log_admin_action('unsuspend', 'person', person, why, jsonb_build_object('suspended_for', was));
end;
$$;

-- Leaving while suspended -----------------------------------------------------------------------------------

-- As in leaving.sql, without the suspension check
create or replace function account_deletion_blocker(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from admins where user_id = uid)
     and not exists (
       select 1 from admins a join auth.users u on u.id = a.user_id
       where a.user_id <> uid and not coalesce(u.is_anonymous, false)
     )
    then 'You''re the only admin. Make someone else an admin before deleting your account.'
    else ''
  end;
$$;

-- Deleting the account removes your files through Storage first. The "own folder" policy still applies.
drop policy if exists "Suspended members can't delete files" on storage.objects;

-- As in leaving.sql, plus the project images and the roles fix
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
  -- Read by forget_reports (leaving.sql), until this transaction ends
  perform set_config('schub.leaving', 'on', true);

  -- Project images in your folder go with your files. The app clears them first, which a suspended member can't.
  update team_projects set image_url = ''
  where team_id in (select id from teams where owner_id = me) and image_url like '%/' || me || '/%';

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
      -- A team lists at least one role (teams.sql), so an only role stays; a removed one takes its note along
      update teams set
        owner_id = heir.user_id,
        roles = case when array_remove(roles, heir.role) = '{}' then roles else array_remove(roles, heir.role) end,
        role_notes = case when array_remove(roles, heir.role) = '{}' then role_notes else role_notes - heir.role end
      where id = t.id;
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
