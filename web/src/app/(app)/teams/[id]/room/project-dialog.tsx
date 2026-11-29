import { setProjectDeadline, startOwnProject } from "@/app/actions";
import { FieldError, FieldLabel, Input } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";

// The owner starts the team's own project (an entry with no event), or moves its deadline
export function ProjectDialog({ teamId, entryId, deadline, today }: { teamId: string; entryId?: string; deadline?: string; today: string }) {
  return (
    <EditDialog
      title={entryId ? "Edit deadline" : "Start your own project"}
      trigger={entryId ? "edit" : "action"}
      label={entryId ? "Edit the deadline" : "Start your own project"}
      note="Only people on the team see it"
      save={entryId ? setProjectDeadline.bind(null, entryId) : startOwnProject.bind(null, teamId)}
      submit={entryId ? "Save" : "Start"}
      done={entryId ? "Saved" : "Project started"}
    >
      <div className="py-4 sm:py-6">
        <label className="block" data-missing="Pick a deadline.">
          <FieldLabel as="span" quiet>Deadline</FieldLabel>
          <Input type="date" name="deadline" required min={today} defaultValue={deadline} />
          <FieldError field="deadline" />
        </label>
      </div>
    </EditDialog>
  );
}
