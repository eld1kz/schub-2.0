// Beta feedback (supabase/feedback.sql): anyone sends, only admins read, 10 a day per person or browser
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { A, ADMIN, B, adminWithoutCode, expectNoChange, expectRefused, guest, rows, service, signInAs, signInAsAdmin, signedOut, type Client } from "./helpers";

let member: Client, other: Client, admin: Client, adminNoCode: Client;

beforeAll(async () => {
  [member, other, admin, adminNoCode] = await Promise.all([signInAs(1), signInAs(2), signInAsAdmin(), adminWithoutCode()]);
});

// Other files leave messages behind
beforeEach(async () => {
  await service.from("feedback").delete().not("id", "is", null);
});

afterEach(async () => {
  await service.from("suspensions").delete().eq("user_id", A);
});

const message = (browser = crypto.randomUUID(), text = "The button does nothing") => ({ type: "bug", message: text, page_url: "http://localhost:3101/teams", browser: "Test", browser_id: browser });
const send = (client: Client, row = message()) => client.from("feedback").insert(row);
const all = async () => (await service.from("feedback").select("*")).data ?? [];

describe("sending", () => {
  it("works signed out, with no user", async () => {
    expect((await send(signedOut())).error).toBeNull();
    expect(await all()).toMatchObject([{ type: "bug", user_id: null, done_at: null }]);
  });

  it("works for members and old guest sessions, with their own id", async () => {
    expect((await send(member)).error).toBeNull();
    const old = await guest();
    expect((await send(old.client)).error).toBeNull();
    expect((await all()).map((r) => r.user_id).sort()).toEqual([A, old.userId].sort());
  });

  it("can't set who sent it, when, or that it's done", async () => {
    for (const client of [member, signedOut()]) {
      for (const extra of [{ user_id: B }, { created_at: "2020-01-01" }, { done_at: "2020-01-01" }]) {
        expectRefused(await client.from("feedback").insert({ ...message(), ...extra }));
      }
    }
    expect(await all()).toEqual([]);
  });

  it("refuses an unknown type and an empty or too long message", async () => {
    expectRefused(await send(member, { ...message(), type: "praise" }));
    expectRefused(await send(member, message(undefined, "   ")));
    expectRefused(await send(member, message(undefined, "x".repeat(1001))));
    expect((await send(member, message(undefined, "x".repeat(1000)))).error).toBeNull();
  });

  it("is refused for a suspended member", async () => {
    await service.from("suspensions").insert({ user_id: A, reason: "Spam" });
    expectRefused(await send(member));
  });
});

describe("the daily cap", () => {
  it("allows 10 a day per browser", async () => {
    const browser = crypto.randomUUID();
    const visitor = signedOut();
    for (let i = 0; i < 10; i++) expect((await send(visitor, message(browser))).error).toBeNull();
    expect((await send(visitor, message(browser))).error?.message).toContain("10 messages a day");
    expect((await send(other, message(browser))).error?.message).toContain("10 messages a day");
    expect((await send(visitor)).error).toBeNull();
  });

  it("allows 10 a day per person, whatever the browser", async () => {
    for (let i = 0; i < 10; i++) expect((await send(member)).error).toBeNull();
    expect((await send(member)).error?.message).toContain("10 messages a day");
    expect((await send(other)).error).toBeNull();
  });

  it("counts a burst one at a time", async () => {
    const browser = crypto.randomUUID();
    const results = await Promise.all(Array.from({ length: 14 }, () => send(signedOut(), message(browser))));
    expect(results.filter((r) => !r.error)).toHaveLength(10);
  });
});

describe("reading and marking done", () => {
  it("lets only an admin with the code read", async () => {
    await send(member);
    for (const client of [member, other, adminNoCode]) expect((await client.from("feedback").select("id")).data).toEqual([]);
    expectRefused(await signedOut().from("feedback").select("id"));
    expect((await admin.from("feedback").select("id")).data).toHaveLength(1);
  });

  it("lets nobody edit or delete directly, admins included", async () => {
    await send(member);
    await expectNoChange(["feedback"], async () => {
      for (const client of [member, admin, signedOut()]) {
        await client.from("feedback").update({ message: "Rewritten" }).not("id", "is", null);
        await client.from("feedback").delete().not("id", "is", null);
      }
    });
  });

  it("marks done once, only for an admin, and logs it", async () => {
    await send(member);
    const [{ id }] = await all();
    await expectNoChange(["feedback", "admin_actions"], async () => {
      for (const client of [member, adminNoCode, signedOut()]) expectRefused(await client.rpc("admin_feedback_done", { item: id }));
    });
    const before = (await rows("admin_actions", "id")).length;
    expect((await admin.rpc("admin_feedback_done", { item: id })).error).toBeNull();
    expectRefused(await admin.rpc("admin_feedback_done", { item: id }));
    expect((await all())[0].done_at).not.toBeNull();
    expect((await rows("admin_actions", "id")).length).toBe(before + 1);
    const { data } = await service.from("admin_actions").select("*").order("id", { ascending: false }).limit(1).single();
    expect(data).toMatchObject({ admin_id: ADMIN, action: "done", target_type: "feedback", target_id: id });
  });
});
