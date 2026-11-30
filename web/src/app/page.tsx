import { Users } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { daysLabel, daysUntil, nextDate, nextLabel, today } from "@/lib/opportunities";
import type { T } from "@/i18n/t";
import { recruitingRoles, teamSummaries, teamSummaryColumns } from "@/lib/teams";
import { awardedIds } from "@/lib/awards";
import { OpportunityHeader, OpportunityRow, type OpportunityRowData } from "./(app)/opportunities/opportunity-row";
import { TeamList } from "./(app)/team-list";
import { EventActions } from "./(app)/opportunities/event-actions";
import { LandingBuild, LandingFind, LandingFounder, LandingPrinciples, LandingProve, LandingYourTurn } from "./landing-story";
import { LandingHero } from "./landing-hero";
import { PublicHeader } from "./public-header";
import { LanguageSwitch } from "./language-switch";
import { SignInOptions } from "./sign-in-options";
import { EmptyState, buttonClass } from "@/components/ui";
import { getLocale, getTranslations } from "next-intl/server";
import { useLocale, useTranslations } from "next-intl";

// Signed-out visitors get the landing page; members go straight to opportunities
export const instant = false;

// Short answers that hold for everyone: contact details follow contact_for (team-contact.sql), awards follow awards.sql
const faq = ["Free", "Who", "Contact", "Awards"] as const;

const signInTo = (path: string) => `/login?next=${encodeURIComponent(path)}`;

export default async function Home(props: PageProps<"/">) {
  const t = await getTranslations();
  const locale = await getLocale();
  const [{ supabase, userId, isGuest }, params] = await Promise.all([requireUser(), props.searchParams]);
  if (!isGuest) redirect("/opportunities");
  const day = today();

  const [opportunities, teams, awarded, profiles] = await Promise.all([
    supabase
      .from("opportunities")
      .select("*, opportunity_participants(count)")
      .eq("status", "live")
      .or(`deadline.gte.${day},starts_at.gte.${day},and(deadline.is.null,starts_at.is.null)`),
    supabase.from("teams").select(teamSummaryColumns).is("hidden_at", null).order("created_at", { ascending: false }).limit(50),
    awardedIds(supabase),
    supabase.from("profiles").select("university").neq("university", "").limit(1000),
  ]);
  // Featured ones, then the soonest by their next date, like /opportunities; ones without a date last. 3 in all.
  const soonest = ((opportunities.data ?? []) as OpportunityRowData[])
    .map((o) => ({ o, date: nextDate(o, day).date ?? "9999" }))
    .sort((a, b) => Number(b.o.featured) - Number(a.o.featured) || a.date.localeCompare(b.date))
    .slice(0, 3)
    .map(({ o }) => o);
  const allTeams = teamSummaries(teams.data, day);
  // The 3 newest teams that still have an open role
  const open = allTeams.filter((t) => recruitingRoles(t, day).length > 0).slice(0, 3);
  // With fewer than 2 teams, opportunities lead and the soonest one asks for a team
  const teamsFirst = open.length >= 2;
  const ask = teamsFirst ? null : (soonest[0] ?? null);
  const universities = byPopularity((profiles.data ?? []).map((p) => p.university as string));

  const opportunityBlock = soonest.length > 0 && (
    <Block title={soonest.some((o) => o.featured) ? t("landing.featuredSoonest") : t("landing.soonest")} href="/opportunities" more={t("landing.allOpportunities")}>
      <OpportunityHeader />
      {soonest.map((o) => (
        <OpportunityRow
          key={o.id}
          o={o}
          day={day}
          // Featured events get their buttons, each going to sign-in first
          actions={o.featured && (
            <EventActions event={{ id: o.id, title: o.title, url: o.url }} userId={userId} isGuest looking={null} entered={null} enterable={[]} ended={false} compact />
          )}
        />
      ))}
    </Block>
  );
  const teamBlock = open.length > 0 && (
    <Block title={t("landing.openTeams")} href="/teams" more={t("landing.allTeams")}>
      <TeamList teams={open} userId={userId} awarded={awarded} empty="" />
    </Block>
  );
  const askBlock = ask && <AskForTeam o={ask} day={day} first={!allTeams.some((t) => t.team_entries.some((e) => e.opportunity?.id === ask.id))} />;

  return (
    <>
      <PublicHeader>
        <Link href="/login" className="text-sm font-semibold hover:text-accent">{t("common.signIn")}</Link>
      </PublicHeader>
      {/* After deleting an account (deleteAccount in actions.ts) */}
      {params.deleted !== undefined && (
        <p role="status" className="border-b border-border bg-chip px-4 py-3 text-center text-base font-medium">{t("landing.deleted")}</p>
      )}
      <main>
        <LandingHero signIn={<SignInOptions row />} />
        {/* The story is told in the dark, whatever the visitor's theme */}
        <div className="scheme-only-dark bg-background text-foreground">
          <LandingFind />
          <LandingBuild />
          <LandingProve />
        </div>
        <LandingYourTurn signIn={<SignInOptions row />} />
        <LandingPrinciples />
        <LandingFounder />
        {/* The same column as the story's */}
        <div className="px-4 sm:px-6">
          <div className="mx-auto max-w-page">
            {(soonest.length > 0 || open.length > 0) && (
              <Part title={<><LiveDot />{t("landing.live")}</>} label={t("landing.live")}>
                <div className="flex flex-col gap-12">
                  {teamsFirst ? <>{teamBlock}{opportunityBlock}</> : <>{opportunityBlock}{askBlock}{teamBlock}</>}
                </div>
              </Part>
            )}

            {universities.length >= 2 && (
              <Part title={t("landing.students")}>
                <p className="max-w-statement text-lg leading-snug text-pretty sm:text-xl">{t("landing.universities", { names: namesLine(universities, t, locale) })}</p>
              </Part>
            )}

            <Part title={t("landing.questions")}>
              <dl className="grid gap-x-16 md:grid-cols-2">
                {faq.map((key) => (
                  <div key={key} className="border-t border-border py-4">
                    <dt className="text-base font-semibold">{t(`landing.faq${key}Q`)}</dt>
                    <dd className="mt-1 text-base leading-normal text-ink2">{t(`landing.faq${key}A`)}</dd>
                  </div>
                ))}
              </dl>
            </Part>
          </div>
        </div>
      </main>
      <footer className="border-t border-border px-4 sm:px-6">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 py-6">
        <nav aria-label={t("nav.browse")} className="flex gap-6 text-sm text-ink2">
          <Link href="/opportunities" className="hover:text-foreground">{t("nav.Opportunities")}</Link>
          <Link href="/teams" className="hover:text-foreground">{t("nav.Teams")}</Link>
          <Link href="/people" className="hover:text-foreground">{t("nav.People")}</Link>
        </nav>
          <LanguageSwitch />
        </div>
      </footer>
    </>
  );
}

