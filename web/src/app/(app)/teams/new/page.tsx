import { requireUser } from "@/lib/supabase/server";
import { createTeam } from "@/app/actions";
import { today } from "@/lib/opportunities";
import { SignInPrompt } from "../../sign-in";
import { RoleFields } from "./role-fields";
import { LANGUAGES, WORK_MODES } from "@/lib/languages";
import { IdeaFields } from "./idea-fields";
import { CheckChip, Combobox, ErrorText, FieldLabel, PageHeader, SubmitButton, CheckedForm } from "@/components/ui";
import { getTranslations } from "next-intl/server";
import { label } from "@/i18n/t";
import { isNewTeamError } from "@/lib/form-errors";

export const instant = false;


export default async function NewTeamPage(props: PageProps<"/teams/new">) {
  const t = await getTranslations("teams");
  const root = await getTranslations();
  const { error, opportunity } = await props.searchParams;
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToPost")} />;
  const day = today();
  const { data: opportunities } = await supabase
    .from("opportunities")
    .select("id, title")
    .eq("status", "live")
    // Admins can read imports waiting for review; they aren't events to enter yet
    .eq("needs_review", false)
    .or(`deadline.gte.${day},starts_at.gte.${day},and(deadline.is.null,starts_at.is.null)`)
    .order("title");

  return (
    <CheckedForm action={createTeam} className="max-w-form">
      <PageHeader title={t("post")} description={t("newDescription")} ruled className="pb-6" />

      <div className="space-y-4 py-6">
        <IdeaFields />
        <RoleFields />
        <fieldset>
          <FieldLabel as="legend" optional={t("languagesOptional")}>{t("teamLanguage")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {LANGUAGES.map((l) => (
              <CheckChip key={l} name="languages" value={l}>{label(root, "languages", l)}</CheckChip>
            ))}
          </div>
        </fieldset>
        <div>
          <FieldLabel htmlFor="work_mode" optional>{t("howWork")}</FieldLabel>
          <Combobox id="work_mode" label={t("howWork")} labelled name="work_mode" defaultValue="" placeholder={t("notDecided")} required={false} options={WORK_MODES.map((m) => ({ value: m, label: label(root, "workModes", m) }))} />
        </div>
        <div>
          <FieldLabel htmlFor="opportunity_id" optional>{t("forOpportunity")}</FieldLabel>
          <Combobox id="opportunity_id" label={t("forOpportunity")} labelled name="opportunity_id" defaultValue={typeof opportunity === "string" ? opportunity : ""} placeholder={t("notTied")} required={false} options={(opportunities ?? []).map((o) => ({ value: o.id, label: o.title }))} />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row-reverse sm:items-center sm:justify-between">
        <SubmitButton size="touch" full>{t("postButton")}</SubmitButton>
        {typeof error === "string" && isNewTeamError(error) && <ErrorText size="sm">{root(error === "eventsCap" ? "dbErrors.eventsCap" : `errors.${error}`)}</ErrorText>}
      </div>
    </CheckedForm>
  );
}
