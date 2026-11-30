"use client";

import { useActionState, useId, useState } from "react";
import type { EmailSignInState } from "./actions";
import { ErrorText, Input, Button } from "@/components/ui";
import { useTranslations } from "next-intl";

// Email field and "Send sign-in link"; once sent, "Check your inbox" until they pick a different email
// `lastUsed`: this browser signed in with email last time
export function EmailSignIn({ action, lastUsed }: { action: (prev: EmailSignInState, formData: FormData) => Promise<EmailSignInState>; lastUsed: boolean }) {
  const t = useTranslations();
  const [state, send, pending] = useActionState(action, {});
  // The sent state they've moved on from with "Use a different email"
  const [dismissed, setDismissed] = useState<EmailSignInState | null>(null);
  // The landing page shows the form twice
  const id = useId();

  if (state.sent && state !== dismissed) {
    return (
      <div role="status" className="flex flex-col gap-1.5 border-y border-line2 py-4">
        <p className="text-base font-semibold">{t("auth.checkInbox")}</p>
        <p className="text-sm leading-normal text-ink2">
          {t.rich("auth.sentLink", { email: () => <span className="font-medium break-all text-foreground">{state.sent}</span> })}
        </p>
        <button type="button" onClick={() => setDismissed(state)} className="mt-1 w-fit text-sm font-semibold text-accent hover:underline">
          {t("auth.differentEmail")}
        </button>
      </div>
    );
  }

  return (
    <form action={send} className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">{t("common.email")}</label>
      {/* After an error the address stays in the field; after "Use a different email" it starts empty */}
      <Input
        large
        id={id}
        type="email"
        name="email"
        required
        maxLength={254}
        autoComplete="email"
        placeholder="you@university.edu"
        defaultValue={state.error ? state.email : ""}
      />
      {state.error && <ErrorText>{state.error}</ErrorText>}
      <Button size="lg" className="w-full" pending={pending}>
        <span className="flex-1">{t("auth.sendLink")}</span>
        {/* Muted for the accent button: its own text color, faded */}
        {lastUsed && <span className="font-mono text-xs font-normal text-on-accent/75">{t("auth.lastUsed")}</span>}
      </Button>
    </form>
  );
}
