import { matchReason, matchScore } from "@/lib/match";
import { hasEnded, nextDate, today } from "@/lib/opportunities";
import { openRoles, recruitingRoles, teamSummaries, teamSummaryColumns } from "@/lib/teams";
import type { createClient } from "@/lib/supabase/server";
import type { T } from "@/i18n/t";

type Client = Awaited<ReturnType<typeof createClient>>;
type Me = { skills: string[]; interests: string[]; languages: string[]; open_to_collaborate: boolean };
const SHOWN = 3;

// Teams with an open seat for your role; without a role, or with none for it, teams with any open seat
export async function teamMatches(supabase: Client, userId: string, role: string) {
  const day = today();
  const { data } = await supabase.from("teams").select(teamSummaryColumns).neq("owner_id", userId).is("hidden_at", null).order("created_at", { ascending: false }).limit(60);
  const teams = teamSummaries(data, day)
    // Nothing to ask where you've already applied, been invited or joined
    .filter((t) => !t.team_applications.some((a) => a.user_id === userId))
    .flatMap((team) => {
      const open = recruitingRoles(team, day);
      return open.length > 0 ? [{ team, role: open.includes(role) ? role : open[0], fits: open.includes(role), seats: openRoles(team).length }] : [];
    });
  const fitting = teams.filter((t) => t.fits);
  return (fitting.length > 0 ? fitting : teams).slice(0, SHOWN);
}

// People who'd complete your team: the best matches (lib/match.ts) you haven't connected with
export async function personMatches(supabase: Client, userId: string, me: Me, t: T) {
  const [{ data: people }, { data: links }] = await Promise.all([
    supabase.from("profiles").select("id, name, headline, university, avatar_url, skills, interests, languages, open_to_collaborate")
      .neq("name", "").neq("id", userId).is("hidden_at", null)
      .order("open_to_collaborate", { ascending: false }).order("updated_at", { ascending: false }).limit(60),
    supabase.from("connections").select("sender_id, receiver_id"),
  ]);
  const linked = new Set((links ?? []).flatMap((c) => [c.sender_id, c.receiver_id]));
  return (people ?? [])
    .filter((p) => !linked.has(p.id))
    .map((p) => ({ ...p, score: matchScore(p, me).score, reason: matchReason(p, me, t) }))
    .sort((a, b) => Number(b.open_to_collaborate) - Number(a.open_to_collaborate) || b.score - a.score)
    .slice(0, SHOWN);
}

// The next events there are: featured first, then the soonest
export async function eventMatches(supabase: Client) {
  const day = today();
  const { data } = await supabase.from("opportunities").select("id, title, type, organizer, deadline, starts_at, ends_at, featured")
    .eq("status", "live").eq("needs_review", false)
    .or(`deadline.gte.${day},starts_at.gte.${day},ends_at.gte.${day}`).limit(200);
  return (data ?? [])
    .filter((o) => !hasEnded(o, day))
    .map((o) => ({ ...o, next: nextDate(o, day) }))
    .filter((o) => o.next.date !== null)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (a.next.date ?? "").localeCompare(b.next.date ?? ""))
    .slice(0, SHOWN);
}
