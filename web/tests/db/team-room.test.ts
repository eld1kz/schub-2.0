// The team room (supabase/team-room.sql): who gets in, when the member list stops changing, and the two reminders
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { expectNoChange, expectRefused, service, signedOut, signInAsAdmin, sql, type Client } from "./helpers";

type Person = { id: string; client: Client };

const roomTables = ["entry_members", "room_tasks", "team_links", "checkins", "room_kickoffs", "room_activity"];
const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const must = <T,>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (r.error || r.data === null || r.data === undefined) throw new Error(r.error?.message ?? "No data");
  return r.data as NonNullable<T>;
};
const ok = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};

const created: string[] = [];
const teams: string[] = [];
const events: string[] = [];
let accounts = 0;
async function account(name: string): Promise<Person> {
  const email = `room-${Date.now()}-${accounts++}@schub.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "password123", email_confirm: true, user_metadata: { name } });
  if (error || !data.user) throw error ?? new Error("No user");
  created.push(data.user.id);
  const client = signedOut();
  ok(await client.auth.signInWithPassword({ email, password: "password123" }));
  return { id: data.user.id, client };
}

let owner: Person, member: Person, second: Person, outsider: Person, applicant: Person, admin: Client;
beforeAll(async () => {
  [owner, member, second, outsider, applicant] = await Promise.all(["Rita Owner", "Milo Member", "Sana Second", "Otto Outsider", "Ada Applicant"].map(account));
  admin = await signInAsAdmin();
});

afterEach(async () => {
  if (teams.length) ok(await service.from("teams").delete().in("id", teams.splice(0)));
  if (events.length) ok(await service.from("opportunities").delete().in("id", events.splice(0)));
  ok(await service.from("notifications").delete().in("user_id", created));
  ok(await service.from("suspensions").delete().in("user_id", created));
  ok(await service.from("profiles").update({ timezone: "", hidden_at: null }).in("id", created));
});

afterAll(async () => {
  for (const u of created) await service.auth.admin.deleteUser(u).catch(() => {});
});

async function newEvent(dates: { deadline?: string; starts_at?: string; ends_at?: string } = { deadline: day(5), ends_at: day(10) }) {
  const row = must(await service.from("opportunities").insert({ title: `Room ${crypto.randomUUID()}`, type: "hackathon", url: `https://example.com/room/${crypto.randomUUID()}`, ...dates }).select("id, title").single());
  events.push(row.id);
  return row as { id: string; title: string };
}

// A team of `owner` with `member` accepted and `applicant` waiting, entered in an event or in its own project
async function newRoom(entry: { opportunity_id?: string; deadline?: string; status?: string } = {}) {
  const team = must(await service.from("teams").insert({ owner_id: owner.id, title: "Room Team", roles: ["Backend", "ML", "Design"] }).select("id").single()).id as string;
  teams.push(team);
  ok(await service.from("team_applications").insert({ team_id: team, user_id: member.id, role: "Backend", status: "accepted" }));
  ok(await service.from("team_applications").insert({ team_id: team, user_id: applicant.id, role: "ML" }));
  const target = entry.deadline ? entry : { opportunity_id: entry.opportunity_id ?? (await newEvent()).id, status: entry.status };
  const id = must(await service.from("team_entries").insert({ team_id: team, ...target }).select("id").single()).id as string;
  return { team, entry: id };
}

const roster = async (entry: string) =>
  must(await service.from("entry_members").select("user_id, role, left_at").eq("entry_id", entry))
    .map((m) => ({ user: m.user_id, role: m.role, left: m.left_at !== null }))
    .sort((a, b) => a.user.localeCompare(b.user));
const on = (...people: [Person, string, boolean?][]) => people.map(([p, role, left = false]) => ({ user: p.id, role, left })).sort((a, b) => a.user.localeCompare(b.user));

// One row in every room table, written by a member
async function fill(team: string, entry: string) {
  ok(await member.client.from("room_tasks").insert({ entry_id: entry, title: "Secret task", assignee: owner.id }));
  ok(await member.client.from("checkins").insert({ entry_id: entry, user_id: member.id, done: "Secret progress", stuck: "Secret problem" }));
  ok(await member.client.from("team_links").insert({ team_id: team, title: "Secret chat", url: "https://example.com/chat" }));
  ok(await member.client.from("room_kickoffs").insert({ entry_id: entry, decider_id: owner.id, chat_url: "https://example.com/group" }));
}

