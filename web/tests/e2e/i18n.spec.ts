import { readdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { id, service, signInAs, signInAsAdmin, signUpNew } from "./auth";

// Every page, in both languages, with nothing missing from messages/: a missing or broken message shows as "⟦key⟧"
// (src/i18n/errors.ts).

const team = "00000000-0000-4000-a000-000000000003";
const opportunity = "00000000-0000-4000-9000-000000000001";

type Who = "out" | "member" | "owner" | "new" | "admin" | "adminNoCode";
// Each page.tsx under src/app (by its route), what to open for it, and as whom
const PAGES: Record<string, { path: string; as: Who }[]> = {
  "/": [{ path: "/", as: "out" }],
  "/login": [{ path: "/login", as: "out" }, { path: "/login?error=1", as: "out" }],
  "/onboarding": [{ path: "/onboarding", as: "new" }],
  "/onboarding/done": [{ path: "/onboarding/done", as: "member" }],
  "/design": [{ path: "/design", as: "out" }],
  "/feed": [{ path: "/feed", as: "member" }],
  "/opportunities": [{ path: "/opportunities", as: "out" }, { path: "/opportunities", as: "member" }, { path: "/opportunities?country=AQ", as: "member" }],
  "/opportunities/[id]": [{ path: `/opportunities/${opportunity}`, as: "out" }, { path: `/opportunities/${opportunity}`, as: "member" }],
  "/opportunities/new": [{ path: "/opportunities/new", as: "member" }, { path: "/opportunities/new", as: "out" }],
  "/people": [{ path: "/people", as: "member" }],
  "/people/requests": [{ path: "/people/requests", as: "member" }],
  "/people/connections": [{ path: "/people/connections", as: "member" }],
  "/profile": [{ path: "/profile", as: "out" }],
  "/settings": [{ path: "/settings", as: "member" }, { path: "/settings", as: "out" }],
  "/settings/account": [{ path: "/settings/account", as: "member" }, { path: "/settings/account", as: "out" }],
  "/settings/preferences": [{ path: "/settings/preferences", as: "member" }, { path: "/settings/preferences", as: "out" }],
  "/settings/notifications": [{ path: "/settings/notifications", as: "member" }, { path: "/settings/notifications", as: "out" }],
  "/settings/privacy": [{ path: "/settings/privacy", as: "member" }, { path: "/settings/privacy", as: "out" }],
  "/settings/security": [{ path: "/settings/security", as: "member" }, { path: "/settings/security", as: "out" }],
  "/teams": [{ path: "/teams", as: "out" }, { path: "/teams", as: "member" }],
  "/teams/mine": [{ path: "/teams/mine", as: "member" }, { path: "/teams/mine", as: "owner" }],
  "/teams/new": [{ path: "/teams/new", as: "member" }, { path: "/teams/new?error=pickRole", as: "member" }],
  "/teams/[id]": [{ path: `/teams/${team}`, as: "out" }, { path: `/teams/${team}`, as: "owner" }, { path: `/teams/${team}`, as: "member" }],
  "/teams/[id]/room": [{ path: "room", as: "member" }],
  "/teams/[id]/share": [{ path: `/teams/${team}/share`, as: "out" }],
  "/u/[id]": [{ path: `/u/${id(1)}`, as: "member" }, { path: `/u/${id(1)}`, as: "owner" }, { path: `/u/${id(1)}`, as: "out" }],
  "/admin": [{ path: "/admin", as: "admin" }],
  "/admin/verify": [{ path: "/admin/verify", as: "adminNoCode" }],
  "/admin/reports": [{ path: "/admin/reports", as: "admin" }],
  "/admin/feedback": [{ path: "/admin/feedback", as: "admin" }],
  "/admin/imports": [{ path: "/admin/imports", as: "admin" }],
  "/admin/people": [{ path: "/admin/people?q=an", as: "admin" }],
  "/admin/people/[id]": [{ path: `/admin/people/${id(1)}`, as: "admin" }],
  "/admin/events": [{ path: "/admin/events", as: "admin" }],
  "/admin/events/[id]": [{ path: `/admin/events/${opportunity}`, as: "admin" }],
  "/admin/log": [{ path: "/admin/log", as: "admin" }],
};

// The routes there are, from the files: route groups like (app) aren't part of an address
const routes = (readdirSync("src/app", { recursive: true }) as string[])
  .filter((file) => file.endsWith("page.tsx"))
  .map((file) => `/${file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")).join("/")}`);

test("every page is listed here", () => {
  expect(Object.keys(PAGES).sort()).toEqual(routes.sort());
});

// A room and someone in it
async function room() {
  const { data } = await service().from("entry_members").select("user_id, entry:team_entries!inner(id, team_id)").is("left_at", null).limit(1).single();
  const row = data as unknown as { user_id: string; entry: { id: string; team_id: string } };
  return { member: Number(row.user_id.slice(-12)), path: `/teams/${row.entry.team_id}/room?entry=${row.entry.id}` };
}

async function open(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBeLessThan(400);
  await page.waitForLoadState("networkidle");
}

for (const locale of ["en", "ru"] as const) {
  for (const [route, visits] of Object.entries(PAGES)) {
    test(`${locale}: ${route}`, async ({ browser }) => {
      for (const visit of visits) {
        const context = await browser.newContext();
        await context.addCookies([{ name: "locale", value: locale, domain: "localhost", path: "/" }]);
        let path = visit.path;
        if (path === "room") {
          const found = await room();
          path = found.path;
          await signInAs(context, found.member);
        } else if (visit.as === "member") await signInAs(context, 2);
        else if (visit.as === "owner") await signInAs(context, route === "/u/[id]" ? 1 : 2);
        else if (visit.as === "new") await signUpNew(context, "");
        else if (visit.as === "admin") await signInAsAdmin(context);
        else if (visit.as === "adminNoCode") await signInAs(context, 20);
        const page = await context.newPage();
        const problems: string[] = [];
        page.on("console", (message) => message.text().includes("i18n:") && problems.push(message.text()));
        page.on("pageerror", (error) => problems.push(error.message));
        await open(page, path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        // Text and the attributes people read or hear
        const shown = await page.evaluate(() => [document.title, document.body.innerText, ...[...document.querySelectorAll("[aria-label], [placeholder], [title], [alt]")].flatMap((el) => ["aria-label", "placeholder", "title", "alt"].map((a) => el.getAttribute(a) ?? ""))].join("\n"));
        expect(shown, path).not.toContain("⟦");
        if (locale === "ru" && route !== "/design") expect(shown, path).toMatch(/[а-яё]{3}/i);
        expect(problems, path).toEqual([]);
        await context.close();
      }
    });
  }
}

test("the first visit follows the browser's language, and the switch is remembered on the profile", async ({ browser }) => {
  const russian = await browser.newContext({ locale: "kk-KZ" });
  const first = await russian.newPage();
  await first.goto("/login");
  await expect(first.locator("html")).toHaveAttribute("lang", "ru");

  await signInAs(russian, 3);
  await first.goto("/settings/preferences");
  await first.getByRole("main").getByRole("button", { name: "en" }).first().click();
  await expect(first.locator("html")).toHaveAttribute("lang", "en");
  await first.reload();
  await expect(first.locator("html")).toHaveAttribute("lang", "en");
  await expect.poll(async () => (await service().from("profiles").select("locale").eq("id", id(3)).single()).data?.locale).toBe("en");
  await service().from("profiles").update({ locale: "" }).eq("id", id(3));
  await russian.close();
});

test("share images and link previews draw in Russian for a team written in Russian", async ({ request }) => {
  const admin = service();
  const { data } = await admin.from("teams").insert({ owner_id: id(4), title: "Сервис для поиска команды", roles: ["Designer"] }).select("id").single();
  try {
    for (const image of ["og.png", "story.png"]) {
      const response = await request.get(`/teams/${data!.id}/${image}`);
      expect(response.headers()["content-type"]).toBe("image/png");
    }
    const page = await (await request.get(`/teams/${data!.id}`)).text();
    expect(page).toContain("Ищем: Дизайнер");
  } finally {
    await admin.from("teams").delete().eq("id", data!.id);
  }
});
