import Link from "next/link";
import { enterTeam } from "@/app/actions";
import { hasEnded, nextDate, today } from "@/lib/opportunities";
import type { createClient } from "@/lib/supabase/server";
import { openRoles, type EntryStatus } from "@/lib/teams";
import { ButtonLink, Section } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";
import { EnterTeamFields } from "../../../opportunities/[id]/enter-team-fields";
import { SharedProjectEdit } from "../shared-project-edit";
import { BuildAgain } from "./build-again";

type Props = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  teamId: string;
  entryId: string;
  status: EntryStatus;
  ownProject: boolean;
  userId: string;
  isOwner: boolean;
  // Everyone else still on this entry
  teammates: { id: string; name: string }[];
};

// How many events to suggest
const NEXT = 3;

// What's left once the entry is submitted, placed or over (supabase/build-again.sql): record the project, add the
// award, say who you'd build with again, then what's next
export async function AfterEvent({ supabase, teamId, entryId, status, ownProject, userId, isOwner, teammates }: Props) {
  const [mine, project, open, together] = await Promise.all([
    // Row level security returns only your own answers
    supabase.from("build_again").select("ratee_id, answer").eq("entry_id", entryId),
    isOwner ? supabase.from("team_projects").select("id").eq("team_id", teamId).maybeSingle() : null,
    isOwner ? supabase.rpc("team_project_open", { team: teamId }) : null,
    supabase.rpc("entry_all_yes", { entry: entryId }),
  ]);
  const answers = new Map((mine.data ?? []).map((a) => [a.ratee_id as string, a.answer as boolean]));
  const record = isOwner && !project?.data && Boolean(open?.data);
  // What's next shows once you've answered about everyone
  const answered = teammates.every((p) => answers.has(p.id));

  return (
    <Section stacked id="after" title={ownProject ? "After the project" : "After the event"}>
      <div className="flex flex-col items-start gap-6">
        {record && (
          <div className="flex flex-col items-start gap-3">
            <p className="max-w-measure text-base text-ink2">Record what the team built. It goes on the profile of everyone who confirms.</p>
            <SharedProjectEdit teamId={teamId} trigger="button" />
          </div>
        )}
        {status === "placed" && <ButtonLink href={`/u/${userId}#awards`} variant="secondary" size="sm">Add your award</ButtonLink>}
        {teammates.length > 0 && (
          <div className="w-full">
            <h3 className="text-base font-semibold">Would you build with them again?</h3>
            <p className="mt-1 text-meta text-ink2">Only you see your answers. A profile shows how many said yes, from 2 people up, updated once a day.</p>
            <ul className="mt-2 border-t border-border">
              {teammates.map((p) => <BuildAgain key={p.id} entryId={entryId} personId={p.id} name={p.name} answer={answers.get(p.id) ?? null} />)}
            </ul>
          </div>
        )}
        {answered &&
          (together.data ? (
            <NextEvents supabase={supabase} teamId={teamId} isOwner={isOwner} />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-base text-ink2">Looking for your next team?</p>
              <ButtonLink href="/teams" size="sm">Find teams</ButtonLink>
            </div>
          ))}
      </div>
    </Section>
  );
}

// Upcoming events the team hasn't entered; its owner can enter from here
async function NextEvents({ supabase, teamId, isOwner }: Pick<Props, "supabase" | "teamId" | "isOwner">) {
  const day = today();
  const [events, entries, team] = await Promise.all([
    supabase
      .from("opportunities")
      .select("id, title, deadline, starts_at, ends_at")
      .eq("status", "live")
      .or(`deadline.gte.${day},starts_at.gte.${day}`)
      .order("deadline", { nullsFirst: false })
      .limit(50),
    supabase.from("team_entries").select("opportunity_id").eq("team_id", teamId),
    supabase.from("teams").select("title, roles, team_applications(role, status)").eq("id", teamId).single(),
  ]);
  const entered = new Set((entries.data ?? []).map((e) => e.opportunity_id));
  const upcoming = (events.data ?? [])
    .filter((e) => !entered.has(e.id) && !hasEnded(e, day))
    .map((e) => ({ ...e, next: nextDate(e, day) }))
    .sort((a, b) => (a.next.date ?? "9999").localeCompare(b.next.date ?? "9999"))
    .slice(0, NEXT);
  const t = team.data as unknown as { title: string; roles: string[]; team_applications: { role: string; status: string }[] } | null;
  if (!t) return null;
  const free = openRoles(t);
  const enterable = [{ id: teamId, title: t.title, open: free, filled: t.roles.filter((r) => !free.includes(r)) }];

  return (
    <div className="w-full">
      <p className="text-base font-semibold">Your team works well together. Enter the next event?</p>
      {upcoming.length === 0 ? (
        <p className="mt-2 text-base text-ink2">No upcoming events right now.</p>
      ) : (
        <ul className="mt-2 border-t border-border">
          {upcoming.map((e) => (
            <li key={e.id} className="flex flex-col items-start gap-2 border-b border-border py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex min-w-0 flex-col">
                <Link href={`/opportunities/${e.id}`} className="text-base font-semibold hover:text-accent">{e.title}</Link>
                <span className="text-sm text-ink2">{e.next.label}</span>
              </span>
              {isOwner && (
                <EditDialog title={`Enter your team in ${e.title}`} trigger="action" label="Enter your team" submit="Enter team" done="Team entered" save={enterTeam.bind(null, e.id)} tall>
                  <EnterTeamFields teams={enterable} />
                </EditDialog>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isOwner && upcoming.length > 0 && <p className="mt-2 text-meta text-muted">The team&apos;s owner can enter it.</p>}
    </div>
  );
}
