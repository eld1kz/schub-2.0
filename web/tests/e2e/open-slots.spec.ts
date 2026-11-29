// An open slot says what it is, and does something about it: ask to join, or invite
import { expect, test } from "@playwright/test";
import { signInAs } from "./auth";

// Testerson Robotics: owned by student 14, Design open
const team = "00000000-0000-4000-a000-000000000004";

test("a visitor asks to join from the open slot, on the team page and from a team row", async ({ context, page }) => {
  await signInAs(context, 2);
  await page.goto(`/teams/${team}`);
  const slots = page.getByRole("region", { name: "Team" });
  await expect(slots.getByText("Open · Design")).toBeVisible();
  await expect(slots.getByText("3 of 4 spots filled")).toBeVisible();
  const open = slots.getByRole("button", { name: "Ask to join as Design" });
  await expect(open).toHaveAttribute("title", "Open spot: looking for someone for Design");
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Apply for Design" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.goto("/teams");
  await page.getByRole("link", { name: "Open spot: Design", exact: true }).first().click();
  await expect(page).toHaveURL(/\/teams\/[^/]+\?role=Design$/);
  await expect(page.getByRole("dialog", { name: "Apply for Design" })).toBeVisible();
});

test("the owner sees who to invite from the open slot", async ({ context, page }) => {
  await signInAs(context, 14);
  await page.goto(`/teams/${team}`);
  await page.getByRole("button", { name: "Invite someone as Design" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite people: Design" });
  await expect(dialog.getByText("People who fill this role")).toBeVisible();
});

test("signed out, the open slot signs you in and comes back to the role", async ({ page }) => {
  await page.goto(`/teams/${team}`);
  const open = page.getByRole("region", { name: "Team" }).getByRole("link", { name: "Sign in to ask to join: Design" });
  await expect(open).toHaveAttribute("href", `/login?next=${encodeURIComponent(`/teams/${team}?role=Design`)}`);
});
