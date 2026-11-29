// Holes found in the second security review, closed by supabase/daily-caps.sql and supabase/moderation.sql.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SEEDED_ADMIN_FACTOR, totp } from "../totp";
import { A, B, adminWithoutCode, expectRefused, id, service, signInAs, signInAsAdmin, signedOut, sql, teamId, type Client } from "./helpers";

const users: string[] = [];
const teams: string[] = [];
const events: string[] = [];

afterEach(async () => {
  for (const t of teams.splice(0)) await service.from("teams").delete().eq("id", t);
  for (const e of events.splice(0)) await service.from("opportunities").delete().eq("id", e);
  for (const u of users.splice(0)) await service.auth.admin.deleteUser(u);
});

// Fresh accounts, so nothing here touches the seeded students' caps or notifications
async function freshUser() {
  const email = `sec-${crypto.randomUUID()}@schub.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "password123", email_confirm: true, user_metadata: { name: "Security Test" } });
  if (error || !data.user) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
}
async function freshMember() {
  const user = await freshUser();
  const client = signedOut();
  const { error } = await client.auth.signInWithPassword({ email: user.email, password: "password123" });
  if (error) throw error;
  return { ...user, client };
}
const freshPeople = async (n: number) => {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) ids.push((await freshUser()).id);
  return ids;
};
async function newTeams(owner: string, n: number) {
  const { data, error } = await service.from("teams").insert(Array.from({ length: n }, (_, i) => ({ owner_id: owner, title: `Security team ${i}`, roles: ["Frontend"] }))).select("id");
  if (error) throw error;
  const ids = data.map((t) => t.id as string);
  teams.push(...ids);
  return ids;
}
async function newEvents(n: number) {
  const { data, error } = await service
    .from("opportunities")
    .insert(Array.from({ length: n }, () => ({ title: crypto.randomUUID(), type: "hackathon", url: `https://example.com/${crypto.randomUUID()}`, deadline: "2030-01-01" })))
    .select("id");
  if (error) throw error;
  const ids = data.map((e) => e.id as string);
  events.push(...ids);
  return ids;
}

const longAgo = "2000-01-01T00:00:00Z";
const isRecent = (iso: string) => Math.abs(Date.now() - Date.parse(iso)) < 60_000;

