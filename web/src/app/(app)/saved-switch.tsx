"use client";

import { useState, useTransition } from "react";
import { ErrorText, Switch } from "@/components/ui";

// A switch saved as soon as it's flipped; if that fails, it flips back and says so
export function SavedSwitch({ name, label, on, save }: { name: string; label: string; on: boolean; save: (on: boolean) => Promise<{ error?: string }> }) {
  const [failed, setFailed] = useState({ count: 0, message: "" });
  const [saving, start] = useTransition();
  const change = (next: boolean) =>
    start(async () => {
      const message = (await save(next).catch(() => ({ error: "Couldn't save it. Try again." }))).error ?? "";
      setFailed((f) => ({ count: f.count + (message ? 1 : 0), message }));
    });
  return (
    <div className="flex flex-col gap-1">
      {/* A new key puts the switch back to what's saved */}
      <Switch key={failed.count} name={name} label={label} defaultChecked={on} disabled={saving} onChange={change} />
      {failed.message && <ErrorText>{failed.message}</ErrorText>}
    </div>
  );
}
