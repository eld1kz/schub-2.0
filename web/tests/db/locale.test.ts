// supabase/locale.sql: your interface language is yours alone
import { afterAll, describe, expect, it } from "vitest";
import { expectNoChange, id, service, signedOut, signInAs, sql } from "./helpers";

afterAll(async () => {
  await service.from("profiles").update({ locale: "" }).eq("id", id(1));
});

describe("interface language", () => {
  it("is saved and read by its owner, without counting as a profile edit", async () => {
    const me = await signInAs(1);
    const updatedAt = () => sql(`select updated_at from profiles where id = '${id(1)}'`);
    const before = updatedAt();
    expect((await me.rpc("set_my_locale", { choice: "ru" })).error).toBeNull();
    expect((await me.rpc("my_locale")).data).toBe("ru");
    expect(updatedAt()).toBe(before);
    await me.rpc("set_my_locale", { choice: "fr" });
    expect((await me.rpc("my_locale")).data).toBe("ru");
  });

  it("can't be selected by anyone, or changed or read for someone else", async () => {
    const [me, other] = await Promise.all([signInAs(1), signInAs(2)]);
    for (const client of [me, other, signedOut()]) {
      expect((await client.from("profiles").select("locale").eq("id", id(1))).error).not.toBeNull();
    }
    await expectNoChange(["profiles"], async () => {
      await other.from("profiles").update({ locale: "en" }).eq("id", id(1));
      expect((await signedOut().rpc("set_my_locale", { choice: "en" })).error).not.toBeNull();
    });
    expect((await signedOut().rpc("my_locale")).error).not.toBeNull();
  });
});
