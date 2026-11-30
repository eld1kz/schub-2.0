import { FOCUS_AREAS } from "@/lib/ideas";
import { CheckChip, FieldLabel } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// What a team without an idea is interested in, picked from the fixed list
export function FocusFields({ picked = [] }: { picked?: string[] }) {
  const t = useTranslations();
  return (
    <fieldset>
      <FieldLabel as="legend" optional={t("teams.languagesOptional")}>{t("teams.focusAreas")}</FieldLabel>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FOCUS_AREAS.map((a) => (
          <CheckChip key={a} name="focus_areas" value={a} defaultChecked={picked.includes(a)}>{label(t, "focusAreas", a)}</CheckChip>
        ))}
      </div>
    </fieldset>
  );
}
