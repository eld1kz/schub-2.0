import { Tabs } from "@/components/ui";
import { useTranslations } from "next-intl";

// The team page's tabs, only for who may open the room; everyone else sees the page without them
export function TeamTabs({ teamId, current }: { teamId: string; current: "team" | "room" }) {
  const t = useTranslations("teams");
  return (
    <Tabs
      label={t("pages")}
      tabs={[
        { href: `/teams/${teamId}`, label: t("tabTeam"), current: current === "team" },
        { href: `/teams/${teamId}/room`, label: t("tabRoom"), current: current === "room" },
      ]}
    />
  );
}
