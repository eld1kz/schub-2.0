import type { ComponentProps } from "react";
import { applyToTeam } from "@/app/actions";
import { EditDialog } from "../../u/[id]/edit-dialog";
import { Textarea } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Ask to join for one role. `custom`: opened from the role's open slot instead of the button; `defaultOpen`: opened
// by the link that led here.
export function ApplyButton({ teamId, teamTitle, role, custom, defaultOpen }: { teamId: string; teamTitle: string; role: string } & Pick<ComponentProps<typeof EditDialog>, "custom" | "defaultOpen">) {
  const t = useTranslations("teams");
  const root = useTranslations();
  // Two of these can be on the page for one role
  const noteId = `note-${custom ? "slot-" : ""}${role}`;
  const roleName = label(root, "roles", role);
  return (
    <EditDialog
      title={t("applyFor", { role: roleName })}
      trigger={custom ? "custom" : "action"}
      custom={custom}
      defaultOpen={defaultOpen}
      label={t("applyFor", { role: roleName })}
      cta={t("applyCta")}
      submit={t("sendApplication")}
      done={t("applicationSent")}
      optimistic
      save={applyToTeam.bind(null, teamId)}
      tall
    >
      <div className="space-y-4 py-6">
        <input type="hidden" name="role" value={role} />
        <p className="text-base text-ink2">
          {t.rich("applyingTo", { team: teamTitle, role: roleName, b: (c) => <span className="font-semibold text-foreground">{c}</span> })}
        </p>
        <div>
          <label htmlFor={noteId} className="mb-1.5 block text-sm font-medium">
            {t.rich("whyYou", { s: (c) => <span className="font-normal text-muted">{c}</span> })}
          </label>
          <Textarea id={noteId} name="note" rows={4} maxLength={300} placeholder={t("whyPlaceholder")} />
          <p className="mt-1 text-meta text-muted">{t("upTo", { max: 300 })}</p>
        </div>
      </div>
    </EditDialog>
  );
}
