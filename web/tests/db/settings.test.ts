// supabase/settings.sql: your account settings are yours alone, and others' choices are honoured
import { afterAll, describe, expect, it } from "vitest";
import { awardId, id, service, signedOut, signInAs, sql } from "./helpers";

const award = awardId(1); // student 1's

afterAll(async () => {
  await service.from("profiles").update({ discoverable: true, tag_policy: "connections", notification_mutes: [], username: null, timezone: "", timezone_manual: false }).in("id", [id(1), id(2)]);
  await service.from("notifications").delete().eq("user_id", id(2)).eq("actor_id", id(3));
  await service.from("award_teammates").delete().eq("award_id", award).not("user_id", "in", `(${[3, 4, 5, 8, 14].map(id).join(",")})`);
});

describe("settings", () => {
  it("are private; only whether you show in Discover is public", async () => {
    const [me, other] = await Promise.all([signInAs(1), signInAs(2)]);
    expect((await signedOut().from("profiles").select("discoverable").eq("id", id(1)).single()).data).toEqual({ discoverable: true });
    for (const column of ["tag_policy", "notification_mutes", "username", "timezone_manual"]) {
      for (const client of [me, other, signedOut()]) expect((await client.from("profiles").select(column).eq("id", id(1))).error, column).not.toBeNull();
    }
    expect((await signedOut().rpc("my_settings")).error).not.toBeNull();
    expect((await me.rpc("set_my_tag_policy", { choice: "nobody" })).error).toBeNull();
    expect((await me.rpc("my_settings").single()).data).toMatchObject({ tag_policy: "nobody" });
    expect((await other.rpc("my_settings").single()).data).toMatchObject({ tag_policy: "connections" });
    expect((await me.rpc("set_my_tag_policy", { choice: "connections" })).error).toBeNull();
  });

  it("usernames are unique, shaped, and don't move updated_at", async () => {
    const [me, other] = await Promise.all([signInAs(1), signInAs(2)]);
    const updatedAt = () => sql(`select updated_at from profiles where id = '${id(1)}'`);
    const before = updatedAt();
    expect((await me.rpc("set_my_username", { handle: "ann_builds" })).error).toBeNull();
    expect(updatedAt()).toBe(before);
    expect((await other.rpc("set_my_username", { handle: "ann_builds" })).error?.code).toBe("23505");
    expect((await other.rpc("set_my_username", { handle: "No Spaces" })).error).not.toBeNull();
  });

  it("a notification group you turned off is skipped, the rest still arrive", async () => {
    const me = await signInAs(2);
    expect((await me.rpc("set_my_notification_mutes", { groups: ["connections"] })).error).toBeNull();
    expect((await me.rpc("set_my_notification_mutes", { groups: ["everything"] })).error).not.toBeNull();
    sql(`select notify('${id(2)}', '${id(3)}', 'connection_request', 'muted', '/people')`);
    sql(`select notify('${id(2)}', '${id(3)}', 'team_entered', 'still sent', '/people')`);
    const { data } = await service.from("notifications").select("type").eq("user_id", id(2)).eq("actor_id", id(3));
    expect(data).toEqual([{ type: "team_entered" }]);
  });

  it("nobody can tag someone who turned tagging off", async () => {
    const me = await signInAs(1);
    const { data: candidates } = await me.rpc("tag_candidates");
    const target = ((candidates ?? []) as { id: string }[]).map((c) => c.id).find((c) => ![3, 4, 5, 8, 14].map(id).includes(c));
    expect(target).toBeDefined();
    const tag = () => me.from("award_teammates").insert({ award_id: award, user_id: target, status: "pending" });

    await service.from("profiles").update({ tag_policy: "nobody" }).eq("id", target!);
    expect(((await me.rpc("tag_candidates")).data as { id: string }[]).map((c) => c.id)).not.toContain(target);
    expect((await tag()).error).not.toBeNull();

    await service.from("profiles").update({ tag_policy: "connections" }).eq("id", target!);
    expect((await tag()).error).toBeNull();
  });

  it("a time zone you chose isn't overwritten by the browser's", async () => {
    const me = await signInAs(1);
    const zone = () => sql(`select timezone from profiles where id = '${id(1)}'`);
    await me.rpc("set_my_timezone", { zone: "Asia/Seoul" });
    expect(zone()).toBe("Asia/Seoul");
    expect((await me.rpc("set_my_timezone_choice", { zone: "Europe/Berlin" })).error).toBeNull();
    await me.rpc("set_my_timezone", { zone: "Asia/Seoul" });
    expect(zone()).toBe("Europe/Berlin");
    expect((await me.rpc("set_my_timezone_choice", { zone: "Mars/Olympus" })).error).not.toBeNull();
    await me.rpc("set_my_timezone_choice", { zone: "" });
    await me.rpc("set_my_timezone", { zone: "Asia/Seoul" });
    expect(zone()).toBe("Asia/Seoul");
  });
});
