// After the event (supabase/build-again.sql): the room asks who you'd build with again, suggests what's next, and the
// profile counts the yeses from 2 up, once a day, without the viewer's own
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { id, service as serviceClient, signInAs } from "./auth";

test("a submitted entry asks about teammates; two yeses show on the profile", async ({ page }) => {
  const service = serviceClient();
  const team = await service.from("teams").insert({ owner_id: id(1), title: "Wrap Up Team", roles: ["Backend", "ML"] }).select("id").single();
  const teamId = team.data!.id as string;
  try {
    await service.from("team_applications").insert([
      { team_id: teamId, user_id: id(2), role: "Backend", status: "accepted" },
      { team_id: teamId, user_id: id(3), role: "ML", status: "accepted" },
    ]);
    const entry = await service.from("team_entries").insert({ team_id: teamId, deadline: "2090-01-01", status: "submitted" }).select("id").single();
    const entryId = entry.data!.id as string;
    // The other two already said yes to the third
    await service.from("build_again").insert([
      { entry_id: entryId, rater_id: id(2), ratee_id: id(3), answer: true },
    ]);

    await signInAs(page.context(), 1);
    await page.goto(`/teams/${teamId}/room`);
    const after = page.locator("#after");
    await expect(after.getByRole("button", { name: "Record what we built" })).toBeVisible();
    await expect(after.getByRole("link", { name: "Find teams" })).toBeHidden();
    const questions = after.getByRole("group", { name: /Would you build with .* again\?/ });
    await expect(questions).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      const yes = questions.nth(i).getByRole("button", { name: "Yes" });
      await yes.click();
      await expect(yes).toHaveAttribute("aria-pressed", "true");
      await expect(yes).toBeEnabled();
    }
    // Not everyone has said yes to everyone
    await expect(after.getByRole("link", { name: "Find teams" })).toBeVisible();

    // The daily job, run in the local database's container
    const container = `supabase_db_${readFileSync("supabase/config.toml", "utf8").match(/^project_id = "(.*)"/m)?.[1]}`;
    execFileSync("docker", ["exec", container, "psql", "-U", "postgres", "-d", "postgres", "-c", "select refresh_build_again_counts()"]);
    // Your own yes isn't in the count you see, so only one other is left
    const line = page.getByText("2 teammates would build with them again");
    await page.goto(`/u/${id(3)}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(line).toBeHidden();
    await page.context().clearCookies();
    await signInAs(page.context(), 4);
    await page.goto(`/u/${id(3)}`);
    await expect(line).toBeVisible();
  } finally {
    await service.from("teams").delete().eq("id", teamId);
  }
});
