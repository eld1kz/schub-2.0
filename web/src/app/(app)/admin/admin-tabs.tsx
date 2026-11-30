"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";
import { useTranslations } from "next-intl";

const tabs = [
  { href: "/admin", label: "overview" },
  { href: "/admin/reports", label: "reports" },
  { href: "/admin/feedback", label: "feedback" },
  { href: "/admin/imports", label: "imports" },
  { href: "/admin/people", label: "people" },
  { href: "/admin/events", label: "events" },
  { href: "/admin/log", label: "log" },
] as const;

// The admin sections; on phones they scroll sideways in one row
export function AdminTabs() {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const current = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));
  return <Tabs label={t("title")} scroll tabs={tabs.map((tab) => ({ href: tab.href, label: t(`tabs.${tab.label}`), current: current(tab.href) }))} />;
}
