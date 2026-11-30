import { Medal, UserSearch } from "lucide-react";
import Link from "next/link";
import { matchScore, type MatchableProfile } from "@/lib/match";
import { knownSkills } from "@/lib/skills";
import { SOON_DAYS, dateRange, daysLabel, daysUntil, formatDay, isEligibility, placeLabel, type OpportunityType } from "@/lib/opportunities";
import { label } from "@/i18n/t";
import { countryName } from "@/lib/countries";
import { deleteOpportunity } from "@/app/actions";
import { teamMembers, type EnterableTeam, type MyEntry, type TeamSummary } from "@/lib/teams";
import { tallyGoing } from "@/lib/connections";
import type { Award } from "@/lib/awards";
import { formatMonth } from "@/lib/portfolio";
import { ConnectButton } from "../../connect-button";
import { TeamList } from "../../team-list";
import { PersonRow } from "../../people/person-row";
import { Placement, TrustLabels, awardPeople } from "../../u/[id]/awards";
import { EventActions } from "../event-actions";
import { Avatar, ButtonAnchor, Chip, ChipList, EmptyState, MonoLabel, PageHeader, Section, ToastProvider, SubmitButton, ButtonLink } from "@/components/ui";
import { PersonLink } from "../../person-link";
import { ReportLink } from "../../report-link";
import { useLocale, useTranslations } from "next-intl";

export type Opportunity = {
  id: string;
  title: string;
  type: OpportunityType;
  organizer: string;
  location: string;
  online: boolean;
  url: string;
  starts_at: string | null;
  deadline: string | null;
  ends_at: string | null;
  description: string;
  status: string;
  submitted_by: string | null;
  // Shown first on /opportunities and the landing page; only admins change it (supabase/team-entries.sql)
  featured: boolean;
  // supabase/opportunity-engine.sql
  city: string;
  country: string | null;
  languages: string[];
  eligibility: string;
  eligibility_note: string;
  needs_review: boolean;
};

export type Participant = {
  user_id: string;
  note: string;
  person: { name: string; headline: string; avatar_url: string } & MatchableProfile;
};

type Props = {
  o: Opportunity;
  participants: Participant[];
  me: MatchableProfile;
  statusWith: Record<string, string>;
  // Your accepted connections; empty when signed out
  connections: Set<string>;
  myReport: string | null;
  canDelete: boolean;
  // Teams entered in it, without the ones still only "going" once it's over
  teams: TeamSummary[];
  // Your team in it, and your teams that could still enter
  myEntry: MyEntry | null;
  enterable: EnterableTeam[];
  // The event is over (lib/opportunities.ts hasEnded)
  over: boolean;
  // Awards linked to this event, best first; null until the event is over
  placed: Award[] | null;
  // People with any award, for the marker next to their name
  awarded: Set<string>;
  userId: string;
  isGuest: boolean;
  today: string;
};

