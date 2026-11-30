import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { teamsWaiting } from "@/lib/teams";
import { TeamsTabs } from "./teams-tabs";
import { ButtonLink, MonoLabel, PageHeader } from "@/components/ui";
import { useTranslations } from "next-intl";

// Applicants and invitations waiting on you, for the Your teams tab
async function TabsWithCount() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <TeamsTabs toReview={0} />;
  return <TeamsTabs toReview={await teamsWaiting(supabase, userId)} />;
}

export default function TeamsLayout({ children }: LayoutProps<"/teams">) {
  const t = useTranslations("teams");
  return (
    <div>
      <PageHeader
        big
        title={t("title")}
        eyebrow={<MonoLabel as="p" tone="muted">{t("eyebrow")}</MonoLabel>}
        className="pb-6 sm:pb-12"
        action={
          <>
            <ButtonLink href="/teams/new" showFrom="sm">{t("post")}</ButtonLink>
            <Link href="/teams/new" className="pb-1.5 text-base font-semibold text-accent sm:hidden">{t("postShort")}</Link>
          </>
        }
      />
      <Suspense fallback={<TeamsTabs toReview={0} />}>
        <TabsWithCount />
      </Suspense>
      <div className="animate-enter enter-delay-1 pt-6 sm:pt-8">{children}</div>
    </div>
  );
}
