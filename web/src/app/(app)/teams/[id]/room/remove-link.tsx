"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { SaveResult } from "@/app/actions";
import { ErrorText, IconButton } from "@/components/ui";

export function RemoveLink({ title, remove, children }: { title: string; remove: () => Promise<SaveResult>; children: ReactNode }) {
  const [error, setError] = useState("");
  const [removing, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      {error && <ErrorText as="span">{error}</ErrorText>}
      <IconButton
        label={`Remove ${title}`}
        disabled={removing}
        onClick={() => confirm(`Remove "${title}" for the whole team?`) && start(async () => setError((await remove()).error ?? ""))}
      >
        {children}
      </IconButton>
    </span>
  );
}
