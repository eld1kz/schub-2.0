import { expect, test } from "@playwright/test";
import { service, signInAs } from "./auth";

const name = "E2E Undecided Team";

test.afterAll(async () => {
  await service().from("teams").delete().eq("title", name);
});

// Student 05 posts a team with no idea and no event
test("a team deciding together has its room and Ideas as soon as it's posted", async ({ context, page }) => {
  await signInAs(context, 5);
  await page.goto("/teams/new");
  await page.getByRole("button", { name: "We'll decide together" }).click();
  await page.getByLabel("Team name").fill(name);
  await page.getByRole("button", { name: "Designer" }).click();
  await page.getByRole("button", { name: "Post team" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.getByRole("navigation", { name: "Team pages" }).getByRole("link", { name: "Room" }).click();
  await expect(page.getByRole("heading", { name: /^Ideas/ })).toBeVisible();
  await expect(page.getByText("No deadline set.")).toBeVisible();
  await page.getByRole("textbox", { name: "Your idea" }).fill("Study buddy");
  await page.getByRole("button", { name: "Propose idea" }).click();
  await expect(page.getByRole("article", { name: "Study buddy" })).toBeVisible();
});
