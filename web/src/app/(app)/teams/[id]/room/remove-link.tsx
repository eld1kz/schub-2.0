"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { SaveResult } from "@/app/actions";
import { ErrorText, IconButton } from "@/components/ui";
import { useTranslations } from "next-intl";

export function RemoveLink({ title, remove, children }: { title: string; remove: () => Promise<SaveResult>; children: ReactNode }) {
  const t = useTranslations("room");
  const [error, setError] = useState("");
  const [removing, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      {error && <ErrorText as="span">{error}</ErrorText>}
      <IconButton
        label={t("remove", { title })}
        disabled={removing}
        onClick={() => confirm(t("removeConfirm", { title })) && start(async () => setError((await remove()).error ?? ""))}
      >
        {children}
      </IconButton>
    </span>
  );
}
