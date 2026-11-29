# Schub (Beta)

A social network for student builders: find teammates for hackathons, competitions and projects.

**[schub-eight.vercel.app](https://schub-eight.vercel.app)**

## What you can do

- **Show your work:** a profile with projects, experience and awards your teammates confirm.
- **Fill a team:** post a team with open roles, apply to one, or invite people whose skills complement yours.
- **Browse events:** hackathons, competitions, grants and internships, and who's looking for a team for each.
- **Run the team:** a team room with a countdown, checklist, pinned links and daily check-ins.
- **Carry on afterwards:** record what you built and say who you'd build with again.

## Screenshots

<img src="web/tests/visual/__screenshots__/desktop-light/teams.png" alt="Teams with open roles, on desktop" width="100%">

<p>
  <img src="web/tests/visual/__screenshots__/desktop-light/profile-visitor.png" alt="A student's profile, on desktop" width="68%" align="top">
  <img src="web/tests/visual/__screenshots__/phone-light/opportunities.png" alt="Opportunities, on a phone" width="30%" align="top">
</p>

The people and events shown are made-up test data.

## Stack

Next.js, TypeScript, Tailwind CSS, Supabase, Vercel and Sentry.

## Run it locally

You need Node.js 24 and Docker (running). The web app is in `web/`.

```bash
cd web
npm install
npm run db:local    # starts a local Supabase with sample data
npm run dev:local   # http://localhost:3101, using that local database
```

`npm run dev` runs the app against your own Supabase project instead. Apply the migrations in `web/supabase/` to it (the order is in [CLAUDE.md](CLAUDE.md#database)), then set these in `web/.env.local`:

- Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Optional: `AUTH_PROVIDERS`, `VISIT_SECRET`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `KAGGLE_API_TOKEN`

## Tests

Run these in `web/`. All but the first need Docker and reset the local database.

| Command | What it runs |
|---|---|
| `npm test` | Unit tests (Vitest) |
| `npm run test:db` | Database permission tests |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run test:visual` | Screenshot comparisons |
| `npm run test:visual:update` | Accepts screenshot changes |

## Feedback

Use the **Feedback** button on [the site](https://schub-eight.vercel.app), or open a [GitHub issue](https://github.com/eld1kz/schub-2.0/issues).

The original SwiftUI iOS app is still in the repository root and isn't being developed.
