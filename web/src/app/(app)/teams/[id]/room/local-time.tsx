"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { intlLocale } from "@/i18n/locale";

const never = () => () => {};

// A date and time in the reader's own time zone, which only the browser knows
export function LocalTime({ iso }: { iso: string }) {
  const locale = useLocale();
  const text = useSyncExternalStore(
    never,
    () => new Date(iso).toLocaleString(intlLocale(locale), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return <time dateTime={iso}>{text}</time>;
}
