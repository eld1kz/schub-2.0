"use client";

import { useEffect, useRef, useState } from "react";
import { Combobox, FieldLabel, type ComboboxHandle, FieldError } from "@/components/ui";
import { useLocale, useTranslations } from "next-intl";
import { monthNames } from "@/i18n/months";

const yearsAhead = 3;

const daysIn = (year: string, month: string) => (year && month ? new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate() : 31);
const pad = (n: number) => String(n).padStart(2, "0");

// An exact, optional date as Month, Day and Year dropdowns, sent as `name` in YYYY-MM-DD.
// A half-picked date blocks the form; so does `error`, a check from the form (like dates out of order).
// `initial` (YYYY-MM-DD) is where it starts, for a form filled from a link or an edit.
export function DateField({ name, label, onChange, error, initial = "" }: { name: string; label: string; onChange: (value: string) => void; error?: string; initial?: string }) {
  const t = useTranslations("opportunities");
  const locale = useLocale();
  const thisYear = new Date().getFullYear();
  const [parts, setParts] = useState(() => {
    const [year = "", month = "", day = ""] = /^\d{4}-\d{2}-\d{2}$/.test(initial) ? initial.split("-") : [];
    return { year, month, day };
  });
  const first = useRef<ComboboxHandle>(null);

  const filled = [parts.year, parts.month, parts.day].filter(Boolean).length;
  const value = filled === 3 ? `${parts.year}-${parts.month}-${parts.day}` : "";
  const partial = filled > 0 && filled < 3;
  const message = partial ? t("partialDate") : error;
  const monthOptions = monthNames(locale).map((m, i) => ({ value: pad(i + 1), label: m }));

  useEffect(() => {
    first.current?.setCustomValidity(message ?? "");
  }, [message]);

  function update(next: Partial<typeof parts>) {
    const merged = { ...parts, ...next };
    // A month change can shorten it: Jan 31 becomes Feb 28
    if (merged.day && Number(merged.day) > daysIn(merged.year, merged.month)) merged.day = pad(daysIn(merged.year, merged.month));
    setParts(merged);
    onChange([merged.year, merged.month, merged.day].every(Boolean) ? `${merged.year}-${merged.month}-${merged.day}` : "");
  }

  const days = Array.from({ length: daysIn(parts.year, parts.month) }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }));
  // An earlier year that's already set (editing an event that started last year) stays pickable
  const years = [...new Set([parts.year, ...Array.from({ length: yearsAhead + 1 }, (_, i) => String(thisYear + i))].filter(Boolean))].sort().map((y) => ({ value: y, label: y }));

  return (
    <fieldset data-field={name}>
      <FieldLabel as="legend">{label}</FieldLabel>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-3 gap-3">
        <Combobox label={t("dateMonth", { label })} placeholder={t("month")} value={parts.month} onChange={(month) => update({ month })} options={monthOptions} ref={first} required={false} />
        <Combobox label={t("dateDay", { label })} placeholder={t("day")} value={parts.day} onChange={(day) => update({ day })} options={days} required={false} />
        <Combobox label={t("dateYear", { label })} placeholder={t("year")} value={parts.year} onChange={(year) => update({ year })} options={years} required={false} />
      </div>
      <FieldError field={name} message={message} />
    </fieldset>
  );
}
