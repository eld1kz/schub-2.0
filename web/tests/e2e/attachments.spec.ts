// Attaching to a skill and a team's entry, in a real browser: upload, check, open (supabase/attachments.sql)
import { expect, test } from "@playwright/test";
import { id, service, signInAs } from "./auth";
import { pick } from "./combobox";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const student = 7;
let skills: string[];

test.beforeAll(async () => {
  skills = (await service().from("profiles").select("skills").eq("id", id(student)).single()).data!.skills;
  await service().from("profiles").update({ skills: skills.filter((s) => s !== "Rust") }).eq("id", id(student));
});
test.afterAll(async () => {
  await service().from("attachments").delete().eq("owner_id", id(student));
  await service().from("profiles").update({ skills }).eq("id", id(student));
});

test("add a skill with a certificate, which visitors can open", async ({ page, context, browser }) => {
  await signInAs(context, student);
  await page.goto(`/u/${id(student)}`);
  await page.getByRole("button", { name: "Add skill" }).click();
  const dialog = page.getByRole("dialog", { name: "Add skill" });
  await pick(dialog.getByRole("combobox", { name: "Skill", exact: true }), "Rust");
  await dialog.getByLabel("Name").fill("Rust certificate");
  await dialog.getByLabel("Issuer").fill("Ferris School");

  // Not what its name says: refused, and nothing is kept
  await dialog.getByLabel("Or a file").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script></script>") });
  await dialog.getByRole("button", { name: "Save" }).filter({ visible: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Only PDF, PNG, JPG and WebP");

  await dialog.getByLabel("Or a file").setInputFiles({ name: "cert.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: "Save" }).filter({ visible: true }).click();
  await expect(dialog).toBeHidden();

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/u/${id(student)}`);
  const chip = visitor.getByRole("button", { name: "Certificates: Rust" });
  await expect(chip).toContainText("certified");
  await chip.click();
  const popover = visitor.getByRole("dialog", { name: "Certificates: Rust" });
  await expect(popover).toContainText("Rust certificate");
  await expect(popover).toContainText("Ferris School");
  await expect(popover.getByRole("button", { name: /Remove/ })).toHaveCount(0);
  const href = await popover.getByRole("link", { name: /View certificate/ }).getAttribute("href");
  const file = await visitor.request.get(href!);
  expect(await file.body()).toEqual(png);

  // The owner removes it from the same popover, and the file goes too
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Certificates: Rust" }).click();
  await page.getByRole("button", { name: "Remove Rust certificate" }).click();
  await expect(page.getByRole("button", { name: "Certificates: Rust" })).toHaveCount(0);
  expect((await visitor.request.get(href!)).status()).toBe(404);
  expect((await service().storage.from("attachments").list(id(student))).data).toEqual([]);
});

test("attach a link to a project from its edit dialog", async ({ page, context }) => {
  await signInAs(context, student);
  const { data } = await service().from("projects").insert({ user_id: id(student), title: "Attach me" }).select("id").single();
  await page.goto(`/u/${id(student)}`);
  await page.getByRole("button", { name: "Edit Attach me" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit project" });
  await dialog.getByRole("button", { name: "Attach", exact: true }).click();
  await dialog.getByLabel("Link", { exact: true }).fill("example.com/demo");
  // Enter adds the attachment, and leaves the project's form open
  await dialog.getByLabel("Link", { exact: true }).press("Enter");
  await expect(dialog.getByText("example.com", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(`#project-${data!.id}`).getByRole("button", { name: "1 attachment" })).toBeVisible();
  await service().from("projects").delete().eq("id", data!.id);
});

test("a team's file shows in its room and on the team page, to the team only", async ({ page, context, browser }) => {
  const db = service();
  const team = (await db.from("teams").insert({ owner_id: id(student), title: "Attach Team", description: "", roles: ["Backend"] }).select("id").single()).data!.id;
  await db.from("team_entries").insert({ team_id: team, deadline: "2090-01-01" });
  await signInAs(context, student);
  await page.goto(`/teams/${team}/room`);
  await page.getByRole("button", { name: /^Attach to/ }).click();
  const dialog = page.getByRole("dialog", { name: /^Attach to/ });
  await dialog.getByRole("button", { name: "Attach", exact: true }).click();
  await dialog.getByLabel("Or a file").setInputFiles({ name: "plan.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: "Add attachment" }).click();
  await expect(dialog.getByText("plan.png")).toBeVisible();
  const href = await dialog.getByRole("link", { name: "Open: plan.png" }).getAttribute("href");
  expect((await page.request.get(href!)).status()).toBe(200);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#files").getByText("plan.png")).toBeVisible();

  const visitor = await (await browser.newContext()).newPage();
  expect((await visitor.request.get(href!)).status()).toBe(404);

  // Deleting the team takes the file with it
  await page.goto(`/teams/${team}`);
  await page.getByRole("button", { name: "Delete team" }).click();
  await expect(page).toHaveURL(/\/teams$/);
  await expect.poll(async () => (await db.storage.from("attachments").list(id(student))).data).toEqual([]);
});
