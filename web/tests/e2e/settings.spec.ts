import { expect, test } from "@playwright/test";
import { id, service, signInAs } from "./auth";

test.afterEach(async () => {
  await service().from("profiles").update({ discoverable: true, notification_mutes: [] }).eq("id", id(5));
});

test("the account menu lists View profile, Settings, Feedback and Sign out, and Settings has a section for each part", async ({ context, page }) => {
  await signInAs(context, 5);
  await page.goto("/people");
  await page.getByLabel("Account menu").click();
  const menu = page.locator("details[open] > div");
  await expect(menu.locator("a, button")).toHaveText(["View profile", "Settings", "Feedback", "Sign out"]);
  await menu.getByRole("link", { name: "Settings" }).click();
  const sections = page.getByRole("navigation", { name: "Settings" });
  await expect(sections.getByRole("link")).toHaveText([/^Account/, /^Preferences/, /^Notifications/, /^Privacy/, /^Security/]);
  await sections.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/settings\/privacy$/);
});

test("switches save at once: notifications and who finds you", async ({ context, page }) => {
  await signInAs(context, 5);
  const saved = async () => (await service().from("profiles").select("discoverable, notification_mutes").eq("id", id(5)).single()).data;
  await page.goto("/settings/notifications");
  await page.getByText("Check-in reminders").click();
  await expect.poll(async () => (await saved())?.notification_mutes).toEqual(["checkins"]);
  await page.goto("/settings/privacy");
  await page.getByText("Show me in Discover and search").click();
  await expect.poll(async () => (await saved())?.discoverable).toBe(false);
});

test("the theme is kept in a cookie and set on the page", async ({ context, page }) => {
  await signInAs(context, 5);
  await page.goto("/settings/preferences");
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "System" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
});
