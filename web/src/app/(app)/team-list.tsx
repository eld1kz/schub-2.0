import { Users } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { SOON_DAYS, daysUntil, nextDate, today } from "@/lib/opportunities";
import { memberSummary, openRoles, recruitingRoles, teamMembers, universitiesLabel, type TeamSummary } from "@/lib/teams";
import { storyVersion } from "@/lib/story";
import { workModeLabel } from "@/lib/languages";
import { NOBODY } from "@/lib/supabase/server";
import { AwardMark } from "./award-mark";
import { IdeaOpen } from "./idea-open";
import { EntryStatusLabel } from "./entry-status";
import { ShareTeamButton } from "./share-team";
import { PersonLink } from "./person-link";
import { TeamRowSlots } from "./team-row-slots";
import { toSlots } from "./to-slots";
import { EmptyState, MonoLabel, Row, buttonClass } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Teams as rows that lead with the event: the event and time left, the title as the pitch, then its slots
// (filled and open) and who leads it. The button sits on the right from sm up; on phones the title is the way in.
// `awarded`: people with an award, who get a small medal after their name
// `applied`: teams you've already applied to, whose button reads "Applied"
// `connections`: your accepted connections. A team with one on it leads with them, ringed in the accent.
// Other members open to a team are ringed in green.
// `event`: on an opportunity's own page. Rows show the team's status there instead of an event line, which would
// repeat the page title, and its open roles only until the event is over.
// Elsewhere a row shows the team's current event, and no open roles once that's over.
// `share`: a share icon on each row, opening the share dialog (Your teams > Running)
export function TeamList({ teams, userId, awarded, applied, connections = new Set(), event, share = false, empty, emptyAction }: {
  teams: TeamSummary[];
  userId: string;
  awarded: Set<string>;
  applied?: Set<string>;
  connections?: Set<string>;
  event?: string;
  share?: boolean;
  empty: ReactNode;
  emptyAction?: ReactNode;
}) {
  const t = useTranslations();
  if (teams.length === 0) return <EmptyState icon={Users} action={emptyAction}>{empty}</EmptyState>;
  const day = today();
  return (
    <div>
      {teams.map((team) => {
        const open = recruitingRoles(team, day, event);
        const status = event ? team.team_entries.find((e) => e.opportunity?.id === event)?.status : undefined;
        const mine = team.owner_id === userId;
        // Owners see every application to their team; everyone else only sees accepted ones and their own
        const toReview = mine ? team.team_applications.filter((a) => a.status === "pending" && a.direction === "application").length : 0;
        const { lead, connected, others, universities } = memberSummary(teamMembers(team), connections);
        const next = team.opportunity ? nextDate(team.opportunity, day).date : null;
        const days = next ? daysUntil(next, day) : null;
        const work = [team.languages.map((l) => label(t, "languages", l)).join(", "), team.work_mode && workModeLabel(team.work_mode, t)].filter(Boolean).join(" · ");
        const leadName = lead ? (lead.id === userId ? t("teams.you") : lead.name || t("common.unnamed")) : "";
        return (
          <Row
            key={team.id}
            spacious
            href={`/teams/${team.id}`}
            actions={
              <>
                {share && <ShareTeamButton teamId={team.id} title={team.title} version={storyVersion(team)} variant="icon" photos={mine ? team.show_photos : undefined} />}
                {applied?.has(team.id) ? (
                  <span className="hidden h-9 shrink-0 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold text-muted sm:inline-flex">{t("teams.applied")}</span>
                ) : (
                  <Link prefetch={false} href={`/teams/${team.id}`} className={buttonClass({ variant: "secondary", size: "sm", showFrom: "sm" })}>
                    {mine ? t("teams.manage") : open.length > 0 ? t("teams.askToJoin") : t("teams.view")}
                  </Link>
                )}
              </>
            }
          >
            {status && <EntryStatusLabel status={status} />}
            {!event && <MonoLabel as="p">
              {team.opportunity ? (
                <>
                  <Link prefetch={false} href={`/opportunities/${team.opportunity.id}`} className="hover:text-accent">{team.opportunity.title}</Link>
                  {days !== null && <span className={days <= SOON_DAYS ? "font-semibold text-accent" : ""}> · {t("dates.daysLeft", { n: days })}</span>}
                </>
              ) : (
                t("teams.ownProject")
              )}
            </MonoLabel>}
            <h3 className="text-lg leading-snug font-semibold text-pretty">
              <Link prefetch={false} href={`/teams/${team.id}`} data-row-main className="hover:text-accent">{team.title}</Link>
            </h3>
            {team.idea_status === "open" && <IdeaOpen areas={team.focus_areas} />}
            <div className="py-1">
              <TeamRowSlots
                slots={toSlots(team, userId, connections)}
                closed={open.length === 0 && openRoles(team).length > 0}
                open={{ kind: "link", teamId: team.id, guest: userId === NOBODY }}
              />
            </div>
            {/* Roles still open, but the event they were for is over */}
            {open.length === 0 && openRoles(team).length > 0 && <p className="text-sm text-muted">{t("teams.notRecruiting")}</p>}
            {/* One line: languages and work mode, then who leads it and where they study */}
            {(lead || work) && (
              <div className="mt-1 text-meta text-ink2 sm:text-sm">
                {work}
                {lead && (
                  <>
                    {work && " · "}
                    {lead.id === userId ? <span className="font-medium text-foreground">{leadName}</span> : <PersonLink id={lead.id} className="font-medium text-foreground hover:text-accent">{leadName}</PersonLink>}
                    {lead.id !== userId && awarded.has(lead.id) && <> <AwardMark /></>}
                    {connected ? (
                      <>, <span className="font-medium text-accent">{t("teams.yourConnection")}</span>{others > 0 && t("teams.others", { n: others })}</>
                    ) : (
                      others > 0 && ` + ${others}`
                    )}
                    {universities.length > 0 && ` · ${universitiesLabel(universities, t)}`}
                    {/* Phones have no button, so "Applied" goes here */}
                    {applied?.has(team.id) && <span className="sm:hidden"> {t("teams.appliedDot")}</span>}
                    {toReview > 0 && <> · <Link prefetch={false} href={`/teams/${team.id}#applications`} className="font-semibold text-accent hover:underline">{t("teams.toReview", { n: toReview })}</Link></>}
                  </>
                )}
              </div>
            )}
          </Row>
        );
      })}
    </div>
  );
}
