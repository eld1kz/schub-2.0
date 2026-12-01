"use client";

import { useState } from "react";
import { SKILLS } from "@/lib/skills";
import { ChipPicker } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// The picker over the fixed skill list. Each chosen skill is submitted as its own "skills" value.
// Uncontrolled with `defaultValue`, or controlled with `value` and `onChange` (onboarding).
export function SkillPicker({ id, defaultValue = [], value, onChange, appear, onEnterEmpty }: {
  id: string;
  defaultValue?: string[];
  value?: string[];
  onChange?: (skills: string[]) => void;
  appear?: string[];
  onEnterEmpty?: () => void;
}) {
  const t = useTranslations("profile");
  const root = useTranslations();
  const [own, setOwn] = useState(defaultValue);

  return (
    <ChipPicker
      id={id}
      name="skills"
      options={SKILLS.map((s) => ({ value: s, label: label(root, "skills", s) }))}
      value={value ?? own}
      onChange={onChange ?? setOwn}
      appear={appear}
      onEnterEmpty={onEnterEmpty}
      labels={{ picked: t("yourSkills"), none: t("noneYet"), search: t("searchSkills"), noMatch: t("noSkills"), all: t("allSkills"), remove: (skill) => t("removeSkill", { skill }) }}
    />
  );
}
