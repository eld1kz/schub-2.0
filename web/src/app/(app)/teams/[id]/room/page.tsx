import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { daysLabel, daysUntil, formatDay, today as utcToday } from "@/lib/opportunities";
import { checklist, firstRoom, offerSubmitted, roomColumns, roomDates, roomDue, roomFrozen, roomOver, roomTitle, type Room, type TaskRow } from "@/lib/room";
import { setEntryStatus } from "@/app/actions";
import { ActionButton, EmptyState, MonoLabel, Panel, Section, Stage, StageHead, ToastProvider, toggleChipClass } from "@/components/ui";
import { EntryStatusControl, EntryStatusLabel } from "../../../entry-status";
import { TeamTabs } from "../team-tabs";
import { AfterEvent } from "./after-event";
import { CheckinFeed, type Checkin } from "./checkin-feed";
import { CheckinForm } from "./checkin-form";
import { Checklist } from "./checklist";
import { Ideas, type Idea } from "./ideas";
import { Kickoff, type KickoffCard } from "./kickoff";
import { Links, type TeamLink } from "./links";
import { RoomLive } from "./live";
import { ProjectDialog } from "./project-dialog";

export const instant = false;
export const metadata: Metadata = { title: "Team room · Schub" };

// How many check-ins the feed shows
const FEED = 60;

