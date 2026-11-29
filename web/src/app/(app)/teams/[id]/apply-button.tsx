import type { ComponentProps } from "react";
import { applyToTeam } from "@/app/actions";
import { EditDialog } from "../../u/[id]/edit-dialog";
import { Textarea } from "@/components/ui";

// Ask to join for one role. `custom`: opened from the role's open slot instead of the button; `defaultOpen`: opened
// by the link that led here.
export function ApplyButton({ teamId, teamTitle, role, custom, defaultOpen }: { teamId: string; teamTitle: string; role: string } & Pick<ComponentProps<typeof EditDialog>, "custom" | "defaultOpen">) {
  // Two of these can be on the page for one role
  const noteId = `note-${custom ? "slot-" : ""}${role}`;
  return (
    <EditDialog
      title={`Apply for ${role}`}
      trigger={custom ? "custom" : "action"}
      custom={custom}
      defaultOpen={defaultOpen}
      label={`Apply for ${role}`}
      cta="Apply for this role"
      submit="Send application"
      done="Application sent"
      optimistic
      save={applyToTeam.bind(null, teamId)}
      tall
    >
      <div className="space-y-4 py-6">
        <input type="hidden" name="role" value={role} />
        <p className="text-base text-ink2">
          You&apos;re applying to <span className="font-semibold text-foreground">{teamTitle}</span> as <span className="font-semibold text-foreground">{role}</span>. The owner sees your profile and this note.
        </p>
        <div>
          <label htmlFor={noteId} className="mb-1.5 block text-sm font-medium">
            Why you <span className="font-normal text-muted">(optional)</span>
          </label>
          <Textarea id={noteId} name="note" rows={4} maxLength={300} placeholder="Built two React apps, free every evening" />
          <p className="mt-1 text-meta text-muted">Up to 300 characters</p>
        </div>
      </div>
    </EditDialog>
  );
}
