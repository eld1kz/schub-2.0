import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicClient, requireUser } from "@/lib/supabase/server";
import { myConnections } from "@/lib/connections";
import { entryColumns, openRoles, withCurrentEvent, type Entry } from "@/lib/teams";
import { today } from "@/lib/opportunities";
import { inviteSuggestions, type Candidate } from "@/lib/invites";
import { sharedProjectColumns, type SharedProject } from "@/lib/shared-projects";
import { awardColumns, byRank, formedOnSchub, type Award } from "@/lib/awards";
import { storyLang, storyVersion } from "@/lib/story";
import { previewDescription } from "@/lib/story-text";
import { adminAccess } from "@/lib/admin";
import { attachmentColumns, byTarget, type Attachment } from "@/lib/attachments";
import { ReportLink } from "../../report-link";
import { TeamView, type Application, type Team } from "./team-view";
import { TeamTabs } from "./team-tabs";

export const instant = false;

type PublicTeam = Omit<Parameters<typeof storyVersion>[0], "opportunity"> & { team_entries: Entry[] };

// Link previews in chats: the open roles and the event, with the image from ./og.png. Public data only,
// like a signed-out visitor sees it, so the preview is the same whoever pasted the link.
export async function generateMetadata(props: PageProps<"/teams/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const { data } = await publicClient().from("teams").select(`title, idea_status, roles, show_photos, owner_id, owner:profiles(share_photo), team_entries(${entryColumns}), team_applications(user_id, role, status, person:profiles(share_photo))`).eq("id", id).is("hidden_at", null).maybeSingle();
  if (!data) return {};
  const team = withCurrentEvent(data as unknown as PublicTeam, today());
  const open = openRoles(team);
  // Same language as the image: from the team's title and roles
  const lang = storyLang([team.title, ...team.roles]);
  const description = previewDescription(open, team.opportunity?.title ?? null, team.idea_status === "open", lang);
  const image = { url: `/teams/${id}/og.png?v=${storyVersion(team)}`, width: 1200, height: 630, alt: `${team.title}: ${description}` };
  return {
    title: `${team.title} · Schub`,
    description,
    openGraph: { title: team.title, description, siteName: "Schub", images: [image] },
    twitter: { card: "summary_large_image", title: team.title, description, images: [image] },
  };
}

