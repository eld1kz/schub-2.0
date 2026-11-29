"use client";

import { useState } from "react";
import { Input } from "@/components/ui";

// What a datetime-local field takes, in the browser's time zone
const toLocal = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

// Picked in your own time; posted as an exact moment. Only rendered in the browser, inside a dialog.
export function MeetingInput({ iso }: { iso: string | null }) {
  const [value, setValue] = useState(() => (iso ? toLocal(iso) : ""));
  const moment = new Date(value);
  return (
    <>
      <Input type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} />
      <input type="hidden" name="next_meeting_at" value={value && !Number.isNaN(moment.getTime()) ? moment.toISOString() : ""} />
    </>
  );
}
