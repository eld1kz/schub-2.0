"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";
import { useTranslations } from "next-intl";

const tabs = [
  { href: "/people", label: "discover" },
  { href: "/people/requests", label: "requests" },
  { href: "/people/connections", label: "connections" },
] as const;

// One row at every width. Each tab is its own route, so links and Back work.
export function PeopleTabs({ requests }: { requests: number }) {
  const t = useTranslations("people");
  const pathname = usePathname();
  return (
    <Tabs
      label={t("title")}
      tabs={tabs.map((tab) => ({ href: tab.href, label: t(tab.label), current: pathname === tab.href, ...(tab.href === "/people/requests" && { count: requests, alert: true }) }))}
    />
  );
}