export default async function TeamPage(props: PageProps<"/teams/[id]">) {
  const [{ id }, { role }] = await Promise.all([props.params, props.searchParams]);
  const { supabase, userId, isGuest } = await requireUser();
  const [team, applicationRows, connections, project, awards, myReport, myRooms] = await Promise.all([
    supabase.from("teams").select(`id, title, description, idea_status, focus_areas, roles, role_notes, languages, work_mode, show_photos, owner_id, hidden_at, owner:profiles(name, avatar_url, headline, open_to_collaborate, languages, share_photo), team_entries(${entryColumns})`).eq("id", id).maybeSingle(),
    // Row level security returns accepted members, your own application, and everything if you own the team
    supabase.from("team_applications").select("id, user_id, role, note, status, direction, person:profiles(name, headline, university, skills, avatar_url, open_to_collaborate, share_photo)").eq("team_id", id).order("created_at"),
    myConnections(supabase, userId, isGuest),
    // What the team built (supabase/shared-projects.sql), and awards for the team, shown together
    supabase.from("team_projects").select(sharedProjectColumns).eq("team_id", id).maybeSingle(),
    supabase.from("awards").select(awardColumns).eq("team_id", id),
    // Whether you already reported this team
    isGuest ? { data: null } : supabase.from("reports").select("reason").eq("target_type", "team").eq("target_id", id).eq("reporter_id", userId).maybeSingle(),
    // Whether you're in one of the team's rooms (supabase/team-room.sql)
    isGuest ? { count: 0 } : supabase.from("entry_members").select("entry_id, entry:team_entries!inner(team_id)", { count: "exact", head: true }).eq("user_id", userId).is("left_at", null).eq("entry.team_id", id),
  ]);
  if (!team.data) notFound();
  const t = withCurrentEvent(team.data as unknown as Omit<Team, "opportunity">, today());

  const applications = (applicationRows.data ?? []) as unknown as Application[];
  // Hidden by an admin (supabase/admin.sql): only its owner, its members and admins still see it
  if (team.data.hidden_at && t.owner_id !== userId && !applications.some((a) => a.user_id === userId && a.status === "accepted") && (await adminAccess()).access !== "admin") notFound();
  // The team's own attachments on its entries
  const onTeam = !isGuest && (t.owner_id === userId || applications.some((a) => a.user_id === userId && a.status === "accepted"));
  const attached = onTeam ? (await supabase.from("attachments").select(attachmentColumns).eq("target_type", "entry").in("target_id", t.team_entries.map((e) => e.id)).order("created_at")).data : null;
  const version = storyVersion({ ...(t), team_applications: applications });
  const suggestions = t.owner_id === userId && !isGuest ? await inviteCandidates(supabase, t, applications, connections) : {};
  const sharedProject = (project.data as unknown as SharedProject | null) ?? null;
  // Only awards for the team's own event, from people who confirmed the project (anyone on the team could link an award)
  const confirmed = new Set((sharedProject?.team_project_members ?? []).filter((m) => m.status === "confirmed").map((m) => m.user_id));
  const award = ((awards.data ?? []) as unknown as Award[]).filter((a) => formedOnSchub(a) && confirmed.has(a.user_id)).sort(byRank)[0];
  // The database's own rule (supabase/shared-projects.sql): a hidden event can't be read here, but still counts
  const canRecord = t.owner_id === userId && !sharedProject ? Boolean((await supabase.rpc("team_project_open", { team: id })).data) : false;
  // Contact details of the owner and members, where you may see them (supabase/team-contact.sql)
  const memberIds = [t.owner_id, ...applications.filter((a) => a.status === "accepted").map((a) => a.user_id)];
  const contacts = Object.fromEntries(
    await Promise.all(
      (isGuest ? [] : memberIds).map(async (member) => {
        const { data } = await supabase.rpc("contact_for", { profile_id: member });
        return [member, (data as { telegram: string; email: string }[] | null)?.[0]] as const;
      }),
    ),
  );
  return (
    <TeamView
      // The Room tab: for who is in a room, and the owner, who can start one
      tabs={!isGuest && (t.owner_id === userId || (myRooms.count ?? 0) > 0) && <TeamTabs teamId={id} current="team" />}
      team={t}
      pickedRole={typeof role === "string" ? role : undefined}
      applications={applications}
      attachments={onTeam ? byTarget((attached ?? []) as Attachment[], "entry") : undefined}
      userId={userId}
      isGuest={isGuest}
      connections={connections}
      contacts={contacts}
      shareVersion={version}
      suggestions={suggestions}
      sharedProject={sharedProject}
      award={award}
      results={((awards.data ?? []) as unknown as Award[]).sort(byRank)}
      canRecord={canRecord}
      hidden={Boolean(team.data.hidden_at)}
      report={!isGuest && t.owner_id !== userId && <ReportLink kind="team" targetId={id} myReport={myReport.data?.reason ?? null} />}
    />
  );
}

// How many recently updated people open to a team are considered for "People who fill this role", besides your connections
const candidatePool = 200;

// For the owner: up to 5 people per open role to invite (lib/invites.ts). Members, applicants and anyone already
// invited are left out; the owner sees every application row to their team.
async function inviteCandidates(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], team: Team, applications: Application[], connections: Set<string>) {
  const columns = "id, name, headline, avatar_url, skills, languages, wanted_roles, open_to_collaborate";
  const [open, connected] = await Promise.all([
    supabase.from("profiles").select(columns).eq("open_to_collaborate", true).neq("name", "").is("hidden_at", null).eq("discoverable", true).order("updated_at", { ascending: false }).limit(candidatePool),
    connections.size > 0 ? supabase.from("profiles").select(columns).in("id", [...connections]).is("hidden_at", null) : { data: [] },
  ]);
  const people = new Map([...(open.data ?? []), ...(connected.data ?? [])].map((p) => [p.id, p as Candidate]));
  const excluded = new Set([team.owner_id, ...applications.map((a) => a.user_id)]);
  // The team's languages, else the owner's
  const languages = team.languages.length > 0 ? team.languages : (team.owner?.languages ?? []);
  return Object.fromEntries(openRoles({ roles: team.roles, team_applications: applications }).map((role) => [role, inviteSuggestions(role, [...people.values()], { excluded, connections, languages })]));
}