describe("High: daily caps can't be dodged (daily-caps.sql)", () => {
  it("the database dates new rows itself, whatever the client sends", async () => {
    const me = await freshMember();
    const [other] = await freshPeople(1);
    const [theirs] = await newTeams(B, 1);
    const [event] = await newEvents(1);

    const check = async (insert: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
      const { data, error } = await insert;
      expect(error).toBeNull();
      expect(isRecent((data as { created_at: string }).created_at)).toBe(true);
    };
    await check(me.client.from("connections").insert({ sender_id: me.id, receiver_id: other, created_at: longAgo }).select("created_at").single());
    await check(me.client.from("team_applications").insert({ team_id: theirs, user_id: me.id, role: "Frontend", created_at: longAgo }).select("created_at").single());
    const mine = await me.client.from("teams").insert({ owner_id: me.id, title: "Backdated team", roles: ["Backend"], created_at: "2099-01-01T00:00:00Z" }).select("id, created_at").single();
    expect(mine.error).toBeNull();
    teams.push(mine.data!.id);
    expect(isRecent(mine.data!.created_at)).toBe(true);
    await check(me.client.from("team_entries").insert({ team_id: mine.data!.id, opportunity_id: event, created_at: "2099-01-01T00:00:00Z" }).select("created_at").single());
    const added = await me.client
      .from("opportunities")
      .insert({ title: crypto.randomUUID(), type: "hackathon", url: "https://example.com/backdated", deadline: "2030-02-01", submitted_by: me.id, created_at: longAgo })
      .select("id, created_at")
      .single();
    expect(added.error).toBeNull();
    events.push(added.data!.id);
    expect(isRecent(added.data!.created_at)).toBe(true);

    const award = (await me.client.from("awards").insert({ user_id: me.id, placement: "Winner", event_name: "Caps", awarded_on: "2025-01-01" }).select("id").single()).data!.id;
    await service.from("connections").update({ status: "accepted" }).eq("sender_id", me.id).eq("receiver_id", other);
    await check(me.client.from("award_teammates").insert({ award_id: award, user_id: other, created_at: longAgo }).select("created_at").single());
  });

  it("withdrawing connection requests doesn't free up the 20 a day", async () => {
    const me = await freshMember();
    const people = await freshPeople(21);
    for (const person of people.slice(0, 20)) {
      expect((await me.client.from("connections").insert({ sender_id: me.id, receiver_id: person })).error).toBeNull();
      await me.client.from("connections").delete().eq("sender_id", me.id).eq("receiver_id", person);
    }
    const { error } = await me.client.from("connections").insert({ sender_id: me.id, receiver_id: people[20] });
    expect(error?.message).toContain("20 connection requests a day");
  });

  it("withdrawing applications doesn't free up the 10 a day", async () => {
    const me = await freshMember();
    // One owner per team: each of them would be notified
    const owners = await freshPeople(11);
    const theirs: string[] = [];
    for (const owner of owners) theirs.push(...(await newTeams(owner, 1)));
    for (const team of theirs.slice(0, 10)) {
      expect((await me.client.from("team_applications").insert({ team_id: team, user_id: me.id, role: "Frontend" })).error).toBeNull();
      await me.client.from("team_applications").delete().eq("team_id", team).eq("user_id", me.id);
    }
    const { error } = await me.client.from("team_applications").insert({ team_id: theirs[10], user_id: me.id, role: "Frontend" });
    expect(error?.message).toContain("10 teams a day");
  });

  it("untagging doesn't free up the 20 award tags a day", async () => {
    const me = await freshMember();
    const people = await freshPeople(21);
    await service.from("connections").insert(people.map((person) => ({ sender_id: person, receiver_id: me.id, status: "accepted" })));
    const award = (await me.client.from("awards").insert({ user_id: me.id, placement: "Winner", event_name: "Caps", awarded_on: "2025-01-01" }).select("id").single()).data!.id;
    for (const person of people.slice(0, 20)) {
      expect((await me.client.from("award_teammates").insert({ award_id: award, user_id: person })).error).toBeNull();
      await me.client.from("award_teammates").delete().eq("award_id", award).eq("user_id", person);
    }
    const { error } = await me.client.from("award_teammates").insert({ award_id: award, user_id: people[20] });
    expect(error?.message).toContain("20 people a day");
  });

  it("requests sent all at once stop at the cap too", async () => {
    const me = await freshMember();
    const people = await freshPeople(30);
    await Promise.all(people.map((person) => me.client.from("connections").insert({ sender_id: me.id, receiver_id: person })));
    expect((await service.from("connections").select("id").eq("sender_id", me.id)).data).toHaveLength(20);
  });
});

describe("an admin signed in without their code stays without admin powers", () => {
  it("can't add a second authenticator of their own, or remove the real one", async () => {
    const client = await adminWithoutCode();
    const enrolled = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "Intruder" });
    try {
      if (enrolled.data?.type === "totp") await client.auth.mfa.challengeAndVerify({ factorId: enrolled.data.id, code: totp(enrolled.data.totp.secret) });
      expect(enrolled.error).not.toBeNull();
      expect((await client.auth.mfa.unenroll({ factorId: SEEDED_ADMIN_FACTOR })).error).not.toBeNull();
      expect((await client.rpc("is_admin")).data).toBe(false);
    } finally {
      if (enrolled.data) await service.auth.admin.mfa.deleteFactor({ userId: id(20), id: enrolled.data.id });
    }
  });
});

