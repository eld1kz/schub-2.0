import { setProjectDeadline, startOwnProject } from "@/app/actions";
import { FieldError, FieldLabel, Input } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";
import { useTranslations } from "next-intl";

// The owner starts the team's own project (an entry with no event), or moves its deadline
export function ProjectDialog({ teamId, entryId, deadline, today }: { teamId: string; entryId?: string; deadline?: string; today: string }) {
  const t = useTranslations("room");
  const root = useTranslations();
  return (
    <EditDialog
      title={entryId ? t("editDeadline") : t("startProject")}
      trigger={entryId ? "edit" : "action"}
      label={entryId ? t("editTheDeadline") : t("startProject")}
      note={t("teamOnly")}
      save={entryId ? setProjectDeadline.bind(null, entryId) : startOwnProject.bind(null, teamId)}
      submit={entryId ? root("common.save") : t("start")}
      done={entryId ? t("saved") : t("started")}
    >
      <div className="py-4 sm:py-6">
        <label className="block" data-missing={t("pickDeadline")}>
          <FieldLabel as="span" quiet>{t("deadline")}</FieldLabel>
          <Input type="date" name="deadline" required min={today} defaultValue={deadline} />
          <FieldError field="deadline" />
        </label>
      </div>
    </EditDialog>
  );
}
