import { Chip, ChipList, MonoLabel } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// A team still choosing its idea, where its pitch would be: the label, then its focus areas
export function IdeaOpen({ areas }: { areas: string[] }) {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <MonoLabel tone="accent">{t("teams.ideaOpen")}</MonoLabel>
      {areas.length > 0 && (
        <ChipList>
          {areas.map((a) => <Chip key={a}>{label(t, "focusAreas", a)}</Chip>)}
        </ChipList>
      )}
    </div>
  );
}
