"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setEntryStatus } from "@/app/actions";
import { ENTRY_STATUSES, type EntryStatus } from "@/lib/teams";
import { Combobox, ErrorText, MonoLabel } from "@/components/ui";
import { useTranslations } from "next-intl";

// How far a team got in an event, as a small label: on team rows for that event, and for anyone but the owner
export function EntryStatusLabel({ status }: { status: EntryStatus }) {
  const t = useTranslations();
  return <MonoLabel>{t(`lists.entryStatus.${status}`)}</MonoLabel>;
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
  const t = useTranslations();
  const [value, setValue] = useState<string>(status);
  const [error, setError] = useState("");
  const [saving, startSave] = useTransition();

  const options = ENTRY_STATUSES.map((value) => ({ value, label: t(`lists.entryStatus.${value}`) }));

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
          <Combobox label={t("teams.entryStatusOf", { team: teamTitle, event: event?.title ?? t("teams.itsOwnProject") })} placeholder={t("teams.status")} value={value} onChange={change} options={options} small />
        </div>
        {(value === "going" || value === "registered") && event?.url && (
          <a href={event.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent hover:underline">{t("teams.officialRegistration")}</a>
        )}
        {value === "placed" && (
          <Link href={`/u/${userId}#awards`} className="text-sm font-semibold text-accent hover:underline">{t("teams.addAwardProfile")}</Link>
        )}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
