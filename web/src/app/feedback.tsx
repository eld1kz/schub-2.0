"use client";

import { useActionState, useState } from "react";
import { createPortal } from "react-dom";
import { sendFeedback, type SaveResult } from "@/app/actions";
import { FEEDBACK_MAX, FEEDBACK_TYPES } from "@/lib/feedback";
import { Button, CheckedForm, Combobox, ErrorText, Field, FieldError, Modal, ModalGrabber, ModalHeader, SubmitButton, Textarea, type ButtonProps } from "@/components/ui";

type Sent = SaveResult & { sent?: boolean };

// The "Feedback" button and its modal, for members and signed-out visitors. The modal sits on the body, so it stays
// open when the menu holding the button closes.
export function Feedback(button: Omit<ButtonProps, "onClick" | "type" | "children">) {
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
        Feedback
      </Button>
      {used && createPortal(
        <Modal open={open} onClose={() => setOpen(false)} label="Feedback" width="measure">
          <ModalGrabber />
          <ModalHeader title="Feedback" onClose={() => setOpen(false)} />
          <FeedbackForm />
        </Modal>,
        document.body,
      )}
    </>
  );
}

// Mounted anew each time the modal opens, so it starts empty
function FeedbackForm() {
  const [state, formAction] = useActionState<Sent, FormData>(async (prev, formData) => {
    // The page it was written on, without the #part
    formData.set("page_url", window.location.href.split("#")[0]);
    return sendFeedback(prev, formData);
  }, {});
  // Kept here: a form empties itself after sending, also when it fails
  const [message, setMessage] = useState("");

  if (state.sent) return <p role="status" className="px-4 py-6 text-base sm:px-6">Thanks, I read every message.</p>;
  return (
    <CheckedForm action={formAction} className="flex flex-col gap-4 px-4 py-4 sm:px-6">
      <div data-field="type" data-missing="Pick a type.">
        <Combobox name="type" label="Type" placeholder="What kind?" options={Object.entries(FEEDBACK_TYPES).map(([value, label]) => ({ value, label }))} />
        <FieldError field="type" />
      </div>
      <div data-missing="Write a message.">
        <Field id="feedback-message" label="Message" hint="This page's address, your browser and, if you're signed in, your account are sent with it.">
          <Textarea id="feedback-message" name="message" required maxLength={FEEDBACK_MAX} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          <FieldError field="message" />
        </Field>
      </div>
      {state.error && <ErrorText size="sm">{state.error}</ErrorText>}
      <SubmitButton full className="sm:self-start">Send feedback</SubmitButton>
    </CheckedForm>
  );
}
