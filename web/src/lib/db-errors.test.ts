import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tRu } from "@/i18n/testing";
import { dbError } from "./db-errors";

const sql = readdirSync("supabase").filter((f) => f.endsWith(".sql") && !f.startsWith("seed") && !f.startsWith("fix_")).map((f) => readFileSync(`supabase/${f}`, "utf8")).join("\n");

// Raised for someone calling the API by hand, which no form does
const INTERNAL = [
  "Not allowed.", "Unknown kind %", "Unknown time zone.", "The admin log can't be changed.", "Only an admin can hide or show a profile.",
  "Only someone in the room can be assigned.", "Only someone in the room can decide.", "This team already has its idea.", "A deadline can be moved, not removed.",
];

describe("dbError", () => {
  it("has a Russian wording for every refusal a form can show", () => {
    const raised = [...sql.matchAll(/raise exception '((?:[^']|'')*)'/g)].map((m) => m[1].replaceAll("''", "'")).filter((m) => m !== "%" && !INTERNAL.includes(m));
    expect(raised.length).toBeGreaterThan(10);
    for (const message of raised) expect(dbError(message, tRu), message).not.toBe(message);
  });

  it("shows anything else as it came", () => {
    expect(dbError("Something new.", tRu)).toBe("Something new.");
  });
});
