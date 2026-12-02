# CLAUDE.md — Schub

## What this is
Schub is a social network for student builders: find teammates for hackathons,
competitions and projects. Students browse opportunities, say they're looking for a
team, post teams with open roles and apply to them, get matched with people whose
skills complement theirs, and connect.

The repo has two apps on the same Supabase project:
- `web/` — the Next.js app. **This is where active work happens.**
- Repo root (`Views/`, `ViewModels/`, `Services/`, `Models/`, `Components/`) — the
  original SwiftUI iOS app. Not being developed right now; the iOS rules at the
  bottom of `~/CLAUDE.md` apply only when working there.

## Web stack
- Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4
- Supabase: Postgres + RLS, Auth, Storage (public `media` bucket for images)
- Runs locally at http://localhost:3100 (`npx next dev -p 3100` in `web/`); deploy target is Vercel
- This Next version differs from older docs: read `web/node_modules/next/dist/docs/`
  before using an API you're unsure of (see `web/AGENTS.md`)
- Check changes with `npx tsc --noEmit`, `npx eslint src` and `npx next build` in `web/`
- Tests, all in `web/`: `npm test` (Vitest unit tests next to the code), `npm run test:db` (permission
  tests in `tests/db/`), `npm run test:e2e` (Playwright, `tests/e2e/`) and `npm run test:visual` (screenshots,
  `tests/visual/`, in the Playwright Docker image; `test:visual:update` accepts changes). The last three need
  Docker: they run `npm run db:local` first, which starts a local Supabase, applies every migration and loads
  `supabase/seed.local.sql`. `npm run dev:local` serves the app on port 3101 against that local database.
  The e2e tests also serve sample event pages for "Fill from link" on port 3102 (`tests/e2e/fixtures`); the
  screenshot tests serve the app on 3103.
  Tests never touch the real project. Known open issues are `it.fails` tests marked KNOWN ISSUE.
- CI (`.github/workflows/ci.yml`) runs lint, types and all four test suites on every push and pull request.

## Languages
The interface is in English and Russian (next-intl, no language in the URL). `src/i18n/`: the cookie `locale`, else the
browser's first language (ru, kk, uz, ky, be get Russian), saved on the profile too (`locale.sql`: `set_my_locale`,
`my_locale`; the sign-in callback syncs them). The switcher is `app/language-switch.tsx`.
- Every word of UI goes in `messages/en.json` and `ru.json` (Russian uses "ты", with one/few/many plurals); the
  `i18n/no-ui-text` lint rule fails on hardcoded text. Text helpers in `lib/` take a translator (`i18n/t.ts`).
- Stored values (roles, skills, languages, placements...) stay English in the database and are shown through `label()`
  and `lists.*`. What people write is never translated.
- Database triggers and refusals stay English: `lib/notification-text.ts` and `lib/db-errors.ts` translate them
  when shown. A new `format()` or `raise exception` needs a pattern or a `dbErrors` message (tests check).
- Share images and link previews take their language from the team: Korean or Russian when its title and roles are
  mostly Hangul or Cyrillic, else English (`lib/story-text.ts`).

## Error tracking
Sentry (`lib/sentry.ts`, `instrumentation.ts`, `instrumentation-client.ts`, `app/global-error.tsx`): errors only,
no tracing or session replay, off unless `NEXT_PUBLIC_SENTRY_DSN` is set. The only personal data sent is the user
id (`requireUser` on the server, `(app)/sentry-user.tsx` in the browser); `scrubEvent` drops cookies, headers,
bodies, query strings, breadcrumbs and email addresses in messages. Source maps upload only where
`SENTRY_AUTH_TOKEN` is set (with `SENTRY_ORG` and `SENTRY_PROJECT`).

## Origin transfer
Vercel limits it. Links repeated down a list (rows, slots, names, event buttons) set `prefetch={false}`: each
prefetch is a request to the server. Filter links that combine are a crawler trap: `/people` takes three skills at
most (`MAX_SKILLS`; the proxy turns longer addresses away) and its filter links are `nofollow`. The share images are CDN cached under a tag per team (`storyCacheHeaders` in `lib/story.ts`) and purged at
once (`lib/team-image-cache.ts`) when a team or person is hidden or restored, a member leaves, or a team or account is
deleted. A new action that takes someone or something off them must purge too; changes made in the SQL Editor
don't. The messages ship in the app's scripts (`i18n/provider.tsx`): never pass them from the server.

