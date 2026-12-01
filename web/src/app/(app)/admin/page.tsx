import { requireAdmin } from "@/lib/admin";
import { SectionTitle } from "@/components/ui";
import { AdminShell } from "./admin-shell";
import { getTranslations } from "next-intl/server";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@/i18n/locale";
import type { Step } from "@/lib/onboarding";

export const instant = false;

type Overview = {
  signups: { day: string; count: number }[];
  members: number;
  profiles_completed: number;
  teams: number;
  teams_formed: number;
  applications_accepted: number;
  invites_accepted: number;
  visits: { story: number; link: number };
  open_reports: number;
  suspended: number;
  onboarding: { step: number; started: number; finished: number }[];
};

const shortDay = (day: string, locale: string) => new Date(day).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", timeZone: "UTC" });

// Counts only, nothing about any one person (admin_overview() in supabase/admin.sql)
export default async function AdminOverviewPage() {
  const t = await getTranslations("admin");
  const { supabase } = await requireAdmin("/admin");
  const { data } = await supabase.rpc("admin_overview");
  const o = data as Overview;
  const signups = o.signups.reduce((sum, d) => sum + d.count, 0);
  const stats: [string, number, string?][] = [
    [t("members"), o.members],
    [t("completed"), o.profiles_completed, t("completedNote")],
    [t("teams"), o.teams],
    [t("formed"), o.teams_formed, t("formedNote")],
    [t("applicationsAccepted"), o.applications_accepted],
    [t("invitesAccepted"), o.invites_accepted],
    [t("storyVisits"), o.visits.story, t("last30")],
    [t("linkVisits"), o.visits.link, t("last30")],
    [t("openReports"), o.open_reports],
    [t("suspendedCount"), o.suspended],
  ];

  return (
    <AdminShell>
      <section>
        <SectionTitle title={t("signups")} count={signups} />
        <SignupChart days={o.signups} />
      </section>
      <dl className="mt-12 grid grid-cols-2 border-t border-line2 sm:grid-cols-3">
        {stats.map(([label, value, note]) => (
          <div key={label} className="flex flex-col gap-1 border-b border-border py-4 pr-4">
            <dt className="text-sm text-ink2">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
            {note && <dd className="text-meta text-muted">{note}</dd>}
          </div>
        ))}
      </dl>
      <section className="mt-12">
        <SectionTitle title={t("onboarding")} />
        <dl className="grid grid-cols-2 border-t border-line2 sm:grid-cols-4">
          {o.onboarding.map((s) => (
            <div key={s.step} className="flex flex-col gap-1 border-b border-border py-4 pr-4">
              <dt className="text-sm text-ink2">{t(`onboardingSteps.${s.step as Step}`)}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{s.finished}</dd>
              <dd className="text-meta text-muted">{t("startedFinished", { started: s.started })}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AdminShell>
  );
}

// One bar per day in the accent, rounded at the top, 2px apart, on a recessive baseline. Each bar's title is its
// tooltip; the list under it gives every day to screen readers.
function SignupChart({ days }: { days: { day: string; count: number }[] }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const height = 120;
  const slot = 12;
  const bar = 10;
  const top = Math.max(1, ...days.map((d) => d.count));
  const peak = days.reduce((best, d) => (d.count > best.count ? d : best), days[0]);
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${days.length * slot} ${height + 1}`} preserveAspectRatio="none" aria-hidden className="h-28 w-full">
        {days.map((d, i) => {
          const h = (d.count / top) * height;
          const x = i * slot + (slot - bar) / 2;
          const r = Math.min(2, h / 2, bar / 2);
          return (
            <g key={d.day}>
              {/* A full-height hit area, so short bars are easy to hover */}
              <rect x={i * slot} y={0} width={slot} height={height} className="fill-transparent">
                <title>{`${shortDay(d.day, locale)}: ${d.count}`}</title>
              </rect>
              {h > 0 && (
                <path
                  d={`M${x} ${height} V${height - h + r} Q${x} ${height - h} ${x + r} ${height - h} H${x + bar - r} Q${x + bar} ${height - h} ${x + bar} ${height - h + r} V${height} Z`}
                  className="pointer-events-none fill-accent"
                />
              )}
            </g>
          );
        })}
        <line x1={0} x2={days.length * slot} y1={height + 0.5} y2={height + 0.5} className="stroke-border" strokeWidth={1} />
      </svg>
      <figcaption className="flex justify-between text-meta text-muted">
        <span>{shortDay(days[0].day, locale)}</span>
        {peak.count > 0 && <span>{t("most", { count: peak.count, day: shortDay(peak.day, locale) })}</span>}
        <span>{t("today")}</span>
      </figcaption>
      <ul className="sr-only">
        {days.map((d) => <li key={d.day}>{`${shortDay(d.day, locale)}: ${d.count}`}</li>)}
      </ul>
    </figure>
  );
}
