import { expect, test } from "@playwright/test";
import { service, signUpNew } from "./auth";

test("a new user goes through onboarding and sees matches for their goal", async ({ context, page }) => {
  const userId = await signUpNew(context, "Newbie Testcase");
  await page.goto("/onboarding");

  // Tapping a card moves on
  await expect(page.getByRole("heading", { name: "What brings you here?" })).toBeVisible();
  await page.getByRole("button", { name: "Find a team" }).click();

  // The name comes from the account; university is required
  await expect(page.getByRole("heading", { name: "Who are you?" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Newbie Testcase");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Add your university to continue.")).toBeVisible();
  await page.getByLabel("University").fill("KAI");
  await page.getByRole("option", { name: "KAIST" }).click();
  const year = String(new Date().getFullYear() + 2);
  await page.getByRole("button", { name: year, exact: true }).click();
  // Enter continues
  await page.keyboard.press("Enter");

  // A role picks its skills; one can be removed and another added
  await expect(page.getByRole("heading", { name: "What do you do?" })).toBeVisible();
  await page.getByRole("button", { name: "Frontend", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remove React" })).toBeVisible();
  await page.getByRole("button", { name: "Remove JavaScript" }).click();
  await page.getByPlaceholder("Search skills").fill("Rust");
  await page.getByPlaceholder("Search skills").press("Enter");
  await expect(page.getByRole("button", { name: "Remove Rust" })).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page).toHaveURL(/\/onboarding\/done$/);
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Teams with a seat for you" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply for this role" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/people$/);

  const { data } = await service().from("profiles").select("intent, university, graduation_year, skills, wanted_roles").eq("id", userId).single();
  expect(data).toMatchObject({ intent: "find", university: "KAIST", graduation_year: Number(year), wanted_roles: ["Frontend"] });
  expect(data?.skills.sort()).toEqual(["React", "Rust", "TypeScript"]);
  await expect.poll(async () => (await service().from("onboarding_steps").select("step").eq("user_id", userId).not("finished_at", "is", null)).data?.length).toBe(4);
  await service().auth.admin.deleteUser(userId);
});

// Email sign-ups have no name: it's asked on the second step
test("a new user without a name adds one, skipping everything optional", async ({ context, page }) => {
  const userId = await signUpNew(context, "");
  await page.goto("/onboarding");

  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByLabel("University").fill("Tiny College");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Add your name to continue.")).toBeVisible();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Nameless Testcase");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Pick at least one skill to continue.")).toBeVisible();
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page.getByRole("heading", { name: "Coming up" })).toBeVisible();
  await page.goto(`/u/${userId}`);
  await expect(page.getByRole("heading", { name: "Nameless Testcase", level: 1 })).toBeVisible();
  await service().auth.admin.deleteUser(userId);
});