## Web structure
```
web/src/
  proxy.ts                  refreshes the session; 404s /admin for non-admins (no-store, noindex); counts ?ref= visits;
                            its matcher skips static files and the share images
  app/
    robots.ts               robots.txt: AI and SEO crawlers out, others kept off sign-in, members' pages and filtered lists
    manifest.ts             "Add to Home Screen": the name and public/icon-192.png, icon-512.png
    actions.ts              ALL server actions (every DB write goes through here)
    layout.tsx              root layout, fonts
    globals.css             design tokens (DESIGN.md): colors (light-dark), type, spacing, radii, widths, named layouts
    page.tsx                landing page for signed-out visitors; members go to /people
    landing-hero.tsx, landing-story.tsx  its top; the four pinned scroll scenes (ui/ScrollScene), principles and
                            founder note; samples are inert and marked data-sample
    feedback.tsx            the "Feedback" button and modal (top bar; account menu on phones for members)
    login/                  every sign-in option; ?next= is where to go back to
    sign-in-options.tsx     the sign-in buttons and email form, shared by / and /login
    onboarding/             first-time flow after the first sign-in
    auth/callback/          OAuth and email-link callback
    teams/[id]/share/       phone page opened from the share dialog's QR code: the story image and Share
    attachments/[id]/       "Open" on an attached file: a redirect to a one-minute signed address
    design/                 /design, development only: every ui component in every state, light and dark
    (app)/
      layout.tsx            top bar (tabs, search, bell, avatar), phone tab bar, nav counts
      nav-tabs.tsx          active-tab tabs (desktop) and bottom tab bar (phones)
      opportunities/        list (country, language, "Can I join?" and sort filters in the URL; "for you" by
                            default for members), [id] detail, new
                            (with "Fill from link"); event-actions.tsx is the event's action bar (Find a team,
                            Create a team, Enter your team), also inline on featured events
      teams/                list with filters; [id] (page.tsx loads, team-view.tsx renders,
                            story.png 1080x1920 share image, og.png link preview); new
      people/               tabs: Discover (/people), Requests (/people/requests), Connections (/people/connections)
      u/[id]/               profile: view + in-place editing for the owner (?as=visitor previews)
      profile/              redirects to /u/<you>; holds skill-picker and completion score
      settings/             how your account works, one route per section (SideNav): account (sign-in email, linked accounts,
                            private username, delete account), preferences (language, time zone, theme), notifications,
                            privacy, security (two-factor). /settings is the list on phones and Account from sm up. Everything
                            other people can see is edited on the profile instead
      admin/                Overview, Reports, Feedback, Imports (approve / edit / reject imported events), People, Events
                            (events/[id] is the edit page, the opportunity form in edit mode), Log; verify/ is the
                            "Enter your 6-digit code" screen. Every page calls
                            requireAdmin() and renders inside AdminShell; reason-action.tsx is a logged action
                            with its reason field
      teams/[id]/room/      the team room, a tab on the team page for members only (anyone else gets not-found):
                            countdown, kickoff card, checklist, pinned links, check-ins; live.tsx refreshes it
      attachments.tsx       the paperclip list and a certified skill's popover; attach.tsx adds links and files
      report-link.tsx       the quiet "Report" link at the foot of profiles, teams and events
      feed/                 posts and ideas; on hold, not linked from the nav
      connect-button.tsx, team-list.tsx, global-search.tsx, notifications.tsx
      share-team.tsx        Share button and dialog: Web Share on phones, QR code / copy image on laptops
      entry-status.tsx      a team's status in an event: the owner's select, everyone else's label
  components/ui/            the design system's components (DESIGN.md), imported from @/components/ui
  lib/
    logo.ts                 the one-colour mark and wordmark paths, for ui/logo.tsx and the share images
    match.ts                matching score (the iOS DiscoverViewModel's, plus a shared-language adjustment)
    skills.ts               the fixed skill list and its groups
    roles.ts                the fixed team role list (wanted_roles, new teams' open roles) and role notes
    languages.ts            fixed lists of languages, hours a week and work modes; the work-style line
    invites.ts              "People who fill this role": who to suggest inviting for a team's open role
    shared-projects.ts      a team's shared project: columns, "Built with", when it can be recorded
    portfolio.ts            project/experience types, period formatting, safe link/image helpers
    ideas.ts                teams without an idea yet: the focus areas and idea limits
    room.ts                 the team room: checklist templates (translatable), due and frozen rules, which room opens
    teams.ts                team rows, open roles, entries: a team's current event (its soonest upcoming entry,
                            else the one that ended last) and recruitingRoles (none once that event is over)
    opportunities.ts, goals.ts
    opportunity-filters.ts  /opportunities filters, sorting, "for you" and the list of every country (counts for those with events)
    countries.ts            ISO country codes and names, and the country a typed-in city or address is in
    importers/              one module per source (Hack Club, Kaggle, K-Startup, Luma) returning one shape
                            (types.ts), dedupe.ts across sources, run.ts writes them; run by
                            scripts/import-opportunities.ts (npm run import:opportunities) twice a day from
                            .github/workflows/import-opportunities.yml. MLH and Devpost are out: their terms forbid it
    link-preview.ts         "Fill from link": an event page's schema.org Event and Open Graph tags as form values
    link-check.ts           the safe link check (no private addresses, limited redirects); fetchPage reads one page
    connections.ts          your accepted connections (one query per page) and which events they're going to
    story.ts, story-image.tsx  the team share images: wording (English, or Korean for mostly-Hangul teams) and
                            sizing (story.ts), drawing with next/og
    supabase/server.ts      createClient, requireUser, requireMember
    supabase/client.ts      the browser client, only for listening to realtime changes
    admin.ts                adminAccess() (admin / code / setup / none) and requireAdmin() for /admin and its actions
    reports.ts              report reasons per kind (the same lists as the check in admin.sql)
    feedback.ts             feedback types (the same list as the check in feedback.sql)
web/DESIGN.md               tokens, components, when to use which, how to add one
web/eslint-rules/           design-tokens.mjs: the lint rule that keeps pages on the tokens and components
web/supabase/               SQL migrations, run by hand in the Supabase SQL Editor
web/assets/fonts/           TTFs for the share images (Instrument Sans, Plex Mono, Noto Sans KR for Hangul and Cyrillic)
```

