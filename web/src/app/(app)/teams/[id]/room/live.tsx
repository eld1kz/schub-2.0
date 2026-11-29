"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";

const tables = ["room_tasks", "checkins", "room_activity"];

// Live updates: when anything in this room changes, the page is fetched again. The database sends changes only to the
// room's members (supabase/team-room.sql); links and the kickoff card arrive through the activity log.
export function RoomLive({ entryId }: { entryId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = browserClient();
    const channel = supabase.channel(`room:${entryId}:${crypto.randomUUID()}`);
    let timer: ReturnType<typeof setTimeout>;
    // One change usually brings several events
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    };
    for (const table of tables) {
      for (const event of ["INSERT", "UPDATE"] as const) {
        channel.on("postgres_changes", { event, schema: "public", table, filter: `entry_id=eq.${entryId}` }, refresh);
      }
    }
    // Once listening, fetch again for whatever changed while connecting
    channel.on("system", {}, (message: { status: string }) => message.status === "ok" && refresh());
    let left = false;
    // The member's token first, or the server would treat the listener as signed out
    supabase.realtime.setAuth().then(() => {
      if (!left) channel.subscribe();
    });
    return () => {
      left = true;
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [entryId, router]);
  return null;
}
