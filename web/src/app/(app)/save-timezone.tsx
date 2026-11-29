"use client";

import { useEffect } from "react";
import { saveTimezone } from "@/app/actions";

// Saves the browser's time zone to your profile, once per tab session and again when it changes. The check-in
// reminder and check-in dates use it (supabase/team-room.sql).
export function SaveTimezone({ userId }: { userId: string }) {
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const key = `time-zone:${userId}`;
    if (!zone || sessionStorage.getItem(key) === zone) return;
    saveTimezone(zone)
      .then((saved) => saved && sessionStorage.setItem(key, zone))
      .catch(() => {});
  }, [userId]);
  return null;
}