describe("Medium: hidden content, reports and entries (moderation.sql)", () => {
  it("signed-out visitors can't read a hidden person or team from the API", async () => {
    await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", id(13));
    await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", teamId(5));
    try {
      const [person, team] = await Promise.all([
        signedOut().from("profiles").select("name, bio").eq("id", id(13)),
        signedOut().from("teams").select("title, description").eq("id", teamId(5)),
      ]);
      expect(person.data).toEqual([]);
      expect(team.data).toEqual([]);
    } finally {
      await service.from("profiles").update({ hidden_at: null }).eq("id", id(13));
      await service.from("teams").update({ hidden_at: null }).eq("id", teamId(5));
    }
  });

  it("a hidden person isn't listed among someone's connections", async () => {
    // Student 3 is an accepted connection of A
    await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", id(3));
    try {
      const { data, error } = await signedOut().rpc("connections_of", { profile_id: A });
      expect(error).toBeNull();
      expect((data as { id: string }[]).map((p) => p.id)).not.toContain(id(3));
    } finally {
      await service.from("profiles").update({ hidden_at: null }).eq("id", id(3));
    }
  });

  it("a featured event is never hidden by reports", async () => {
    const [event] = await newEvents(1);
    await service.from("opportunities").update({ featured: true }).eq("id", event);
    for (const n of [3, 9, 11, 12]) expect((await service.from("reports").insert({ target_type: "event", target_id: event, reporter_id: id(n), reason: "fake" })).error).toBeNull();
    expect((await service.from("opportunities").select("status").eq("id", event).single()).data?.status).toBe("live");
  });

  it("the 10 entries a day count across an owner's teams", async () => {
    const me = await freshMember();
    const [first, second] = await newTeams(me.id, 2);
    const targets = await newEvents(11);
    for (const [i, event] of targets.slice(0, 10).entries()) {
      expect((await me.client.from("team_entries").insert({ team_id: i < 5 ? first : second, opportunity_id: event })).error).toBeNull();
    }
    const { error } = await me.client.from("team_entries").insert({ team_id: second, opportunity_id: targets[10] });
    expect(error?.message).toContain("10 events a day");
  });

  it("a member can file at most 20 reports a day", async () => {
    const me = await freshMember();
    const targets = await newEvents(21);
    const results = [];
    for (const target of targets) results.push(await me.client.from("reports").insert({ target_type: "event", target_id: target, reporter_id: me.id, reason: "fake" }));
    expect(results.at(-1)?.error).not.toBeNull();
  });

  it("three brand-new accounts can't take an event off the site", async () => {
    const [event] = await newEvents(1);
    for (let i = 0; i < 3; i++) {
      const sock = await freshMember();
      await sock.client.from("reports").insert({ target_type: "event", target_id: event, reporter_id: sock.id, reason: "fake" });
    }
    expect((await service.from("opportunities").select("status").eq("id", event).single()).data?.status).toBe("live");
  });

  it("a team can enter at most 10 events a day", async () => {
    const me = await freshMember();
    const [mine] = await newTeams(me.id, 1);
    const targets = await newEvents(11);
    const results = [];
    for (const event of targets) results.push(await me.client.from("team_entries").insert({ team_id: mine, opportunity_id: event }));
    expect(results.at(-1)?.error).not.toBeNull();
  });
});

