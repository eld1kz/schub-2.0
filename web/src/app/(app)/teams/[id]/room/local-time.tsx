"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

// A date and time in the reader's own time zone, which only the browser knows
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    never,
    () => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return <time dateTime={iso}>{text}</time>;
}