## Database
Migrations live in `web/supabase/` and are run by hand, in this order:
`schema` → `opportunities` → `contact` → `teams` → `profile` → `portfolio` →
`connections-list` → `auth` → `notifications` → `goals` → `experience-details` →
`people-requests` → `opportunity-details` → `awards` → `length-limits` → `public-read` → `people-discover` →
`notification-limits` → `participant-notes` → `display-name` →
`own-images` → `team-contact` → `google-photos` → `account-photos` → `delete-account` → `open-to-team` → `languages` → `team-invites` → `shared-projects` → `team-entries` → `opportunity-engine` → `team-edit` → `admin` → `daily-caps` → `moderation` → `leaving` → `rejoin-block` → `team-room` → `team-ideas` → `team-ideas-room` → `build-again` → `build-again-daily` → `share-photos` → `feedback` → `locale` → `attachments` → `onboarding` → `settings`. `seed_opportunities.sql` and
`fix_admin.sql` are one-off helpers. `seed.local.sql` is fake data for the local test database only; its dates are relative to today (`SEED_TODAY` pins today, as the screenshot tests do). New schema changes get a new file with a header
saying what it does and what it runs after; show the SQL, the user runs it.

Tables:
- `profiles` — name, headline, university, graduation_year, bio, skills[], interests[],
  looking_for[], goals[], open_to_collaborate (the "Open to a team" switch: a green ring on avatars),
  wanted_roles[] (from `lib/roles.ts`), languages[], hours_per_week, work_mode, city (`lib/languages.ts`),
  intent (find / build / browse, onboarding's "What brings you here?"), avatar_url, share_photo ("Allow my photo in share images", off by default),
  discoverable ("Show me in Discover and search", default on; public; /people, search, suggestions and matches filter on it, the
  profile link still works), tag_policy ('connections' or 'nobody'; `accepts_tags()`), notification_mutes (groups `notify()`
  skips: checkins, deadlines, teams, connections, confirmations), username (private, unique), timezone_manual (the browser's
  `set_my_timezone` stops overwriting a chosen zone); the last four are not selectable: read `my_settings()` (`settings.sql`), github, linkedin, website, telegram, email, locale (interface language, not selectable), hidden_at (set only by an admin; row level security
  shows a hidden profile, and everything of theirs, only to them and admins; their accepted memberships stay
  readable, so the slot shows as taken with nobody in it; `moderation.sql`)
- `experiences` — role, company, type, location, remote, start/end (1st of the month), description, skills[]
- `projects` — the profile's portfolio
- `connections` — sender_id, receiver_id, status (pending / accepted / declined)
- `opportunities` — title, type, organizer, location, online, url, deadline, starts_at, ends_at,
  status (live / hidden / removed), submitted_by, featured (only admins set it; first on /opportunities and the
  landing page). `check_new_opportunity()` limits 5 a day, rejects past dates and near-duplicate titles.
  Where and who (`opportunity-engine.sql`): country (ISO code, null when online only), city (old rows only have
  `location`), languages[] (`lib/languages.ts`), eligibility (anyone / students / country) and eligibility_note,
  inferred[] (fields an importer guessed). Imports: source and external_id (unique together), imported_at,
  needs_review (Luma, and anything without dates: only admins see it until approved), reviewed_at (set by an
  admin's approve, edit or reject in /admin, through `admin_review_import` and `admin_edit_event` in `admin.sql`; the
  importer then leaves the row alone). People can't add rows with any of these.
- `onboarding_steps` (`onboarding.sql`) — when each person first reached and finished each onboarding step (1-3,
  4 is "You're in"); written only by `onboarding_step()`, read only as counts in `admin_overview()`
- `link_fetches` — one row per "Fill from link" page read, 20 an hour per member; no one reads it
- `opportunity_participants` — people looking for a team for an opportunity
- `reports` — target_type (person / team / event), target_id, reporter_id, reason (lists in `lib/reports.ts`), note,
  status (open / dismissed / actioned). One per person per target; not yourself or your own team; 20 a day. 3 open
  reports from accounts older than 7 days hide a live event, never a featured one. Reporters read their own; only
  the admin functions change them, and `admin_restore` dismisses the open ones (`admin.sql`, `moderation.sql`).
  They outlive a deleted account: reporter_id goes null, and a deleted person's id is replaced (`leaving.sql`)
- `feedback` — the "Feedback" button (`feedback.sql`): type, message, page_url, browser, browser_id (a random cookie),
  user_id, done_at. Anyone inserts, signed out too, 10 a day per person or browser; only admins read; `admin_feedback_done`
  marks one done
- `admins` — who is an admin; added and removed only in the SQL Editor (`fix_admin.sql`), never from the app
- `admin_actions` — the audit log: admin_id, action, target_type, target_id, reason, details (before / after),
  created_at. Append-only for everyone, the service role included; written only by the `admin_*` functions, and
  changed only to replace a deleted account's id (`leaving.sql`)
- `suspensions` — user_id, reason. A suspended member reads but can't write (except deleting their own files, or
  their account): a restrictive policy on every table and on Storage uploads. A new table needs the same three policies (the loop in `admin.sql`)
