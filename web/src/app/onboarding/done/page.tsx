import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/supabase/server";
import { isIntent } from "@/lib/onboarding";
import { knownRoles } from "@/lib/roles";
import { knownSkills } from "@/lib/skills";
import { nextLabel } from "@/lib/opportunities";
import { label } from "@/i18n/t";
import { Avatar, ButtonLink, MonoLabel, Row, SectionTitle, ToastProvider } from "@/components/ui";
import { ConnectButton } from "../../(app)/connect-button";
import { FindTeamButton } from "../../(app)/opportunities/[id]/looking-panel";
import { ApplyButton } from "../../(app)/teams/[id]/apply-button";
import { ProfileCard } from "../profile-card";
import { OnboardingShell } from "../shell";
import { eventMatches, personMatches, teamMatches } from "./matches";
import { TrackPayoff } from "./track";

export const instant = false;

// "You're in": the card you just built, and three real things for what you came for, one button each
export default async function OnboardingDonePage() {
  const t = await getTranslations("onboarding");
  const root = await getTranslations();
  const locale = await getLocale();
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) redirect("/opportunities");
  const { data: p } = await supabase.from("profiles")
    .select("name, avatar_url, university, graduation_year, skills, wanted_roles, intent, languages, interests, open_to_collaborate")
    .eq("id", userId).single();
  if (!p?.university || p.skills.length === 0) redirect("/onboarding");
  const intent = isIntent(p.intent) ? p.intent : "";
  const role = knownRoles(p.wanted_roles)[0] ?? "";
  const teams = intent === "find" ? await teamMatches(supabase, userId, role) : [];
  const people = intent === "build" ? await personMatches(supabase, userId, p, root) : [];
  // What you came for, else upcoming events
  const events = teams.length === 0 && people.length === 0 ? await eventMatches(supabase) : [];
  const heading = teams.length > 0 ? "teamsHeading" : people.length > 0 ? "peopleHeading" : events.length > 0 ? "eventsHeading" : null;

  return (
    <OnboardingShell>
      <ToastProvider>
        <TrackPayoff>
          <div className="mx-auto flex max-w-column flex-col gap-8">
            <h1 className="animate-enter text-title font-semibold">{t("inTitle")}</h1>
            <ProfileCard building profile={{ name: p.name, photo: p.avatar_url, university: p.university, year: p.graduation_year ? String(p.graduation_year) : "", role, intent, skills: knownSkills(p.skills) }} />
            {heading && (
              <section className="animate-enter enter-delay-2">
                <SectionTitle title={t(heading)} />
                {teams.map(({ team, role: seat }) => (
                  <Row key={team.id} stack center actions={<ApplyButton teamId={team.id} teamTitle={team.title} role={seat} />}>
                    <Link href={`/teams/${team.id}`} className="text-lg font-semibold hover:text-accent">{team.title}</Link>
                    <MonoLabel as="p" tone="accent">{t("openSeat", { role: label(root, "roles", seat) })}</MonoLabel>
                    {team.opportunity && <p className="text-meta text-muted">{team.opportunity.title}</p>}
                  </Row>
                ))}
                {people.map((person) => (
                  <Row key={person.id} center media={<Avatar url={person.avatar_url} name={person.name} size="xl" />} actions={<ConnectButton profileId={person.id} isGuest={false} size="sm" />}>
                    <Link href={`/u/${person.id}`} className="text-lg font-semibold hover:text-accent">{person.name}</Link>
                    <p className="text-meta text-ink2">{person.headline || person.university}</p>
                    {person.reason && <p className="text-meta font-medium text-accent">{person.reason}</p>}
                  </Row>
                ))}
                {events.map((o) => (
                  <Row key={o.id} stack center actions={<FindTeamButton opportunityId={o.id} onPage={false} />}>
                    <MonoLabel as="p" tone="muted">{label(root, "opportunityTypes", o.type)}</MonoLabel>
                    <Link href={`/opportunities/${o.id}`} className="text-lg font-semibold hover:text-accent">{o.title}</Link>
                    <p className="text-meta text-ink2">{nextLabel(o.next, root, locale)}</p>
                  </Row>
                ))}
              </section>
            )}
            <div className="flex items-center gap-4">
              <Link href="/onboarding" className="text-base text-ink2 hover:text-foreground">{t("back")}</Link>
              <ButtonLink href="/people" variant="secondary" size="touch" className="ml-auto">{heading ? t("skip") : t("continue")}</ButtonLink>
            </div>
          </div>
        </TrackPayoff>
      </ToastProvider>
    </OnboardingShell>
  );
}