// Each university once (ignoring case), the ones most profiles list first
function byPopularity(names: string[]) {
  const counts = new Map<string, { name: string; n: number }>();
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const c = counts.get(name.toLowerCase()) ?? { name, n: 0 };
    c.n += 1;
    counts.set(name.toLowerCase(), c);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((c) => c.name);
}

// "A, B and C", or the first five "and 3 more"
function namesLine(names: string[], t: T, locale: string) {
  const shown = names.slice(0, 5);
  const parts = names.length > shown.length ? [...shown, t("landing.more", { n: names.length - shown.length })] : shown;
  // British English joins without the comma before "and", as this page always has
  return new Intl.ListFormat(locale === "en" ? "en-GB" : locale).format(parts);
}

// A landing section: the title as on the profile, generous space around it, tight inside
function Part({ title, label, children }: { title: ReactNode; label?: string; children: ReactNode }) {
  return (
    <section aria-label={label ?? (typeof title === "string" ? title : undefined)} className="flex flex-col gap-6 border-t border-line2 py-12 sm:gap-8 sm:py-20">
      <h2 className="flex items-center gap-2 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// A small accent dot that pulses, for data that's current
function LiveDot() {
  return (
    <span aria-hidden className="relative flex h-2 w-2">
      <span className="absolute h-full w-full rounded-full bg-accent opacity-60 motion-safe:animate-ping" />
      <span className="relative h-2 w-2 rounded-full bg-accent" />
    </span>
  );
}

// "Be the first to post a team for X": with few teams, the soonest opportunity asks for one
function AskForTeam({ o, day, first }: { o: OpportunityRowData; day: string; first: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const next = nextDate(o, day);
  const when = next.date ? `${nextLabel(next, t, locale)} · ${daysLabel(daysUntil(next.date, day), t)}. ` : "";
  return (
    <EmptyState icon={Users} action={<Link href={signInTo(`/teams/new?opportunity=${o.id}`)} className={buttonClass()}>{t("nav.postTeam")}</Link>}>
      {t(first ? "landing.beFirst" : "landing.postFor", { title: o.title, when })}
    </EmptyState>
  );
}

// A titled list in "Live from Schub", with a link to the full page
function Block({ title, href, more, children }: { title: string; href: string; more: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-semibold tracking-snug sm:text-xl">{title}</h3>
        <Link href={href} className="text-sm font-semibold text-accent hover:underline">{more}</Link>
      </div>
      <div>{children}</div>
    </section>
  );
}
