import { expect, test } from "@playwright/test";
import { signInAs } from "./auth";

test("signed-out visitors get the landing page with live data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Find your team." })).toBeVisible();
  // Sign-in options in the hero and again in the story's ending; AUTH_PROVIDERS in .env.test.local turns on Google, GitHub and email
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Continue with Kakao" })).toHaveCount(0);
  const main = page.getByRole("main");

  // The hero's preview and the Find scene: sample data, labelled as such, and not interactive
  const preview = main.locator("figure").first();
  for (const role of ["Designer", "Backend"]) await expect(preview.getByRole("listitem").filter({ hasText: `${role}, open` })).toBeVisible();
  await expect(preview).toContainText("Confirmed by teammates");
  await expect(preview).toContainText("Preview with sample data, not real people");
  for (const scene of ["Find", "Build", "Prove"]) await expect(main.getByRole("region", { name: scene, exact: true })).toContainText("Sample data, not real people");
  await expect(main.getByRole("region", { name: "Your turn" }).getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(main.locator("[data-sample]").first()).toBeVisible();
  await expect(main.locator("[data-sample]:not([inert])")).toHaveCount(0);

  // After the story: the principles and the founder's note, with nothing repeating the story
  await expect(main.getByRole("region", { name: "Principles" }).getByRole("listitem")).toHaveText(["Proof over promises.", "Open seats, open doors.", "Build with people, not résumés.", "Across borders."]);
  await expect(main.getByRole("region", { name: "From the founder" })).toContainText("I'm Eldar, a CS student at Korea University from Kazakhstan.");
  for (const gone of ["How it works", "What makes Schub different"]) await expect(main.getByRole("region", { name: gone })).toHaveCount(0);

  // Live from Schub: up to 3 soonest upcoming opportunities, past and removed ones never
  const live = main.getByRole("region", { name: "Live from Schub" });
  const opportunities = live.getByRole("region", { name: "Soonest opportunities" });
  await expect(opportunities.getByRole("article").first()).toBeVisible();
  expect(await opportunities.getByRole("article").count()).toBeLessThanOrEqual(3);
  await expect(live.getByText("Mock AI Challenge Winter")).toBeVisible();
  await expect(main.getByText("Placeholder Hack 2025")).toBeHidden();
  await expect(main.getByText("Removed Sample Event")).toBeHidden();

  // Up to 3 teams, only ones with an open role. The seed has more than one, so teams come first and nothing asks for one.
  const teams = live.getByRole("region", { name: "Teams with open roles" });
  await expect(teams.getByRole("article").first()).toBeVisible();
  expect(await teams.getByRole("article").count()).toBeLessThanOrEqual(3);
  await expect(main.getByText("Full Sample Team")).toBeHidden();
  expect((await teams.boundingBox())!.y).toBeLessThan((await opportunities.boundingBox())!.y);
  await expect(live.getByText(/post a team for/i)).toHaveCount(0);

  // Universities that real profiles list
  const students = main.getByRole("region", { name: "Built for students" });
  await expect(students).toContainText("KAIST");
  await expect(students).toContainText("Korea University");

  await expect(main.getByRole("region", { name: "Questions" }).locator("dt")).toHaveText([
    "Is it free?",
    "Who can join?",
    "Who sees my contact info?",
    "How do awards get confirmed?",
  ]);
  await expect(page.getByRole("navigation", { name: "Browse" }).getByRole("link")).toHaveText(["Opportunities", "Teams", "People"]);

  // Rows link to their pages
  await opportunities.getByRole("link", { name: "Mock AI Challenge Winter" }).click();
  await expect(page).toHaveURL(/\/opportunities\/00000000-0000-4000-9000-000000000002$/);

  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to Schub" })).toBeVisible();
});

test("with reduced motion, Russian and Korean both show and the scenes don't pin", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const russian = page.getByText("Найди свою команду");
  const korean = page.getByText("팀을 찾아요");
  // The page streams in: wait until both are on screen before measuring
  await expect(russian).toBeVisible();
  await expect(korean).toBeVisible();
  await expect(russian).toHaveCSS("opacity", "1");
  await expect(korean).toHaveCSS("opacity", "1");
  expect((await korean.boundingBox())!.y).toBeGreaterThan((await russian.boundingBox())!.y);
  await expect(page.locator(".scene-pin").first()).toHaveCSS("position", "static");
});

test("phones never scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("members skip the landing page", async ({ context, page }) => {
  await signInAs(context, 1);
  await page.goto("/");
  await expect(page).toHaveURL(/\/people$/);
});

test("the top-bar logo goes to People for members and to the landing page for visitors", async ({ context, page }) => {
  const logo = page.getByRole("banner").getByRole("link", { name: "Schub" });
  await page.goto("/teams");
  await logo.click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Find your team." })).toBeVisible();

  await signInAs(context, 1);
  await page.goto("/teams");
  await expect(page.getByLabel("Account menu")).toBeVisible();
  await logo.click();
  await expect(page).toHaveURL(/\/people$/);
});

test("signing out goes to /login with the method used last marked", async ({ context, page }) => {
  await signInAs(context, 5);
  await context.addCookies([{ name: "last_sign_in_method", value: "github", domain: "localhost", path: "/" }]);
  await page.goto("/teams");
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: /Continue with GitHub/ })).toContainText("Last used");
  await expect(page.getByText("Last used")).toHaveCount(1);
});
