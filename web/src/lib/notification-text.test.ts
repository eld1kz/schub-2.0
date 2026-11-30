import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tEn, tRu } from "@/i18n/testing";
import { notificationText } from "./notification-text";

// Every format a trigger writes, with what it looks like filled in
const SAMPLES: Record<string, string[]> = {
  "%s invited you to join %s as %s": ["Minji invited you to join Bus Buddy as Designer"],
  "%s %s your invitation to %s": ["Minji accepted your invitation to Bus Buddy", "Minji declined your invitation to Bus Buddy"],
  "%s applied for %s on %s": ["Minji applied for Backend on Bus Buddy"],
  "Your application to %s was %s": ["Your application to Bus Buddy was accepted"],
  "%s wants to connect": ["Someone wants to connect"],
  "%s accepted your connection": ["Minji accepted your connection"],
  "%s tagged you in %s, %s": ["Minji tagged you in 1st place, Imagine Cup"],
  "%s changed '%s, %s' to '%s'. Confirm again?": ["Minji changed 'Finalist, Imagine Cup' to 'Winner'. Confirm again?"],
  "%s deleted their account, so you now run %s": ["Minji deleted their account, so you now run Bus Buddy"],
  "%s deleted their account. %s now runs %s": ["Minji deleted their account. Dana now runs Bus Buddy"],
  "%s recorded what %s built: %s. Add it to your profile?": ["Minji recorded what Bus Buddy built: Map. Add it to your profile?"],
  "%s changed '%s'. Confirm again?": ["Minji changed 'Map'. Confirm again?"],
  "Your team entered %s": ["Your team entered Imagine Cup"],
  "%s no longer needs a %s, so your %s was declined": ["Bus Buddy no longer needs a Designer, so your invitation was declined"],
  "Due within 24 hours: %s": ["Due within 24 hours: Imagine Cup"],
  "Post today's check-in for %s": ["Post today's check-in for Imagine Cup"],
  "Your team picked its idea: %s": ["Your team picked its idea: Bus Buddy"],
  "Wrap up %s: say who you'd build with again": ["Wrap up Imagine Cup: say who you'd build with again"],
};

// The format strings of every statement that writes a notification, in any migration
function formats() {
  const sql = readdirSync("supabase").filter((f) => f.endsWith(".sql") && !f.startsWith("seed")).map((f) => readFileSync(`supabase/${f}`, "utf8")).join("\n");
  const statements = sql.match(/(perform notify\(|insert into notifications)[\s\S]*?;\n/g) ?? [];
  return [...new Set(statements.flatMap((s) => [...s.matchAll(/format\(\s*'((?:[^']|'')*)'/g)].map((m) => m[1].replaceAll("''", "'"))))];
}

describe("notificationText", () => {
  it("knows every format the database writes", () => {
    expect(formats().sort()).toEqual(Object.keys(SAMPLES).sort());
  });

  it("says each one in Russian, and leaves English as written", () => {
    for (const message of Object.values(SAMPLES).flat()) {
      expect(notificationText(message, tEn, "en")).toBe(message);
      expect(notificationText(message, tRu, "ru"), message).toMatch(/[а-яё]/i);
      expect(notificationText(message, tRu, "ru"), message).not.toContain("⟦");
    }
  });

  it("keeps names and titles, and translates roles and placements", () => {
    expect(notificationText("Minji applied for Designer on Bus Buddy", tRu, "ru")).toBe("Minji подаёт заявку на роль «Дизайнер» в команду Bus Buddy");
    expect(notificationText("Minji tagged you in 1st place, Imagine Cup", tRu, "ru")).toContain("1-е место");
  });

  it("shows anything it doesn't know as it came", () => {
    expect(notificationText("Something new", tRu, "ru")).toBe("Something new");
  });
});
