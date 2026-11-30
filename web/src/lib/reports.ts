import { label, type T } from "@/i18n/t";

// What can be reported, and for what. The same lists are checked by the database (reports_reason_known in
// supabase/admin.sql).
export type ReportKind = "person" | "team" | "event";

export const REPORT_REASONS: Record<ReportKind, string[]> = {
  person: ["spam", "fake", "harassment", "inappropriate", "other"],
  team: ["spam", "fake", "inappropriate", "other"],
  event: ["fake", "duplicate", "expired", "other"],
};

export const REPORT_NOTE_MAX = 500;
export const ADMIN_REASON_MAX = 500;

export const isReportKind = (kind: unknown): kind is ReportKind => kind === "person" || kind === "team" || kind === "event";

// "fake" reads differently for a person, a team and an event
export const reasonLabel = (kind: ReportKind, reason: string, t: T) =>
  label(t, "reportReasons", reason === "fake" && kind !== "person" ? (kind === "team" ? "fakeTeam" : "fakeEvent") : reason);

// Where an admin opens what a report is about
export function targetPath(kind: ReportKind, id: string) {
  return kind === "person" ? `/u/${id}` : kind === "team" ? `/teams/${id}` : `/opportunities/${id}`;
}