describe("people outside the room", () => {
  it("see nothing, whoever they are", async () => {
    const { team, entry } = await newRoom({ deadline: day(3) });
    await fill(team, entry);
    for (const table of roomTables) expect(must(await member.client.from(table).select("*")).length, table).toBeGreaterThan(0);

    for (const client of [outsider.client, applicant.client, admin, signedOut()]) {
      for (const table of roomTables) expect((await client.from(table).select("*")).data ?? [], table).toEqual([]);
      // Their own project isn't even listed
      expect((await client.from("team_entries").select("id").eq("team_id", team)).data).toEqual([]);
      for (const person of [owner.id, member.id]) {
        expect((await client.rpc("is_entry_member", { entry, person })).data || false).toBe(false);
      }
    }
    expect(must(await member.client.from("team_entries").select("id").eq("team_id", team))).toEqual([{ id: entry }]);
    expect(must(await member.client.rpc("is_entry_member", { entry, person: owner.id }))).toBe(true);
  });

  it("get the same answer for a real room as for one that doesn't exist, and change nothing", async () => {
    const { team, entry } = await newRoom();
    await fill(team, entry);
    const nowhere = crypto.randomUUID();
    const attempts = (client: Client, me: string, e: string, t: string) => [
      client.from("room_tasks").insert({ entry_id: e, title: "Spam" }),
      // Naming a member as assignee or decider mustn't tell them apart from a non-member
      client.from("room_tasks").insert({ entry_id: e, title: "Spam", assignee: owner.id }),
      client.from("room_tasks").insert({ entry_id: e, title: "Spam", assignee: outsider.id }),
      client.from("checkins").insert({ entry_id: e, user_id: me, done: "Spam" }),
      client.from("room_kickoffs").insert({ entry_id: e, decider_id: owner.id }),
      client.from("team_links").insert({ team_id: t, title: "Spam", url: "https://example.com" }),
    ];
    await expectNoChange(roomTables, async () => {
      for (const who of [outsider, applicant]) {
        const real = await Promise.all(attempts(who.client, who.id, entry, team));
        const fake = await Promise.all(attempts(who.client, who.id, nowhere, nowhere));
        real.forEach((r, i) => {
          expect(r.error?.code).toBe("42501");
          expect(fake[i].error?.message).toBe(r.error?.message);
        });
        await who.client.from("room_tasks").update({ done: true }).eq("entry_id", entry);
        await who.client.from("checkins").update({ done: "Hacked" }).eq("entry_id", entry);
        await who.client.from("room_kickoffs").update({ chat_url: "https://example.com/hacked" }).eq("entry_id", entry);
        await who.client.from("team_links").delete().eq("team_id", team);
      }
    });
  });

  it("receive nothing over realtime", async () => {
    const { entry } = await newRoom();
    const listen = async (client: Client) => {
      const seen: string[] = [];
      await client.realtime.setAuth((await client.auth.getSession()).data.session?.access_token);
      const channel = client.channel(`room-test-${crypto.randomUUID()}`);
      for (const table of ["room_tasks", "checkins", "room_activity"]) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, (change) => {
          // Supabase sends deletions to every subscriber, with the primary key alone: a random id that says nothing
          // about whose room it was. The app never deletes from these tables; rows only go with their team or account.
          if (change.eventType !== "DELETE") seen.push(table);
          else expect([Object.keys(change.old), change.new]).toEqual([["id"], {}]);
        });
      }
      await new Promise<void>((resolve, reject) => {
        channel.on("system", {}, (m: { status: string; message: string }) => (m.status === "ok" ? resolve() : reject(new Error(m.message))));
        channel.subscribe((status) => status === "CHANNEL_ERROR" && reject(new Error(status)));
      });
      return { seen, close: () => client.removeChannel(channel) };
    };
    const [mine, theirs] = await Promise.all([listen(member.client), listen(outsider.client)]);
    ok(await owner.client.from("room_tasks").insert({ entry_id: entry, title: "Live task" }));
    ok(await owner.client.from("checkins").insert({ entry_id: entry, user_id: owner.id, done: "Live" }));
    await expect.poll(() => new Set(mine.seen), { timeout: 15_000 }).toEqual(new Set(["room_tasks", "checkins", "room_activity"]));
    await new Promise((r) => setTimeout(r, 1000));
    expect(theirs.seen).toEqual([]);
    await Promise.all([mine.close(), theirs.close()]);
  });
});