// One placing team: the placement in the label column, then the people, prize, project and month
function PlacedAward({ award: a }: { award: Award }) {
  const t = useTranslations();
  const locale = useLocale();
  const details = [a.prize_name, formatMonth(a.awarded_on, locale)].filter(Boolean).join(" · ");
  return (
    <article className="flex flex-col gap-2 border-b border-border py-4 first:pt-0 sm:grid sm:grid-cols-label sm:gap-6">
      <Placement placement={a.placement} className="sm:pt-1" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {awardPeople(a).map((p) => (
            <li key={p.id}>
              <PersonLink id={p.id} className="flex items-center gap-2 text-base font-medium hover:text-accent">
                <Avatar url={p.avatar_url} name={p.name} size="xs" />
                {p.name || t("common.unnamed")}
              </PersonLink>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink2">
          {details}
          {a.project && (
            <>
              {" · "}
              <Link href={`/u/${a.user_id}#project-${a.project.id}`} className="font-medium text-accent hover:underline">{a.project.title}</Link>
            </>
          )}
        </p>
        <TrustLabels award={a} />
      </div>
    </article>
  );
}

// People come here to find teammates, so that comes first; the official page has the details
export function OpportunityView({ o, participants, me, statusWith, connections, myReport, canDelete, teams, myEntry, enterable, over, placed, awarded, userId, isGuest, today }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const mine = participants.find((p) => p.user_id === userId);
  const others = participants
    .filter((p) => p.user_id !== userId)
    .map((p) => ({ ...p, score: matchScore(p.person, me).score }))
    // Your connections first, then the best match
    .sort((a, b) => Number(connections.has(b.user_id)) - Number(connections.has(a.user_id)) || b.score - a.score);
  // Your connections looking for a team here or on a team for it
  const going = tallyGoing(
    participants.map((p) => ({ opportunity_id: o.id, user_id: p.user_id })),
    teams.flatMap((t) => teamMembers(t).map((m) => ({ opportunity_id: o.id, user_id: m.id }))),
    connections,
  ).get(o.id);
  const place = placeLabel(o, t, locale);
  const dates = dateRange(o.starts_at, o.ends_at, t, locale);
  const deadlineDays = o.deadline && o.deadline >= today ? daysUntil(o.deadline, today) : null;
  const canReport = o.submitted_by !== userId && !isGuest;

  return (
    <ToastProvider>
      <PageHeader
        title={o.title}
        big
        stack
        className="pb-8 sm:pb-12"
        eyebrow={
          <MonoLabel as="p" tone="muted">
            {t(`lists.opportunityTypes.${o.type}`)}
            {o.featured && <span className="text-accent"> · {t("opportunities.featured")}</span>}
          </MonoLabel>
        }
        action={<ButtonAnchor href={o.url} variant="secondary">{t("opportunities.officialPage")}</ButtonAnchor>}
      >
        {o.organizer && <p className="text-lg text-ink2">{o.organizer}</p>}
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-base">
          {place && <span>{place}</span>}
          {o.languages.length > 0 && <span>{o.languages.map((l) => label(t, "languages", l)).join(", ")}</span>}
          {dates && <span className="tabular-nums">{dates}</span>}
          {o.deadline && (
            <span className="tabular-nums">
              {t("opportunities.applyBy", { date: formatDay(o.deadline, locale) })}
              {deadlineDays === null ? (
                <span className="text-muted"> {t("opportunities.closed")}</span>
              ) : (
                <span className={deadlineDays <= SOON_DAYS ? "font-semibold text-accent" : "text-muted"}> · {daysLabel(deadlineDays, t)}</span>
              )}
            </span>
          )}
        </p>
        {going && (
          <a href={going.onTeam ? "#teams" : "#looking"} className="mt-1 w-fit text-base font-medium text-accent hover:underline">
            {t("opportunities.going", { n: going.people.size })}
          </a>
        )}
        {isEligibility(o.eligibility) && o.eligibility !== "anyone" && (
          <p className="text-sm text-ink2">
            {t("opportunities.whoCanJoinLine", { who: o.eligibility === "country" ? t("opportunities.onlyIn", { country: countryName(o.country, locale) }) : t(`lists.eligibility.${o.eligibility}`) })}
            {o.eligibility_note && <span className="text-muted"> · {o.eligibility_note}</span>}
          </p>
        )}
        {o.status !== "live" && <p className="font-mono text-xs text-muted uppercase">{label(t, "eventStatus", o.status)}</p>}
        {o.status === "live" && o.needs_review && <p className="font-mono text-xs text-muted uppercase">{t("opportunities.importedPending")}</p>}
      </PageHeader>

      {/* The main actions: find a team, create one, or enter yours */}
      <EventActions
        event={{ id: o.id, title: o.title, url: o.url }}
        userId={userId}
        isGuest={isGuest}
        looking={mine ? { note: mine.note } : null}
        entered={myEntry}
        enterable={enterable}
        ended={over}
      />

      {placed && (
        <Section stacked title={t("opportunities.placed")} count={placed.length}>
          {placed.length === 0 ? (
            <EmptyState icon={Medal} action={!isGuest && <ButtonLink href={`/u/${userId}#awards`} variant="secondary" size="sm">{t("opportunities.addAward")}</ButtonLink>}>
              {t("opportunities.noResultsYet")}
            </EmptyState>
          ) : (
            <div className="flex flex-col">
              {placed.map((a) => <PlacedAward key={a.id} award={a} />)}
            </div>
          )}
        </Section>
      )}

      <Section stacked id="teams" title={over ? t("opportunities.teams") : t("opportunities.teamsRecruiting")} count={teams.length}>
        <TeamList
          teams={teams}
          userId={userId}
          awarded={awarded}
          connections={connections}
          event={o.id}
          emptyAction={!over && <ButtonLink href={isGuest ? `/login?next=${encodeURIComponent(`/teams/new?opportunity=${o.id}`)}` : `/teams/new?opportunity=${o.id}`} variant="secondary" size="sm">{t("opportunities.postTeam")}</ButtonLink>}
          empty={over ? t("opportunities.noTeamsOver") : t("opportunities.noTeams")}
        />
      </Section>

      <Section stacked id="looking" title={t("opportunities.lookingForTeam")} count={others.length}>
        {others.length === 0 ? (
          <EmptyState icon={UserSearch} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("opportunities.browsePeople")}</ButtonLink>}>
            {mine ? t("opportunities.nobodyElse") : t("opportunities.nobody")}
          </EmptyState>
        ) : (
          <div className="flex flex-col">
            {others.map((p) => (
              <PersonRow
                key={p.user_id}
                id={p.user_id}
                name={p.person.name}
                headline={p.person.headline}
                avatarUrl={p.person.avatar_url}
                awarded={awarded.has(p.user_id)}
                open={p.person.open_to_collaborate}
                actions={
                  <>
                    <span className="text-meta text-muted tabular-nums">{t("opportunities.match", { score: p.score })}</span>
                    <ConnectButton profileId={p.user_id} status={statusWith[p.user_id]} isGuest={isGuest} size="sm" />
                  </>
                }
              >
                {connections.has(p.user_id) && <p className="text-meta font-medium text-accent">{t("opportunities.yourConnection")}</p>}
                {p.note && <p className="mt-1 max-w-form text-base leading-normal">&ldquo;{p.note}&rdquo;</p>}
                {knownSkills(p.person.skills).length > 0 && (
                  <ChipList className="mt-1.5">
                    {knownSkills(p.person.skills).slice(0, 4).map((s) => <Chip key={s}>{label(t, "skills", s)}</Chip>)}
                  </ChipList>
                )}
              </PersonRow>
            ))}
          </div>
        )}
      </Section>

      {o.description && (
        <Section stacked title={t("opportunities.about")}>
          <p className="max-w-dialog text-base leading-relaxed whitespace-pre-wrap">{o.description}</p>
          <a href={o.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">{t("opportunities.fullDetails")}</a>
        </Section>
      )}

      {(canReport || canDelete) && (
      <footer className="mt-12 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-line2 pt-4 text-sm text-ink2">
        {canReport && <ReportLink kind="event" targetId={o.id} myReport={myReport} />}
        {canDelete && (
          <form action={deleteOpportunity.bind(null, o.id)}>
            <SubmitButton variant="bare" className="hover:text-danger">{t("opportunities.delete")}</SubmitButton>
          </form>
        )}
      </footer>
      )}
    </ToastProvider>
  );
}
