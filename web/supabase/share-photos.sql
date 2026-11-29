-- Member photos on share images, off by default. Run once in Supabase Dashboard → SQL Editor, after build-again-daily.sql,
-- and BEFORE deploying the app version that uses it. Safe to run twice.
--
-- The story image and link preview show initials. A member's photo appears only when the team's owner switched on
-- "Show member photos" for that team and the member switched on "Allow my photo in share images" in Settings.

-- Only the member changes their own (profiles' update policy). The images are drawn as a signed-out visitor.
alter table profiles add column if not exists share_photo boolean not null default false;
grant select (share_photo) on profiles to anon, authenticated;

-- Only the owner changes it ("Owners edit their team", team-edit.sql)
alter table teams add column if not exists show_photos boolean not null default false;
grant update (show_photos) on teams to authenticated;