describe("who is on an entry", () => {
  const accept = (team: string, p: Person, role: string) => service.from("team_applications").upsert({ team_id: team, user_id: p.id, role, status: "accepted" }, { onConflict: "team_id,user_id" });
  const leave = (team: string, p: Person) => p.client.from("team_applications").delete().eq("team_id", team).eq("user_id", p.id);

  it("follows the team while it's going or registered", async () => {
    const { team, entry } = await newRoom();
    expect(await roster(entry)).toEqual(on([owner, "Lead"], [member, "Backend"]));
    ok(await owner.client.from("team_applications").update({ status: "accepted" }).eq("team_id", team).eq("user_id", applicant.id));
    ok(await owner.client.from("team_entries").update({ status: "registered" }).eq("id", entry));
    ok(await member.client.from("room_tasks").insert({ entry_id: entry, title: "Unfinished", assignee: member.id }));
    ok(await leave(team, member));
    expect(await roster(entry)).toEqual(on([owner, "Lead"], [member, "Backend", true], [applicant, "ML"]));
    // Out of the room, and off what they hadn't finished
    expect((await member.client.from("room_tasks").select("id").eq("entry_id", entry)).data).toEqual([]);
    expect(must(await service.from("room_tasks").select("assignee").eq("entry_id", entry))).toEqual([{ assignee: null }]);
    ok(await accept(team, member, "Design"));
    expect(await roster(entry)).toEqual(on([owner, "Lead"], [member, "Design"], [applicant, "ML"]));

    const log = must(await service.from("room_activity").select("kind, actor_id").eq("entry_id", entry));
    const kinds = (p: Person) => log.filter((l) => l.actor_id === p.id && ["joined", "left"].includes(l.kind)).map((l) => l.kind).sort();
    expect(kinds(member)).toEqual(["joined", "joined", "left"]);
    expect(log).toContainEqual({ kind: "status", actor_id: owner.id });
  });

  it("is frozen once submitted, and follows the team again if that's undone", async () => {
    const { team, entry } = await newRoom();
    ok(await owner.client.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    await expectNoChange(["entry_members"], async () => {
      ok(await accept(team, second, "Design"));
      ok(await leave(team, member));
    });
    // Still in the room they submitted from; the newcomer isn't
    expect(must(await member.client.from("room_activity").select("id").eq("entry_id", entry)).length).toBeGreaterThan(0);
    expect((await second.client.from("entry_members").select("user_id").eq("entry_id", entry)).data).toEqual([]);
    // Links belong to the team, which they've left
    ok(await owner.client.from("team_links").insert({ team_id: team, title: "New chat", url: "https://example.com/new" }));
    expect((await member.client.from("team_links").select("id").eq("team_id", team)).data).toEqual([]);

    ok(await owner.client.from("team_entries").update({ status: "registered" }).eq("id", entry));
    expect(await roster(entry)).toEqual(on([owner, "Lead"], [member, "Backend", true], [second, "Design"]));
  });

  it("is frozen once the event ends, whatever the status", async () => {
    const event = await newEvent();
    const { team, entry } = await newRoom({ opportunity_id: event.id });
    ok(await service.from("opportunities").update({ deadline: day(-3), ends_at: day(-1) }).eq("id", event.id));
    await expectNoChange(["entry_members"], async () => {
      ok(await accept(team, second, "Design"));
      ok(await leave(team, member));
      ok(await owner.client.from("team_entries").update({ status: "registered" }).eq("id", entry));
    });
    // Moved later again: open, and caught up
    ok(await service.from("opportunities").update({ ends_at: day(7) }).eq("id", event.id));
    expect(await roster(entry)).toEqual(on([owner, "Lead"], [member, "Backend", true], [second, "Design"]));
  });

  it("an own project is frozen once its deadline has passed; only the owner sets one", async () => {
    const { team, entry } = await newRoom({ deadline: day(3) });
    expectRefused(await member.client.from("team_entries").insert({ team_id: team, deadline: day(3) }));
    await expectNoChange(["team_entries"], async () => {
      await member.client.from("team_entries").update({ deadline: day(30) }).eq("id", entry);
      // One own project per team, always with a deadline; events never have their own
      expectRefused(await owner.client.from("team_entries").insert({ team_id: team, deadline: day(9) }));
      expectRefused(await owner.client.from("team_entries").update({ deadline: null }).eq("id", entry));
    });
    ok(await service.from("team_entries").update({ deadline: day(-1) }).eq("id", entry));
    await expectNoChange(["entry_members"], async () => ok(await accept(team, second, "Design")));
    ok(await owner.client.from("team_entries").update({ deadline: day(4) }).eq("id", entry));
    expect((await roster(entry)).map((m) => m.user)).toContain(second.id);
    // It doesn't stop the team recording what it built
    expect(must(await owner.client.rpc("team_project_open", { team }))).toBe(true);
  });

  it("goes along when a leaving owner's team is handed over, and keeps the log without them", async () => {
    const leaving = await account("Lena Leaving");
    const team = must(await service.from("teams").insert({ owner_id: leaving.id, title: "Handover Room", roles: ["Backend"] }).select("id").single()).id;
    teams.push(team);
    ok(await service.from("team_applications").insert({ team_id: team, user_id: member.id, role: "Backend", status: "accepted" }));
    const entry = must(await service.from("team_entries").insert({ team_id: team, deadline: day(3) }).select("id").single()).id;
    ok(await leaving.client.from("room_tasks").insert({ entry_id: entry, title: "Hers", assignee: leaving.id }));
    ok(await leaving.client.from("room_tasks").insert({ entry_id: entry, title: "Done for him", assignee: member.id, done: true }));
    ok(await leaving.client.from("checkins").insert({ entry_id: entry, user_id: leaving.id, done: "Bye" }));
    ok(await leaving.client.from("room_kickoffs").insert({ entry_id: entry, decider_id: leaving.id }));

    ok(await leaving.client.rpc("delete_my_account"));

    expect(await roster(entry)).toEqual(on([member, "Lead"]));
    expect(must(await service.from("checkins").select("id").eq("entry_id", entry))).toEqual([]);
    expect(must(await service.from("room_kickoffs").select("decider_id").eq("entry_id", entry))).toEqual([{ decider_id: null }]);
    const log = must(await service.from("room_activity").select("kind, actor_id").eq("entry_id", entry));
    expect(log.filter((l) => l.actor_id === leaving.id)).toEqual([]);
    expect(log).toContainEqual({ kind: "left", actor_id: null });
    expect(log.filter((l) => l.actor_id === member.id && l.kind === "left")).toEqual([]);
  });
});

describe("in the room", () => {
  it("one check-in a day, dated where the writer is, and only today's can be edited", async () => {
    const { entry } = await newRoom();
    ok(await member.client.rpc("set_my_timezone", { zone: "Pacific/Kiritimati" }));
    const write = () => member.client.from("checkins").insert({ entry_id: entry, user_id: member.id, done: "A", next: "B" });
    ok(await write());
    expect((await write()).error?.code).toBe("23505");
    const today = must(await member.client.rpc("my_today"));
    expect(today).toBe(sql("select (now() at time zone 'Pacific/Kiritimati')::date"));
    expect(must(await service.from("checkins").select("day").eq("entry_id", entry))).toEqual([{ day: today }]);

    ok(await service.from("checkins").insert({ entry_id: entry, user_id: owner.id, day: day(-2), done: "Old" }));
    await expectNoChange(["checkins"], async () => {
      expectRefused(await member.client.from("checkins").insert({ entry_id: entry, user_id: member.id, day: day(-3), done: "Backdated" }));
      expectRefused(await member.client.from("checkins").insert({ entry_id: entry, user_id: owner.id, done: "As someone else" }));
      await owner.client.from("checkins").update({ done: "Rewritten" }).eq("entry_id", entry).eq("user_id", owner.id);
      await owner.client.from("checkins").update({ done: "Not mine" }).eq("entry_id", entry).eq("user_id", member.id);
      await member.client.from("checkins").delete().eq("entry_id", entry);
    });
  });

  it("assigns only people in the room, takes only web links, and nobody writes the log or the member list", async () => {
    const { team, entry } = await newRoom();
    await fill(team, entry);
    await expectNoChange(["room_tasks", "team_links", "room_kickoffs", "room_activity", "entry_members"], async () => {
      expectRefused(await member.client.from("room_tasks").update({ assignee: outsider.id }).eq("entry_id", entry));
      expectRefused(await member.client.from("room_kickoffs").update({ decider_id: applicant.id }).eq("entry_id", entry));
      for (const url of ["javascript:alert(1)", "ftp://example.com", "https://exa mple.com"]) {
        expectRefused(await member.client.from("team_links").insert({ team_id: team, title: "Bad", url }));
      }
      expectRefused(await member.client.from("room_tasks").delete().eq("entry_id", entry));
      expectRefused(await member.client.from("room_activity").insert({ entry_id: entry, kind: "joined" }));
      expectRefused(await member.client.from("room_activity").delete().eq("entry_id", entry));
      expectRefused(await service.from("room_activity").update({ kind: "left" }).eq("entry_id", entry));
      expectRefused(await service.from("room_activity").delete().eq("entry_id", entry));
      expectRefused(await member.client.from("entry_members").insert({ entry_id: entry, user_id: outsider.id, role: "Spy" }));
      expectRefused(await member.client.from("entry_members").update({ left_at: null }).eq("entry_id", entry));
    });
  });

  it("a suspended member reads but can't write", async () => {
    const { team, entry } = await newRoom();
    await fill(team, entry);
    ok(await service.from("suspensions").insert({ user_id: member.id, reason: "Test" }));
    for (const table of roomTables) expect(must(await member.client.from(table).select("*")).length, table).toBeGreaterThan(0);
    await expectNoChange([...roomTables, "profiles"], async () => {
      expectRefused(await member.client.from("room_tasks").insert({ entry_id: entry, title: "No" }));
      await member.client.from("room_tasks").update({ done: true }).eq("entry_id", entry);
      await member.client.from("checkins").update({ done: "No" }).eq("entry_id", entry);
      await member.client.from("room_kickoffs").update({ chat_url: "" }).eq("entry_id", entry);
      await member.client.from("team_links").delete().eq("team_id", team);
      await member.client.rpc("set_my_timezone", { zone: "Asia/Seoul" });
    });
  });

  it("hidden: a team's room stays with its current members; a person's check-ins are theirs alone", async () => {
    const { team, entry } = await newRoom();
    await fill(team, entry);
    ok(await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", member.id));
    expect((await owner.client.from("checkins").select("id").eq("entry_id", entry)).data).toEqual([]);
    expect((await owner.client.from("room_activity").select("id").eq("entry_id", entry).eq("actor_id", member.id)).data).toEqual([]);
    expect(must(await member.client.from("checkins").select("id").eq("entry_id", entry))).toHaveLength(1);

    ok(await owner.client.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    ok(await service.from("team_applications").delete().eq("team_id", team).eq("user_id", member.id));
    ok(await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", team));
    for (const table of roomTables) expect((await member.client.from(table).select("*")).data, table).toEqual([]);
    expect(must(await owner.client.from("room_tasks").select("id").eq("entry_id", entry))).toHaveLength(1);
  });

  it("keeps the time zone private and refuses made-up ones", async () => {
    const before = must(await service.from("profiles").select("updated_at").eq("id", owner.id).single());
    ok(await owner.client.rpc("set_my_timezone", { zone: "Asia/Kolkata" }));
    expectRefused(await owner.client.rpc("set_my_timezone", { zone: "Mars/Olympus" }));
    expectRefused(await owner.client.from("profiles").update({ timezone: "nope" }).eq("id", owner.id));
    for (const client of [owner.client, outsider.client, signedOut()]) expectRefused(await client.from("profiles").select("timezone"));
    expect(must(await service.from("profiles").select("timezone, updated_at").eq("id", owner.id).single())).toEqual({ timezone: "Asia/Kolkata", ...before });
  });
});

describe("reminders", () => {
  const reminders = async (type: string, entry: string) =>
    must(await service.from("notifications").select("user_id, message").eq("type", type).like("link", `%${entry}`)).sort((a, b) => a.user_id.localeCompare(b.user_id));
  const to = (message: string, ...people: Person[]) => people.map((p) => ({ user_id: p.id, message })).sort((a, b) => a.user_id.localeCompare(b.user_id));
  const run = (job: "deadline" | "checkin", at: string) => sql(`select send_${job}_reminders('${at}')`);

  it("both jobs are scheduled every 15 minutes", () => {
    expect(sql("select jobname || ' ' || schedule from cron.job where jobname like 'room-%' order by 1")).toBe(
      "room-checkin-reminders */15 * * * *\nroom-deadline-reminders */15 * * * *",
    );
  });

  it("due today: each member once, however often the job runs", async () => {
    const { team, entry } = await newRoom({ deadline: day(1) });
    ok(await service.from("team_applications").insert({ team_id: team, user_id: second.id, role: "Design", status: "accepted" }));
    ok(await service.from("team_applications").delete().eq("team_id", team).eq("user_id", second.id));
    run("deadline", `${day()}T08:00:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual([]);
    run("deadline", `${day(1)}T00:15:00Z`);
    run("deadline", `${day(1)}T00:30:00Z`);
    run("deadline", `${day(1)}T23:45:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual(to("Due within 24 hours: Room Team", owner, member));
  });

  it("due today, for an event: the day to apply by while going, then the last day; nothing once submitted", async () => {
    const event = await newEvent({ deadline: day(1), ends_at: day(4) });
    const { entry } = await newRoom({ opportunity_id: event.id });
    ok(await service.from("suspensions").insert({ user_id: member.id, reason: "Test" }));
    run("deadline", `${day(1)}T08:00:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual(to(`Due within 24 hours: ${event.title}`, owner));

    ok(await service.from("notifications").delete().in("user_id", created));
    ok(await service.from("team_entries").update({ status: "registered" }).eq("id", entry));
    run("deadline", `${day(1)}T08:00:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual([]);
    ok(await service.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    run("deadline", `${day(4)}T08:00:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual([]);
    ok(await service.from("team_entries").update({ status: "registered" }).eq("id", entry));
    run("deadline", `${day(4)}T08:00:00Z`);
    expect(await reminders("room_deadline", entry)).toEqual(to(`Due within 24 hours: ${event.title}`, owner));
  });

  it("check-in: from 20:00 where you are, once, and only if you haven't posted", async () => {
    const { team, entry } = await newRoom();
    ok(await service.from("team_applications").insert({ team_id: team, user_id: second.id, role: "Design", status: "accepted" }));
    // 20:00 in Kolkata is 14:30 UTC. Second has posted; the applicant isn't on the team
    ok(await service.from("profiles").update({ timezone: "Asia/Kolkata" }).in("id", [owner.id, member.id, second.id, applicant.id]));
    ok(await service.from("checkins").insert({ entry_id: entry, user_id: second.id, day: day(), done: "Posted" }));
    run("checkin", `${day()}T14:15:00Z`);
    expect(await reminders("room_checkin", entry)).toEqual([]);
    run("checkin", `${day()}T14:30:00Z`);
    run("checkin", `${day()}T14:45:00Z`);
    expect(await reminders("room_checkin", entry)).toEqual(to("Post today's check-in for Room Team", owner, member));

    // A second room the same day adds nothing; yesterday's reminder, less than a day old, doesn't block today's
    const other = await newRoom();
    run("checkin", `${day()}T15:00:00Z`);
    expect(await reminders("room_checkin", other.entry)).toEqual([]);
    sql(`update notifications set created_at = now() - interval '23 hours' where type = 'room_checkin' and user_id = '${owner.id}'`);
    run("checkin", `${day()}T15:15:00Z`);
    expect(must(await service.from("notifications").select("id").eq("type", "room_checkin").eq("user_id", owner.id))).toHaveLength(2);
  });

  it("check-in: not without a time zone, while suspended, or once the entry is frozen", async () => {
    const { entry } = await newRoom();
    ok(await service.from("profiles").update({ timezone: "UTC" }).eq("id", member.id));
    ok(await service.from("suspensions").insert({ user_id: member.id, reason: "Test" }));
    run("checkin", `${day()}T20:30:00Z`);
    expect(await reminders("room_checkin", entry)).toEqual([]);
    ok(await service.from("suspensions").delete().eq("user_id", member.id));
    ok(await service.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    run("checkin", `${day()}T20:30:00Z`);
    expect(await reminders("room_checkin", entry)).toEqual([]);
  });
});
