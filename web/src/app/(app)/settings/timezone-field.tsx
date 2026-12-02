"use client";

import { useId, useState, useTransition } from "react";
import { saveTimezoneChoice } from "@/app/actions";
import { Button, ErrorText, Input } from "@/components/ui";
import { useTranslations } from "next-intl";

// Your time zone: the browser's unless you pick one (check-in reminders and dates use it)
export function TimezoneField({ zone, manual, zones }: { zone: string; manual: boolean; zones: string[] }) {
  const t = useTranslations("settings");
  const list = useId();
  const [value, setValue] = useState(zone);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const save = (choice: string) =>
    start(async () => {
      const result = await saveTimezoneChoice(choice).catch(() => ({ error: t("saveFailed") }));
      setError(result.error ?? "");
    });
  return (
    <div className="flex max-w-measure flex-col gap-2">
      <div className="flex gap-2">
        <Input list={list} aria-label={t("timezone")} value={value} onChange={(e) => setValue(e.target.value)} maxLength={64} autoComplete="off" />
        <Button type="button" variant="secondary" pending={saving} onClick={() => save(value)}>{t("save")}</Button>
      </div>
      <datalist id={list}>
        {zones.map((name) => <option key={name} value={name} />)}
      </datalist>
      <p className="text-meta text-ink2">{manual ? t("timezoneChosen") : t("timezoneAuto")}</p>
      {manual && (
        <button type="button" disabled={saving} onClick={() => save("")} className="w-fit text-meta font-medium text-accent hover:underline">{t("timezoneFollow")}</button>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
