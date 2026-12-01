import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Logo, MonoLabel } from "@/components/ui";

// Outside the (app) group, so there's no nav: just the logo, and room for the pinned buttons on phones
export function OnboardingShell({ children }: { children: ReactNode }) {
  const t = useTranslations("common");
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-15 max-w-wide items-center gap-2 px-4 sm:px-12">
          <Logo />
          <MonoLabel tone="muted">{t("beta")}</MonoLabel>
        </div>
      </header>
      <main className="mx-auto w-full max-w-page px-4 pt-6 pb-bar sm:px-12 sm:pt-12 sm:pb-16">{children}</main>
    </>
  );
}
