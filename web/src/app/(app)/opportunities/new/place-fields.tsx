"use client";

import { useState } from "react";
import { LANGUAGES } from "@/lib/languages";
import { ELIGIBILITY } from "@/lib/opportunities";
import { CheckChip, Combobox, FieldLabel, Input, type ComboboxOption, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

export type PlaceValues = { city: string; country: string; online: boolean; languages: string[]; eligibility: string; eligibility_note: string };

// Where it happens, the languages it runs in, and who can join. A country restriction is to the country above.
// `countries` comes from the server (countryChoices): browsers name some countries differently from Node's Intl, which
// broke hydration when the list was built on both sides.
export function PlaceFields({ initial, countries, countryError }: { initial: PlaceValues; countries: ComboboxOption[]; countryError: string }) {
  const t = useTranslations("opportunities");
  const root = useTranslations();
  const [country, setCountry] = useState(initial.country);
  const [eligibility, setEligibility] = useState(initial.eligibility || "anyone");
  const eligibilityOptions = ELIGIBILITY.map((value) => ({ value, label: root(`lists.eligibility.${value}`) }));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
        <div>
          <FieldLabel htmlFor="city" optional>{t("city")}</FieldLabel>
          <Input id="city" name="city" maxLength={80} defaultValue={initial.city} placeholder={t("cityPlaceholder")} />
        </div>
        <div>
          <FieldLabel htmlFor="country" optional>{t("country")}</FieldLabel>
          <Combobox id="country" name="country" label={t("country")} labelled value={country} onChange={setCountry} options={countries} required={false} />
          <FieldError field="country" message={countryError} />
        </div>
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-ink2">
        <input type="checkbox" name="online" defaultChecked={initial.online} className="peer sr-only" />
        <span
          aria-hidden
          className="relative h-5 w-9 rounded-full bg-line2 transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-background after:transition-transform peer-checked:after:translate-x-4"
        />
        {t("online")}
      </label>

      <fieldset>
        <FieldLabel as="legend" optional={t("languagesOptional")}>{t("languages")}</FieldLabel>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {LANGUAGES.map((l) => (
            <CheckChip key={l} name="languages" value={l} defaultChecked={initial.languages.includes(l)}>{label(root, "languages", l)}</CheckChip>
          ))}
        </div>
      </fieldset>

      <div>
        <FieldLabel htmlFor="eligibility">{t("whoCanJoin")}</FieldLabel>
        <Combobox id="eligibility" label={t("whoCanJoin")} labelled name="eligibility" placeholder={root("lists.eligibility.anyone")} value={eligibility} onChange={setEligibility} options={eligibilityOptions} />
        {eligibility === "country" && !country && <p className="mt-1.5 text-meta text-muted">{t("pickCountry")}</p>}
        {eligibility !== "anyone" && (
          <Input
            name="eligibility_note"
            aria-label={t("moreDetail")}
            maxLength={300}
            defaultValue={initial.eligibility_note}
            placeholder={eligibility === "students" ? t("studentsPlaceholder") : t("residentsPlaceholder")}
            className="mt-2"
          />
        )}
      </div>
    </>
  );
}