- `blocked_identities` — a keyed hash of the Google, GitHub or Kakao account id of an account deleted while
  suspended, and expires_at (1 year); nothing else. A new account with that sign-in starts suspended, and
  `admin_unsuspend` forgets it (`rejoin-block.sql`). No one reads it through the API
- `visits` — per day, how often a team link was opened from a story image (`?ref=story`) or a shared link
  (`?ref=link`); counts only, written by `count_visit()`, which needs the secret in `app_secrets` (the app sends
  `VISIT_SECRET`, server only; unset counts nothing), read only in `admin_overview()`
- `teams` — owner, title, description, roles[] (new teams pick from `lib/roles.ts`; old
  ones keep typed-in roles), role_notes (jsonb, role → short note), languages[], work_mode. The owner edits all of
  those and title and description (`team-edit.sql`); filled roles stay, and removing a role declines its pending
  applications and invites with a notification. `opportunity_id` is old and unused by the app: events are in `team_entries`; drop it
  once the version using `team_entries` is deployed (`team-entries.sql` header). hidden_at: set only by an admin;
  row level security shows a hidden team only to its owner, members and admins; it can't invite or be deleted
  `idea_status` ('set', or 'open': the title is the team's name until they pick an idea) and `focus_areas` (from
  `lib/ideas.ts`). Only picking an idea changes idea_status (`team-ideas.sql`).
  `show_photos` (owner only, off by default): the share images draw initials unless this is on and the member's
  `share_photo` is too (`share-photos.sql`).
