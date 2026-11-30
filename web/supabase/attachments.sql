-- Attachments: links and files on skills, projects, experience, awards and team entries. Run once in Supabase
-- Dashboard → SQL Editor, after locale.sql, right BEFORE deploying the app version that uses it. Safe to run twice.
--
-- Then, once, so files can be attached: make a long random secret, set it as UPLOAD_SECRET where the app is hosted
-- (server only), and run here
--   insert into app_secrets (name, value) values ('uploads', 'THE SECRET')
--   on conflict (name) do update set value = excluded.value;
--
-- 1. attachments: one row per link or file. A skill is named by its spelling, everything else by id. A team entry's
--    attachments (shown on the team page and in its room) are for the team's owner and accepted members only.
--    On everything else the owner picks: public, team (people on a team with them) or private (only them).
-- 2. Links are added directly (http and https only). Files are added only through attach_file(), which needs the
--    secret, so only the app's server can, after checking what's in the file. 5 MB a file, 50 MB a person.
-- 3. A private "attachments" bucket. A file is readable by whoever can read its row, as long as it's still the file
--    that was checked. A file with a row can't be deleted or replaced.
-- 4. Deleting an item (or removing a skill, or an account) deletes its rows. Storage doesn't let SQL delete files,
--    so each deleted row's file is listed in attachment_trash for whoever deleted it, and the app removes it.

-- 1. The table ----------------------------------------------------------------------------------------------

create table if not exists attachments (
  id           uuid        primary key default gen_random_uuid(),
  owner_id     uuid        not null default auth.uid() references profiles(id) on delete cascade,
  target_type  text        not null check (target_type in ('skill', 'project', 'experience', 'award', 'entry')),
  target_id    text        not null check (length(target_id) between 1 and 60),
  kind         text        not null check (kind in ('link', 'file')),
  title        text        not null check (length(trim(title)) > 0 and length(title) <= 120),
  issuer       text        not null default '' check (length(issuer) <= 120),
  year         int         check (year between 1950 and 2100),
  url          text        not null default '',
  storage_path text        unique,
  size         int         not null default 0 check (size between 0 and 5242880),
  -- The stored file's fingerprint when it was checked
  etag         text        not null default '',
  visibility   text        not null default 'public' check (visibility in ('public', 'team', 'private')),
  created_at   timestamptz not null default now(),
  constraint attachments_link_or_file check (
    (kind = 'link' and url ~* '^https?://[^[:space:]]+$' and length(url) <= 2000 and storage_path is null and size = 0)
    or (kind = 'file' and url = '' and storage_path is not null
        and storage_path ~ ('^' || owner_id::text || '/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'))
  ),
  constraint attachments_team_only check (target_type <> 'entry' or visibility = 'team')
);

create index if not exists attachments_target on attachments (target_type, target_id);
create index if not exists attachments_owner on attachments (owner_id);

-- On the entry's team now: its owner or an accepted member
create or replace function entry_team_member(entry text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_entries e join teams t on t.id = e.team_id
    where e.id::text = entry and (t.owner_id = auth.uid() or is_team_member(t.id))
  );
$$;

create or replace function entry_team_owner(entry text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_entries e join teams t on t.id = e.team_id where e.id::text = entry and t.owner_id = auth.uid()
  );
$$;

