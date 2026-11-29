import { expect, test } from "@playwright/test";
import { id, service, signInAs, signInAsAdmin } from "./auth";
import { pick } from "./combobox";

test.afterEach(async () => {
  await service().from("feedback").delete().not("id", "is", null);
});

test("signed out on a phone: send feedback; the admin finds it by type and marks it done", async ({ context, page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/opportunities");
  await page.getByRole("button", { name: "Feedback" }).click();
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Pick a type.")).toBeVisible();
  await pick(page.getByRole("combobox", { name: "Type" }), "Idea");
  await page.getByLabel("Message").fill("Show deadlines in my time zone");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Thanks, I read every message.")).toBeVisible();
  const { data } = await service().from("feedback").select("type, user_id, page_url, browser");
  expect(data).toEqual([{ type: "idea", user_id: null, page_url: "http://localhost:3101/opportunities", browser: expect.stringContaining("Mozilla") }]);

  await signInAsAdmin(context);
  await page.goto("/admin/feedback?type=bug");
  await expect(page.getByText("Show deadlines in my time zone")).toBeHidden();
  await page.goto("/admin/feedback?type=idea");
  await expect(page.getByText("Show deadlines in my time zone")).toBeVisible();
  await page.getByRole("button", { name: "Mark as done" }).click();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
});

test("a member on a phone sends it from the account menu", async ({ context, page }) => {
  await signInAs(context, 1);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/teams");
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Feedback" }).click();
  await pick(page.getByRole("combobox", { name: "Type" }), "Bug");
  await page.getByLabel("Message").fill("The list jumps");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Thanks, I read every message.")).toBeVisible();
  const { data } = await service().from("feedback").select("user_id");
  expect(data).toEqual([{ user_id: id(1) }]);
});
