import { dangerouslyDeleteByTag } from "@vercel/functions";
import type { createClient } from "@/lib/supabase/server";
import { teamImageTag } from "./story";

// The teams whose share images show this person: ones they own, and ones they're a member of
export async function teamsShowing(supabase: Awaited<ReturnType<typeof createClient>>, personId: string) {
  const [owned, joined] = await Promise.all([
    supabase.from("teams").select("id").eq("owner_id", personId),
    supabase.from("team_applications").select("team_id").eq("user_id", personId).eq("status", "accepted"),
  ]);
  return [...new Set([...(owned.data ?? []).map((t) => t.id as string), ...(joined.data ?? []).map((a) => a.team_id as string)])];
}

// Removes the teams' share images and link previews from Vercel's CDN at once; does nothing elsewhere. The change
// that called for it is already saved, so a failure is only logged: the images then run out within 6 hours.
export async function purgeTeamImages(teamIds: string[]) {
  try {
    // Vercel takes 16 tags at a time
    for (let i = 0; i < teamIds.length; i += 16) await dangerouslyDeleteByTag(teamIds.slice(i, i + 16).map(teamImageTag));
  } catch (error) {
    console.error("purgeTeamImages failed", error);
  }
}
