"use client";

import { SubmitButton } from "@/components/ui";
import { useTranslations } from "next-intl";

// On your own profile, under an award someone else added and you confirmed: takes you off it, after a check
export function RemoveMeButton({ action }: { action: () => Promise<void> }) {
  const t = useTranslations("awards");
  return (
    <form action={action}>
      <SubmitButton
        variant="bare"
        onClick={(e) => {
          if (!confirm(t("removeConfirm"))) e.preventDefault();
        }}
        className="h-8.5 text-sm text-ink2 hover:text-danger"
      >
        {t("removeMe")}
      </SubmitButton>
    </form>
  );
}
