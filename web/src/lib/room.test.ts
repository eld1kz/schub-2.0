import { tEn } from "@/i18n/testing";
import { describe, expect, it } from "vitest";
import { checklist, firstRoom, offerSubmitted, roomDue, roomFrozen, type Room, type TaskRow } from "./room";

const day = "2026-06-10";
const row = (fields: Partial<TaskRow>): TaskRow => ({ id: "1", title: "", done: false, assignee: null, position: 0, source: "template", template_key: null, removed: false, ...fields });
const room = (fields: Partial<Room> & { dates?: { deadline?: string; starts_at?: string; ends_at?: string } } = {}): Room => ({
  id: "r", status: "going", deadline: null, opportunity_id: "e", created_at: "2026-01-01",
  opportunity: { id: "e", title: "Event", url: "", deadline: null, starts_at: null, ends_at: null, ...fields.dates },
  ...fields,
});

describe("checklist", () => {
  it("shows the status's templates before anyone touches them, without registering for an own project", () => {
    expect(checklist([], "going", false, false, tEn).map((t) => t.ref)).toEqual([{ template: "kickoff" }, { template: "register" }, { template: "idea" }]);
    expect(checklist([], "going", true, false, tEn).map((t) => t.ref)).toEqual([{ template: "idea" }, { template: "plan" }, { template: "build" }, { template: "submit" }]);
  });

  it("puts picking the idea first while it's open, in place of the idea-and-scope task, and drops it after", () => {
    expect(checklist([], "going", false, true, tEn).map((t) => t.key)).toEqual(["pick_idea", "kickoff", "register"]);
    expect(checklist([], "going", true, true, tEn).map((t) => t.key)).toEqual(["pick_idea", "plan", "build", "submit"]);
    const picked = [row({ template_key: "pick_idea", done: true, removed: true })];
    expect(checklist(picked, "going", false, true, tEn)[0]).toMatchObject({ key: "pick_idea", fixed: true, done: true });
    expect(checklist(picked, "going", false, false, tEn).map((t) => t.key)).toEqual(["kickoff", "register", "idea"]);
  });

  it("keeps what was ticked at an earlier status, hides what was removed, and puts own tasks last", () => {
    const rows = [
      row({ id: "own", source: "custom", title: "Slides", position: 1 }),
      row({ id: "old", template_key: "register", done: true }),
      row({ id: "untouched", template_key: "kickoff" }),
      row({ id: "gone", template_key: "plan", removed: true }),
      row({ id: "built", template_key: "build", assignee: "u" }),
    ];
    expect(checklist(rows, "registered", false, false, tEn).map((t) => t.title)).toEqual(["Build a working demo", "Submit", "Register on the official page", "Slides"]);
  });

  it("offers to set Submitted once Submit is ticked, until it is", () => {
    const rows = [row({ template_key: "submit", done: true })];
    expect(offerSubmitted(rows, "registered")).toBe(true);
    expect(offerSubmitted(rows, "submitted")).toBe(false);
    expect(offerSubmitted([row({ template_key: "submit" })], "registered")).toBe(false);
  });
});

describe("dates", () => {
  it("counts down to the day to apply by while going, then to the event's end", () => {
    const r = room({ dates: { deadline: "2026-06-12", ends_at: "2026-06-20" } });
    expect(roomDue(r, day)).toBe("2026-06-12");
    expect(roomDue({ ...r, status: "registered" }, day)).toBe("2026-06-20");
    expect(roomDue(r, "2026-06-13")).toBe("2026-06-20");
    expect(roomDue(room({ opportunity_id: null, opportunity: null, deadline: "2026-07-01" }), day)).toBe("2026-07-01");
  });

  it("is frozen once submitted or over", () => {
    expect(roomFrozen(room(), day)).toBe(false);
    expect(roomFrozen(room({ status: "submitted" }), day)).toBe(true);
    expect(roomFrozen(room({ dates: { ends_at: "2026-06-09" } }), day)).toBe(true);
    expect(roomFrozen(room({ opportunity_id: null, opportunity: null, deadline: day }), day)).toBe(false);
    expect(roomFrozen(room({ opportunity_id: null, opportunity: null, deadline: "2026-06-09" }), day)).toBe(true);
  });

  it("opens the open room due soonest first, else the latest", () => {
    const soon = room({ id: "soon", dates: { ends_at: "2026-06-15" } });
    const later = room({ id: "later", dates: { ends_at: "2026-07-15" } });
    const over = room({ id: "over", dates: { ends_at: "2026-05-15" } });
    expect(firstRoom([over, later, soon], day)?.id).toBe("soon");
    expect(firstRoom([over], day)?.id).toBe("over");
    expect(firstRoom([], day)).toBeNull();
  });
});
