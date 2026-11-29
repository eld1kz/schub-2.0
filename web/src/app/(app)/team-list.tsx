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

const daysLeft = (n: number) => (n === 0 ? "Today" : n === 1 ? "1 day left" : `${n} days left`);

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
  if (teams.length === 0) return <EmptyState icon={Users} action={emptyAction}>{empty}</EmptyState>;
  const day = today();
  return (
    <div>
      {teams.map((t) => {
        const open = recruitingRoles(t, day, event);
        const status = event ? t.team_entries.find((e) => e.opportunity?.id === event)?.status : undefined;
        const mine = t.owner_id === userId;
        // Owners see every application to their team; everyone else only sees accepted ones and their own
        const toReview = mine ? t.team_applications.filter((a) => a.status === "pending" && a.direction === "application").length : 0;
        const { lead, connected, others, universities } = memberSummary(teamMembers(t), connections);
        const next = t.opportunity ? nextDate(t.opportunity, day).date : null;
        const days = next ? daysUntil(next, day) : null;
        const work = [t.languages.join(", "), workModeLabel(t.work_mode)].filter(Boolean).join(" · ");
        const leadName = lead ? (lead.id === userId ? "You" : lead.name || "Unnamed") : "";
        return (
          <Row
            key={t.id}
            spacious
            href={`/teams/${t.id}`}
            actions={
              <>
                {share && <ShareTeamButton teamId={t.id} title={t.title} version={storyVersion(t)} variant="icon" photos={mine ? t.show_photos : undefined} />}
                {applied?.has(t.id) ? (
                  <span className="hidden h-9 shrink-0 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold text-muted sm:inline-flex">Applied</span>
                ) : (
                  <Link href={`/teams/${t.id}`} className={buttonClass({ variant: "secondary", size: "sm", showFrom: "sm" })}>
                    {mine ? "Manage" : open.length > 0 ? "Ask to join" : "View"}
                  </Link>
                )}
              </>
            }
          >
            {status && <EntryStatusLabel status={status} />}
            {!event && <MonoLabel as="p">
              {t.opportunity ? (
                <>
                  <Link href={`/opportunities/${t.opportunity.id}`} className="hover:text-accent">{t.opportunity.title}</Link>
                  {days !== null && <span className={days <= SOON_DAYS ? "font-semibold text-accent" : ""}> · {daysLeft(days)}</span>}
                </>
              ) : (
                "Own project"
              )}
            </MonoLabel>}
            <h3 className="text-lg leading-snug font-semibold text-pretty">
              <Link href={`/teams/${t.id}`} data-row-main className="hover:text-accent">{t.title}</Link>
            </h3>
            {t.idea_status === "open" && <IdeaOpen areas={t.focus_areas} />}
            <div className="py-1">
              <TeamRowSlots
                slots={toSlots(t, userId, connections)}
                closed={open.length === 0 && openRoles(t).length > 0}
                open={{ kind: "link", teamId: t.id, guest: userId === NOBODY }}
              />
            </div>
            {/* Roles still open, but the event they were for is over */}
            {open.length === 0 && openRoles(t).length > 0 && <p className="text-sm text-muted">Not recruiting: the event is over</p>}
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
                      <>, <span className="font-medium text-accent">your connection</span>{others > 0 && `, + ${others} ${others === 1 ? "other" : "others"}`}</>
                    ) : (
                      others > 0 && ` + ${others}`
                    )}
                    {universities.length > 0 && ` · ${universitiesLabel(universities)}`}
                    {/* Phones have no button, so "Applied" goes here */}
                    {applied?.has(t.id) && <span className="sm:hidden"> · Applied</span>}
                    {toReview > 0 && <> · <Link href={`/teams/${t.id}#applications`} className="font-semibold text-accent hover:underline">{toReview} to review</Link></>}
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
