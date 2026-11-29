// "Would you build with them again?" (supabase/build-again.sql, build-again-daily.sql): who answers, who can read it, the daily public count
// from 2 up that leaves out the viewer, and the one prompt per member
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { expectNoChange, expectRefused, service, signedOut, signInAsAdmin, sql, type Client } from "./helpers";

type Person = { id: string; client: Client };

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
  const email = `again-${Date.now()}-${accounts++}@schub.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "password123", email_confirm: true, user_metadata: { name } });
  if (error || !data.user) throw error ?? new Error("No user");
  created.push(data.user.id);
  const client = signedOut();
  ok(await client.auth.signInWithPassword({ email, password: "password123" }));
  return { id: data.user.id, client };
}

let owner: Person, member: Person, second: Person, outsider: Person, admin: Client;
beforeAll(async () => {
  [owner, member, second, outsider] = await Promise.all(["Bea Owner", "Ben Member", "Bo Second", "Bix Outsider"].map(account));
  admin = await signInAsAdmin();
});

afterEach(async () => {
  if (teams.length) ok(await service.from("teams").delete().in("id", teams.splice(0)));
  if (events.length) ok(await service.from("opportunities").delete().in("id", events.splice(0)));
  ok(await service.from("notifications").delete().in("user_id", created));
  ok(await service.from("suspensions").delete().in("user_id", created));
  ok(await service.from("profiles").update({ hidden_at: null }).in("id", created));
  refresh();
});

afterAll(async () => {
  for (const u of created) await service.auth.admin.deleteUser(u).catch(() => {});
});

async function newEvent() {
  const row = must(await service.from("opportunities").insert({ title: `Again ${crypto.randomUUID()}`, type: "hackathon", url: `https://example.com/again/${crypto.randomUUID()}`, deadline: day(5), ends_at: day(10) }).select("id, title").single());
  events.push(row.id);
  return row as { id: string; title: string };
}

// A team of `owner` with `mates` accepted, entered in an event
async function newEntry(mates: Person[] = [member, second], status = "submitted") {
  const team = must(await service.from("teams").insert({ owner_id: owner.id, title: "Again Team", roles: ["Backend", "ML", "Design"] }).select("id").single()).id as string;
  teams.push(team);
  for (const [i, m] of mates.entries()) ok(await service.from("team_applications").insert({ team_id: team, user_id: m.id, role: ["Backend", "ML", "Design"][i], status: "accepted" }));
  const event = await newEvent();
  const entry = must(await service.from("team_entries").insert({ team_id: team, opportunity_id: event.id, status }).select("id").single()).id as string;
  return { team, entry, event };
}

const answer = (from: Person, entry: string, about: Person, yes = true) => from.client.from("build_again").insert({ entry_id: entry, ratee_id: about.id, answer: yes });
const count = async (about: Person, client: Client = outsider.client) => {
  const { data, error } = await client.rpc("build_again_count", { person: about.id });
  if (error) throw new Error(error.message);
  return data as number | null;
};
// The daily job
const refresh = () => sql("select refresh_build_again_counts()");
const allYes = async (client: Client, entry: string) => (await client.rpc("entry_all_yes", { entry })).data;