describe("Low (moderation.sql)", () => {
  it("after an event is restored, one more report doesn't hide it again", async () => {
    const [event] = await newEvents(1);
    const status = async () => (await service.from("opportunities").select("status").eq("id", event).single()).data?.status;
    // Seeded students are older than 7 days
    const report = (n: number) => service.from("reports").insert({ target_type: "event", target_id: event, reporter_id: id(n), reason: "fake" });
    for (const n of [3, 9, 11]) await report(n);
    expect(await status()).toBe("hidden");
    expect((await (await signInAsAdmin()).rpc("admin_restore", { kind: "event", target: event })).error).toBeNull();
    expect((await report(12)).error).toBeNull();
    expect(await status()).toBe("live");
  });

  it("an owner can't delete a team an admin hid", async () => {
    const me = await freshMember();
    const [mine] = await newTeams(me.id, 1);
    await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", mine);
    await me.client.from("teams").delete().eq("id", mine);
    expect((await service.from("teams").select("id").eq("id", mine)).data).toHaveLength(1);
  });

  it("a submitter can't delete an event an admin removed", async () => {
    const me = await freshMember();
    const [event] = await newEvents(1);
    await service.from("opportunities").update({ submitted_by: me.id, status: "removed" }).eq("id", event);
    await me.client.from("opportunities").delete().eq("id", event);
    expect((await service.from("opportunities").select("id").eq("id", event)).data).toHaveLength(1);
  });

  it("a suspended member can't change their photo through their account details", async () => {
    const me = await freshMember();
    await service.from("suspensions").insert({ user_id: me.id, reason: "Test" });
    expectRefused(await me.client.from("profiles").update({ headline: "x" }).eq("id", me.id).select());
    await me.client.auth.updateUser({ data: { avatar_url: "https://avatars.githubusercontent.com/u/1" } });
    expect((await service.from("profiles").select("avatar_url").eq("id", me.id).single()).data?.avatar_url).toBe("");
  });

  it("a signed-out visitor can't add to the visit counts directly", async () => {
    expect((await signedOut().rpc("count_visit", { source: "story" })).error).not.toBeNull();
  });
});

// Student 3 (an accepted connection of A) is hidden, as is a team with one accepted member and one applicant
describe("what a hidden person or team still shows (moderation.sql)", () => {
  const hiddenPerson = id(3);

  async function setUp() {
    const [owner, member, applicant, stranger] = [await freshMember(), await freshMember(), await freshMember(), await freshMember()];
    const [team] = await newTeams(owner.id, 1);
    const [event] = await newEvents(1);
    await service.from("team_entries").insert({ team_id: team, opportunity_id: event });
    const joined = await service.from("team_applications").insert([
      { team_id: team, user_id: member.id, role: "Frontend", status: "accepted" },
      { team_id: team, user_id: applicant.id, role: "Frontend", status: "pending" },
    ]);
    expect(joined.error).toBeNull();
    expect((await service.from("team_projects").insert({ team_id: team, title: "Hidden build" })).error).toBeNull();
    return { owner, member, applicant, stranger, team, event };
  }
  const seen = async (client: Client, team: string) => {
    const read = async (table: string, column: string) => ((await client.from(table).select("*").eq(column, team)).data ?? []).length;
    return [await read("teams", "id"), await read("team_entries", "team_id"), await read("team_applications", "team_id"), await read("team_projects", "team_id")];
  };

  it("a hidden team, its entries, members and project are for its owner, members and admins", async () => {
    const t = await setUp();
    await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", t.team);
    for (const client of [signedOut(), t.stranger.client, t.applicant.client]) expect(await seen(client, t.team)).toEqual([0, 0, 0, 0]);
    expect(await seen(t.owner.client, t.team)).toEqual([1, 1, 2, 1]);
    // A member sees accepted rows, as for any team
    expect(await seen(t.member.client, t.team)).toEqual([1, 1, 1, 1]);
    expect(await seen(await signInAsAdmin(), t.team)).toEqual([1, 1, 1, 1]);
    expectRefused(await t.owner.client.from("team_applications").insert({ team_id: t.team, user_id: id(3), role: "Frontend", direction: "invite" }));
  });

  it("a hidden person's applications go, and their membership stays without them", async () => {
    const t = await setUp();
    await service.from("profiles").update({ hidden_at: new Date().toISOString() }).in("id", [t.member.id, t.applicant.id]);
    const { data } = await t.owner.client.from("team_applications").select("user_id, status, person:profiles(name)").eq("team_id", t.team);
    expect(data).toEqual([{ user_id: t.member.id, status: "accepted", person: null }]);
    // Themselves, nothing changes
    expect((await t.applicant.client.from("team_applications").select("id").eq("team_id", t.team)).data?.length).toBe(2);
  });

  it("a hidden confirmed member still stops the owner deleting the project", async () => {
    const t = await setUp();
    await service.from("team_project_members").update({ status: "confirmed" }).eq("user_id", t.member.id);
    await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", t.member.id);
    await t.owner.client.from("team_projects").delete().eq("team_id", t.team);
    expect((await service.from("team_projects").select("id").eq("team_id", t.team)).data).toHaveLength(1);
  });

  it("their rows, contact details, name and place among your connections go too", async () => {
    const userA = await signInAs(1);
    const rowsOf = async (client: Client) => {
      const counts: Record<string, number> = {};
      for (const table of ["profiles", "experiences", "projects", "opportunity_participants", "awards"]) {
        counts[table] = ((await client.from(table).select(table === "profiles" ? "id" : "user_id").eq(table === "profiles" ? "id" : "user_id", hiddenPerson)).data ?? []).length;
      }
      return counts;
    };
    const before = await rowsOf(signedOut());
    expect(before.profiles).toBe(1);
    expect(before.opportunity_participants).toBeGreaterThan(0);
    expect((await userA.rpc("contact_for", { profile_id: hiddenPerson })).data).toHaveLength(1);
    await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", hiddenPerson);
    try {
      for (const client of [signedOut(), userA]) expect(Object.values(await rowsOf(client)).every((n) => n === 0)).toBe(true);
      expect((await userA.rpc("contact_for", { profile_id: hiddenPerson })).data).toEqual([]);
      expect(((await userA.rpc("tag_candidates")).data as { id: string }[]).map((p) => p.id)).not.toContain(hiddenPerson);
      expect((await userA.rpc("display_name", { profile_id: hiddenPerson })).data).toBe("Someone");
      expect((await signedOut().rpc("connections_of", { profile_id: hiddenPerson })).data).toEqual([]);
      // They and admins still see it all
      for (const client of [await signInAs(3), await signInAsAdmin()]) expect(await rowsOf(client)).toEqual(before);
    } finally {
      await service.from("profiles").update({ hidden_at: null }).eq("id", hiddenPerson);
    }
  });
});

