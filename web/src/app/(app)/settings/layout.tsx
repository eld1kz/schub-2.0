import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MonoLabel, PageHeader, SideNav } from "@/components/ui";
import { BackLink } from "./back-link";

const sections = ["account", "preferences", "notifications", "privacy", "security"] as const;

// Settings: how your account works. Everything other people see is on your profile instead. Each section is its
// own route; on phones /settings is the list and a section shows a back link to it.
export default async function SettingsLayout({ children }: LayoutProps<"/settings">) {
  const t = await getTranslations("settings");
  return (
    <div className="flex flex-col gap-8">
      <PageHeader big title={t("title")} eyebrow={<MonoLabel as="p" tone="muted">{t("eyebrow")}</MonoLabel>} description={t("description")} />
      <div className="flex flex-col gap-6 sm:grid sm:grid-cols-label sm:items-start sm:gap-8">
        <SideNav label={t("title")} listAt="/settings" items={sections.map((s) => ({ href: `/settings/${s}`, label: t(`sections.${s}`) }))} />
        <div className="min-w-0 max-w-column">
          <BackLink><Link prefetch={false} href="/settings">{t("back")}</Link></BackLink>
          {children}
        </div>
      </div>
    </div>
  );
}
