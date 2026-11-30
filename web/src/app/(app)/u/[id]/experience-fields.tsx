"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { EXPERIENCE_DESCRIPTION_MAX, EXPERIENCE_TYPES, type Experience } from "@/lib/portfolio";
import { knownSkills } from "@/lib/skills";
import { SkillPicker } from "../../profile/skill-picker";
import { PeriodFields } from "./period-fields";
import { Combobox, Field, FieldLabel, Input, Textarea, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Enter in a one-line field moves to the next field instead of submitting. The skill search handles its own Enter.
export function nextOnEnter(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "Enter" || e.defaultPrevented || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  const fields = [...e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]):not([data-combobox-value]), [role=combobox], textarea")].filter((f) => f.getClientRects().length > 0);
  fields[fields.indexOf(e.target) + 1]?.focus();
}

// The add/edit experience form: one column, one field per row. No `experience` starts empty.
export function ExperienceFields({ experience: e }: { experience?: Experience }) {
  const t = useTranslations("edit");
  const root = useTranslations();
  const [type, setType] = useState(e?.type ?? "");
  const typeOptions = EXPERIENCE_TYPES.map((value) => ({ value, label: label(root, "experienceTypes", value) }));
  const [description, setDescription] = useState(e?.description ?? "");
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  // Older entries can be longer than the limit; they can't be saved until they're shortened
  const tooLong = description.length > EXPERIENCE_DESCRIPTION_MAX;

  useEffect(() => {
    descriptionRef.current?.setCustomValidity(tooLong ? t("tooLong") : "");
  }, [tooLong, t]);

  return (
    <div onKeyDown={nextOnEnter} className="space-y-4 py-6">
      <Field id="experience-role" label={t("title")} required>
        <Input id="experience-role" data-missing={t("titleMissing")} name="role" defaultValue={e?.role} required maxLength={80} placeholder={t("titlePlaceholder")} />
        <FieldError field="role" />
      </Field>

      <Field id="experience-type" label={t("type")}>
        <Combobox id="experience-type" label={t("type")} labelled name="type" placeholder={t("chooseType")} value={type} onChange={setType} options={typeOptions} required={false} />
      </Field>

      <Field id="experience-company" label={t("organization")} required>
        <Input id="experience-company" data-missing={t("organizationMissing")} name="company" defaultValue={e?.company} required maxLength={80} placeholder={t("organizationPlaceholder")} />
        <FieldError field="company" />
      </Field>

      <Field id="experience-location" label={t("location")}>
        <div className="flex items-center gap-4">
          <Input id="experience-location" name="location" defaultValue={e?.location} maxLength={80} placeholder={t("cityPlaceholder")} className="min-w-0 flex-1" />
          <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-ink2">
            <input type="checkbox" name="remote" defaultChecked={e?.remote} className="peer sr-only" />
            <span
              aria-hidden
              className="relative h-5 w-9 rounded-full bg-line2 transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-background after:transition-transform peer-checked:after:translate-x-4"
            />
            {t("remote")}
          </label>
        </div>
      </Field>

      <PeriodFields start={e?.start_date.slice(0, 7)} end={e?.end_date?.slice(0, 7)} current={e ? !e.end_date : false} />

      <Field id="experience-description" label={t("description")}>
        <Textarea
          ref={descriptionRef}
          id="experience-description"
          name="description"
          rows={4}
          value={description}
          onChange={(ev) => setDescription(ev.target.value)}
          maxLength={EXPERIENCE_DESCRIPTION_MAX}
          placeholder={t("descriptionPlaceholder")}
        />
        <div className="mt-1 flex justify-between gap-4">
          <FieldError field="description" message={tooLong ? t("keepTo", { max: EXPERIENCE_DESCRIPTION_MAX }) : ""} />
          <span className={`ml-auto text-meta tabular-nums ${tooLong ? "text-danger" : "text-muted"}`}>
            {description.length}/{EXPERIENCE_DESCRIPTION_MAX}
          </span>
        </div>
      </Field>

      {/* The shared picker's search box, at least 44px tall on phones like the other fields */}
      <div className="[&_input[type=search]]:h-11 sm:[&_input[type=search]]:h-10">
        <FieldLabel htmlFor="experience-skill-search" optional>{t("skillsUsed")}</FieldLabel>
        <SkillPicker id="experience-skill-search" defaultValue={knownSkills(e?.skills ?? [])} />
      </div>
    </div>
  );
}
