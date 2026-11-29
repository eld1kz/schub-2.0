"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setEntryStatus } from "@/app/actions";
import { ENTRY_STATUSES, type EntryStatus } from "@/lib/teams";
import { Combobox, ErrorText, MonoLabel } from "@/components/ui";

const options = Object.entries(ENTRY_STATUSES).map(([value, label]) => ({ value, label }));

// How far a team got in an event, as a small label: on team rows for that event, and for anyone but the owner
export function EntryStatusLabel({ status }: { status: EntryStatus }) {
  return <MonoLabel>{ENTRY_STATUSES[status]}</MonoLabel>;
}

// The owner moves the entry along: Going, Registered, Submitted, Placed. While it's going or registered, the official
// page (where people register) is a click away; once placed, so is adding the award to your profile.
// `event` is null for the team's own project.
export function EntryStatusControl({ entryId, teamTitle, event, status, userId }: {
  entryId: string;
  teamTitle: string;
  event: { title: string; url: string } | null;
  status: EntryStatus;
  userId: string;
}) {
  const [value, setValue] = useState<string>(status);
  const [error, setError] = useState("");
  const [saving, startSave] = useTransition();

  function change(next: string) {
    const before = value;
    setValue(next);
    startSave(async () => {
      const result = await setEntryStatus(entryId, next);
      if (result.error) setValue(before);
      setError(result.error ?? "");
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={`w-40 ${saving ? "opacity-60" : ""}`}>
          <Combobox label={`Status of ${teamTitle} for ${event?.title ?? "its own project"}`} placeholder="Status" value={value} onChange={change} options={options} small />
        </div>
        {(value === "going" || value === "registered") && event?.url && (
          <a href={event.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent hover:underline">Official registration page ↗</a>
        )}
        {value === "placed" && (
          <Link href={`/u/${userId}#awards`} className="text-sm font-semibold text-accent hover:underline">Add the award to your profile</Link>
        )}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
