import { CalendarDays, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { openRoles, type Entry, type TeamEvent } from "@/lib/teams";
import { dateRange, hasEnded, nextDate, nextLabel, today } from "@/lib/opportunities";
import { label } from "@/i18n/t";
import { knownSkills } from "@/lib/skills";
import { workModeLabel } from "@/lib/languages";
import { answerInvite, deleteTeam, respondToApplication, withdrawApplication } from "@/app/actions";
import type { Candidate } from "@/lib/invites";
import { InvitePanel } from "./invite-panel";
import type { SharedProject } from "@/lib/shared-projects";
import type { Award } from "@/lib/awards";
import { SharedProjectBody } from "../../u/[id]/shared-projects";
import { Placement } from "../../u/[id]/awards";
import { EntryStatusControl, EntryStatusLabel } from "../../entry-status";
import { SharedProjectEdit } from "./shared-project-edit";
import { TeamEdit } from "./team-edit";
import { IdeaOpen } from "../../idea-open";
import type { Attachment } from "@/lib/attachments";
import { Attachments } from "../../attachments";
import { AttachDialog } from "../../attach";
import type { IdeaStatus } from "@/lib/ideas";
import { SignInButton } from "../../sign-in";
import { ApplyButton } from "./apply-button";

import { ShareTeamButton } from "../../share-team";
import { TeamRowSlots, type OpenSlotAction } from "../../team-row-slots";
import { toSlots } from "../../to-slots";
import { Avatar, Chip, ChipList, MonoLabel, Panel, Row, Section, buttonClass, ToastProvider, AnswerButtons, SubmitButton, ButtonLink, EmptyState } from "@/components/ui";
import { PersonLink } from "../../person-link";
import { useLocale, useTranslations } from "next-intl";

type Person = { name: string; headline: string; university: string; skills: string[]; avatar_url: string; open_to_collaborate: boolean; share_photo: boolean } | null;
export type Application = {
  id: string;
  user_id: string;
  role: string;
  note: string;
  status: "pending" | "accepted" | "declined";
  // "invite": the owner invited them (supabase/team-invites.sql); otherwise they applied
  direction: "application" | "invite";
  person: Person;
};

const muted = (c: ReactNode) => <span className="text-muted">{c}</span>;
const strong = (c: ReactNode) => <span className="font-medium text-foreground">{c}</span>;

const row = "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6";

function Applicant({ id, person, you }: { id: string; person: { name: string; avatar_url: string; open_to_collaborate: boolean } | null; you: boolean }) {
  const t = useTranslations();
  return (
    <PersonLink id={id} className="flex min-w-0 items-center gap-2 hover:text-accent">
      <Avatar url={person?.avatar_url ?? ""} name={person?.name ?? ""} size="md" ring={person?.open_to_collaborate ? "open" : null} />
      <span className="truncate text-base font-medium">{you ? t("teams.you") : person?.name || t("common.unnamed")}</span>
    </PersonLink>
  );
}

type Contact = { telegram: string; email: string };

const contactLink = "w-full text-meta font-medium break-words text-accent hover:underline";

// What goes under a member's slot: their headline, whether you're connected, and how to reach them when you may
// (contact_for returns nothing otherwise)
function MemberDetails({ headline, connection, contact }: { headline?: string; connection: boolean; contact?: Contact }) {
  const t = useTranslations();
  return (
    <>
      {headline && <p className="text-meta leading-snug text-ink2">{headline}</p>}
      {connection && <p className="text-meta font-medium text-accent">{t("teams.whyConnection")}</p>}
      {contact?.telegram && <a href={`https://t.me/${encodeURIComponent(contact.telegram)}`} target="_blank" rel="noreferrer" className={contactLink}>t.me/{contact.telegram}</a>}
      {/* A long address wraps before the @ rather than mid-word */}
      {contact?.email && <a href={`mailto:${contact.email}`} className={contactLink}>{contact.email.split("@")[0]}<wbr />@{contact.email.split("@")[1]}</a>}
    </>
  );
}

export type Team = {
  id: string;
  title: string;
  description: string;
  // "open": no idea yet (lib/ideas.ts); the title is the team's name and the focus areas stand where the pitch would
  idea_status: IdeaStatus;
  focus_areas: string[];
  roles: string[];
  // Optional notes on open roles, by role
  role_notes: Record<string, string>;
  // Working languages and work mode; empty when not given
  languages: string[];
  work_mode: string;
  // Whether share images may show member photos (supabase/share-photos.sql)
  show_photos: boolean;
  owner_id: string;
  owner: { name: string; avatar_url: string; headline: string; open_to_collaborate: boolean; languages: string[]; share_photo: boolean } | null;
  // Every event the team entered, and its current one (lib/teams.ts withCurrentEvent)
  team_entries: Entry[];
  opportunity: TeamEvent | null;
};

// The team page for whoever is looking: open roles to apply for, the team, and applicants for the owner
// `connections`: your accepted connections, marked among the members; empty when signed out
// `contacts`: members' contact details you're allowed to see, by user id
// `shareVersion`: storyVersion of the team, for the share image's address
// `suggestions`: for the owner, people to invite per open role (lib/invites.ts)
// `sharedProject`: what the team built (lib/shared-projects.ts), shown with `award`, the team's best award.
// `results`: awards linked to the team, best first, shown next to the event they're for
// `canRecord`: the owner may record it now (the event has ended, or there is none)
export function TeamView({ team, applications, userId, isGuest, connections, contacts = {}, shareVersion, suggestions = {}, sharedProject = null, award, results = [], canRecord = false, hidden = false, report, tabs, pickedRole, attachments }: {
  team: Team;
  applications: Application[];
  userId: string;
  isGuest: boolean;
  connections: Set<string>;
  contacts?: Record<string, Contact | undefined>;
  shareVersion: string;
  suggestions?: Record<string, Candidate[]>;
  sharedProject?: SharedProject | null;
  award?: Award;
  results?: Award[];
  canRecord?: boolean;
  // Hidden by an admin: it can't be deleted (supabase/moderation.sql)
  hidden?: boolean;
  // "Report this team", for signed-in visitors who aren't its owner (report-link.tsx)
  report?: ReactNode;
  // The Team and Room tabs, for who may open the room (team-tabs.tsx)
  tabs?: ReactNode;
  // ?role=: the open slot someone clicked on the way here
  pickedRole?: string;
  // By entry id, for the team's own members only (supabase/attachments.sql)
  attachments?: Record<string, Attachment[]>;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { owner, opportunity } = team;
  const roles = team.roles;
  const isOwner = team.owner_id === userId;
  // A declined invitation doesn't count: you can still apply (applyToTeam clears it)
  const mine = applications.find((a) => a.user_id === userId && !(a.direction === "invite" && a.status === "declined"));
  const pending = applications.filter((a) => a.status === "pending" && a.direction === "application" && a.user_id !== userId);
  // The owner's invitations still waiting for an answer
  const invited = applications.filter((a) => a.status === "pending" && a.direction === "invite" && a.user_id !== userId);
  const invitedMe = mine?.direction === "invite" && mine.status === "pending";
  const open = openRoles({ roles, team_applications: applications });
  // Once the team's current event is over, its open roles stop showing (lib/teams.ts recruitingRoles)
  const day = today();
  const over = opportunity !== null && hasEnded(opportunity, day);
  const recruiting = over ? [] : open;
  // Newest entry first
  const entries = team.team_entries
    .filter((e): e is Entry & { opportunity: TeamEvent } => e.opportunity !== null)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  // Invitations for a role that was filled meanwhile can't be accepted any more; the owner can still withdraw them
  const stale = invited.filter((i) => !open.includes(i.role));
  // Applicants grouped by the role they applied for, in the team's order
  const byRole = roles.map((role) => ({ role, people: pending.filter((a) => a.role === role) })).filter((g) => g.people.length > 0);

  const headlines = new Map(applications.map((a) => [a.user_id, a.person?.headline]));
  headlines.set(team.owner_id, owner?.headline);
  // The team itself: a slot per role, with each member's details under theirs
  const slots = toSlots({ owner_id: team.owner_id, roles, owner, team_applications: applications }, userId, connections).map((s) => ({
    ...s,
    details: s.member && <MemberDetails headline={headlines.get(s.member.id)} connection={connections.has(s.member.id)} contact={contacts[s.member.id]} />,
  }));

  const teamId = team.id;
  const teamTitle = team.title;

  const invitePanel = (role: string) => (
    <InvitePanel teamId={teamId} role={role} invites={invited.filter((i) => i.role === role)} suggestions={Object.hasOwn(suggestions, role) ? suggestions[role] : []} />
  );
  // Clicking an open slot. One application per team, so none for members, applicants and the invited
  const slotAction: OpenSlotAction | undefined = over
    ? undefined
    : isGuest
      ? { kind: "link", teamId, guest: true }
      : isOwner
        ? { kind: "invite", panels: Object.fromEntries(open.map((role) => [role, invitePanel(role)])), picked: pickedRole }
        : mine
          ? undefined
          : { kind: "apply", teamId, teamTitle, picked: pickedRole && open.includes(pickedRole) ? pickedRole : undefined };

  // What sits at the right of an open role: apply, your application, or who's waiting
  function openRoleAction(role: string) {
    if (isOwner) {
      const waiting = pending.filter((a) => a.role === role).length;
      return <span className="text-sm text-ink2">{waiting > 0 ? t("teams.applicants", { n: waiting }) : t("teams.noApplicants")}</span>;
    }
    if (isGuest) return <SignInButton label={t("teams.signInToApply")} className={buttonClass({ variant: "secondary", size: "sm" })} />;
    if (mine?.direction === "invite") return mine.role === role && mine.status === "pending" ? <span className="text-sm font-medium text-accent">{t("teams.youreInvited")}</span> : null;
    if (mine?.role === role && mine.status === "pending") {
      return (
        <span className="flex items-center gap-4">
          <span className="text-sm font-medium text-accent">{t("teams.youApplied")}</span>
          <form action={withdrawApplication.bind(null, teamId)}><SubmitButton variant="bare" className="text-sm text-ink2 hover:text-foreground">{t("teams.withdraw")}</SubmitButton></form>
        </span>
      );
    }
    if (mine?.role === role && mine.status === "declined") return <span className="text-sm text-muted">{t("teams.notAccepted")}</span>;
    // One application per team
    if (mine) return null;
    return <ApplyButton teamId={teamId} teamTitle={teamTitle} role={role} />;
  }

  return (
    <ToastProvider>
      <div className="max-w-column">
        <header className="flex animate-enter flex-col gap-3 pb-8 sm:pb-12">
          {opportunity && (
            <MonoLabel as="p" tone="muted">
              {t.rich("teams.for", { a: () => <Link href={`/opportunities/${opportunity.id}`} className="text-accent hover:underline">{opportunity.title}</Link> })}
            </MonoLabel>
          )}
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-title font-semibold text-balance">{team.title}</h1>
            {isOwner && <TeamEdit team={team} applications={applications} />}
          </div>
          {tabs}
          {team.idea_status === "open" ? (
            <IdeaOpen areas={team.focus_areas} />
          ) : (
            team.description && <p className="max-w-prose text-base leading-relaxed text-pretty whitespace-pre-wrap">{team.description}</p>
          )}
          {(team.languages.length > 0 || team.work_mode) && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink2">
              {team.languages.length > 0 && <span>{t.rich("teams.languageLine", { value: team.languages.map((l) => label(t, "languages", l)).join(", "), m: muted, b: strong })}</span>}
              {team.work_mode && <span>{t.rich("teams.modeLine", { value: workModeLabel(team.work_mode, t), m: muted, b: strong })}</span>}
            </p>
          )}
          {/* Everyone can share a team; for its owner it's the main thing to do here */}
          <div className="mt-2">
            <ShareTeamButton teamId={team.id} title={team.title} version={shareVersion} variant={isOwner ? "primary" : "outline"} photos={isOwner ? team.show_photos : undefined} />
          </div>
          {invitedMe && (
            <div className="mt-2 flex flex-col gap-3 border-y border-line2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-base">
                <span className="font-semibold">{t("teams.invitedYou", { name: owner?.name || t("teams.theOwner"), role: label(t, "roles", mine.role) })}</span>
              </p>
              <AnswerButtons accept={answerInvite.bind(null, mine.id, "accepted")} decline={answerInvite.bind(null, mine.id, "declined")} />
            </div>
          )}
          {mine?.status === "accepted" && (
            <p className="mt-2 text-sm font-semibold">{t("teams.onTeamAs", { role: label(t, "roles", mine.role) })}</p>
          )}
          <section aria-label={t("teams.teamSection")} className="mt-4">
            <Panel enter={1}>
              <TeamRowSlots slots={slots} size="lg" closed={over} open={slotAction} />
            </Panel>
          </section>
        </header>

        <Section title={t("teams.openRoles")} count={recruiting.length}>
          {recruiting.length > 0 ? (
            <div className="flex flex-col">
              {recruiting.map((role) => (
                <div key={role} role="group" aria-label={label(t, "roles", role)} className="flex flex-col gap-3 border-b border-border py-4 first:pt-0">
                  <div className={row}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-lg font-semibold">{label(t, "roles", role)}</span>
                      {Object.hasOwn(team.role_notes, role) && <span className="text-sm text-ink2">{team.role_notes[role]}</span>}
                    </span>
                    {openRoleAction(role)}
                  </div>
                  {isOwner && invitePanel(role)}
                </div>
              ))}
            </div>
          ) : over && open.length > 0 ? (
            <p className="max-w-measure text-base text-ink2">
              {t("teams.overRoles", { event: opportunity.title })}{isOwner && t("teams.overOwner")}
            </p>
          ) : (
            <p className="text-base text-ink2">{t("teams.allRolesFilled")}</p>
          )}
        </Section>

        {(entries.length > 0 || isOwner) && (
          <Section id="events" title={t("teams.events")} count={entries.length}>
            {entries.length > 0 ? (
              <div className="flex flex-col">
                {entries.map((e) => {
                  const o = e.opportunity;
                  const when = dateRange(o.starts_at, o.ends_at, t, locale) || nextLabel(nextDate(o, day), t, locale);
                  const result = results.find((a) => a.opportunity_id === o.id);
                  return (
                    <div key={o.id} role="group" aria-label={o.title} className="flex flex-col gap-3 border-b border-border py-4 first:pt-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <Link href={`/opportunities/${o.id}`} className="w-fit text-lg font-semibold hover:text-accent">{o.title}</Link>
                        <p className="text-sm text-ink2 tabular-nums">{when}</p>
                        {result && <Placement placement={result.placement} className="mt-1" />}
                        {attachments && (
                          <div className="mt-2 flex items-center gap-3">
                            <AttachDialog name={o.title} targetType="entry" targetId={e.id} items={attachments[e.id] ?? []} onlyOwner={isOwner ? undefined : userId} />
                            <Attachments items={attachments[e.id]} />
                          </div>
                        )}
                      </div>
                      {isOwner ? (
                        <EntryStatusControl entryId={e.id} teamTitle={team.title} event={o} status={e.status} userId={userId} />
                      ) : (
                        <EntryStatusLabel status={e.status} />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={CalendarDays} action={<ButtonLink href="/opportunities" variant="secondary" size="sm">{t("teams.browseEvents")}</ButtonLink>}>
                {t("teams.noEvents")}
              </EmptyState>
            )}
          </Section>
        )}

        {(sharedProject || isOwner) && (
          <Section id="built" title={t("teams.built")} owner={isOwner} edit={isOwner && sharedProject && <SharedProjectEdit teamId={team.id} project={sharedProject} trigger="edit" />}>
            {sharedProject ? (
              <SharedProjectBody project={sharedProject} award={award} showTeam={false} />
            ) : canRecord ? (
              <div className="flex flex-col items-start gap-3">
                <p className="max-w-measure text-base text-ink2">{t("teams.recordHint")}</p>
                <SharedProjectEdit teamId={team.id} trigger="button" />
              </div>
            ) : (
              <p className="max-w-measure text-base text-ink2">{opportunity ? t("teams.recordLater", { event: opportunity.title }) : t("teams.recordLaterAny")}</p>
            )}
          </Section>
        )}

        {isOwner && (
          <Section id="applications" title={t("teams.applications")} count={pending.length}>
            {stale.length > 0 && (
              <div className="mb-6">
                <h3 className="border-b border-line2 pb-2 text-sm font-semibold">{t("teams.staleInvites")}</h3>
                <InvitePanel teamId={teamId} role="" invites={stale} suggestions={[]} showRole />
              </div>
            )}
            {byRole.length === 0 ? (
              <EmptyState icon={Inbox} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("teams.browsePeople")}</ButtonLink>}>
                {t("teams.nobodyApplied")}
              </EmptyState>
            ) : (
              <div className="flex flex-col gap-8">
                {byRole.map((g) => (
                  <div key={g.role}>
                    <h3 className="border-b border-line2 pb-2 text-sm font-semibold">
                      {label(t, "roles", g.role)} <span className="font-normal text-muted">{g.people.length}</span>
                    </h3>
                    {g.people.map((a) => (
                      <Row
                        key={a.id}
                        stack
                        actions={
                          <AnswerButtons accept={respondToApplication.bind(null, team.id, a.id, "accepted")} decline={respondToApplication.bind(null, team.id, a.id, "declined")} />
                        }
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Applicant id={a.user_id} person={a.person} you={false} />
                          {a.person?.university && <span className="text-sm text-ink2">{a.person.university}</span>}
                        </div>
                        {a.note && <p className="max-w-measure text-base leading-normal">{a.note}</p>}
                        {knownSkills(a.person?.skills ?? []).length > 0 && (
                          <ChipList>
                            {knownSkills(a.person?.skills ?? []).slice(0, 6).map((s) => <Chip key={s}>{label(t, "skills", s)}</Chip>)}
                          </ChipList>
                        )}
                      </Row>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        {isOwner && !hidden && (
          <form action={deleteTeam.bind(null, team.id)} className="border-t border-line2 pt-6">
            <SubmitButton variant="bare" className="text-sm text-ink2 hover:text-danger">{t("teams.delete")}</SubmitButton>
          </form>
        )}
        {report && <footer className="border-t border-line2 pt-4 text-sm text-ink2">{report}</footer>}
      </div>
    </ToastProvider>
  );
}
