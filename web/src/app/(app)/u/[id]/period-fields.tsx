"use client";

import { useEffect, useRef, useState } from "react";
import { formatPeriod } from "@/lib/portfolio";
import { Combobox, FieldLabel, type ComboboxHandle, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { longMonthNames } from "@/i18n/months";

const firstYear = 1990;
// End dates can be in the future, for internships that haven't finished
const yearsAhead = 5;

const years = (from: number) => Array.from({ length: from - firstYear + 1 }, (_, i) => String(from - i));

export const monthChoices = (locale: string) => longMonthNames(locale).map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m }));
export const yearOptions = (from: number) => years(from).map((y) => ({ value: y, label: y }));

// "2025-03" into its month and year, or empty for a new entry
const split = (value?: string) => ({ year: value?.slice(0, 4) ?? "", month: value?.slice(5, 7) ?? "" });

// Start and end as Month and Year dropdowns. They're sent as "start" and "end" in YYYY-MM, which the server
// stores as the 1st of the month. "I currently work here" hides the end, and the entry is saved without one.
export function PeriodFields({ start, end, current }: { start?: string; end?: string; current: boolean }) {
  const t = useTranslations("edit");
  const root = useTranslations();
  const locale = useLocale();
  const thisYear = new Date().getFullYear();
  const [isCurrent, setCurrent] = useState(current);
  const [from, setFrom] = useState(split(start));
  const [to, setTo] = useState(split(end));
  const endMonth = useRef<ComboboxHandle>(null);
  const monthOptions = monthChoices(locale);

  const startValue = from.year && from.month ? `${from.year}-${from.month}` : "";
  const endValue = to.year && to.month ? `${to.year}-${to.month}` : "";
  // Same-length strings, so they compare as dates
  const endsTooEarly = !isCurrent && startValue !== "" && endValue !== "" && endValue < startValue;
  // "1 yr 9 mos", once the dates make a period
  const length = startValue && (isCurrent || (endValue && !endsTooEarly)) ? formatPeriod(`${startValue}-01`, isCurrent ? null : `${endValue}-01`, root, locale).split(" · ")[1] : "";

  // Keeps the form from submitting while the end is before the start
  useEffect(() => {
    endMonth.current?.setCustomValidity(endsTooEarly ? t("endEarly") : "");
  }, [endsTooEarly, t]);

  return (
    <>
      <label className="flex h-11 w-fit cursor-pointer items-center gap-2 text-base sm:h-auto">
        <input type="checkbox" name="current" checked={isCurrent} onChange={(e) => setCurrent(e.target.checked)} className="h-4.5 w-4.5 accent-accent" />
        {t("current")}
      </label>
      <fieldset data-field="start" data-missing={t("startMissing")}>
        <FieldLabel as="legend" required>{t("startDate")}</FieldLabel>
        <input type="hidden" name="start" value={startValue} />
        <div className="grid grid-cols-2 gap-3">
          <Combobox label={t("startMonth")} placeholder={t("month")} value={from.month} onChange={(month) => setFrom({ ...from, month })} options={monthOptions} />
          <Combobox label={t("startYear")} placeholder={t("yearField")} value={from.year} onChange={(year) => setFrom({ ...from, year })} options={yearOptions(thisYear)} />
        </div>
        <FieldError field="start" />
      </fieldset>
      {!isCurrent && (
        <fieldset data-field="end" data-missing={t("endMissing")}>
          <FieldLabel as="legend" required>{t("endDate")}</FieldLabel>
          <input type="hidden" name="end" value={endValue} />
          <div className="grid grid-cols-2 gap-3">
            <Combobox label={t("endMonth")} placeholder={t("month")} value={to.month} onChange={(month) => setTo({ ...to, month })} options={monthOptions} ref={endMonth} />
            <Combobox label={t("endYear")} placeholder={t("yearField")} value={to.year} onChange={(year) => setTo({ ...to, year })} options={yearOptions(thisYear + yearsAhead)} />
          </div>
          <FieldError field="end" message={endsTooEarly ? t("endEarly") : ""} />
        </fieldset>
      )}
      {length && <p className="-mt-2 text-meta text-muted tabular-nums">{length}</p>}
    </>
  );
}