- `team_ideas` (author_id, title, pitch, picked_at) and `team_idea_votes` (one per idea per person) — read and
  written by room members while the idea is open (`in_team_room`). The owner picks by setting picked_at: a trigger
  copies title and pitch to the team's title and description, sets idea_status 'set', notifies accepted members and
  logs it in the room
- `team_entries` — id, team_id, opportunity_id (one per pair), deadline, status (going / registered / submitted /
  placed), created_at. A null opportunity_id is the team's own project (one per team, with its own deadline, empty
  only for the one an idea-open team with no event gets when posted; `team-ideas-room.sql`; no check-in reminders until it's set), read
  only by the team. Anyone reads the others; only the team's owner enters (live events that haven't ended), changes the status or
  withdraws. Entering notifies accepted members (`team-entries.sql`). 10 a day per owner (`moderation.sql`)
- `team_applications` — one per person per team, for one role. direction 'application': the person applied and
  the owner accepts or declines; direction 'invite': the owner invited someone open to a team or a connection
  (10 a day), the invited person accepts or declines, and the owner can withdraw it while pending
  (`team-invites.sql`). Either way an accepted row is a member. Anything counting applicants must filter
  direction = 'application'
- The team room (`team-room.sql`), one per entry, for its members only. `is_entry_member(entry, person)` guards
  every room policy and answers the API only about yourself or people in a room you're in.
  - `entry_members` — entry_id, user_id, role, joined_at, left_at. Triggers keep it equal to the owner and accepted
    members while the entry is going or registered; frozen once submitted, placed or over (a frozen member who leaves
    the team keeps that room, but not the team's links)
  - `room_tasks` — title, done, assignee, position, source, template_key, removed. Never deleted. Templates live in
    `lib/room.ts` and get a row once someone ticks, assigns or removes one
  - `team_links` — per team; http(s) only. `room_kickoffs` — decider_id, chat_url, next_meeting_at
  - `checkins` — one per person per entry per day (their own date, `my_today()`): done, next, stuck
  - `room_activity` — append-only, written only by triggers; ids and titles, never names
  - Realtime: room_tasks, checkins, room_activity. Supabase sends DELETE events (cascades only) to any subscriber,
    with the random primary key alone, so these tables need uuid keys and no app-level deletes
  - `profiles.timezone` — saved from the browser (`set_my_timezone`); deliberately not selectable by anyone
  - After the event (`build-again.sql`): `build_again` — "Would you build with them again?", per rater, teammate and
    frozen entry. Only the rater reads or writes their answers, admins included; never show one, or a "no".
    `build_again_count(person)` is the public count of distinct yeses from a copy
    refreshed once a day (`build_again_daily`, closed to the API; `build-again-daily.sql`), without the viewer's own,
    null below 2. `entry_all_yes(entry)` picks the
    room's suggestion (next events, else Find teams). A submitted or placed entry opens the shared project too.
    `send_after_event_prompts` prompts each member once per frozen entry (`entry_members.prompted_at`)
  - pg_cron, every 15 minutes: `send_deadline_reminders`, `send_checkin_reminders` (from 20:00 local). Local
    databases keep the jobs switched off (`scripts/db-local.sh`)
- `awards` — placement, prize_name, event_name (always set; the opportunity's title when linked),
  optional opportunity_id / project_id (own project) / team_id (a team you were on, set by the server
  when it entered the same opportunity), awarded_on (1st of the month), proof_url, description
- `award_teammates` — award_id, user_id, status (pending / confirmed / declined). Only the owner tags;
  only the tagged person answers; declined rows stay so they can't be tagged again. Only confirmed rows
  are public. Changing an award's placement, prize, event or date sets confirmed teammates back to
  pending and notifies them (trigger in `awards.sql`).
- `team_projects` — what a team built (one per team): title, pitch, image_url, url, repo_url, result. The owner
  records it once one of the team's events has ended or an entry is submitted or placed (or any time without an event) and edits it.
- `team_project_members` — project_id, user_id, status (pending / confirmed / declined), hidden. Written only by
  triggers (`shared-projects.sql`): the owner is confirmed, every accepted member is asked; changing the title or
  result sets confirmed members back to pending. Members answer and hide it from their own profile. Confirmed rows
  are public; confirmed, not hidden ones show in the member's Projects with "Built with".
- `attachments` (`attachments.sql`) — links and files on a skill (target_id is its name), project, experience, award
  or team entry (shown on the team page and in its room): owner_id, kind, title, issuer, year, url or storage_path,
  visibility (public / team = shares a team with the owner / private). An entry's are always `team`: its owner and
  accepted members; the uploader or the team's owner removes them. Links are inserted directly (http/https); files
  only through `attach_file()` with the `uploads` secret (`UPLOAD_SECRET`, server only), after the server checks
  the bytes. Flow: signed upload URL, browser uploads to the private `attachments` bucket, server checks and records
  (Vercel refuses request bodies over 4.5 MB). 5 MB a file, 50 MB a person. Files open at `/attachments/[id]`, signed
  for a minute. Triggers delete rows with their item or skill and list the files in `attachment_trash`; the app
  removes them (`removeTrashedFiles`), since SQL can't. A new item type needs a delete trigger.
- `notifications` — written only by triggers; the app just reads and marks them read
- `ideas`, `posts` — used by the on-hold feed

RPCs: `contact_for(profile_id)` and `connections_of(profile_id)`.

Privacy details that are easy to break:
- `telegram` and `email` are not selectable on `profiles`; the column-level grants in
  `contact.sql` exclude them. A new `profiles` column needs its own
  `grant select (column) on profiles to authenticated`.
- Contact details are read only through `contact_for`, which returns a row for yourself,
  an accepted connection, or someone on the same team (owner or accepted member; `team-contact.sql`),
  and nothing otherwise.
- The `connections` table is private to the two people in each row; profile pages use
  `connections_of` for someone's accepted connections. Receivers accept or decline (update);
  senders can withdraw while pending (delete, `people-requests.sql`).

## Auth
- Signed-out visitors browse read-only with no account: they use the `anon` role, which the
  read policies include (`public-read.sql`) and no write policy does, except sending feedback (`feedback.sql`). `requireUser()` returns
  them with `isGuest: true` and a `userId` that matches no row; server actions use
  `requireMember()`. Old anonymous guest sessions are treated the same, and the restrictive
  "Guests can't ..." policies still block them. Nothing creates anonymous users any more.
- Members sign in on `/login` with Google, GitHub, Kakao or an emailed link. `AUTH_PROVIDERS`
  (e.g. `google,github,email`) lists the methods that get a button; unset means Google only.
  Every "Sign in ..." button links to `/login?next=<this page>`. Failures land on `/login?error=1`.
  A member's Google or GitHub account photo is copied into `profiles.avatar_url` while they have no uploaded
  photo (`account-photos.sql`); `photoUrl` in `lib/portfolio.ts` shows only uploaded photos and those two hosts.
  `/auth/callback` sets the `last_sign_in_method` cookie (the method name only, 1 year, kept on sign-out,
  which lands on `/login`);
  the sign-in buttons put that method first with a "Last used" label.
  After the first sign-in with any method, `/onboarding` asks for the goal, name / photo / university / year, and a
  role with its skills (only name, university and one skill are required), then `/onboarding/done` shows the card and
  three matches. Everything else is asked by the completion box on your own profile (`profile/completion.tsx`).
- Members delete their own account from /settings: `deleteAccount` removes their files from Storage, then
  calls `delete_my_account()` (`delete-account.sql`), which hands owned teams to the member accepted earliest
  and deletes the auth user; the rest cascades. The last admin can't. Hidden and suspended people can. Reports and the admin
  log stay, with the account's id replaced by a random one (`leaving.sql`). A new table that references a user must
  cascade or be handled there (`tests/db/delete-account.test.ts` checks every foreign key).
- Never trust client-sent user IDs; read the user from the server session
  (`requireUser` / `requireMember`).
- Pages that call `requireUser` export `instant = false` (see the comment in `server.ts`).
- Admins: `is_admin()` is true only for someone in `admins` whose session is verified with their second factor
  (JWT `aal` = `aal2`). An admin signed in with Google alone has no admin powers until they enter the 6-digit
  code on `/admin/verify`; with no authenticator yet they set one up in /settings. Every layer checks on its
  own: the proxy (404), `requireAdmin()` in every /admin page and admin action, and the database. Admins change
  things only through the `admin_*` functions in `admin.sql` (no direct update policy), each writing exactly one
  `admin_actions` row; hide, suspend and dismiss need a reason. Tests make codes with `tests/totp.ts` from the
  seeded admin's authenticator (`signInAsAdmin` in `tests/db/helpers.ts` and `tests/e2e/auth.ts`).

## Design
The UI follows **Direction A ("Document")** from the Claude Design project "Schub
Directions" (`Schub A - Document.dc.html`): the calm, CV-like direction. No cards;
structure comes from full-width rules and a fixed label column (profile, team page, settings). One indigo accent,
neutral everything else. The landing page's language carries into the app through `ui/`: big titles under mono
eyebrows (`PageHeader big`), stacked sections on list pages, `Panel` for one thing at a time, a rise on open, and
the team room always dark (`Stage`).
- **Use only `src/components/ui` and tokens. New patterns go into `ui/` first. Visual changes need
  `test:visual:update` and my approval.** `web/DESIGN.md` lists the tokens and components and when to use
  which; `npx eslint src` fails on bracket values, palette colors, spacing off the scale and `style=`.
- Tokens in `globals.css`: colors (`background`, `foreground`, `ink2`, `muted`, `border` (light rule), `line2`
  (section rule), `chip`, `accent`, `accent-soft`, `on-accent`, `open`, `danger`), each a light-dark() pair;
  8 type sizes plus `display`; spacing 2-32px plus 48/64/80; 3 radii; named widths and grid layouts.
- Fonts: Instrument Sans (`font-sans`) and IBM Plex Mono (`font-mono`, for skill chips
  and small labels).
- Profile-only pieces: `u/[id]/profile-parts.tsx` (SideBlock, KeyValue, SkillRows, ExperienceEntry). Owner editing: `u/[id]/edit-dialog.tsx` (modal from sm up, bottom sheet on
  phones) and `u/[id]/section-edits.tsx` (one form per section, grouped with a label column).
- Redesign status: `/u/[id]`, `/teams` (list, `[id]`, `new`), `/people` (three tabs) and
  `/opportunities` (list, `[id]`, `new`), `/onboarding` and `/admin` are done. Only the on-hold `/feed`
  still has the old layout (with the new tokens and fonts).

## Token budget
- Run only tests related to your change. CI runs the full suite.
- No screenshots, audits or reviewer subagents unless I ask, or the change touches database, auth or permissions.
- Pixel-only screenshot changes: update and mention in one line.
- Reports: 5 lines max.

## Coding rules

### 1. Think before coding
- State assumptions before implementing
- If multiple approaches exist, name them and pick one
- If unclear, ask rather than guess

### 2. Simplicity first
- Minimum code that solves the problem
- No speculative features
- No abstractions for single-use code

### 3. Surgical changes
- Touch only what the task requires
- Match existing code style
- Don't refactor adjacent code that isn't broken

### 4. Goal-driven execution
- Define what "done" looks like before writing code
- For multi-step tasks, state the plan first

### 5. TypeScript
- No `any` types
- Prefer server components; use `"use client"` only when necessary
- All DB writes through server actions in `actions.ts`

### 6. UI rules
- No emoji in the UI
- Light and dark mode on every component
- Mobile-first layouts
- Tailwind only — no inline styles

### 7. Settled decisions
Don't reopen these without asking:
- **Contact visibility:** Telegram and email show only to yourself, accepted connections and teammates, through
  `contact_for`; they're never selectable on `profiles`.
- **Award confirmation:** tagged teammates confirm or decline; only confirmed tags are public, and changing an
  award's placement, prize, event or date asks them again.
- **Opt-in ring:** the green ring means the person switched on "Open to a team"; nobody gets it by default.
- **No guest accounts:** signed-out visitors browse read-only as `anon`; nothing creates anonymous users.
- **No emoji** in the UI.
- **One accent color** (indigo); everything else is neutral.

### 8. Matching
`lib/match.ts` scores complementary skills highest, then shared interests, then shared
skills; when both people list languages, a shared one adds a bonus and none in common takes a lot off.
Keep matching logic there.