describe("deleting an account (leaving.sql)", () => {
  // A hidden person who owns a hidden team and an unhidden one with nobody else on them, was reported along with
  // both, reported someone, and is in the admin log
  async function setUp() {
    const me = await freshMember();
    const [hidden, open] = await newTeams(me.id, 2);
    const admin = await signInAsAdmin();
    const marker = `leaving ${crypto.randomUUID()}`;
    const report = async (target_type: string, target_id: string, reporter_id: string) =>
      expect((await service.from("reports").insert({ target_type, target_id, reporter_id, reason: "spam", note: marker })).error).toBeNull();
    await report("person", me.id, id(2));
    await report("team", hidden, id(2));
    await report("team", open, id(3));
    await report("person", id(4), me.id);
    expect((await admin.rpc("admin_hide", { kind: "person", target: me.id, reason: marker })).error).toBeNull();
    expect((await admin.rpc("admin_hide", { kind: "team", target: hidden, reason: marker })).error).toBeNull();
    return { me, hidden, open, marker };
  }

  async function check({ me, hidden, open, marker }: Awaited<ReturnType<typeof setUp>>) {
    expect((await service.from("profiles").select("id").eq("id", me.id)).data).toEqual([]);
    const reports = (await service.from("reports").select("target_type, target_id, reporter_id").eq("note", marker)).data ?? [];
    expect(reports).toHaveLength(4);
    const log = (await service.from("admin_actions").select("target_type, target_id").eq("reason", marker)).data ?? [];
    expect(log).toHaveLength(2);
    expect(JSON.stringify([reports, log])).not.toContain(me.id);
    // One stand-in for the person, the same in the report and the log
    const alias = log.find((l) => l.target_type === "person")!.target_id;
    expect(reports).toContainEqual({ target_type: "person", target_id: alias, reporter_id: id(2) });
    expect(reports).toContainEqual({ target_type: "person", target_id: id(4), reporter_id: null });
    expect(reports.filter((r) => r.target_type === "team").map((r) => r.target_id).sort()).toEqual([hidden, open].sort());
    await service.from("reports").delete().eq("note", marker);
  }

  it("a hidden person can leave; reports and the log stay without their id", async () => {
    const t = await setUp();
    expect((await t.me.client.rpc("my_account_deletion_blocker")).data).toBe("");
    expect((await t.me.client.rpc("delete_my_account")).error).toBeNull();
    await check(t);
  });

  it("the same when the account is removed from the dashboard", async () => {
    const t = await setUp();
    expect((await service.auth.admin.deleteUser(t.me.id)).error).toBeNull();
    await check(t);
  });

  it("an admin who leaves is no longer named in the log", async () => {
    const leaver = await freshUser();
    const reason = `leaving ${crypto.randomUUID()}`;
    // The log takes rows only from the admin functions, so this one goes in as the database
    sql(`insert into admin_actions (admin_id, action, target_type, target_id, reason) values ('${leaver.id}', 'hide', 'team', '${teamId(5)}', '${reason}')`);
    await service.auth.admin.deleteUser(leaver.id);
    const { data } = await service.from("admin_actions").select("admin_id, target_id").eq("reason", reason).single();
    expect(data?.admin_id).not.toBe(leaver.id);
    expect(data?.target_id).toBe(teamId(5));
  });

  it("the log still can't be changed any other way", async () => {
    const reason = `leaving ${crypto.randomUUID()}`;
    sql(`insert into admin_actions (admin_id, action, target_type, target_id, reason) values ('${id(20)}', 'hide', 'person', '${crypto.randomUUID()}', '${reason}')`);
    // Even for the database owner, even for an id that belongs to nobody
    expect(() => sql(`update admin_actions set target_id = gen_random_uuid() where reason = '${reason}'`)).toThrow();
    expect(() => sql(`delete from admin_actions where reason = '${reason}'`)).toThrow();
  });

  it("deleting your own team, with your account staying, still takes its reports", async () => {
    const me = await freshMember();
    const [team] = await newTeams(me.id, 1);
    await service.from("reports").insert({ target_type: "team", target_id: team, reporter_id: id(2), reason: "spam" });
    await me.client.from("teams").delete().eq("id", team);
    expect((await service.from("reports").select("id").eq("target_id", team)).data).toEqual([]);
  });
});

