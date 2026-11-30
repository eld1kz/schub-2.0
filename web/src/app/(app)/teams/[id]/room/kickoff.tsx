import type { ReactNode } from "react";
import { saveKickoff } from "@/app/actions";
import { Combobox, FieldError, FieldLabel, Input, Section } from "@/components/ui";
import { EditDialog } from "../../../u/[id]/edit-dialog";
import { KeyValue } from "../../../u/[id]/profile-parts";
import type { Person } from "./checklist";
import { LocalTime } from "./local-time";
import { MeetingInput } from "./meeting-input";
import { useTranslations } from "next-intl";

export type KickoffCard = { decider_id: string | null; chat_url: string; next_meeting_at: string | null };

function Field({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <div>
      <FieldLabel as="span" quiet>{label}</FieldLabel>
      {children}
      <FieldError field={name} />
    </div>
  );
}

// The kickoff card: who decides, where the group talks, when it meets next. Anyone in the room edits it.
export function Kickoff({ entryId, card, people }: { entryId: string; card: KickoffCard | null; people: Person[] }) {
  const t = useTranslations("room");
  const present = people.filter((p) => !p.left);
  const decider = people.find((p) => p.id === card?.decider_id);
  const unset = <span className="text-muted">{t("notSet")}</span>;
  return (
    <Section
      stacked
      id="kickoff"
      title={t("kickoff")}
      owner
      edit={
        <EditDialog title={t("editKickoff")} trigger="edit" label={t("editCard")} note={t("roomOnly")} save={saveKickoff.bind(null, entryId)}>
          <div className="space-y-4 py-4 sm:py-6">
            <Field label={t("whoDecides")} name="decider_id">
              <Combobox name="decider_id" label={t("whoDecides")} placeholder={t("nobody")} required={false} defaultValue={card?.decider_id ?? ""} options={present.map((p) => ({ value: p.id, label: p.name }))} />
            </Field>
            <Field label={t("chatLink")} name="chat_url">
              <Input name="chat_url" aria-label={t("chatLink")} defaultValue={card?.chat_url} maxLength={500} placeholder="https://t.me/..." />
            </Field>
            <label className="block">
              <FieldLabel as="span" quiet>{t("nextMeeting")}</FieldLabel>
              <MeetingInput iso={card?.next_meeting_at ?? null} />
              <FieldError field="next_meeting_at" />
            </label>
          </div>
        </EditDialog>
      }
    >
      <div className="flex max-w-form flex-col gap-2">
        <KeyValue label={t("whoDecides")}>{decider?.name ?? unset}</KeyValue>
        <KeyValue label={t("groupChat")}>
          {card?.chat_url ? <a href={card.chat_url} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">{URL.parse(card.chat_url)?.hostname ?? card.chat_url} ↗</a> : unset}
        </KeyValue>
        <KeyValue label={t("nextMeeting")}>{card?.next_meeting_at ? <LocalTime iso={card.next_meeting_at} /> : unset}</KeyValue>
      </div>
    </Section>
  );
}
