"use client";

import { useState } from "react";
import { ROLES } from "@/lib/roles";
import type { EnterableTeam } from "@/lib/teams";
import { FieldLabel, ToggleChip, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

const maxRoles = 10;

// Inside the "Enter your team" dialog: pick one of your teams, then adjust its open roles if you like. Roles someone
// was accepted for always stay. Every picked role is sent as a "roles" value.
export function EnterTeamFields({ teams }: { teams: EnterableTeam[] }) {
  const t = useTranslations();
  const [chosen, setChosen] = useState(teams.length === 1 ? teams[0].id : "");
  const [picked, setPicked] = useState<Record<string, string[]>>(() => Object.fromEntries(teams.map((t) => [t.id, t.open])));
  const roleNames = (list: string[]) => list.map((role) => label(t, "roles", role)).join(", ");
  const team = teams.find((t) => t.id === chosen);
  const roles = picked[chosen] ?? [];
  // The fixed list, plus any role an older team typed in itself
  const choices = team ? [...ROLES, ...team.open.filter((r) => !ROLES.includes(r))].filter((r) => !team.filled.includes(r)) : [];
  const toggle = (role: string) => setPicked({ ...picked, [chosen]: roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role] });

  return (
    <div className="flex flex-col gap-6 py-6">
      <fieldset data-missing={t("opportunities.chooseTeam")}>
        <FieldLabel as="legend">{t("opportunities.whichTeam")}</FieldLabel>
        <div className="flex flex-col border-t border-border">
          {teams.map((mine) => (
            <label key={mine.id} className="flex cursor-pointer items-center gap-3 border-b border-border py-3">
              <input type="radio" name="team_id" value={mine.id} required checked={chosen === mine.id} onChange={() => setChosen(mine.id)} className="h-4 w-4 shrink-0 accent-accent" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-base font-semibold">{mine.title}</span>
                <span className="text-sm text-ink2">{mine.open.length > 0 ? t("opportunities.needs", { roles: roleNames(mine.open) }) : t("opportunities.allFilled")}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError field="team_id" />
      </fieldset>

      {team && (
        <fieldset>
          <FieldLabel as="legend" optional={t("opportunities.rolesOptional")}>{t("opportunities.openRoles")}</FieldLabel>
          {roles.map((r) => <input key={r} type="hidden" name="roles" value={r} />)}
          <div className="flex flex-wrap gap-1.5">
            {choices.map((role) => {
              const on = roles.includes(role);
              return (
                <ToggleChip key={role} on={on} onClick={() => toggle(role)} disabled={!on && roles.length + team.filled.length >= maxRoles}>
                  {label(t, "roles", role)}
                </ToggleChip>
              );
            })}
          </div>
          {team.filled.length > 0 && <p className="mt-2 text-meta text-muted">{t("opportunities.filledStay", { roles: roleNames(team.filled) })}</p>}
          <FieldError field="roles" />
          <p className="mt-4 text-meta text-ink2">{t("opportunities.everyoneNotified")}</p>
        </fieldset>
      )}
    </div>
  );
}
