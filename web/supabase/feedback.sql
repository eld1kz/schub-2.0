-- Beta feedback. Run once in Supabase Dashboard → SQL Editor, after share-photos.sql, and BEFORE deploying the app
-- version that uses it. Safe to run twice.
--
-- 1. feedback: anyone can send, signed in or not; only admins read. Who sent it and when are the database's.
-- 2. Up to 10 a day per person or browser. The browser id is a random cookie the app sets, so someone calling the API
--    directly with a new id each time isn't limited while signed out.
-- 3. admin_feedback_done: marks one as done and logs it.

-- 1. The table ----------------------------------------------------------------------------------------------

create table if not exists feedback (
  id         uuid        primary key default gen_random_uuid(),
  -- The same list as FEEDBACK_TYPES in src/lib/feedback.ts
  type       text        not null check (type in ('bug', 'confusing', 'idea', 'other')),
  message    text        not null check (length(trim(message)) >= 1 and length(message) <= 1000),
  page_url   text        not null default '' check (length(page_url) <= 2000),
  browser    text        not null default '' check (length(browser) <= 500),
  browser_id uuid        not null,
  -- Null when sent signed out, or once the account is deleted
  user_id    uuid        default auth.uid() references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  done_at    timestamptz
);

create index if not exists feedback_newest on feedback (created_at desc);
create index if not exists feedback_browser on feedback (browser_id, created_at);
create index if not exists feedback_user on feedback (user_id, created_at);

alter table feedback enable row level security;

-- user_id, created_at and done_at can't be sent
revoke all on feedback from anon, authenticated;
grant insert (type, message, page_url, browser, browser_id) on feedback to anon, authenticated;
grant select on feedback to authenticated;

drop policy if exists "Anyone can send feedback" on feedback;
create policy "Anyone can send feedback"
  on feedback for insert to anon, authenticated with check (user_id is not distinct from auth.uid());

drop policy if exists "Admins read feedback" on feedback;
create policy "Admins read feedback"
  on feedback for select to authenticated using (is_admin());

-- Every table has these (admin.sql)
drop policy if exists "Suspended members can't add" on feedback;
drop policy if exists "Suspended members can't edit" on feedback;
drop policy if exists "Suspended members can't delete" on feedback;
create policy "Suspended members can't add" on feedback as restrictive for insert to authenticated with check (not is_suspended());
create policy "Suspended members can't edit" on feedback as restrictive for update to authenticated using (not is_suspended());
create policy "Suspended members can't delete" on feedback as restrictive for delete to authenticated using (not is_suspended());

-- 2. The daily cap ------------------------------------------------------------------------------------------

-- Security definer: the sender can't read feedback, so couldn't count it
create or replace function check_feedback_cap()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Held until the insert is saved: the next one from this browser or person waits, then counts it
  perform pg_advisory_xact_lock(hashtextextended('feedback-browser:' || new.browser_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('feedback-user:' || coalesce(new.user_id::text, ''), 0));
  if (select count(*) from feedback
      where created_at > now() - interval '1 day' and (browser_id = new.browser_id or user_id = new.user_id)) >= 10 then
    raise exception 'You can send up to 10 messages a day. Try again tomorrow.';
  end if;
  return new;
end;
$$;

drop trigger if exists feedback_daily_cap on feedback;
create trigger feedback_daily_cap
  before insert on feedback
  for each row execute procedure check_feedback_cap();

-- 3. Marking as done ----------------------------------------------------------------------------------------

-- As in admin.sql, plus 'done' and 'feedback'
alter table admin_actions drop constraint if exists admin_actions_action_check;
alter table admin_actions add constraint admin_actions_action_check check (action in (
  'hide', 'restore', 'suspend', 'unsuspend', 'dismiss', 'feature', 'unfeature', 'edit', 'approve', 'reject', 'done'
));
alter table admin_actions drop constraint if exists admin_actions_target_type_check;
alter table admin_actions add constraint admin_actions_target_type_check check (target_type in ('person', 'team', 'event', 'feedback'));

create or replace function admin_feedback_done(item uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard('', false);
  update feedback set done_at = now() where id = item and done_at is null;
  if not found then
    raise exception 'That message isn''t open.' using errcode = '22023';
  end if;
  perform log_admin_action('done', 'feedback', item, '', '{}');
end;
$$;

revoke execute on function admin_feedback_done(uuid) from public, anon;
grant execute on function admin_feedback_done(uuid) to authenticated;