-- You and `person` are on a team together (as in contact_for)
create or replace function shares_team(person uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with members as (
    select id as team_id, owner_id as user_id from teams
    union
    select team_id, user_id from team_applications where status = 'accepted'
  )
  select exists (
    select 1 from members me join members them on them.team_id = me.team_id
    where me.user_id = auth.uid() and them.user_id = person
  );
$$;

-- Your own item, or an entry of a team you're on
create or replace function can_attach(kind text, target text)
returns boolean language sql stable security definer set search_path = public as $$
  select case kind
    when 'skill' then exists (select 1 from profiles where id = auth.uid() and target = any(skills))
    when 'project' then exists (select 1 from projects where id::text = target and user_id = auth.uid())
    when 'experience' then exists (select 1 from experiences where id::text = target and user_id = auth.uid())
    when 'award' then exists (select 1 from awards where id::text = target and user_id = auth.uid())
    when 'entry' then entry_team_member(target)
    else false
  end;
$$;

alter table attachments enable row level security;
revoke update on attachments from anon, authenticated;

drop policy if exists "Attachments are read as their visibility says" on attachments;
create policy "Attachments are read as their visibility says"
  on attachments for select to anon, authenticated
  using (
    owner_id = (select auth.uid())
    or case
      when target_type = 'entry' then entry_team_member(target_id)
      else visibility = 'public' or (visibility = 'team' and shares_team(owner_id))
    end
  );

drop policy if exists "Hidden people are left out" on attachments;
create policy "Hidden people are left out"
  on attachments as restrictive for select to anon, authenticated using (person_visible(owner_id));

-- Links only: files come through attach_file
drop policy if exists "Members attach links to what's theirs" on attachments;
create policy "Members attach links to what's theirs"
  on attachments for insert to authenticated
  with check (owner_id = auth.uid() and kind = 'link' and can_attach(target_type, target_id));

drop policy if exists "Owners remove attachments; team owners their entries'" on attachments;
create policy "Owners remove attachments; team owners their entries'"
  on attachments for delete to authenticated
  using (owner_id = auth.uid() or (target_type = 'entry' and entry_team_owner(target_id)));

drop policy if exists "Suspended members can't add" on attachments;
drop policy if exists "Suspended members can't edit" on attachments;
drop policy if exists "Suspended members can't delete" on attachments;
create policy "Suspended members can't add" on attachments as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on attachments as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on attachments as restrictive for delete to authenticated using (not is_suspended());
drop policy if exists "Guests can't add" on attachments;
drop policy if exists "Guests can't edit" on attachments;
drop policy if exists "Guests can't delete" on attachments;
create policy "Guests can't add" on attachments as restrictive for insert to authenticated with check (not is_guest());
create policy "Guests can't edit" on attachments as restrictive for update to authenticated using (not is_guest());
create policy "Guests can't delete" on attachments as restrictive for delete to authenticated using (not is_guest());

-- 2. Files --------------------------------------------------------------------------------------------------

create or replace function check_attachment_quota()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Held until the insert is saved: this owner's next one waits, then counts it
  perform pg_advisory_xact_lock(hashtextextended('attachments:' || new.owner_id::text, 0));
  if (select coalesce(sum(size), 0) from attachments where owner_id = new.owner_id) + new.size > 52428800 then
    raise exception 'You can store up to 50 MB of files. Delete some to make room.';
  end if;
  return new;
end;
$$;

drop trigger if exists attachments_quota on attachments;
create trigger attachments_quota before insert on attachments
  for each row when (new.kind = 'file') execute procedure check_attachment_quota();

-- The only way to add a file. `etag`: of the bytes the server looked at; size and type come from Storage.
create or replace function attach_file(
  secret text, target_type text, target_id text, path text, etag text,
  title text, issuer text, year int, visibility text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  stored jsonb;
  added uuid;
begin
  if not exists (select 1 from app_secrets s where s.name = 'uploads' and s.value = attach_file.secret)
    or auth.uid() is null or is_guest() or is_suspended()
    or not coalesce(can_attach(attach_file.target_type, attach_file.target_id), false)
    or split_part(path, '/', 1) <> auth.uid()::text then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  select o.metadata into stored from storage.objects o where o.bucket_id = 'attachments' and o.name = path;
  if stored is null or stored->>'eTag' is distinct from attach_file.etag
    -- In brackets, or PL/pgSQL reads the case's first "then" as the if's
    or stored->>'mimetype' is distinct from (case split_part(path, '.', 2)
      when 'pdf' then 'application/pdf' when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'webp' then 'image/webp'
    end) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  insert into attachments (owner_id, target_type, target_id, kind, title, issuer, year, storage_path, size, etag, visibility)
  values (auth.uid(), attach_file.target_type, attach_file.target_id, 'file', attach_file.title, attach_file.issuer,
          attach_file.year, path, (stored->>'size')::int, attach_file.etag, attach_file.visibility)
  returning id into added;
  return added;
end;
$$;
revoke execute on function attach_file(text, text, text, text, text, text, text, int, text) from public, anon;
grant execute on function attach_file(text, text, text, text, text, text, text, int, text) to authenticated;

-- 3. Items go, attachments go -------------------------------------------------------------------------------

create table if not exists attachment_trash (
  path       text        primary key,
  -- Who deleted the row, and so may delete the file. Not a reference: it's still needed while an account goes.
  cleaner    uuid,
  created_at timestamptz not null default now()
);

alter table attachment_trash enable row level security;
revoke insert, update on attachment_trash from anon, authenticated;

drop policy if exists "Cleaners see their files to delete" on attachment_trash;
create policy "Cleaners see their files to delete"
  on attachment_trash for select to authenticated using (cleaner = (select auth.uid()));
drop policy if exists "Cleaners cross them off" on attachment_trash;
create policy "Cleaners cross them off"
  on attachment_trash for delete to authenticated using (cleaner = (select auth.uid()));

drop policy if exists "Suspended members can't add" on attachment_trash;
drop policy if exists "Suspended members can't edit" on attachment_trash;
drop policy if exists "Suspended members can't delete" on attachment_trash;
create policy "Suspended members can't add" on attachment_trash as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on attachment_trash as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on attachment_trash as restrictive for delete to authenticated using (not is_suspended());
drop policy if exists "Guests can't add" on attachment_trash;
drop policy if exists "Guests can't edit" on attachment_trash;
drop policy if exists "Guests can't delete" on attachment_trash;
create policy "Guests can't add" on attachment_trash as restrictive for insert to authenticated with check (not is_guest());
create policy "Guests can't edit" on attachment_trash as restrictive for update to authenticated using (not is_guest());
create policy "Guests can't delete" on attachment_trash as restrictive for delete to authenticated using (not is_guest());

create or replace function trash_attachment_file()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into attachment_trash (path, cleaner) values (old.storage_path, auth.uid()) on conflict (path) do nothing;
  return old;
end;
$$;

drop trigger if exists attachments_trash on attachments;
create trigger attachments_trash after delete on attachments
  for each row when (old.storage_path is not null) execute procedure trash_attachment_file();

create or replace function drop_item_attachments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from attachments where target_type = tg_argv[0] and target_id = old.id::text;
  return old;
end;
$$;

drop trigger if exists projects_attachments on projects;
create trigger projects_attachments after delete on projects
  for each row execute procedure drop_item_attachments('project');
drop trigger if exists experiences_attachments on experiences;
create trigger experiences_attachments after delete on experiences
  for each row execute procedure drop_item_attachments('experience');
drop trigger if exists awards_attachments on awards;
create trigger awards_attachments after delete on awards
  for each row execute procedure drop_item_attachments('award');
drop trigger if exists team_entries_attachments on team_entries;
create trigger team_entries_attachments after delete on team_entries
  for each row execute procedure drop_item_attachments('entry');

create or replace function drop_skill_attachments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from attachments
  where owner_id = new.id and target_type = 'skill' and not coalesce(target_id = any(new.skills), false);
  return new;
end;
$$;

drop trigger if exists profiles_skill_attachments on profiles;
create trigger profiles_skill_attachments after update of skills on profiles
  for each row execute procedure drop_skill_attachments();

-- 4. Storage ------------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Everything in your folder, attached or not. As its owner, so the upload policy doesn't query its own table.
create or replace function my_stored_bytes()
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects
  where bucket_id = 'attachments' and split_part(name, '/', 1) = auth.uid()::text;
$$;
revoke execute on function my_stored_bytes() from public, anon;
grant execute on function my_stored_bytes() to authenticated;

drop policy if exists "Members upload attachments to their own folder" on storage.objects;
create policy "Members upload attachments to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
    and not public.is_guest() and public.my_stored_bytes() < 52428800
  );

drop policy if exists "Attachment files follow their rows" on storage.objects;
create policy "Attachment files follow their rows"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'attachments' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (select 1 from public.attachments a where a.storage_path = objects.name and a.etag = objects.metadata->>'eTag')
      or exists (select 1 from public.attachment_trash t where t.path = objects.name and t.cleaner = (select auth.uid()))
    )
  );

drop policy if exists "Unattached and trashed files can be deleted" on storage.objects;
create policy "Unattached and trashed files can be deleted"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'attachments' and (
      ((storage.foldername(name))[1] = auth.uid()::text
        and not exists (select 1 from public.attachments a where a.storage_path = objects.name))
      or exists (select 1 from public.attachment_trash t where t.path = objects.name and t.cleaner = auth.uid())
    )
  );
