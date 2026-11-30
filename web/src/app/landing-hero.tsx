import type { ReactNode } from "react";
import { MonoLabel, TeamSlots, type Slot } from "@/components/ui";
import { useTranslations } from "next-intl";

// Korean isn't an interface language: this line shows as written in both
const KOREAN = "팀을 찾아요";

// Made-up people, as in the landing page's other samples
const slots: Slot[] = [
  { id: "lead", role: "Lead", filled: true, member: { id: "lead", name: "Aruzhan Sample", avatar_url: "" } },
  { id: "frontend", role: "Frontend", filled: true, member: { id: "frontend", name: "Minjun Example", avatar_url: "" } },
  { id: "designer", role: "Designer", filled: false },
  { id: "backend", role: "Backend", filled: false },
];

const card = "rounded-lg border border-border bg-background text-left shadow-frame";

// The top of the landing page: the headline, sign-in and a few pieces of the product floating under them
export function LandingHero({ signIn }: { signIn: ReactNode }) {
  const t = useTranslations();
  return (
    <section className="flex flex-col items-center gap-6 px-4 pt-12 pb-16 text-center sm:px-6 sm:pt-20 sm:pb-20">
      <MonoLabel as="p" tone="muted" className="rounded-md border border-line2 px-3 py-1">{t("common.beta")}</MonoLabel>
      <h1 className="text-hero font-semibold text-balance">{t("landing.heroTitle")}</h1>
      {/* They take turns in one place; with reduced motion both show, one under the other */}
      <p className="grid text-xl font-medium text-muted motion-safe:*:col-start-1 motion-safe:*:row-start-1 sm:text-2xl">
        <span className="hero-cycle" lang={t("landing.heroOtherLang")}>{t("landing.heroOther")}</span>
        <span className="hero-cycle hero-cycle-second motion-safe:opacity-0" lang="ko">{KOREAN}</span>
      </p>
      <p className="max-w-form text-lg text-balance text-ink2 sm:text-xl">{t("landing.heroLead")}</p>
      <div className="flex w-full justify-center">{signIn}</div>

      <figure className="flex w-full max-w-page flex-col items-center gap-6 pt-8 sm:pt-16">
        <div data-sample inert className="flex w-full flex-col items-center gap-4 lg:flex-row lg:items-end lg:justify-center lg:gap-6">
          <div className={`hero-float order-2 flex w-full max-w-narrow flex-col gap-2 p-4 lg:order-1 lg:mb-12 lg:max-w-note ${card}`}>
            <MonoLabel as="p" tone="muted">{t("landing.checkinLabel")}</MonoLabel>
            <p className="text-base">{t("landing.checkinText")}</p>
          </div>
          <div className={`order-1 flex w-full max-w-phone flex-col gap-4 p-4 sm:p-6 lg:order-2 ${card}`}>
            <div className="flex flex-col gap-1">
              <MonoLabel as="p" tone="muted">{t("landing.sampleEvent")} · <span className="text-accent">{t("landing.daysLeft")}</span></MonoLabel>
              <p className="text-xl font-semibold">Bus Buddy</p>
            </div>
            <TeamSlots slots={slots} />
          </div>
          <div className={`hero-float order-3 flex w-full max-w-narrow flex-col gap-2 p-4 lg:mb-20 lg:max-w-note ${card}`}>
            <MonoLabel as="p" tone="accent">{t("landing.place2")}</MonoLabel>
            <p className="text-base">{t("landing.sampleCup")}<span className="block text-muted">{t("landing.confirmed")}</span></p>
          </div>
        </div>
        <figcaption className="font-mono text-xs text-muted">{t("landing.previewNote")}</figcaption>
      </figure>
    </section>
  );
}
