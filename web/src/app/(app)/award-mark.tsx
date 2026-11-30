import { Icon } from "@/components/ui";
import { Medal } from "lucide-react";
import { useTranslations } from "next-intl";

// A small medal after a name in People and Teams rows: the person has at least one award
export function AwardMark() {
  const t = useTranslations("people");
  return (
    <span title={t("hasAward")} className="inline-flex shrink-0 align-icon text-accent">
      <Icon icon={Medal} />
      <span className="sr-only">{t("hasAward")}</span>
    </span>
  );
}
