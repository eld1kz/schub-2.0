import Link from "next/link";
import { enterTeam } from "@/app/actions";
import { hasEnded, nextDate, nextLabel, today } from "@/lib/opportunities";
import type { createClient } from "@/lib/supabase/server";
import { openRoles, type EntryStatus } from "@/lib/teams";
import { ButtonLink, Section } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";
import { EnterTeamFields } from "../../../opportunities/[id]/enter-team-fields";
import { SharedProjectEdit } from "../shared-project-edit";
import { BuildAgain } from "./build-again";
import { getLocale, getTranslations } from "next-intl/server";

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
  const t = await getTranslations();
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
    <Section stacked id="after" title={ownProject ? t("room.afterProject") : t("room.afterEvent")}>
      <div className="flex flex-col items-start gap-6">
        {record && (
          <div className="flex flex-col items-start gap-3">
            <p className="max-w-measure text-base text-ink2">{t("room.recordHint")}</p>
            <SharedProjectEdit teamId={teamId} trigger="button" />
          </div>
        )}
        {status === "placed" && <ButtonLink href={`/u/${userId}#awards`} variant="secondary" size="sm">{t("room.addAward")}</ButtonLink>}
        {teammates.length > 0 && (
          <div className="w-full">
            <h3 className="text-base font-semibold">{t("room.againQ")}</h3>
            <p className="mt-1 text-meta text-ink2">{t("room.againNote")}</p>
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
              <p className="text-base text-ink2">{t("room.nextTeam")}</p>
              <ButtonLink href="/teams" size="sm">{t("teams.find")}</ButtonLink>
            </div>
          ))}
      </div>
    </Section>
  );
}

// Upcoming events the team hasn't entered; its owner can enter from here
async function NextEvents({ supabase, teamId, isOwner }: Pick<Props, "supabase" | "teamId" | "isOwner">) {
  const t = await getTranslations();
  const locale = await getLocale();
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
  const found = team.data as unknown as { title: string; roles: string[]; team_applications: { role: string; status: string }[] } | null;
  if (!found) return null;
  const free = openRoles(found);
  const enterable = [{ id: teamId, title: found.title, open: free, filled: found.roles.filter((r) => !free.includes(r)) }];

  return (
    <div className="w-full">
      <p className="text-base font-semibold">{t("room.worksWell")}</p>
      {upcoming.length === 0 ? (
        <p className="mt-2 text-base text-ink2">{t("room.noUpcoming")}</p>
      ) : (
        <ul className="mt-2 border-t border-border">
          {upcoming.map((e) => (
            <li key={e.id} className="flex flex-col items-start gap-2 border-b border-border py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex min-w-0 flex-col">
                <Link href={`/opportunities/${e.id}`} className="text-base font-semibold hover:text-accent">{e.title}</Link>
                <span className="text-sm text-ink2">{nextLabel(e.next, t, locale)}</span>
              </span>
              {isOwner && (
                <EditDialog title={t("opportunities.enterTitle", { event: e.title })} trigger="action" label={t("opportunities.enterYourTeam")} submit={t("opportunities.enterSubmit")} done={t("opportunities.entered")} save={enterTeam.bind(null, e.id)} tall>
                  <EnterTeamFields teams={enterable} />
                </EditDialog>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isOwner && upcoming.length > 0 && <p className="mt-2 text-meta text-muted">{t("room.ownerCan")}</p>}
    </div>
  );
}
