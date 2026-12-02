"use client";

import { useActionState } from "react";
import { saveUsername, type UsernameState } from "@/app/actions";
import { ErrorText, Input, SubmitButton } from "@/components/ui";
import { USERNAME_PATTERN } from "@/lib/settings";
import { useTranslations } from "next-intl";

// Your private handle: only you see it
export function UsernameForm({ username }: { username: string }) {
  const t = useTranslations("settings");
  const [state, action] = useActionState<UsernameState, FormData>(saveUsername, {});
  return (
    <form action={action} className="flex max-w-measure flex-col gap-2">
      <div className="flex gap-2">
        <Input name="username" aria-label={t("username")} defaultValue={username} maxLength={20} pattern={USERNAME_PATTERN.source} autoCapitalize="none" autoComplete="off" spellCheck={false} />
        <SubmitButton variant="secondary">{t("save")}</SubmitButton>
      </div>
      <p className="text-meta text-ink2">{t("usernameHint")}</p>
      {state.error && <ErrorText>{state.error}</ErrorText>}
      {state.saved && <p role="status" className="text-meta text-ink2">{t("saved")}</p>}
    </form>
  );
}
