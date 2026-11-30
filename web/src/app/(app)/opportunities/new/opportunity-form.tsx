"use client";

import { useState, useTransition, type FormEvent } from "react";
import { addOpportunity, updateOpportunity } from "@/app/actions";
import type { Prefill } from "@/lib/link-preview";
import { OPPORTUNITY_TYPES } from "@/lib/opportunities";
import { DateField } from "./date-field";
import { LinkField } from "./link-field";
import { PlaceFields, type PlaceValues } from "./place-fields";
import { Combobox, ErrorText, Field, Input, PageHeader, Textarea, type ComboboxOption, Button, FieldError, FormErrors, useFormCheck } from "@/components/ui";
import { useTranslations } from "next-intl";

export type OpportunityValues = PlaceValues & {
  title: string; type: string; url: string; organizer: string; description: string; deadline: string; starts_at: string; ends_at: string;
};

const blank: OpportunityValues = {
  title: "", type: "", url: "", organizer: "", description: "", deadline: "", starts_at: "", ends_at: "",
  city: "", country: "", online: false, languages: [], eligibility: "anyone", eligibility_note: "",
};

// One column, like the experience form. Server checks (link opens, not a duplicate, dates, 5 a day)
// come back with the field they belong to and show under it; the typed values stay.
// Adding: "Fill from link" fills every field from the event's page. Editing (admins, `edit`): starts from the row.
export function OpportunityForm({ edit, countries }: { edit?: { id: string; values: OpportunityValues; pending: boolean }; countries: ComboboxOption[] }) {
  const t = useTranslations("opportunities");
  const root = useTranslations();
  const [values, setValues] = useState(edit?.values ?? blank);
  // A fill replaces the fields, so they start again from the new values
  const [filled, setFilled] = useState(0);
  const [type, setType] = useState(values.type);
  const [dates, setDates] = useState({ deadline: values.deadline, starts_at: values.starts_at, ends_at: values.ends_at });
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [saving, startSave] = useTransition();
  const { missing, check, recheck } = useFormCheck();

  const typeOptions = OPPORTUNITY_TYPES.map((value) => ({ value, label: root(`lists.opportunityTypes.${value}`) }));

  // Same order the server checks: deadline on or before the start, end on or after the start (or deadline)
  const begins = dates.starts_at || dates.deadline;
  const deadlineError = dates.deadline && dates.starts_at && dates.deadline > dates.starts_at ? t("deadlineAfterStart") : "";
  const endError = dates.ends_at && begins && dates.ends_at < begins ? t("endBeforeStart") : "";
  const serverError = (field: string) => (error?.field === field ? error.message : "");

  function onFill(prefill: Prefill, url: string) {
    const next = { ...blank, ...prefill, url, eligibility: "anyone", eligibility_note: "" };
    setValues(next);
    setType(next.type);
    setDates({ deadline: next.deadline, starts_at: next.starts_at, ends_at: next.ends_at });
    setFilled((n) => n + 1);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!check(e.currentTarget)) return;
    const formData = new FormData(e.currentTarget);
    setError(null);
    // On success the action opens the opportunity's page
    startSave(async () => {
      const result = edit ? await updateOpportunity(edit.id, formData) : await addOpportunity(formData);
      if (result.error) setError({ message: result.error, field: result.field });
    });
  }

  const submit = edit ? (edit.pending ? t("saveAndPublish") : root("common.save")) : t("add");
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onInput={(e) => {
        setError(null);
        recheck(e.currentTarget);
      }}
      onClick={(e) => recheck(e.currentTarget)}
      className="max-w-form"
    >
      <FormErrors missing={missing}>
      <PageHeader
        title={edit ? t("editTitle") : t("addTitle")}
        description={edit ? (edit.pending ? t("editPending") : t("editSaved")) : t("goesLive")}
        ruled
        className="pb-6"
      />

      <div className="space-y-4 py-6">
        <LinkField initial={values.url} onFill={edit ? undefined : onFill} error={serverError("url")} />

        <div key={filled} className="space-y-4">
          <Field id="title" label={t("fieldTitle")} required>
            <Input id="title" data-missing={t("titleMissing")} name="title" required minLength={3} maxLength={200} defaultValue={values.title} placeholder="Microsoft Imagine Cup 2027" />
            <FieldError field="title" message={serverError("title")} />
          </Field>

          <Field id="type" label={t("type")} required>
            <div data-missing={t("typeMissing")}>
            <Combobox id="type" label={t("type")} labelled name="type" placeholder={t("chooseType")} value={type} onChange={setType} options={typeOptions} />
            </div>
            <FieldError field="type" message={serverError("type")} />
          </Field>

          <Field id="organizer" label={t("organizer")} optional>
            <Input id="organizer" name="organizer" maxLength={120} defaultValue={values.organizer} placeholder="Microsoft for Startups" />
          </Field>

          <PlaceFields initial={values} countries={countries} countryError={serverError("country")} />

          <DateField name="deadline" label={t("deadline")} initial={values.deadline} onChange={(deadline) => setDates((d) => ({ ...d, deadline }))} error={deadlineError || serverError("deadline")} />
          <DateField name="starts_at" label={t("startDate")} initial={values.starts_at} onChange={(starts_at) => setDates((d) => ({ ...d, starts_at }))} error={serverError("starts_at")} />
          <DateField name="ends_at" label={t("endDate")} initial={values.ends_at} onChange={(ends_at) => setDates((d) => ({ ...d, ends_at }))} error={endError || serverError("ends_at")} />

          <Field id="description" label={t("description_")} optional>
            <Textarea id="description" name="description" rows={4} maxLength={3000} defaultValue={values.description} placeholder={t("descriptionPlaceholder")} />
          </Field>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row-reverse sm:items-center sm:justify-between">
        <Button size="touch" full pending={saving}>{submit}</Button>
        {error && !error.field && <ErrorText size="sm">{error.message}</ErrorText>}
      </div>
      </FormErrors>
    </form>
  );
}
