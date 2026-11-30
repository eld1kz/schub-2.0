"use client";

import { saveBuildAgain } from "@/app/actions";
import { ErrorText, ToggleChip, useOptimisticAction } from "@/components/ui";
import { useTranslations } from "next-intl";

// "Would you build with them again?" about one teammate. Only you see your answer (supabase/build-again.sql).
export function BuildAgain({ entryId, personId, name, answer }: { entryId: string; personId: string; name: string; answer: boolean | null }) {
  const t = useTranslations("room");
  const { done, error, run } = useOptimisticAction();
  const picked = done === null ? answer : done === "yes";
  const choose = (yes: boolean) => run(() => saveBuildAgain(entryId, personId, yes), yes ? "yes" : "no");
  return (
    <li className="flex flex-col gap-1.5 border-b border-border py-3">
      <div role="group" aria-label={t("againWith", { name })} className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-base font-semibold">{name}</span>
        <span className="flex shrink-0 gap-2">
          <ToggleChip on={picked === true} disabled={done !== null} onClick={() => choose(true)}>{t("yes")}</ToggleChip>
          <ToggleChip on={picked === false} disabled={done !== null} onClick={() => choose(false)}>{t("no")}</ToggleChip>
        </span>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </li>
  );
}
