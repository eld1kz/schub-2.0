"use client";

import { useCallback, useRef } from "react";
import { addSkill } from "@/app/actions";
import { AttachmentFields, useAttach, type Draft } from "../../attach";
import { label } from "@/i18n/t";
import { SKILLS } from "@/lib/skills";
import { Combobox, FieldError, FieldLabel, buttonClass } from "@/components/ui";
import { EditDialog } from "./edit-dialog";
import { useTranslations } from "next-intl";

// "+ Add skill": pick one, with a certificate if you like. Picking a skill you have just adds the certificate.
export function AddSkill() {
  const t = useTranslations("attach");
  const root = useTranslations();
  const attach = useAttach();
  const draft = useRef<Draft | null>(null);
  const keep = useCallback((next: Draft) => {
    draft.current = next;
  }, []);

  async function save(formData: FormData) {
    const added = await addSkill(String(formData.get("skill") ?? ""));
    const d = draft.current;
    if (!added.skill || !d || (!d.file && ![d.url, d.title, d.issuer, d.year].some((v) => v.trim()))) return added;
    return attach("skill", added.skill, { ...d, title: d.title.trim() || (d.file ? "" : added.skill) });
  }

  return (
    <EditDialog
      title={t("addSkill")}
      trigger="custom"
      custom={{ label: t("addSkill"), title: t("addSkill"), className: buttonClass({ variant: "secondary", size: "sm" }), children: `+ ${t("addSkill")}` }}
      label={t("addSkill")}
      save={save}
      tall
    >
      <div className="space-y-4 py-4 sm:py-6">
        <div data-missing={t("pickSkill")}>
          <FieldLabel as="span" quiet>{t("skill")}</FieldLabel>
          <Combobox name="skill" label={t("skill")} placeholder={t("pickSkill")} options={SKILLS.map((s) => ({ value: s, label: label(root, "skills", s) }))} />
          <FieldError field="skill" />
        </div>
        <fieldset>
          <FieldLabel as="legend" optional>{t("certificate")}</FieldLabel>
          <AttachmentFields personal onChange={keep} />
        </fieldset>
      </div>
    </EditDialog>
  );
}