describe("privacy", () => {
  it("only the rater reads their answers: not the person, a teammate, the owner, an admin or anyone else", async () => {
    const { entry } = await newEntry();
    ok(await answer(member, entry, second, false));
    expect(must(await member.client.from("build_again").select("ratee_id, answer"))).toEqual([{ ratee_id: second.id, answer: false }]);
    for (const client of [second.client, owner.client, outsider.client, admin, signedOut()]) {
      expect((await client.from("build_again").select("*")).data ?? []).toEqual([]);
    }
  });

  it("nobody writes as someone else, about themselves or an outsider, or from outside the entry", async () => {
    const { entry } = await newEntry();
    await expectNoChange(["build_again"], async () => {
      expectRefused(await member.client.from("build_again").insert({ entry_id: entry, rater_id: owner.id, ratee_id: second.id, answer: true }));
      expectRefused(await answer(member, entry, member));
      expectRefused(await answer(member, entry, outsider));
      expectRefused(await answer(outsider, entry, member));
      expectRefused(await signedOut().from("build_again").insert({ entry_id: entry, ratee_id: member.id, answer: true }));
    });
  });

  it("only the rater changes an answer, only the yes or no, and nobody deletes one", async () => {
    const { entry } = await newEntry();
    ok(await answer(member, entry, second, false));
    await expectNoChange(["build_again"], async () => {
      for (const client of [second.client, owner.client, admin]) {
        await client.from("build_again").update({ answer: true }).eq("entry_id", entry);
        await client.from("build_again").delete().eq("entry_id", entry);
      }
      expectRefused(await member.client.from("build_again").update({ ratee_id: owner.id }).eq("entry_id", entry));
      expectRefused(await member.client.from("build_again").delete().eq("entry_id", entry));
    });
    expect(must(await member.client.from("build_again").update({ answer: true }).eq("entry_id", entry).select("answer"))).toEqual([{ answer: true }]);
  });

  it("is closed until the entry is frozen, again if it reopens, and to suspended members", async () => {
    const { entry } = await newEntry([member, second], "going");
    expectRefused(await answer(member, entry, owner));
    ok(await owner.client.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    ok(await answer(member, entry, owner));
    ok(await owner.client.from("team_entries").update({ status: "going" }).eq("id", entry));
    await expectNoChange(["build_again"], () => member.client.from("build_again").update({ answer: false }).eq("entry_id", entry));
    ok(await owner.client.from("team_entries").update({ status: "placed" }).eq("id", entry));
    ok(await service.from("suspensions").insert({ user_id: second.id, reason: "test" }));
    expectRefused(await answer(second, entry, owner));
  });

  it("opens when the event ends, without a status change", async () => {
    const { entry, event } = await newEntry([member], "going");
    ok(await service.from("opportunities").update({ deadline: day(-3), ends_at: day(-1) }).eq("id", event.id));
    ok(await answer(member, entry, owner));
  });
});

describe("the public count", () => {
  it("says nothing below 2, counts people rather than answers, and never a no", async () => {
    const first = await newEntry();
    ok(await answer(member, first.entry, owner));
    ok(await answer(second, first.entry, owner, false));
    refresh();
    expect(await count(owner)).toBeNull();
    // The same person on another entry is still one person
    const again = await newEntry();
    ok(await answer(member, again.entry, owner));
    refresh();
    expect(await count(owner)).toBeNull();
    ok(await answer(second, again.entry, owner));
    refresh();
    for (const client of [outsider.client, signedOut(), owner.client]) expect(await count(owner, client)).toBe(2);
    expect(await count(member)).toBeNull();
  });

  it("leaves out the viewer's own answer, so changing it shows them nothing", async () => {
    const { entry } = await newEntry([member, second, outsider]);
    ok(await answer(member, entry, owner));
    ok(await answer(second, entry, owner));
    refresh();
    // member is one of the two: only one other, so nothing
    expect(await count(owner, member.client)).toBeNull();
    expect(await count(owner, signedOut())).toBe(2);
    ok(await answer(outsider, entry, owner));
    refresh();
    for (const yes of [false, true, false]) {
      ok(await member.client.from("build_again").update({ answer: yes }).eq("entry_id", entry).eq("ratee_id", owner.id));
      refresh();
      expect(await count(owner, member.client)).toBe(2);
    }
    expect(await count(owner, second.client)).toBeNull();
    expect(await count(owner, owner.client)).toBe(2);
  });

  it("changes once a day, not when someone answers", async () => {
    const { entry } = await newEntry([member, second, outsider]);
    ok(await answer(member, entry, owner));
    ok(await answer(second, entry, owner));
    expect(await count(owner, signedOut())).toBeNull();
    refresh();
    expect(await count(owner, signedOut())).toBe(2);
    ok(await answer(outsider, entry, owner));
    ok(await member.client.from("build_again").update({ answer: false }).eq("entry_id", entry));
    ok(await second.client.from("build_again").update({ answer: false }).eq("entry_id", entry));
    expect(await count(owner, signedOut())).toBe(2);
    refresh();
    expect(await count(owner, signedOut())).toBeNull();
    expect(sql("select schedule from cron.job where jobname = 'build-again-counts'")).toBe("17 0 * * *");
  });

  it("keeps who said yes closed to the API, and only the database refreshes it", async () => {
    const { entry } = await newEntry();
    ok(await answer(member, entry, owner));
    refresh();
    for (const client of [owner.client, member.client, admin, signedOut()]) {
      expect((await client.from("build_again_daily").select("*")).error?.code).toBe("42501");
      expect((await client.rpc("refresh_build_again_counts")).error).not.toBeNull();
    }
    expect((await service.rpc("refresh_build_again_counts")).error).not.toBeNull();
    await expectNoChange(["build_again_daily"], async () => {
      expectRefused(await member.client.from("build_again_daily").insert({ ratee_id: member.id, rater_id: owner.id }));
      await member.client.from("build_again_daily").delete().eq("ratee_id", owner.id);
    });
  });

  it("leaves out hidden people, and says nothing about a hidden person to others", async () => {
    const { entry } = await newEntry();
    ok(await answer(member, entry, owner));
    ok(await answer(second, entry, owner));
    refresh();
    ok(await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", second.id));
    expect(await count(owner)).toBeNull();
    ok(await service.from("profiles").update({ hidden_at: null }).eq("id", second.id));
    ok(await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", owner.id));
    expect(await count(owner)).toBeNull();
    expect(await count(owner, signedOut())).toBeNull();
    expect(await count(owner, owner.client)).toBe(2);
  });

  it("drops a deleted account's answers, given and received", async () => {
    const leaver = await account("Bram Leaving");
    const { entry } = await newEntry([member, leaver]);
    ok(await answer(leaver, entry, owner));
    ok(await answer(member, entry, owner));
    ok(await answer(member, entry, leaver));
    refresh();
    expect(await count(owner)).toBe(2);
    ok(await leaver.client.rpc("delete_my_account"));
    expect(await count(owner)).toBeNull();
    for (const table of ["build_again", "build_again_daily"]) {
      expect(sql(`select count(*) from ${table} where rater_id = '${leaver.id}' or ratee_id = '${leaver.id}'`), table).toBe("0");
    }
  });
});

describe("everyone said yes", () => {
  it("only once every pair has, and only members are told", async () => {
    const { entry } = await newEntry();
    const all = [owner, member, second];
    for (const from of all) {
      for (const about of all) {
        if (from === about) continue;
        expect(await allYes(owner.client, entry)).toBe(false);
        ok(await answer(from, entry, about));
      }
    }
    for (const p of all) expect(await allYes(p.client, entry)).toBe(true);
    expect(await allYes(outsider.client, entry)).toBe(false);
    expect(await allYes(admin, entry)).toBe(false);
    expect((await signedOut().rpc("entry_all_yes", { entry })).error).not.toBeNull();
    ok(await member.client.from("build_again").update({ answer: false }).eq("entry_id", entry).eq("ratee_id", owner.id));
    expect(await allYes(owner.client, entry)).toBe(false);
  });

  it("is never true for a team of one", async () => {
    const { entry } = await newEntry([]);
    expect(await allYes(owner.client, entry)).toBe(false);
  });
});

describe("after the event", () => {
  const run = () => sql("select send_after_event_prompts()");
  const prompts = async () => must(await service.from("notifications").select("user_id, message, link").eq("type", "after_event").in("user_id", created));

  it("prompts each member once per entry, once it's frozen", async () => {
    const first = await newEntry([member], "going");
    run();
    expect(await prompts()).toEqual([]);
    ok(await owner.client.from("team_entries").update({ status: "submitted" }).eq("id", first.entry));
    const other = await newEntry([member]);
    run();
    run();
    const sent = await prompts();
    expect(sent.map((n) => `${n.user_id} ${n.link}`).sort()).toEqual(
      [first, other].flatMap((e) => [owner, member].map((p) => `${p.id} /teams/${e.team}/room?entry=${e.entry}`)).sort(),
    );
    expect(sent[0].message).toMatch(/^Wrap up Again .*: say who you'd build with again$/);
    // Reopened and submitted again: still only once
    ok(await owner.client.from("team_entries").update({ status: "going" }).eq("id", first.entry));
    ok(await owner.client.from("team_entries").update({ status: "placed" }).eq("id", first.entry));
    run();
    expect(await prompts()).toHaveLength(4);
  });

  it("waits for a suspension to end, and isn't something the API can run", async () => {
    await newEntry([member]);
    ok(await service.from("suspensions").insert({ user_id: member.id, reason: "test" }));
    run();
    expect((await prompts()).map((n) => n.user_id)).toEqual([owner.id]);
    ok(await service.from("suspensions").delete().eq("user_id", member.id));
    run();
    expect(await prompts()).toHaveLength(2);
    for (const client of [owner.client, service, signedOut()]) expect((await client.rpc("send_after_event_prompts")).error).not.toBeNull();
  });

  it("lets the owner record the project as soon as an entry is submitted", async () => {
    const { team, entry } = await newEntry([member], "going");
    expect(must(await owner.client.rpc("team_project_open", { team }))).toBe(false);
    ok(await owner.client.from("team_entries").update({ status: "submitted" }).eq("id", entry));
    ok(await owner.client.from("team_projects").insert({ team_id: team, title: "Early" }));
  });
});
