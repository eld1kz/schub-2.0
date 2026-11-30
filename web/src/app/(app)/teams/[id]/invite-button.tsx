"use client";

import { inviteToTeam } from "@/app/actions";
import { ActionButton } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// Sends an invitation for one role; the page then shows them under "Invited". Errors (like the daily cap) show below.
export function InviteButton({ teamId, personId, personName, role }: { teamId: string; personId: string; personName: string; role: string }) {
  const t = useTranslations();
  return (
    <ActionButton variant="accent" size="sm" aria-label={t("teams.invitePersonAs", { name: personName, role: label(t, "roles", role) })} action={() => inviteToTeam(teamId, personId, role)}>
      {t("teams.invite")}
    </ActionButton>
  );
}
