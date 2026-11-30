import { formatDay } from "@/lib/opportunities";
import { Avatar, MonoLabel } from "@/components/ui";
import { PersonLink } from "../../../person-link";
import { useLocale, useTranslations } from "next-intl";

export type Checkin = {
  id: string;
  user_id: string;
  day: string;
  done: string;
  next: string;
  stuck: string;
  person: { name: string; avatar_url: string; open_to_collaborate: boolean } | null;
};

function Line({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <div className="grid gap-1 sm:grid-cols-label-sm sm:gap-3">
      <MonoLabel>{label}</MonoLabel>
      <p className="text-base leading-normal break-words whitespace-pre-wrap">{text}</p>
    </div>
  );
}

// Everyone's check-ins, newest day first, with whatever someone is stuck on set apart
export function CheckinFeed({ checkins, today }: { checkins: Checkin[]; today: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const days = [...new Set(checkins.map((c) => c.day))];
  return (
    <div className="flex flex-col gap-8">
      {days.map((day) => (
        <div key={day}>
          <h3 className="border-b border-line2 pb-2 text-sm font-semibold">{day === today ? t("room.today") : formatDay(day, locale)}</h3>
          {checkins.filter((c) => c.day === day).map((c) => (
            <article key={c.id} className="flex flex-col gap-3 border-b border-border py-4">
              <PersonLink id={c.user_id} className="flex w-fit items-center gap-2 hover:text-accent">
                <Avatar url={c.person?.avatar_url ?? ""} name={c.person?.name ?? ""} size="sm" ring={c.person?.open_to_collaborate ? "open" : null} />
                <span className="text-base font-medium">{c.person?.name || t("common.unnamed")}</span>
              </PersonLink>
              <Line label={t("room.done")} text={c.done} />
              <Line label={t("room.next")} text={c.next} />
              {c.stuck && (
                <div role="group" aria-label={t("room.stuck")} className="grid gap-1 rounded-md bg-accent-soft p-3 sm:grid-cols-label-sm sm:gap-3">
                  <MonoLabel tone="accent">{t("room.stuck")}</MonoLabel>
                  <p className="text-base leading-normal font-medium break-words whitespace-pre-wrap">{c.stuck}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      ))}
    </div>
  );
}
