import { updateTeam } from "@/app/actions";
import { LANGUAGES, WORK_MODES, workModeLabel } from "@/lib/languages";
import { openRoles } from "@/lib/teams";
import { CheckChip, Combobox, FieldLabel, Input, Textarea, FieldError } from "@/components/ui";
import { EditDialog } from "../../u/[id]/edit-dialog";
import { RoleFields } from "../new/role-fields";
import { FocusFields } from "../new/focus-fields";
import type { Application, Team } from "./team-view";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// The owner's edit modal for the team, like the profile's section modals
export function TeamEdit({ team, applications }: { team: Team; applications: Application[] }) {
  const t = useTranslations("teams");
  const root = useTranslations();
  const open = openRoles({ roles: team.roles, team_applications: applications });
  return (
    <EditDialog title={t("edit")} trigger="edit" label={t("edit")} note={t("removeNote")} save={updateTeam.bind(null, team.id)} tall>
      <div className="space-y-4 py-6">
        <div data-missing={t("nameLength")}>
          <FieldLabel htmlFor="title" required>{team.idea_status === "open" ? t("teamName") : t("building")}</FieldLabel>
          <Input id="title" name="title" defaultValue={team.title} required minLength={3} maxLength={120} />
          <FieldError field="title" />
        </div>
        {/* Without an idea there's no pitch to edit: picking one writes it */}
        {team.idea_status === "open" ? (
          <FocusFields picked={team.focus_areas} />
        ) : (
          <div>
            <FieldLabel htmlFor="description" optional>{t("more")}</FieldLabel>
            <Textarea id="description" name="description" rows={4} defaultValue={team.description} maxLength={2000} />
          </div>
        )}
        <RoleFields initial={{ roles: team.roles, notes: team.role_notes }} locked={team.roles.filter((r) => !open.includes(r))} />
        <fieldset>
          <FieldLabel as="legend" optional={t("languagesOptional")}>{t("teamLanguage")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {LANGUAGES.map((l) => (
              <CheckChip key={l} name="languages" value={l} defaultChecked={team.languages.includes(l)}>{label(root, "languages", l)}</CheckChip>
            ))}
          </div>
        </fieldset>
        <div>
          <FieldLabel as="span">{t("howWork")}</FieldLabel>
          <Combobox name="work_mode" label={t("howWork")} defaultValue={team.work_mode} placeholder={t("notDecided")} required={false} options={WORK_MODES.map((m) => ({ value: m, label: workModeLabel(m, root) }))} />
        </div>
      </div>
    </EditDialog>
  );
}
