"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";
import { useTranslations } from "next-intl";

const tabs = [
  { href: "/teams", label: "find" },
  { href: "/teams/mine", label: "yours" },
] as const;

// One row at every width. Each tab is its own route, so links and Back work.
export function TeamsTabs({ toReview }: { toReview: number }) {
  const t = useTranslations("teams");
  const pathname = usePathname();
  return (
    <Tabs
      label={t("title")}
      tabs={tabs.map((tab) => ({ href: tab.href, label: t(tab.label), current: pathname === tab.href, ...(tab.href === "/teams/mine" && { count: toReview, alert: true }) }))}
    />
  );
}
