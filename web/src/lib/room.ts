import { dateRange, hasEnded, lastDay } from "@/lib/opportunities";
import type { EntryStatus, TeamEvent } from "@/lib/teams";

// The team room (supabase/team-room.sql)

export const CHECKIN_MAX = 500;
export const TASK_TITLE_MAX = 200;
export const LINK_TITLE_MAX = 80;

// Checklist templates: stable keys, stored on a task's row once someone ticks, assigns or removes it. To translate
// them, add a language to TITLES.
const TITLES = {
  en: {
    kickoff: "Agree who decides and where you'll talk",
    register: "Register on the official page",
    idea: "Pick the idea and what's in scope",
    pick_idea: "Pick your idea",
    plan: "Split the work",
    build: "Build a working demo",
    submit: "Submit",
    present: "Prepare the pitch",
    follow_up: "Collect links to what you submitted",
    record: "Record what you built on the team page",
    award: "Add the award to your profiles",
  },
};
export type TemplateKey = keyof (typeof TITLES)["en"];
export const templateTitle = (key: string, language: keyof typeof TITLES = "en") =>
  Object.hasOwn(TITLES[language], key) ? TITLES[language][key as TemplateKey] : key;
export const isTemplateKey = (key: string): key is TemplateKey => Object.hasOwn(TITLES.en, key);

// Which templates the checklist shows at each status. An own project has nothing to register for. While the team's
// idea is open, picking it comes first, in place of the "idea and scope" task.
export function templateKeys(status: EntryStatus, ownProject: boolean, ideaOpen = false): TemplateKey[] {
  const keys = statusKeys(status, ownProject);
  return ideaOpen ? ["pick_idea", ...keys.filter((k) => k !== "idea")] : keys;
}

function statusKeys(status: EntryStatus, ownProject: boolean): TemplateKey[] {
  if (status === "submitted") return ["present", "follow_up"];
  if (status === "placed") return ["record", "award"];
  if (ownProject) return ["idea", "plan", "build", "submit"];
  return status === "going" ? ["kickoff", "register", "idea"] : ["plan", "build", "submit"];
}

export type TaskRow = { id: string; title: string; done: boolean; assignee: string | null; position: number; source: "template" | "custom"; template_key: string | null; removed: boolean };
// `ref`: the row's id, or the template's key while it has no row yet
// `fixed`: can't be removed ("Pick your idea", while the idea is open)
export type Task = { key: string; ref: { id: string } | { template: TemplateKey }; title: string; done: boolean; assignee: string | null; fixed?: boolean };

// The current status's templates, then earlier templates someone ticked or took, then the team's own tasks
export function checklist(rows: TaskRow[], status: EntryStatus, ownProject: boolean, ideaOpen = false): Task[] {
  const keys = templateKeys(status, ownProject, ideaOpen);
  const byKey = new Map(rows.filter((r) => r.template_key).map((r) => [r.template_key, r]));
  const fromRow = (r: TaskRow): Task => ({ key: r.template_key ?? r.id, ref: { id: r.id }, title: r.template_key ? templateTitle(r.template_key) : r.title, done: r.done, assignee: r.assignee });
  const templates = keys.flatMap((key): Task[] => {
    const row = byKey.get(key);
    if (!row) return [{ key, ref: { template: key }, title: templateTitle(key), done: false, assignee: null, ...(key === "pick_idea" && { fixed: true }) }];
    if (key === "pick_idea") return [{ ...fromRow(row), fixed: true }];
    return row.removed ? [] : [fromRow(row)];
  });
  // "Pick your idea" goes once the team has one
  const earlier = rows.filter((r) => r.template_key && r.template_key !== "pick_idea" && !r.removed && !keys.includes(r.template_key as TemplateKey) && (r.done || r.assignee));
  const custom = rows.filter((r) => r.source === "custom" && !r.removed);
  return [...templates, ...[...earlier, ...custom.sort((a, b) => a.position - b.position)].map(fromRow)];
}

// Ticking "Submit" while the entry isn't submitted yet offers to say it is
export const offerSubmitted = (rows: TaskRow[], status: EntryStatus) =>
  (status === "going" || status === "registered") && rows.some((r) => r.template_key === "submit" && r.done && !r.removed);

export type Room = {
  id: string;
  status: EntryStatus;
  // Only an own project (no event) has one, and it may not be set yet
  deadline: string | null;
  opportunity_id: string | null;
  created_at: string;
  // null for an own project, and for an event that can't be read any more
  opportunity: TeamEvent | null;
};
export const roomColumns = "id, status, deadline, opportunity_id, created_at, opportunity:opportunities(id, title, url, deadline, starts_at, ends_at)";

export const roomTitle = (r: Room) => (r.opportunity_id === null ? "Own project" : (r.opportunity?.title ?? "Event no longer listed"));

// The next date the room counts down to, the same as the reminder's (supabase/team-room.sql): the own project's
// deadline; for an event, the day to apply by while the team is only going, else the event's last day
export function roomDue(r: Room, day: string): string | null {
  if (r.opportunity_id === null) return r.deadline;
  const o = r.opportunity;
  if (!o) return null;
  if (r.status === "going" && o.deadline && o.deadline >= day) return o.deadline;
  return o.ends_at ?? o.deadline ?? o.starts_at;
}

// Over: the own project's deadline, or the event's last day, has passed
export const roomOver = (r: Room, day: string) =>
  r.opportunity_id === null ? r.deadline !== null && r.deadline < day : r.opportunity !== null && hasEnded(r.opportunity, day);

// The member list stops following the team once submitted, placed or over
export const roomFrozen = (r: Room, day: string) => r.status === "submitted" || r.status === "placed" || roomOver(r, day);

export const roomDates = (r: Room) => (r.opportunity ? dateRange(r.opportunity.starts_at, r.opportunity.ends_at) : "");

// The room to open first: the open one due soonest, else the one that ended or was added last
export function firstRoom(rooms: Room[], day: string) {
  const open = rooms.filter((r) => !roomFrozen(r, day)).sort((a, b) => (roomDue(a, day) ?? "9999").localeCompare(roomDue(b, day) ?? "9999"));
  if (open.length > 0) return open[0];
  const last = (r: Room) => (r.opportunity ? (lastDay(r.opportunity) ?? "") : (r.deadline ?? ""));
  return [...rooms].sort((a, b) => last(b).localeCompare(last(a)) || b.created_at.localeCompare(a.created_at))[0] ?? null;
}
