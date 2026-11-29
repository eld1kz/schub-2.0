// Holes found in the second security review. The daily caps are fixed by supabase/daily-caps.sql; the it.fails
// tests are open Medium and Low findings: each passes while the hole is there, and starts failing once it's closed.
import { afterEach, describe, expect, it } from "vitest";
import { SEEDED_ADMIN_FACTOR, totp } from "../totp";
import { A, B, adminWithoutCode, expectRefused, id, service, signInAsAdmin, signedOut, teamId } from "./helpers";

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

describe("open Medium findings", () => {
  // KNOWN ISSUE: hidden_at is only filtered by the app; the public key still reads hidden people and teams
  it.fails("KNOWN ISSUE: signed-out visitors can't read a hidden person or team from the API", async () => {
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

  // KNOWN ISSUE: hidden people still come back from connections_of, which profile pages list
  it.fails("KNOWN ISSUE: a hidden person isn't listed among someone's connections", async () => {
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

  // KNOWN ISSUE: no daily cap on reports, so one account can fill the admin queue
  it.fails("KNOWN ISSUE: a member can file at most 20 reports a day", async () => {
    const me = await freshMember();
    const targets = await newEvents(21);
    const results = [];
    for (const target of targets) results.push(await me.client.from("reports").insert({ target_type: "event", target_id: target, reporter_id: me.id, reason: "fake" }));
    expect(results.at(-1)?.error).not.toBeNull();
  });

  // KNOWN ISSUE: three brand-new accounts hide any live event, featured ones included
  it.fails("KNOWN ISSUE: three brand-new accounts can't take an event off the site", async () => {
    const [event] = await newEvents(1);
    for (let i = 0; i < 3; i++) {
      const sock = await freshMember();
      await sock.client.from("reports").insert({ target_type: "event", target_id: event, reporter_id: sock.id, reason: "fake" });
    }
    expect((await service.from("opportunities").select("status").eq("id", event).single()).data?.status).toBe("live");
  });

  // KNOWN ISSUE: no cap on entries, so one team can put itself on every event's page
  it.fails("KNOWN ISSUE: a team can enter at most 10 events a day", async () => {
    const me = await freshMember();
    const [mine] = await newTeams(me.id, 1);
    const targets = await newEvents(11);
    const results = [];
    for (const event of targets) results.push(await me.client.from("team_entries").insert({ team_id: mine, opportunity_id: event }));
    expect(results.at(-1)?.error).not.toBeNull();
  });
});

describe("open Low findings", () => {
  // KNOWN ISSUE: admin_restore leaves the reports open (checked here as the database sees a restore)
  it.fails("KNOWN ISSUE: after an event is restored, one more report doesn't hide it again", async () => {
    const [event] = await newEvents(1);
    const report = async () => {
      const sock = await freshMember();
      await sock.client.from("reports").insert({ target_type: "event", target_id: event, reporter_id: sock.id, reason: "fake" });
    };
    for (let i = 0; i < 3; i++) await report();
    expect((await (await signInAsAdmin()).rpc("admin_restore", { kind: "event", target: event })).error).toBeNull();
    await report();
    expect((await service.from("opportunities").select("status").eq("id", event).single()).data?.status).toBe("live");
  });

  // KNOWN ISSUE: deleting a hidden team takes its reports with it, and the owner can post it again
  it.fails("KNOWN ISSUE: an owner can't delete a team an admin hid", async () => {
    const me = await freshMember();
    const [mine] = await newTeams(me.id, 1);
    await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", mine);
    await me.client.from("teams").delete().eq("id", mine);
    expect((await service.from("teams").select("id").eq("id", mine)).data).toHaveLength(1);
  });

  // KNOWN ISSUE: the same for the person who added a removed event
  it.fails("KNOWN ISSUE: a submitter can't delete an event an admin removed", async () => {
    const me = await freshMember();
    const [event] = await newEvents(1);
    await service.from("opportunities").update({ submitted_by: me.id, status: "removed" }).eq("id", event);
    await me.client.from("opportunities").delete().eq("id", event);
    expect((await service.from("opportunities").select("id").eq("id", event)).data).toHaveLength(1);
  });

  // KNOWN ISSUE: the account-photo trigger runs as the database, past the suspension policies
  it.fails("KNOWN ISSUE: a suspended member can't change their photo through their account details", async () => {
    const me = await freshMember();
    await service.from("suspensions").insert({ user_id: me.id, reason: "Test" });
    expectRefused(await me.client.from("profiles").update({ headline: "x" }).eq("id", me.id).select());
    await me.client.auth.updateUser({ data: { avatar_url: "https://avatars.githubusercontent.com/u/1" } });
    expect((await service.from("profiles").select("avatar_url").eq("id", me.id).single()).data?.avatar_url).toBe("");
  });

  // KNOWN ISSUE: anyone can inflate the visit counts
  it.fails("KNOWN ISSUE: a signed-out visitor can't add to the visit counts directly", async () => {
    expect((await signedOut().rpc("count_visit", { source: "story" })).error).not.toBeNull();
  });
});
