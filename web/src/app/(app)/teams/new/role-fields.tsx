"use client";

import { useEffect, useRef, useState } from "react";
import { ROLE_NOTE_MAX, ROLES } from "@/lib/roles";
import { FieldLabel, Input, ToggleChip, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

const maxRoles = 10;

// Open roles, picked from the fixed list (lib/roles.ts) as chips, in the order they were picked. Each picked role
// gets a row with an optional note. Every row sends a "roles" value and a "role_notes" value at the same position.
// When editing, `initial` is what the team has (older teams' typed-in roles stay pickable), and `locked` roles,
// which someone fills, can't be removed.
export function RoleFields({ initial, locked = [] }: { initial?: { roles: string[]; notes: Record<string, string> }; locked?: string[] }) {
  const t = useTranslations("teams");
  const root = useTranslations();
  const [picked, setPicked] = useState<string[]>(initial?.roles ?? []);
  const choices = [...new Set([...ROLES, ...(initial?.roles ?? [])])];
  // The chips are buttons, so this hidden field is what the browser checks before posting
  const check = useRef<HTMLInputElement>(null);
  useEffect(() => check.current?.setCustomValidity(picked.length > 0 ? "" : t("pickRole")), [picked, t]);
  const toggle = (role: string) => setPicked(picked.includes(role) ? picked.filter((r) => r !== role) : [...picked, role]);

  return (
    <fieldset data-field="roles">
      <FieldLabel as="legend" required>{t("openRoles")}</FieldLabel>
      <input ref={check} aria-hidden tabIndex={-1} value={picked.length > 0 ? "picked" : ""} onChange={() => {}} className="sr-only" />
      <div className="flex flex-wrap gap-1.5">
        {choices.map((role) => {
          const on = picked.includes(role);
          return (
            <ToggleChip key={role} on={on} onClick={() => toggle(role)} disabled={locked.includes(role) || (!on && picked.length >= maxRoles)}>
              {label(root, "roles", role)}
            </ToggleChip>
          );
        })}
      </div>
      {locked.length > 0 && <p className="mt-2 text-meta text-muted">{t("rolesStay")}</p>}
      {picked.length === 0 ? (
        <p className="mt-2 text-meta text-muted">{t("pickUpTo", { max: maxRoles })}</p>
      ) : (
        <div className="mt-4 flex flex-col border-t border-border">
          {picked.map((role) => (
            <div key={role} className="flex flex-col gap-1.5 border-b border-border py-3 sm:grid sm:grid-cols-label-sm sm:items-center sm:gap-4">
              <input type="hidden" name="roles" value={role} />
              <span className="text-base font-semibold">{label(root, "roles", role)}</span>
              <Input
                name="role_notes"
                aria-label={t("noteFor", { role: label(root, "roles", role) })}
                defaultValue={initial && Object.hasOwn(initial.notes, role) ? initial.notes[role] : ""}
                maxLength={ROLE_NOTE_MAX}
                placeholder={t("notePlaceholder")}
              />
            </div>
          ))}
        </div>
      )}
      <FieldError field="roles" />
    </fieldset>
  );
}
