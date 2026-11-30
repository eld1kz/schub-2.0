// supabase/attachments.sql: who reads an attachment and its file, what may be attached, limits, and what goes when
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectRefused, guest, service, signedOut, sql, type Client } from "./helpers";

// The smallest valid PNG: 1x1, transparent
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const etag = (bytes: Buffer) => `"${createHash("md5").update(bytes).digest("hex")}"`;
const secret = "local-upload-secret";

type Account = { id: string; client: Client };
const created: string[] = [];
let accounts = 0;
async function account(name: string): Promise<Account> {
  const email = `attach-${Date.now()}-${accounts++}@schub.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: "password123", email_confirm: true, user_metadata: { name } });
  if (error || !data.user) throw error ?? new Error("No user");
  created.push(data.user.id);
  const client = signedOut();
  await client.auth.signInWithPassword({ email, password: "password123" });
  return { id: data.user.id, client };
}
const ok = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};
const must = <T,>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
  ok(r);
  return r.data as NonNullable<T>;
};
const files = (client: Client) => client.storage.from("attachments");
const stored = (path: string) => Number(sql(`select count(*) from storage.objects where bucket_id = 'attachments' and name = '${path}'`));

let owner: Account, member: Account, applicant: Account, stranger: Account;
let team: string, entry: string, project: string, experience: string, award: string;

const link = (who: Account, target_type: string, target_id: string, title: string, visibility = "public") =>
  who.client.from("attachments").insert({ owner_id: who.id, target_type, target_id, kind: "link", title, url: "https://example.com/proof", visibility }).select("id").single();

async function upload(who: Account, bytes = png, type = "image/png", ext = "png") {
  const path = `${who.id}/${crypto.randomUUID()}.${ext}`;
  ok(await files(who.client).upload(path, bytes, { contentType: type }));
  return path;
}
const register = (who: Account, path: string, target_type: string, target_id: string, visibility = "public", more: Record<string, unknown> = {}) =>
  who.client.rpc("attach_file", { secret, target_type, target_id, path, etag: etag(png), title: "File", issuer: "", year: null, visibility, ...more });
async function attachFile(who: Account, target_type: string, target_id: string, visibility = "public") {
  const path = await upload(who);
  ok(await register(who, path, target_type, target_id, visibility));
  return path;
}

beforeAll(async () => {
  [owner, member, applicant, stranger] = await Promise.all([account("Olga Owner"), account("Misha Member"), account("Pat Pending"), account("Sam Stranger")]);
  ok(await owner.client.from("profiles").update({ skills: ["React", "Go"] }).eq("id", owner.id));
  project = must(await owner.client.from("projects").insert({ user_id: owner.id, title: "Thing" }).select("id").single()).id;
  experience = must(await owner.client.from("experiences").insert({ user_id: owner.id, role: "Dev", company: "Co", start_date: "2025-01-01" }).select("id").single()).id;
  award = must(await owner.client.from("awards").insert({ user_id: owner.id, placement: "Winner", event_name: "Win", awarded_on: "2025-05-01" }).select("id").single()).id;
  team = must(await owner.client.from("teams").insert({ owner_id: owner.id, title: "Attach Team", roles: ["Backend", "Design"] }).select("id").single()).id;
  ok(await member.client.from("team_applications").insert({ team_id: team, user_id: member.id, role: "Backend" }));
  ok(await applicant.client.from("team_applications").insert({ team_id: team, user_id: applicant.id, role: "Design" }));
  ok(await owner.client.from("team_applications").update({ status: "accepted" }).eq("team_id", team).eq("user_id", member.id));
  entry = must(await owner.client.from("team_entries").insert({ team_id: team, deadline: "2090-01-01" }).select("id").single()).id;
});

afterAll(async () => {
  for (const id of created) {
    const { data } = await files(service).list(id);
    if (data?.length) await files(service).remove(data.map((f) => `${id}/${f.name}`));
    await service.auth.admin.deleteUser(id).catch(() => {});
  }
});

describe("who sees an attachment and its file", () => {
  const paths: Record<string, string> = {};
  beforeAll(async () => {
    for (const visibility of ["public", "team", "private"]) paths[visibility] = await attachFile(owner, "skill", "React", visibility);
    paths.entry = await attachFile(member, "entry", entry, "team");
  });

  const seen = async (client: Client) => {
    const rows = must(await client.from("attachments").select("storage_path").in("storage_path", Object.values(paths)));
    const names = Object.keys(paths).filter((k) => rows.some((r) => r.storage_path === paths[k]));
    // The files follow the rows: signing and downloading both ask
    for (const [name, path] of Object.entries(paths)) {
      const may = names.includes(name);
      expect((await files(client).createSignedUrl(path, 60)).error === null, `sign ${name}`).toBe(may);
      expect((await files(client).download(path)).error === null, `download ${name}`).toBe(may);
    }
    return names.sort();
  };

  it("the owner sees all of theirs, and their team's", async () => {
    expect(await seen(owner.client)).toEqual(["entry", "private", "public", "team"]);
  });
  it("a teammate sees public, team and the entry's", async () => {
    expect(await seen(member.client)).toEqual(["entry", "public", "team"]);
  });
  it("strangers, applicants and signed-out visitors see only public ones", async () => {
    for (const client of [stranger.client, applicant.client, signedOut()]) expect(await seen(client)).toEqual(["public"]);
  });
  it("a signed address opens the file", async () => {
    const { data } = await files(signedOut()).createSignedUrl(paths.public, 60);
    expect(Buffer.from(await (await fetch(data!.signedUrl)).arrayBuffer())).toEqual(png);
  });
  it("the bucket isn't public", async () => {
    const url = files(signedOut()).getPublicUrl(paths.public).data.publicUrl;
    expect((await fetch(url)).ok).toBe(false);
  });
  it("a hidden person's attachments are theirs alone", async () => {
    ok(await service.from("profiles").update({ hidden_at: new Date().toISOString() }).eq("id", owner.id));
    expect(await seen(member.client)).toEqual(["entry"]);
    expect(await seen(signedOut())).toEqual([]);
    ok(await service.from("profiles").update({ hidden_at: null }).eq("id", owner.id));
  });
  it("someone who left the team stops seeing the team's", async () => {
    const leaver = await account("Lee Leaver");
    ok(await service.from("team_applications").insert({ team_id: team, user_id: leaver.id, role: "Design", status: "accepted" }));
    expect(await seen(leaver.client)).toEqual(["entry", "public", "team"]);
    ok(await service.from("team_applications").delete().eq("user_id", leaver.id));
    expect(await seen(leaver.client)).toEqual(["public"]);
  });
});

describe("what may be attached", () => {
  it("links to your own items and your team's entries", async () => {
    for (const [type, id] of [["skill", "Go"], ["project", project], ["experience", experience], ["award", award]]) ok(await link(owner, type, id, type));
    ok(await link(member, "entry", entry, "From a member", "team"));
  });

  it("not to someone else's, to what doesn't exist, or to another team's entry", async () => {
    for (const [type, id] of [["skill", "React"], ["project", project], ["experience", experience], ["award", award]]) expectRefused(await link(stranger, type, id, "x"));
    expectRefused(await link(stranger, "entry", entry, "x", "team"));
    expectRefused(await link(applicant, "entry", entry, "x", "team"));
    expectRefused(await link(owner, "skill", "Rust", "not on the profile"));
    expectRefused(await stranger.client.from("attachments").insert({ owner_id: owner.id, target_type: "skill", target_id: "React", kind: "link", title: "as them", url: "https://example.com" }));
    const { client, userId } = await guest();
    expectRefused(await link({ id: userId, client }, "entry", entry, "x", "team"));
  });

  it("an entry's attachment can't be public or private", async () => {
    expectRefused(await link(owner, "entry", entry, "x", "public"));
    expectRefused(await link(owner, "entry", entry, "x", "private"));
  });

  it("only web links", async () => {
    for (const url of ["javascript:alert(1)", "data:text/html,x", "ftp://example.com/x", "//example.com", ""]) {
      expectRefused(await owner.client.from("attachments").insert({ owner_id: owner.id, target_type: "skill", target_id: "React", kind: "link", title: "x", url }));
    }
  });

  it("nothing can be edited afterwards", async () => {
    expectRefused(await owner.client.from("attachments").update({ visibility: "public" }).eq("owner_id", owner.id));
  });

  it("only the uploader or the team's owner removes an entry's", async () => {
    const id = must(await link(member, "entry", entry, "Mine", "team")).id;
    const other = must(await link(owner, "entry", entry, "Owner's", "team")).id;
    await stranger.client.from("attachments").delete().eq("id", id);
    await member.client.from("attachments").delete().eq("id", other);
    expect(must(await service.from("attachments").select("id").in("id", [id, other]))).toHaveLength(2);
    expect(must(await owner.client.from("attachments").delete().eq("id", id).select("id"))).toHaveLength(1);
  });

  it("a suspended member can't attach", async () => {
    ok(await service.from("suspensions").insert({ user_id: member.id, reason: "x" }));
    expectRefused(await link(member, "entry", entry, "x", "team"));
    const path = `${member.id}/${crypto.randomUUID()}.png`;
    expect((await files(member.client).upload(path, png, { contentType: "image/png" })).error).not.toBeNull();
    ok(await service.from("suspensions").delete().eq("user_id", member.id));
  });
});

describe("files", () => {
  it("are recorded only with the server's secret", async () => {
    const path = await upload(owner);
    expectRefused(await register(owner, path, "skill", "React", "public", { secret: "guess-guess-guess" }));
    expectRefused(await owner.client.from("attachments").insert({ owner_id: owner.id, target_type: "skill", target_id: "React", kind: "file", title: "x", storage_path: path, size: 1 }));
  });

  it("only your own upload, for your own item, matching what was checked", async () => {
    const path = await upload(owner);
    expectRefused(await register(stranger, path, "entry", entry, "team"));
    expectRefused(await register(owner, path, "skill", "Rust"));
    expectRefused(await register(owner, path, "skill", "React", "public", { etag: etag(Buffer.from("other")) }));
    expectRefused(await register(owner, `${owner.id}/${crypto.randomUUID()}.png`, "skill", "React"));
    // A PNG stored under a name that says PDF
    expectRefused(await register(owner, await upload(owner, png, "image/png", "pdf"), "skill", "React"));
    ok(await register(owner, path, "skill", "React"));
  });

  it("only PDF, PNG, JPG and WebP, in your own folder", async () => {
    const html = Buffer.from("<script>alert(1)</script>");
    expect((await files(owner.client).upload(`${owner.id}/${crypto.randomUUID()}.png`, html, { contentType: "text/html" })).error).not.toBeNull();
    expect((await files(owner.client).upload(`${owner.id}/${crypto.randomUUID()}.png`, html, { contentType: "image/svg+xml" })).error).not.toBeNull();
    expect((await files(stranger.client).upload(`${owner.id}/${crypto.randomUUID()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
    expect((await files(signedOut()).upload(`${owner.id}/${crypto.randomUUID()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
  });

  it("can't be deleted or replaced while attached", async () => {
    const path = await attachFile(owner, "skill", "React");
    await files(owner.client).remove([path]);
    await files(stranger.client).remove([path]);
    expect(stored(path)).toBe(1);
    expect((await files(owner.client).upload(path, png, { contentType: "image/png", upsert: true })).error).not.toBeNull();
    expect((await files(owner.client).update(path, png, { contentType: "image/png" })).error).not.toBeNull();
    expect((await files(owner.client).move(path, `${owner.id}/${crypto.randomUUID()}.png`)).error).not.toBeNull();
  });

  // An upload address signed to overwrite, made before the file was recorded, skips the policies
  it("one replaced behind the check is shown to nobody else", async () => {
    const path = `${owner.id}/${crypto.randomUUID()}.png`;
    const signed = await files(owner.client).createSignedUploadUrl(path, { upsert: true });
    ok(await files(owner.client).upload(path, png, { contentType: "image/png" }));
    ok(await register(owner, path, "skill", "React"));
    if (signed.data) {
      await files(owner.client).uploadToSignedUrl(path, signed.data.token, Buffer.concat([png, Buffer.from("swapped")]), { contentType: "image/png", upsert: true });
    }
    const swapped = sql(`select metadata->>'eTag' from storage.objects where name = '${path}'`) !== etag(png);
    expect((await files(stranger.client).download(path)).error === null).toBe(!swapped);
  });

  it("at most 5 MB each", async () => {
    const big = Buffer.alloc(5 * 1024 * 1024 + 1);
    png.copy(big);
    expect((await files(owner.client).upload(`${owner.id}/${crypto.randomUUID()}.png`, big, { contentType: "image/png" })).error).not.toBeNull();
  });

  it("50 MB a person, counted from what Storage holds", async () => {
    const hoarder = await account("Hana Hoarder");
    ok(await hoarder.client.from("profiles").update({ skills: ["React"] }).eq("id", hoarder.id));
    // Ten files of 5 MB each, put there directly: only their sizes matter
    sql(`insert into attachments (owner_id, target_type, target_id, kind, title, storage_path, size)
         select '${hoarder.id}', 'skill', 'React', 'file', 'big', '${hoarder.id}/' || gen_random_uuid() || '.png', 5242880 from generate_series(1, 10)`);
    const path = await upload(hoarder);
    expect((await register(hoarder, path, "skill", "React")).error?.message).toBe("You can store up to 50 MB of files. Delete some to make room.");
    // Links aren't files
    ok(await link(hoarder, "skill", "React", "Still fine"));
    // Nor can more be uploaded once the folder holds 50 MB
    sql(`update storage.objects set metadata = metadata || '{"size": 52428800}' where name = '${path}'`);
    expect((await files(hoarder.client).upload(`${hoarder.id}/${crypto.randomUUID()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
    sql(`delete from attachments where owner_id = '${hoarder.id}'`);
  });
});

describe("what goes", () => {
  const rows = (type: string, id: string) => Number(sql(`select count(*) from attachments where target_type = '${type}' and target_id = '${id}'`));

  // As the app does it (removeTrashedFiles in actions.ts)
  async function sweep(who: Account) {
    const paths = must(await who.client.from("attachment_trash").select("path")).map((f) => f.path as string);
    if (paths.length === 0) return;
    ok(await files(who.client).remove(paths));
    ok(await who.client.from("attachment_trash").delete().in("path", paths));
  }

  it.each(["project", "experience", "award"])("deleting a %s deletes its attachments and files", async (type) => {
    const id = { project, experience, award }[type as "project"];
    const path = await attachFile(owner, type, id);
    ok(await owner.client.from(`${type}s`).delete().eq("id", id));
    expect(rows(type, id)).toBe(0);
    // Only whoever deleted it may now read or delete the file
    expect((await files(stranger.client).download(path)).error).not.toBeNull();
    await files(stranger.client).remove([path]);
    expect(stored(path)).toBe(1);
    await sweep(owner);
    expect(stored(path)).toBe(0);
  });

  it("removing a skill deletes its certificates, and keeps the others'", async () => {
    const path = await attachFile(owner, "skill", "Go");
    ok(await link(owner, "skill", "React", "Kept"));
    ok(await owner.client.from("profiles").update({ skills: ["React"] }).eq("id", owner.id));
    expect(rows("skill", "Go")).toBe(0);
    expect(Number(sql(`select count(*) from attachments where owner_id = '${owner.id}' and target_id = 'React'`))).toBeGreaterThan(0);
    await sweep(owner);
    expect(stored(path)).toBe(0);
  });

  it("deleting a team deletes its entries' attachments, and its owner can remove a member's file", async () => {
    const path = await attachFile(member, "entry", entry, "team");
    ok(await owner.client.from("teams").delete().eq("id", team));
    expect(rows("entry", entry)).toBe(0);
    await sweep(owner);
    expect(stored(path)).toBe(0);
  });

  it("deleting an account deletes its rows, and the files can still be removed with its token", async () => {
    const leaver = await account("Lena Leaving");
    ok(await leaver.client.from("profiles").update({ skills: ["React"] }).eq("id", leaver.id));
    const path = await attachFile(leaver, "skill", "React");
    ok(await leaver.client.rpc("delete_my_account"));
    expect(Number(sql(`select count(*) from attachments where owner_id = '${leaver.id}'`))).toBe(0);
    await sweep(leaver);
    expect(stored(path)).toBe(0);
    expect(Number(sql(`select count(*) from attachment_trash where cleaner = '${leaver.id}'`))).toBe(0);
  });
});
