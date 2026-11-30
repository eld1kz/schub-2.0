"use client";

import { useActionState, useState } from "react";
import { createPortal } from "react-dom";
import { sendFeedback, type SaveResult } from "@/app/actions";
import { FEEDBACK_MAX, FEEDBACK_TYPES } from "@/lib/feedback";
import { Button, CheckedForm, Combobox, ErrorText, Field, FieldError, Modal, ModalGrabber, ModalHeader, SubmitButton, Textarea, type ButtonProps } from "@/components/ui";
import { useTranslations } from "next-intl";

type Sent = SaveResult & { sent?: boolean };

// The "Feedback" button and its modal, for members and signed-out visitors. The modal sits on the body, so it stays
// open when the menu holding the button closes.
export function Feedback(button: Omit<ButtonProps, "onClick" | "type" | "children">) {
  const t = useTranslations("feedback");
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  return (
    <>
      <Button
        {...button}
        type="button"
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        {t("button")}
      </Button>
      {used && createPortal(
        <Modal open={open} onClose={() => setOpen(false)} label={t("button")} width="measure">
          <ModalGrabber />
          <ModalHeader title={t("button")} onClose={() => setOpen(false)} />
          <FeedbackForm />
        </Modal>,
        document.body,
      )}
    </>
  );
}

// Mounted anew each time the modal opens, so it starts empty
function FeedbackForm() {
  const t = useTranslations();
  const [state, formAction] = useActionState<Sent, FormData>(async (prev, formData) => {
    // The page it was written on, without the #part
    formData.set("page_url", window.location.href.split("#")[0]);
    return sendFeedback(prev, formData);
  }, {});
  // Kept here: a form empties itself after sending, also when it fails
  const [message, setMessage] = useState("");

  if (state.sent) return <p role="status" className="px-4 py-6 text-base sm:px-6">{t("feedback.thanks")}</p>;
  return (
    <CheckedForm action={formAction} className="flex flex-col gap-4 px-4 py-4 sm:px-6">
      <div data-field="type" data-missing={t("feedback.pickType")}>
        <Combobox name="type" label={t("feedback.type")} placeholder={t("feedback.kind")} options={FEEDBACK_TYPES.map((value) => ({ value, label: t(`lists.feedbackTypes.${value}`) }))} />
        <FieldError field="type" />
      </div>
      <div data-missing={t("feedback.writeMessage")}>
        <Field id="feedback-message" label={t("feedback.message")} hint={t("feedback.hint")}>
          <Textarea id="feedback-message" name="message" required maxLength={FEEDBACK_MAX} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          <FieldError field="message" />
        </Field>
      </div>
      {state.error && <ErrorText size="sm">{state.error}</ErrorText>}
      <SubmitButton full className="sm:self-start">{t("feedback.send")}</SubmitButton>
    </CheckedForm>
  );
}
