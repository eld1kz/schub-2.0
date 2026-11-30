"use client";

import { useActionState, useId, useRef, useState } from "react";
import { deleteAccount, type DeleteAccountState } from "@/app/actions";
import { Button, ErrorText, FieldLabel, Input, Modal } from "@/components/ui";
import { useTranslations } from "next-intl";

// "Delete account" and its confirmation: what goes, typed DELETE, then the red button.
// `blocked`: why it can't be done right now (the only admin), shown instead of the button.
export function DeleteAccount({ blocked }: { blocked: string }) {
  const t = useTranslations("settings");
  const root = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [state, action, deleting] = useActionState<DeleteAccountState, FormData>(deleteAccount, {});
  const inputId = useId();

  if (blocked) return <p className="text-base text-ink2">{blocked}</p>;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="w-fit text-base font-medium text-danger/75 hover:text-danger hover:underline">
        {t("deleteAccount")}
      </button>
      <Modal
        open={open}
        dialogRef={dialog}
        label={t("deleteLabel")}
        width="measure"
        onClose={() => {
          setOpen(false);
          setTyped("");
        }}
      >
        <form action={action} className="flex flex-col gap-4 px-4 py-6 sm:px-6">
          <h2 className="text-xl font-semibold tracking-snug">{t("deleteQ")}</h2>
          <div className="flex flex-col gap-3 text-base leading-normal text-ink2">
            <p>{t("deleteBody")}</p>
            <p className="font-medium text-foreground">{t("undo")}</p>
          </div>
          <div>
            <FieldLabel htmlFor={inputId}>{t("typeDelete")}</FieldLabel>
            <Input
              id={inputId}
              name="confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="font-mono"
            />
          </div>
          {state.error && <ErrorText size="sm">{state.error}</ErrorText>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" size="touch" shortcut="Esc" onClick={() => dialog.current?.close()}>{root("edit.cancel")}</Button>
            <Button variant="danger" size="touch" disabled={typed !== "DELETE"} pending={deleting}>
              {deleting ? t("deleting") : t("deleteMine")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
