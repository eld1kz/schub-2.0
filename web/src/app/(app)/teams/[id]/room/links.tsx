import { X, Link2 } from "lucide-react";
import { addTeamLink, removeTeamLink } from "@/app/actions";
import { LINK_TITLE_MAX } from "@/lib/room";
import { FieldError, FieldLabel, Input, Section, Icon, EmptyState } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";
import { RemoveLink } from "./remove-link";
import { useTranslations } from "next-intl";

export type TeamLink = { id: string; title: string; url: string };

// Pinned links belong to the team, so every room shows them
export function Links({ teamId, links }: { teamId: string; links: TeamLink[] }) {
  const t = useTranslations("room");
  const add = (
    <EditDialog title={t("addLink")} trigger="action" label={t("addLink")} save={addTeamLink.bind(null, teamId)} submit={t("add")} done={t("linkAdded")}>
      <div className="space-y-4 py-4 sm:py-6">
        <label className="block" data-missing={t("nameLink")}>
          <FieldLabel as="span" quiet>{t("linkName")}</FieldLabel>
          <Input name="title" required maxLength={LINK_TITLE_MAX} placeholder={t("designFile")} />
          <FieldError field="title" />
        </label>
        <label className="block" data-missing={t("addAddress")}>
          <FieldLabel as="span" quiet>{t("address")}</FieldLabel>
          <Input name="url" required maxLength={500} placeholder="https://" />
          <FieldError field="url" />
        </label>
      </div>
    </EditDialog>
  );
  return (
    <Section stacked id="links" title={t("pinned")} count={links.length}>
      {links.length === 0 ? (
        <EmptyState icon={Link2} action={add}>{t("noLinks")}</EmptyState>
      ) : (
        <div className="flex flex-col items-start gap-4">
          <ul className="w-full">
            {links.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-4 border-b border-border py-2 first:pt-0">
                <a href={l.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-base font-medium hover:text-accent">
                  <Icon icon={Link2} className="text-muted" />
                  <span className="truncate">{l.title}</span>
                </a>
                <RemoveLink title={l.title} remove={removeTeamLink.bind(null, l.id)}><Icon icon={X} /></RemoveLink>
              </li>
            ))}
          </ul>
          {add}
        </div>
      )}
    </Section>
  );
}
