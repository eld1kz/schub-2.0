"use client";

import { useRouter } from "next/navigation";
import { LANGUAGES } from "@/lib/languages";
import { SORTS, filtersHref, type Filters } from "@/lib/opportunity-filters";
import { Combobox, type ComboboxOption } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Country (every one; those with events show how many), language, "Can I join?" and sort. Each change is a new URL.
export function OpportunityFilters({ filters, countries }: { filters: Filters; countries: ComboboxOption[] }) {
  const t = useTranslations("opportunities");
  const root = useTranslations();
  const router = useRouter();
  const languageOptions = LANGUAGES.map((l) => ({ value: l, label: label(root, "languages", l) }));
  const sortOptions = SORTS.map((value) => ({ value, label: root(`lists.sorts.${value}`) }));
  // Picking a place or language replaces "for you"; ?all=1 isn't needed alongside it
  const go = (next: Partial<Filters>) => router.push(filtersHref({ ...filters, all: false, ...next }));
  
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <div className="min-w-0 sm:w-52">
        <Combobox label={t("country")} placeholder={t("anyCountry")} value={filters.country} onChange={(country) => go({ country })} options={countries} required={false} small />
      </div>
      <div className="min-w-0 sm:w-40">
        <Combobox label={t("language")} placeholder={t("anyLanguage")} value={filters.lang} onChange={(lang) => go({ lang })} options={languageOptions} required={false} small />
      </div>
      <div className="min-w-0 sm:w-48">
        <Combobox label={t("sort")} placeholder={root("lists.sorts.deadline")} value={filters.sort} onChange={(sort) => router.push(filtersHref({ ...filters, sort: (sort || "deadline") as Filters["sort"] }))} options={sortOptions} small />
      </div>
      <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-ink2">
        <input
          type="checkbox"
          checked={filters.canJoin}
          onChange={(e) => router.push(filtersHref({ ...filters, canJoin: e.target.checked }))}
          className="h-4 w-4 cursor-pointer accent-accent"
        />
        {t("canJoin")}
      </label>
    </div>
  );
}