// The team room (supabase/team-room.sql): one per entry, for the people on it. To anyone else this page doesn't
// exist. The owner may open it with no room yet, to start the team's own project.
export default async function RoomPage(props: PageProps<"/teams/[id]/room">) {
  const [{ id }, query] = await Promise.all([props.params, props.searchParams]);
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) notFound();
  const [team, mine] = await Promise.all([
    supabase.from("teams").select("id, title, owner_id, idea_status").eq("id", id).maybeSingle(),
    // Row level security returns only rooms you're in
    supabase.from("entry_members").select(`entry:team_entries!inner(${roomColumns}, team_id)`).eq("user_id", userId).is("left_at", null).eq("entry.team_id", id),
  ]);
  if (!team.data) notFound();
  const isOwner = team.data.owner_id === userId;
  const rooms = ((mine.data ?? []) as unknown as { entry: Room }[]).map((r) => r.entry);
  const { data: day } = await supabase.rpc("my_today");
  const today = String(day);
  const wanted = typeof query.entry === "string" ? query.entry : null;
  const room = wanted ? (rooms.find((r) => r.id === wanted) ?? null) : firstRoom(rooms, today);
  if (!room && (wanted || !isOwner)) notFound();

  const header = (
    <header className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">
        <Link href={`/teams/${id}`} className="hover:text-accent">{team.data.title}</Link>
      </h1>
      <TeamTabs teamId={id} current="room" />
      {rooms.length > 1 && (
        <nav aria-label="Rooms" className="flex flex-wrap gap-2">
          {rooms.map((r) => (
            <Link key={r.id} href={`/teams/${id}/room?entry=${r.id}`} aria-current={r.id === room?.id ? "page" : undefined} className={toggleChipClass(r.id === room?.id)}>
              {roomTitle(r)}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
  // A team has one own project at most, and its owner is always in it
  const canStart = isOwner && !rooms.some((r) => r.opportunity_id === null);

  if (!room) {
    return (
      <ToastProvider>
        <Stage>
          {header}
          <EmptyState icon={MessageSquare} action={<ProjectDialog teamId={id} today={today} />}>
            A room opens when the team enters an event, or starts a project of its own.
          </EmptyState>
        </Stage>
      </ToastProvider>
    );
  }

  const [memberRows, taskRows, links, kickoff, checkins] = await Promise.all([
    supabase.from("entry_members").select("user_id, left_at, person:profiles(name)").eq("entry_id", room.id).order("joined_at"),
    supabase.from("room_tasks").select("id, title, done, assignee, position, source, template_key, removed").eq("entry_id", room.id).order("created_at"),
    supabase.from("team_links").select("id, title, url").eq("team_id", id).order("created_at"),
    supabase.from("room_kickoffs").select("decider_id, chat_url, next_meeting_at").eq("entry_id", room.id).maybeSingle(),
    supabase.from("checkins").select("id, user_id, day, done, next, stuck, person:profiles(name, avatar_url, open_to_collaborate)").eq("entry_id", room.id).order("day", { ascending: false }).order("created_at", { ascending: false }).limit(FEED),
  ]);
  const people = ((memberRows.data ?? []) as unknown as { user_id: string; left_at: string | null; person: { name: string } | null }[]).map((m) => ({
    id: m.user_id,
    name: m.user_id === userId ? "You" : m.person?.name || "Unnamed",
    left: m.left_at !== null,
  }));
  const rows = (taskRows.data ?? []) as TaskRow[];
  const feed = (checkins.data ?? []) as unknown as Checkin[];
  const due = roomDue(room, today);
  const left = due && due >= today ? daysUntil(due, today) : null;
  // How far from the room opening to its deadline: the line under the tabs fills with it
  const span = due ? daysUntil(due, room.created_at.slice(0, 10)) : 0;
  const progress = roomOver(room, today) ? 1 : left !== null && span > 0 ? 1 - left / span : undefined;
  const title = roomTitle(room);
  // Links are the team's: someone who has left it since this room froze doesn't get them (in_team_room)
  const onTeam = isOwner || Boolean((await supabase.rpc("in_team_room", { team: id })).data);

  const ideaOpen = team.data.idea_status === "open";
  // Like links, ideas are the team's: only for who's still on it
  const tasks = checklist(rows, room.status, room.opportunity_id === null, ideaOpen);
  const done = tasks.filter((t) => t.done).length;
  const ideas = ideaOpen && onTeam
    ? await supabase.from("team_ideas").select("id, title, pitch, author_id, author:profiles!author_id(name), team_idea_votes(user_id)").eq("team_id", id).order("created_at")
    : null;

  return (
    <ToastProvider>
      <RoomLive entryId={room.id} />
      <Stage>
        {header}
        <section id="event" aria-label={room.opportunity_id ? "Event" : "Project"} className="flex flex-col gap-4 sm:gap-6">
          <StageHead
            title={room.opportunity ? <Link href={`/opportunities/${room.opportunity.id}`} className="hover:text-accent">{title}</Link> : title}
            label={roomDates(room) && <span className="tabular-nums">{roomDates(room)}</span>}
            progress={progress}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Panel label={left !== null ? "Deadline in" : room.opportunity_id ? "Event" : "Project"} enter={1}>
              <p role="timer" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {left !== null && due ? (
                  <>
                    <span className="font-mono text-3xl font-medium tabular-nums">{daysLabel(left)}</span>
                    <span className="text-sm text-ink2">Deadline {formatDay(due)}</span>
                  </>
                ) : (
                  <span className="text-base text-ink2">{roomOver(room, today) ? "This is over." : "No deadline set."}</span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {isOwner ? (
                  <EntryStatusControl key={`${room.id}:${room.status}`} entryId={room.id} teamTitle={team.data.title} event={room.opportunity} status={room.status} userId={userId} />
                ) : (
                  <EntryStatusLabel status={room.status} />
                )}
                {isOwner && room.opportunity_id === null && <ProjectDialog teamId={id} entryId={room.id} deadline={room.deadline ?? undefined} today={today} />}
              </div>
              {roomFrozen(room, today) && <MonoLabel as="p" tone="muted">The room&apos;s members no longer change</MonoLabel>}
              {canStart && <div><ProjectDialog teamId={id} today={today} /></div>}
            </Panel>
            <Panel as="section" label={`Checklist · ${done} of ${tasks.length}`} enter={1}>
              <h2 id="checklist" className="sr-only">Checklist</h2>
              {offerSubmitted(rows, room.status) && (
                <div role="status" className="flex flex-col gap-3 rounded-md bg-accent-soft p-3">
                  <p className="text-base">
                    {isOwner ? "Submitted? Set the entry to Submitted. The room's members stop changing then." : "Submitted? The team's owner can set the entry to Submitted."}
                  </p>
                  {isOwner && <div><ActionButton size="sm" action={setEntryStatus.bind(null, room.id, "submitted")}>Set to Submitted</ActionButton></div>}
                </div>
              )}
              <Checklist key={room.id} entryId={room.id} tasks={tasks} people={people} />
            </Panel>
          </div>
        </section>

        {/* The database's date, which decides who may answer */}
        {roomFrozen(room, utcToday()) && (
          <AfterEvent
            supabase={supabase}
            teamId={id}
            entryId={room.id}
            status={room.status}
            ownProject={room.opportunity_id === null}
            userId={userId}
            isOwner={isOwner}
            teammates={people.filter((p) => !p.left && p.id !== userId)}
          />
        )}

        <Kickoff entryId={room.id} card={kickoff.data as KickoffCard | null} people={people} />

        {ideas && <Ideas teamId={id} ideas={(ideas.data ?? []) as unknown as Idea[]} userId={userId} isOwner={isOwner} />}

        {onTeam && <Links teamId={id} links={(links.data ?? []) as TeamLink[]} />}

        <Section stacked id="checkins" title="Check-ins">
          <Panel enter={2}>
            <CheckinForm key={room.id} entryId={room.id} today={feed.find((c) => c.user_id === userId && c.day === today)} />
            {feed.length > 0 ? <CheckinFeed checkins={feed} today={today} /> : <p className="text-base text-ink2">No check-ins yet. One a day: done, next, stuck.</p>}
          </Panel>
        </Section>
      </Stage>
    </ToastProvider>
  );
}
