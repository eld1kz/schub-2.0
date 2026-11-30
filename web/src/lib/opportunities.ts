import { intlLocale } from "@/i18n/locale";
import type { T } from "@/i18n/t";
import { countryName } from "./countries";

export const OPPORTUNITY_TYPES = ["hackathon", "competition", "grant", "internship", "other"] as const;

export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];
export const isOpportunityType = (value: unknown): value is OpportunityType => OPPORTUNITY_TYPES.includes(value as OpportunityType);

// Dates are stored as plain days (YYYY-MM-DD); format in UTC so they don't shift a day.
export function formatDay(day: string | null, locale = "en") {
  return day ? new Date(day).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
}

// The screenshot tests pin it with FIXED_TODAY (development only), so dates and "days left" don't move
export function today() {
  const fixed = process.env.NODE_ENV !== "production" && process.env.FIXED_TODAY;
  return fixed || new Date().toISOString().slice(0, 10);
}

// Within this many days, the time left shows in the accent color
export const SOON_DAYS = 7;

type Dates = { deadline: string | null; starts_at: string | null; ends_at: string | null };

// The next date that matters: the deadline while it's ahead, then the start, then the end of a running event
export function nextDate(o: Dates, day: string) {
  if (o.deadline && o.deadline >= day) return { kind: "applyBy" as const, date: o.deadline };
  if (o.starts_at && o.starts_at >= day) return { kind: "starts" as const, date: o.starts_at };
  if (o.ends_at && o.ends_at >= day) return { kind: "ends" as const, date: o.ends_at };
  return { kind: "none" as const, date: null };
}

// "Apply by Dec 4, 2026"
export const nextLabel = (next: ReturnType<typeof nextDate>, t: T, locale = "en") =>
  next.kind === "none" ? t("dates.none") : t(`dates.${next.kind}`, { date: formatDay(next.date, locale) });

// An event's last day: its end, else its start, else its deadline; null when it has no dates
export const lastDay = (o: Dates) => o.ends_at ?? o.starts_at ?? o.deadline;

// Over once its last day is before `day`; an event with no dates never is
export function hasEnded(o: Dates, day: string) {
  const last = lastDay(o);
  return last !== null && last < day;
}

// Whole days from today to a plain YYYY-MM-DD day
export const daysUntil = (date: string, day: string) => Math.round((Date.parse(date) - Date.parse(day)) / 86_400_000);
export const daysLabel = (n: number, t: T) => (n >= 0 && n <= SOON_DAYS ? t("dates.daysLeft", { n }) : t("dates.days", { n }));

// "Dec 4 – Dec 10, 2026", or just the start or the end when that's all there is
export function dateRange(start: string | null, end: string | null, t: T, locale = "en") {
  if (start && end) {
    const from = new Date(start).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", timeZone: "UTC" });
    return start === end ? formatDay(start, locale) : `${from} – ${formatDay(end, locale)}`;
  }
  if (start) return t("dates.starts", { date: formatDay(start, locale) });
  if (end) return t("dates.ends", { date: formatDay(end, locale) });
  return "";
}

// Where it happens: "Seoul, South Korea", "Online", or both. Opportunities added before the city and country
// columns (supabase/opportunity-engine.sql) only have the typed-in location.
export function placeLabel(o: { location: string; online: boolean; city?: string; country?: string | null }, t: T, locale = "en") {
  const place = [o.city || o.location, countryName(o.country ?? null, locale)].filter(Boolean).join(", ");
  return [place, o.online && t("dates.online")].filter(Boolean).join(" · ");
}

// Who can join (opportunities.eligibility); "country" means only people in the event's country
export const ELIGIBILITY = ["anyone", "students", "country"] as const;

export type Eligibility = (typeof ELIGIBILITY)[number];
export const isEligibility = (value: unknown): value is Eligibility => ELIGIBILITY.includes(value as Eligibility);