describe("leaving while suspended (rejoin-block.sql)", () => {
  // What signing in with Google or GitHub leaves behind; local Supabase can't do the real thing
  const link = (user: string, provider: string, account: string) =>
    sql(`insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at) values ('${account}', '${user}', '{"sub":"${account}"}', '${provider}', now(), now(), now())`);
  const suspend = async (user: string) => expect((await service.from("suspensions").insert({ user_id: user, reason: "Spam" })).error).toBeNull();
  const suspended = async (user: string) => ((await service.from("suspensions").select("user_id").eq("user_id", user)).data ?? []).length === 1;
  const account = () => `account-${crypto.randomUUID()}`;
  const listed = () => Number(sql("select count(*) from blocked_identities"));

  // Before, not after: removing the last test's accounts can add to the list
  beforeEach(() => {
    sql("delete from blocked_identities");
  });

  // A suspended member with a Google sign-in who deletes their account
  async function leaveSuspended(provider = "google") {
    const me = await freshMember();
    const google = account();
    link(me.id, provider, google);
    await suspend(me.id);
    expect((await me.client.rpc("my_account_deletion_blocker")).data).toBe("");
    expect((await me.client.rpc("delete_my_account")).error).toBeNull();
    expect((await service.from("profiles").select("id").eq("id", me.id)).data).toEqual([]);
    return { id: me.id, account: google };
  }

  it.each(["google", "github", "kakao"])("keeps only a hash of the %s account id, for a year", async (provider) => {
    const gone = await leaveSuspended(provider);
    const row = sql("select to_jsonb(b) from blocked_identities b");
    expect(Object.keys(JSON.parse(row)).sort()).toEqual(["expires_at", "hash"]);
    expect(JSON.parse(row).hash).toMatch(/^[0-9a-f]{64}$/);
    for (const secret of [gone.id, gone.account]) expect(row).not.toContain(secret);
    expect(sql("select expires_at between now() + interval '364 days' and now() + interval '367 days' from blocked_identities")).toBe("t");
    // Keyed: not the plain hash anyone could compute from a public account id
    expect(sql(`select count(*) from blocked_identities where hash = encode(extensions.digest('${provider}:${gone.account}', 'sha256'), 'hex')`)).toBe("0");
  });

  it("a new account with that sign-in starts suspended; any other doesn't", async () => {
    const gone = await leaveSuspended();
    const [back, other, sameIdElsewhere] = await freshPeople(3);
    link(back, "google", gone.account);
    link(other, "google", account());
    link(sameIdElsewhere, "github", gone.account);
    expect(await suspended(back)).toBe(true);
    expect(await suspended(other)).toBe(false);
    expect(await suspended(sameIdElsewhere)).toBe(false);
  });

  it("leaving a second time keeps them out", async () => {
    const gone = await leaveSuspended();
    const again = await freshMember();
    link(again.id, "google", gone.account);
    expect((await again.client.rpc("delete_my_account")).error).toBeNull();
    const [third] = await freshPeople(1);
    link(third, "google", gone.account);
    expect(await suspended(third)).toBe(true);
  });

  it("unlinking the sign-in before leaving doesn't help", async () => {
    const me = await freshMember();
    const github = account();
    link(me.id, "github", github);
    await suspend(me.id);
    sql(`delete from auth.identities where user_id = '${me.id}' and provider = 'github'`);
    await me.client.rpc("delete_my_account");
    const [back] = await freshPeople(1);
    link(back, "github", github);
    expect(await suspended(back)).toBe(true);
  });

  it("also when the account is removed from the dashboard", async () => {
    const me = await freshMember();
    link(me.id, "google", account());
    await suspend(me.id);
    expect((await service.auth.admin.deleteUser(me.id)).error).toBeNull();
    expect(listed()).toBe(1);
  });

  it("keeps nothing for a member in good standing, or for an emailed sign-in", async () => {
    const [fine, emailOnly] = [await freshMember(), await freshMember()];
    link(fine.id, "google", account());
    await suspend(emailOnly.id);
    for (const person of [fine, emailOnly]) expect((await person.client.rpc("delete_my_account")).error).toBeNull();
    expect(listed()).toBe(0);
  });

  it("forgets after a year", async () => {
    const gone = await leaveSuspended();
    sql("update blocked_identities set expires_at = now() - interval '1 minute'");
    const [back] = await freshPeople(1);
    link(back, "google", gone.account);
    expect(await suspended(back)).toBe(false);
    expect(listed()).toBe(0);
  });

  it("an admin who unsuspends the new account takes the sign-in off the list", async () => {
    const gone = await leaveSuspended();
    const [back] = await freshPeople(1);
    link(back, "google", gone.account);
    expect((await (await signInAsAdmin()).rpc("admin_unsuspend", { person: back })).error).toBeNull();
    expect(await suspended(back)).toBe(false);
    expect(listed()).toBe(0);
  });

  it("nobody reads the list, the key or the hashes through the API", async () => {
    await leaveSuspended();
    for (const client of [signedOut(), await signInAs(1), await signInAsAdmin()]) {
      expect((await client.from("blocked_identities").select("*")).data ?? []).toEqual([]);
      expect((await client.from("app_secrets").select("*")).data ?? []).toEqual([]);
      expect((await client.rpc("identity_hash", { provider: "google", account: "1" })).error).not.toBeNull();
      expect((await client.rpc("block_identities", { person: id(2) })).error).not.toBeNull();
    }
    expect(listed()).toBe(1);
  });

  it("their files go, and a handed-over team's project loses the image that was among them", async () => {
    const [me, mate] = [await freshMember(), await freshMember()];
    const [team] = await newTeams(me.id, 1);
    await service.from("team_applications").insert({ team_id: team, user_id: mate.id, role: "Frontend", status: "accepted" });
    const path = `${me.id}/photo.png`;
    expect((await me.client.storage.from("media").upload(path, new Blob(["x"], { type: "image/png" }), { contentType: "image/png" })).error).toBeNull();
    const url = me.client.storage.from("media").getPublicUrl(path).data.publicUrl;
    expect((await service.from("team_projects").insert({ team_id: team, title: "Kept", image_url: url })).error).toBeNull();
    await suspend(me.id);
    expect((await me.client.storage.from("media").remove([path])).data).toHaveLength(1);
    expect((await me.client.rpc("delete_my_account")).error).toBeNull();
    expect((await service.from("team_projects").select("image_url").eq("team_id", team).single()).data).toEqual({ image_url: "" });
  });

  // Both failed before: a team must list a role, and a note needs its role
  it.each([
    ["its only role", ["Frontend"], ["Frontend"]],
    ["a role with a note", ["Frontend", "Backend"], ["Backend"]],
  ])("an owner can leave when the team goes to someone filling %s", async (_, roles, left) => {
    const [me, mate] = [await freshMember(), await freshMember()];
    const [team] = await newTeams(me.id, 1);
    expect((await service.from("teams").update({ roles, role_notes: { Frontend: "React" } }).eq("id", team)).error).toBeNull();
    await service.from("team_applications").insert({ team_id: team, user_id: mate.id, role: "Frontend", status: "accepted" });
    expect((await me.client.rpc("delete_my_account")).error).toBeNull();
    const { data } = await service.from("teams").select("owner_id, roles, role_notes").eq("id", team).single();
    expect(data).toEqual({ owner_id: mate.id, roles: left, role_notes: left.includes("Frontend") ? { Frontend: "React" } : {} });
  });
});

