-- Interface language. Run once in Supabase Dashboard → SQL Editor, after feedback.sql, and BEFORE deploying the app
-- version that uses it. Safe to run twice.
--
-- profiles.locale: the language a member chose, 'en' or 'ru' (empty until saved). Nobody can select it through the
-- API (contact.sql grants select column by column): your own is read with my_locale() and saved with set_my_locale().
-- Saving it doesn't count as editing the profile.

alter table profiles add column if not exists locale text not null default '' check (locale in ('', 'en', 'ru'));

-- As in team-room.sql, and a language change doesn't move updated_at either
drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at
  before update on profiles
  for each row when (new.timezone is not distinct from old.timezone and new.locale is not distinct from old.locale)
  execute procedure touch_updated_at();

create or replace function set_my_locale(choice text)
returns void language sql security definer set search_path = public as $$
  update profiles set locale = choice
  where id = auth.uid() and choice in ('en', 'ru') and locale is distinct from choice and not is_guest() and not is_suspended();
$$;

create or replace function my_locale()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select locale from profiles where id = auth.uid()), '');
$$;

revoke execute on function set_my_locale(text) from public, anon;
revoke execute on function my_locale() from public, anon;
grant execute on function set_my_locale(text) to authenticated;
grant execute on function my_locale() to authenticated;
