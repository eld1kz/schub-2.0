"use client";

import { useState } from "react";
import { FieldError, FieldLabel, Input, Textarea, ToggleChip } from "@/components/ui";
import { FocusFields } from "./focus-fields";
import { useTranslations } from "next-intl";

// The top of "Post a team": with an idea, the pitch and more about it; deciding together, the team's name and its
// focus areas (lib/ideas.ts)
export function IdeaFields() {
  const t = useTranslations("teams");
  const [open, setOpen] = useState(false);
  // Kept while switching between the two
  const [title, setTitle] = useState("");
  return (
    <>
      <div role="group" aria-label={t("haveIdeaQ")} className="grid grid-cols-2 gap-2">
        <ToggleChip on={!open} onClick={() => setOpen(false)}>{t("haveIdea")}</ToggleChip>
        <ToggleChip on={open} onClick={() => setOpen(true)}>{t("decide")}</ToggleChip>
        <input type="hidden" name="idea_status" value={open ? "open" : "set"} />
      </div>
      <div data-missing={t("nameLength")}>
        <FieldLabel htmlFor="title" required>{open ? t("teamName") : t("building")}</FieldLabel>
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={120} placeholder={open ? t("namePlaceholder") : t("ideaPlaceholder")} />
        <FieldError field="title" />
      </div>
      {open ? (
        <FocusFields />
      ) : (
        <div>
          <FieldLabel htmlFor="description" optional>{t("more")}</FieldLabel>
          <Textarea id="description" name="description" rows={4} maxLength={2000} placeholder={t("morePlaceholder")} />
        </div>
      )}
    </>
  );
}
