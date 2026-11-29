-- "Would you build with them again?": the public count, daily. Run once in Supabase Dashboard → SQL Editor, after
-- build-again.sql, and BEFORE deploying the app version that uses it. Safe to run twice.
--
-- build_again_count() read the answers as they were, the viewer's own included, so changing yours showed whether
-- others had said yes. Now it reads a copy refreshed once a day (pg_cron) and leaves the viewer's own yes out.
--
-- Don't run build-again.sql again after this file: it would undo this. If it was run anyway, run this file right after.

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
