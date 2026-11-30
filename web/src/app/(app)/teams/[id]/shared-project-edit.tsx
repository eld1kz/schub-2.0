import type { ReactNode } from "react";
import { deleteSharedProject, saveSharedProject } from "@/app/actions";
import { SHARED_PROJECT_PITCH_MAX, SHARED_PROJECT_RESULT_MAX, SHARED_PROJECT_TITLE_MAX, type SharedProject } from "@/lib/shared-projects";
import { EditDialog } from "../../u/[id]/edit-dialog";
import { FieldLabel, Input, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";

function Field({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  const t = useTranslations("teams");
  return (
    <label className="block" data-missing={name === "title" ? t("nameMissing") : undefined}>
      <FieldLabel as="span" quiet>{label}</FieldLabel>
      {children}
      <FieldError field={name} />
    </label>
  );
}

// The owner records what the team built, or edits it. No `project` records a new one.
export function SharedProjectEdit({ teamId, project: p, trigger }: { teamId: string; project?: SharedProject; trigger: "edit" | "button" }) {
  const t = useTranslations("teams");
  const root = useTranslations();
  return (
    <EditDialog
      title={p ? t("editProject") : t("recordTitle")}
      trigger={trigger}
      label={p ? t("editBuilt") : t("recordTitle")}
      cta={t("recordTitle")}
      note={t("confirmNote")}
      save={saveSharedProject.bind(null, teamId)}
      remove={p && deleteSharedProject.bind(null, teamId)}
      noun="project"
      submit={p ? root("common.save") : t("record")}
      done={p ? t("saved") : t("recorded")}
    >
      <div className="space-y-4 py-4 sm:py-6">
        <Field label={t("projectName")} name="title"><Input name="title" defaultValue={p?.title} required maxLength={SHARED_PROJECT_TITLE_MAX} /></Field>
        <Field label={t("pitch")} name="pitch"><Input name="pitch" defaultValue={p?.pitch} maxLength={SHARED_PROJECT_PITCH_MAX} placeholder={t("pitchPlaceholder")} /></Field>
        <Field label={p?.image_url ? t("replaceImage") : t("image")} name="image"><Input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("projectLink")} name="url"><Input name="url" defaultValue={p?.url} placeholder="https://" /></Field>
          <Field label={t("codeLink")} name="repo_url"><Input name="repo_url" defaultValue={p?.repo_url} placeholder="https://github.com/..." /></Field>
        </div>
        <Field label={t("result")} name="result"><Input name="result" defaultValue={p?.result} maxLength={SHARED_PROJECT_RESULT_MAX} placeholder={t("resultPlaceholder")} /></Field>
        {p && <p className="text-meta text-ink2">{t("reconfirm")}</p>}
      </div>
    </EditDialog>
  );
}
