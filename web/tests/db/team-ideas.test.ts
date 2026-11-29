// Teams without an idea yet (supabase/team-ideas.sql): ideas and votes in the room, and the owner's pick
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { expectNoChange, expectRefused, service, signedOut, signInAsAdmin, sql, type Client } from "./helpers";

type Person = { id: string; client: Client };

const tables = ["team_ideas", "team_idea_votes"];
const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);

const must = <T,>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (r.error || r.data === null || r.data === undefined) throw new Error(r.error?.message ?? "No data");
  return r.data as NonNullable<T>;
};
const ok = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};

const created: string[] = [];
const teams: string[] = [];
let accounts = 0;
async function account(name: string): Promise<Person> {
  const email = `idea-${Date.now()}-${accounts++}@schub.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "password123", email_confirm: true, user_metadata: { name } });
  if (error || !data.user) throw error ?? new Error("No user");
  created.push(data.user.id);
  const client = signedOut();
  ok(await client.auth.signInWithPassword({ email, password: "password123" }));
  return { id: data.user.id, client };
}

let owner: Person, member: Person, second: Person, outsider: Person, applicant: Person, admin: Client;
beforeAll(async () => {
  [owner, member, second, outsider, applicant] = await Promise.all(["Ida Owner", "Max Member", "Sol Second", "Ola Outsider", "Pia Applicant"].map(account));
  admin = await signInAsAdmin();
});
afterEach(async () => {
  if (teams.length) ok(await service.from("teams").delete().in("id", teams.splice(0)));
  ok(await service.from("notifications").delete().in("user_id", created));
  ok(await service.from("suspensions").delete().in("user_id", created));
  ok(await service.from("profiles").update({ hidden_at: null }).in("id", created));
});
afterAll(async () => {
  for (const u of created) await service.auth.admin.deleteUser(u).catch(() => {});
});

// An idea-open team posted by its owner, with two accepted members, one applicant and a room (its own project)
async function newTeam() {
  const team = must(await owner.client.from("teams").insert({ owner_id: owner.id, title: "KU builders", roles: ["Backend", "ML", "Design"], idea_status: "open", focus_areas: ["AI", "Health"] }).select("id").single()).id as string;
  teams.push(team);
  ok(await service.from("team_applications").insert({ team_id: team, user_id: member.id, role: "Backend", status: "accepted" }));
  ok(await service.from("team_applications").insert({ team_id: team, user_id: second.id, role: "ML", status: "accepted" }));
  ok(await service.from("team_applications").insert({ team_id: team, user_id: applicant.id, role: "Design" }));
  const entry = must(await owner.client.from("team_entries").insert({ team_id: team, deadline: soon }).select("id").single()).id as string;
  return { team, entry };
}

const propose = (p: Person, team: string, title = "Study buddy", pitch = "Plans your week.") =>
  p.client.from("team_ideas").insert({ team_id: team, author_id: p.id, title, pitch }).select("id").single();
const vote = (p: Person, idea: string) => p.client.from("team_idea_votes").insert({ idea_id: idea, user_id: p.id });
const pick = (client: Client, idea: string) => client.from("team_ideas").update({ picked_at: new Date().toISOString() }).eq("id", idea).select("id");
const teamRow = async (team: string) => must(await service.from("teams").select("title, description, idea_status, focus_areas").eq("id", team).single());

describe("ideas and votes", () => {
  it("members propose and vote, once per idea, for as many as they like, and take back only their own", async () => {
    const { team } = await newTeam();
    const first = must(await propose(member, team)).id;
    const other = must(await propose(second, team, "Rent splitter", "")).id;
    ok(await vote(member, first));
    ok(await vote(member, other));
    ok(await vote(owner, first));
    expect((await vote(member, first)).error?.code).toBe("23505");
    await expectNoChange(tables, async () => {
      expectRefused(await member.client.from("team_idea_votes").insert({ idea_id: first, user_id: second.id }));
      expectRefused(await member.client.from("team_ideas").insert({ team_id: team, author_id: second.id, title: "As someone else" }));
      expectRefused(await propose(member, team, "No"));
      expectRefused(await propose(member, team, "Long pitch", "x".repeat(301)));
      expectRefused(await member.client.from("team_ideas").update({ title: "Rewritten" }).eq("id", other));
      expectRefused(await second.client.from("team_ideas").delete().eq("id", first));
      await second.client.from("team_idea_votes").delete().eq("idea_id", first).eq("user_id", owner.id);
    });
    ok(await member.client.from("team_idea_votes").delete().eq("idea_id", first).eq("user_id", member.id));
    expect(must(await second.client.from("team_idea_votes").select("user_id").eq("idea_id", first))).toEqual([{ user_id: owner.id }]);
    const log = must(await member.client.from("room_activity").select("kind").eq("kind", "idea_added"));
    expect(log).toHaveLength(2);
  });

  it("nobody outside the room sees them, proposes or votes, or can tell a real one from none", async () => {
    const { team } = await newTeam();
    const idea = must(await propose(member, team)).id;
    ok(await vote(member, idea));
    for (const client of [outsider.client, applicant.client, admin, signedOut()]) {
      for (const table of tables) expect((await client.from(table).select("*")).data ?? [], table).toEqual([]);
    }
    const nowhere = crypto.randomUUID();
    await expectNoChange([...tables, "teams", "room_activity", "notifications"], async () => {
      for (const who of [outsider, applicant]) {
        for (const [real, fake] of [
          [await propose(who, team), await propose(who, nowhere)],
          [await vote(who, idea), await vote(who, nowhere)],
        ]) {
          expect(real.error?.code).toBe("42501");
          expect(fake.error?.message).toBe(real.error?.message);
        }
        await who.client.from("team_idea_votes").delete().eq("idea_id", idea);
        expect((await pick(who.client, idea)).data).toEqual([]);
      }
      expectRefused(await pick(signedOut(), idea));
    });
    // Nor ask whether a hidden team is still choosing
    ok(await service.from("teams").update({ hidden_at: new Date().toISOString() }).eq("id", team));
    expect(must(await outsider.client.rpc("team_idea_open", { team }))).toBe(false);
    expect(must(await member.client.rpc("team_idea_open", { team }))).toBe(true);
  });

  it("a suspended member reads but can't propose, vote or pick; a hidden person's ideas are theirs alone", async () => {
    const { team } = await newTeam();
    const idea = must(await propose(member, team)).id;
    ok(await service.from("suspensions").insert([{ user_id: second.id, reason: "Test" }, { user_id: owner.id, reason: "Test" }]));
    expect(must(await second.client.from("team_ideas").select("id").eq("team_id", team))).toEqual([{ id: idea }]);
    await expectNoChange([...tables, "teams"], async () => {
      expectRefused(await propose(second, team));
      expectRefused(await vote(second, idea));
      await pick(owner.client, idea);
    });
    ok(await service.from("suspensions").delete().in("user_id", created));
    ok(await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", member.id));
    expect((await second.client.from("team_ideas").select("id").eq("team_id", team)).data).toEqual([]);
    expect(must(await member.client.from("team_ideas").select("id").eq("team_id", team))).toHaveLength(1);
  });
});

describe("picking the idea", () => {
  it("only the owner picks", async () => {
    const { team } = await newTeam();
    const idea = must(await propose(member, team)).id;
    await expectNoChange([...tables, "teams", "room_activity", "notifications"], async () => {
      expect((await pick(member.client, idea)).data).toEqual([]);
      expect((await pick(second.client, idea)).data).toEqual([]);
      // Nor by writing the team's status, which not even the owner can
      expectRefused(await owner.client.from("teams").update({ idea_status: "set" }).eq("id", team));
      await member.client.from("teams").update({ focus_areas: ["Games"] }).eq("id", team);
    });
  });

  it("makes it the team's title and description, tells each member once and logs it once", async () => {
    const { team, entry } = await newTeam();
    const idea = must(await propose(member, team)).id;
    const other = must(await propose(second, team, "Rent splitter")).id;
    expect(must(await pick(owner.client, idea))).toEqual([{ id: idea }]);

    expect(await teamRow(team)).toEqual({ title: "Study buddy", description: "Plans your week.", idea_status: "set", focus_areas: ["AI", "Health"] });
    const sent = must(await service.from("notifications").select("user_id, actor_id, message, link").eq("type", "team_idea_picked"));
    const note = (p: Person) => ({ user_id: p.id, actor_id: owner.id, message: "Your team picked its idea: Study buddy", link: `/teams/${team}` });
    expect(sent.sort((a, b) => a.user_id.localeCompare(b.user_id))).toEqual([note(member), note(second)].sort((a, b) => a.user_id.localeCompare(b.user_id)));
    expect(must(await service.from("room_activity").select("actor_id, details").eq("entry_id", entry).eq("kind", "idea_picked"))).toEqual([
      { actor_id: owner.id, details: { idea_id: idea, title: "Study buddy" } },
    ]);

    // Decided: no second pick, no more ideas or votes
    await expectNoChange([...tables, "teams", "room_activity", "notifications"], async () => {
      expect((await pick(owner.client, other)).data).toEqual([]);
      await owner.client.from("team_ideas").update({ picked_at: null }).eq("id", idea);
      expectRefused(await propose(member, team, "Too late"));
      expectRefused(await vote(second, idea));
    });
  });

  it("a team that has its idea takes none", async () => {
    const { team } = await newTeam();
    ok(await service.from("teams").update({ idea_status: "set" }).eq("id", team));
    expectRefused(await propose(member, team));
  });
});

describe("a room without an event", () => {
  it("an open-idea team's owner starts a project with no deadline, which can be set later but not removed", async () => {
    const team = must(await owner.client.from("teams").insert({ owner_id: owner.id, title: "No event yet", roles: ["ML"], idea_status: "open" }).select("id").single()).id as string;
    teams.push(team);
    expectRefused(await member.client.from("team_entries").insert({ team_id: team }));
    const entry = must(await owner.client.from("team_entries").insert({ team_id: team }).select("id, deadline").single());
    expect(entry.deadline).toBeNull();
    // Open at once: ideas can be proposed, and the room takes new members
    ok(await propose(owner, team));
    ok(await service.from("team_applications").insert({ team_id: team, user_id: member.id, role: "ML", status: "accepted" }));
    ok(await propose(member, team, "Second idea"));
    ok(await owner.client.from("team_entries").update({ deadline: soon }).eq("id", entry.id));
    await expectNoChange(["team_entries"], async () => {
      expectRefused(await owner.client.from("team_entries").update({ deadline: null }).eq("id", entry.id));
    });
  });

  it("sends no check-in reminder until the project has a deadline", async () => {
    const team = must(await owner.client.from("teams").insert({ owner_id: owner.id, title: "Quiet room", roles: ["ML"], idea_status: "open" }).select("id").single()).id as string;
    teams.push(team);
    const entry = must(await owner.client.from("team_entries").insert({ team_id: team }).select("id").single()).id as string;
    ok(await service.from("profiles").update({ timezone: "UTC" }).eq("id", owner.id));
    const reminded = async () => {
      sql(`select send_checkin_reminders('${new Date().toISOString().slice(0, 10)}T20:30:00Z')`);
      return must(await service.from("notifications").select("user_id").eq("type", "room_checkin").like("link", `%${entry}`));
    };
    try {
      expect(await reminded()).toEqual([]);
      ok(await owner.client.from("team_entries").update({ deadline: soon }).eq("id", entry));
      expect(await reminded()).toEqual([{ user_id: owner.id }]);
    } finally {
      ok(await service.from("profiles").update({ timezone: "" }).eq("id", owner.id));
    }
  });

  it("a team that has its idea still needs a deadline for its own project", async () => {
    const team = must(await owner.client.from("teams").insert({ owner_id: owner.id, title: "Decided", roles: ["ML"] }).select("id").single()).id as string;
    teams.push(team);
    await expectNoChange(["team_entries"], async () => expectRefused(await owner.client.from("team_entries").insert({ team_id: team })));
  });
});

describe("focus areas", () => {
  it("come from the list, once each, and the owner edits them", async () => {
    const { team } = await newTeam();
    await expectNoChange(["teams"], async () => {
      expectRefused(await owner.client.from("teams").update({ focus_areas: ["Crypto"] }).eq("id", team));
      expectRefused(await owner.client.from("teams").update({ focus_areas: ["AI", "AI"] }).eq("id", team));
      expectRefused(await owner.client.from("teams").insert({ owner_id: owner.id, title: "Odd", roles: ["ML"], idea_status: "maybe" }));
    });
    ok(await owner.client.from("teams").update({ focus_areas: ["Developer tools", "Other"] }).eq("id", team));
    expect((await teamRow(team)).focus_areas).toEqual(["Developer tools", "Other"]);
  });
});
