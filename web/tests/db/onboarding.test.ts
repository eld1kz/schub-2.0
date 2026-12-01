// Onboarding counts (supabase/onboarding.sql): written only through onboarding_step, read only as admin counts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { A, B, adminWithoutCode, expectRefused, service, signInAs, signInAsAdmin, signedOut, type Client } from "./helpers";

let member: Client, admin: Client;

beforeAll(async () => {
  [member, admin] = await Promise.all([signInAs(1), signInAsAdmin()]);
});

beforeEach(async () => {
  await service.from("onboarding_steps").delete().not("user_id", "is", null);
  await service.from("suspensions").delete().eq("user_id", A);
});

const steps = async () => (await service.from("onboarding_steps").select("user_id, step, finished_at")).data ?? [];

describe("onboarding_step", () => {
  it("records each step once, and keeps the first finish", async () => {
    await member.rpc("onboarding_step", { which: 1, done: false });
    expect(await steps()).toMatchObject([{ user_id: A, step: 1, finished_at: null }]);
    await member.rpc("onboarding_step", { which: 1, done: true });
    const [first] = await steps();
    await member.rpc("onboarding_step", { which: 1, done: true });
    await member.rpc("onboarding_step", { which: 1, done: false });
    expect(await steps()).toEqual([first]);
    expect(first.finished_at).not.toBeNull();
  });

  it("ignores unknown steps and suspended members, and is closed to signed-out visitors", async () => {
    await member.rpc("onboarding_step", { which: 9, done: true });
    await service.from("suspensions").insert({ user_id: A, reason: "Spam" });
    await member.rpc("onboarding_step", { which: 1, done: true });
    expectRefused(await signedOut().rpc("onboarding_step", { which: 1, done: true }));
    expect(await steps()).toEqual([]);
    await service.from("suspensions").delete().eq("user_id", A);
  });

  it("can't be read or written directly", async () => {
    expectRefused(await member.from("onboarding_steps").insert({ user_id: B, step: 1 }));
    expectRefused(await member.from("onboarding_steps").select("*"));
  });

  it("is counted for admins in the overview", async () => {
    await member.rpc("onboarding_step", { which: 2, done: true });
    const { data } = await admin.rpc("admin_overview");
    expect(data.onboarding).toEqual([1, 2, 3, 4].map((step) => ({ step, started: step === 2 ? 1 : 0, finished: step === 2 ? 1 : 0 })));
    expectRefused(await (await adminWithoutCode()).rpc("admin_overview"));
  });
});

describe("intent", () => {
  it("takes only the three answers", async () => {
    expectRefused(await member.from("profiles").update({ intent: "other" }).eq("id", A));
    expect((await member.from("profiles").update({ intent: "" }).eq("id", A)).error).toBeNull();
  });
});