// app_secrets holds the visit secret and the blocklist's key; blocked_identities the blocklist itself
describe.each(["app_secrets", "blocked_identities"])("%s is closed to the API", (table) => {
  it("has row level security, no policy that lets anyone in, and no privilege for anon or authenticated", () => {
    expect(sql(`select relrowsecurity from pg_class where oid = 'public.${table}'::regclass`)).toBe("t");
    expect(sql(`select count(*) from pg_policies where schemaname = 'public' and tablename = '${table}' and permissive = 'PERMISSIVE'`)).toBe("0");
    for (const role of ["anon", "authenticated"]) {
      const granted = sql(`
        select has_table_privilege('${role}', 'public.${table}', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          or has_any_column_privilege('${role}', 'public.${table}', 'SELECT,INSERT,UPDATE,REFERENCES')`);
      expect(granted, role).toBe("f");
    }
  });

  it("can't be read by anyone through the API, admins included", async () => {
    sql("insert into blocked_identities (hash) values ('closed-table-test') on conflict do nothing");
    try {
      // There's something to read
      expect(Number(sql(`select count(*) from ${table}`))).toBeGreaterThan(0);
      for (const client of [signedOut(), await signInAs(1), await adminWithoutCode(), await signInAsAdmin()]) {
        const { data, error } = await client.from(table).select("*");
        // Refused outright, not just an empty answer
        expect(error?.code).toBe("42501");
        expect(data).toBeNull();
      }
    } finally {
      sql("delete from blocked_identities where hash = 'closed-table-test'");
    }
  });
});
