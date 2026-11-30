"use client";

import { useState } from "react";
import { SKILLS } from "@/lib/skills";
import { Input } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Searchable multi-select over the fixed skill list. Each chosen skill is submitted as its own "skills" value.
export function SkillPicker({ id, defaultValue }: { id: string; defaultValue: string[] }) {
  const t = useTranslations("profile");
  const root = useTranslations();
  const [selected, setSelected] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const options = SKILLS.filter((s) => !selected.includes(s) && `${s} ${label(root, "skills", s)}`.toLowerCase().includes(query.trim().toLowerCase()));
  const add = (skill: string) => {
    setSelected([...selected, skill]);
    setQuery("");
  };

  return (
    <div className="space-y-3">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((s) => (
            <li key={s}>
              <input type="hidden" name="skills" value={s} />
              <button type="button" onClick={() => setSelected(selected.filter((x) => x !== s))} aria-label={t("removeSkill", { skill: label(root, "skills", s) })} className="inline-flex items-center gap-1.5 rounded-sm bg-chip px-2 py-0.5 font-mono text-meta">
                {label(root, "skills", s)}<span aria-hidden className="font-normal opacity-60">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // Enter picks the first match instead of submitting the form
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (options[0]) add(options[0]);
        }}
        placeholder={t("searchSkills")}
        autoComplete="off"
      />
      {options.length > 0 ? (
        <ul className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
          {options.map((s) => (
            <li key={s}>
              <button type="button" onClick={() => add(s)} className="rounded-sm border border-line2 px-2 py-0.5 font-mono text-meta text-ink2 hover:border-foreground hover:text-foreground">
                {label(root, "skills", s)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{query ? t("noSkills") : t("allSkills")}</p>
      )}
    </div>
  );
}
