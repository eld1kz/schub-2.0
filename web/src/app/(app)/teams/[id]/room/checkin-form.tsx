"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveCheckin } from "@/app/actions";
import { CHECKIN_MAX } from "@/lib/room";
import { ErrorText, FieldLabel, SubmitButton, Textarea } from "@/components/ui";

const fields = [
  { name: "done", label: "Done", placeholder: "What you finished" },
  { name: "next", label: "Next", placeholder: "What you're doing next" },
  { name: "stuck", label: "Stuck", placeholder: "What's in your way, if anything" },
] as const;

// Today's check-in: one a day, editable until the day is over
export function CheckinForm({ entryId, today }: { entryId: string; today?: { done: string; next: string; stuck: string } }) {
  const [error, setError] = useState("");
  const [saving, startSave] = useTransition();
  // Not a form `action`: React would reset the fields after it
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSave(async () => setError((await saveCheckin(entryId, data)).error ?? ""));
  }
  return (
    <form onSubmit={onSubmit} onInput={() => setError("")} className="flex flex-col items-start gap-3 pb-6">
      {fields.map((f) => (
        <label key={f.name} className="block w-full">
          <FieldLabel as="span" quiet>{f.label}</FieldLabel>
          <Textarea name={f.name} rows={2} maxLength={CHECKIN_MAX} placeholder={f.placeholder} defaultValue={today?.[f.name]} />
        </label>
      ))}
      {error && <ErrorText>{error}</ErrorText>}
      <SubmitButton size="sm" pending={saving}>{today ? "Update today's check-in" : "Check in"}</SubmitButton>
    </form>
  );
}
