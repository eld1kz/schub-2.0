import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { LandingCountdown } from "./landing-countdown";
import { Avatar, Icon, MonoLabel, ScrollScene } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// The landing page's story, four scenes that scrolling plays: Find, Build, Prove (told in the dark) and Your turn,
// then the principles and the founder's note. Everything in the scenes is made up and labelled as sample data.

// `arrives`: the scroll step someone takes their seat on
const seats = [
  { role: "Lead", name: "Aruzhan Sample" },
  { role: "Frontend", name: "Minjun Example" },
  { role: "Designer", name: "Dana Placeholder", arrives: "scene-step-1 scene-from-left" },
  { role: "Backend", name: "Timur Demo", arrives: "scene-step-2 scene-from-right" },
];

// `ticks`: the step a task gets done on; the last one is still open
const tasks = [
  { title: "task1", ticks: "scene-step-1" },
  { title: "task2", ticks: "scene-step-2" },
  { title: "task3", ticks: "scene-step-3" },
  { title: "task4" },
] as const;

const panel = "rounded-lg border border-border bg-surface";

// The top of a scene: how far into the story it is, as a line that fills while it plays, and its title
function SceneHead({ title, label, width }: { title: string; label: string; width: string }) {
  return (
    <>
      <div aria-hidden className="h-px bg-border">
        <div className={`scene-fill scene-step-all h-px origin-left bg-accent ${width}`} />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="text-headline font-semibold">{title}</h2>
        <MonoLabel as="p" tone="muted">{label}</MonoLabel>
      </div>
    </>
  );
}

// A scene's sample: described in words for screen readers, drawn for everyone else, and labelled
function Sample({ about, children }: { about: string; children: ReactNode }) {
  const t = useTranslations("landing");
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="sr-only">{about}</figcaption>
      <div data-sample inert aria-hidden>{children}</div>
      <p className="font-mono text-xs text-muted">{t("sample")}</p>
    </figure>
  );
}

// A seat: a dashed outline until its person arrives. `them`: who takes it.
function Seat({ arrives, them }: { arrives?: string; them: ReactNode }) {
  return (
    <span className="relative block h-16 w-16 sm:h-20 sm:w-20">
      {arrives && (
        <span className={`scene-leave absolute inset-0 grid place-items-center rounded-full border border-dashed border-line2 text-ink2 opacity-0 ${arrives}`}>
          <Icon icon={Plus} />
        </span>
      )}
      <span className={`absolute inset-0 ${arrives ? `scene-arrive ${arrives}` : ""}`}>{them}</span>
    </span>
  );
}

export function LandingFind() {
  const t = useTranslations();
  return (
    <ScrollScene label={t("landing.find")}>
      <SceneHead title={t("landing.findTitle")} label={t("landing.findLabel")} width="w-1/4" />
      <Sample about={t("landing.findAbout")}>
        <div className={`flex flex-col gap-8 p-4 sm:p-8 ${panel}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-lg font-semibold sm:text-xl">{t("landing.sampleEvent")}</p>
            <MonoLabel tone="accent">{t("landing.daysLeft")}</MonoLabel>
          </div>
          <ul className="grid grid-cols-4 gap-2 text-center">
            {seats.map((s) => (
              <li key={s.role} className="flex min-w-0 flex-col items-center gap-3">
                <Seat arrives={s.arrives} them={<Avatar url="" name={s.name} size="2xl" className={`max-sm:h-16 max-sm:w-16 ${s.arrives ? "ring-1 ring-accent" : ""}`} />} />
                <span className="text-meta text-ink2">{label(t, "roles", s.role)}</span>
              </li>
            ))}
          </ul>
          <MonoLabel as="p" tone="accent" className="scene-appear scene-step-3 text-center">{t("landing.complete")}</MonoLabel>
        </div>
      </Sample>
    </ScrollScene>
  );
}

export function LandingBuild() {
  const t = useTranslations();
  return (
    <ScrollScene label={t("landing.build")}>
      <SceneHead title={t("landing.buildTitle")} label={t("landing.buildLabel")} width="w-1/2" />
      <Sample about={t("landing.buildAbout")}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className={`flex flex-col gap-3 p-4 sm:gap-4 sm:p-8 ${panel}`}>
            <MonoLabel as="p" tone="muted">{t("landing.deadlineIn")}</MonoLabel>
            <p className="font-mono text-2xl font-medium sm:text-3xl"><LandingCountdown /></p>
            <div className="h-0.5 bg-border">
              <div className="scene-fill scene-step-all h-0.5 origin-left bg-accent" />
            </div>
            <div className="scene-appear scene-step-2 flex flex-col gap-1.5 border-t border-border pt-3 sm:pt-4">
              <MonoLabel as="p" tone="muted">{t("landing.danaToday")}</MonoLabel>
              <p className="text-base">{t("landing.danaCheckin")}</p>
            </div>
          </div>
          <ul className={`flex flex-col px-4 py-1 sm:px-8 sm:py-4 ${panel}`}>
            {tasks.map((task) => (
              <li key={task.title} className="flex flex-1 items-center gap-3 border-b border-border py-2 text-base last:border-b-0 sm:py-3">
                <span className="relative h-5 w-5 shrink-0 rounded-full border border-line2">
                  {"ticks" in task && <span className={`scene-tick absolute inset-0 rounded-full bg-accent ${task.ticks}`} />}
                </span>
                {t(`landing.${task.title}`)}
              </li>
            ))}
          </ul>
        </div>
      </Sample>
    </ScrollScene>
  );
}

export function LandingProve() {
  const t = useTranslations();
  return (
    <ScrollScene label={t("landing.prove")}>
      <SceneHead title={t("landing.proveTitle")} label={t("landing.proveLabel")} width="w-3/4" />
      <Sample about={t("landing.proveAbout")}>
        <div className="flex flex-col gap-4 sm:gap-8">
          <p className="scene-land scene-step-1 origin-left font-mono text-3xl font-medium text-accent uppercase sm:text-display">{t("landing.place2")}</p>
          <ul className="grid grid-cols-2 border-t border-l border-border lg:grid-cols-4">
            {seats.map((s, i) => (
              <li key={s.name} className="border-r border-b border-border">
                <div className={`scene-appear flex flex-col gap-1.5 p-3 sm:p-4 ${i < 2 ? "scene-step-2" : "scene-step-3"}`}>
                  <p className="text-sm font-semibold">{s.name}</p>
                  <p className="text-sm text-ink2">{t("landing.projectPlace")}</p>
                  <p className="font-mono text-xs text-muted">{t("landing.confirmed")}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Sample>
    </ScrollScene>
  );
}

// The ending, back in the visitor's own theme: the last open seat is theirs
export function LandingYourTurn({ signIn }: { signIn: ReactNode }) {
  const t = useTranslations();
  return (
    <ScrollScene label={t("landing.yourTurn")}>
      <div className="flex flex-col items-center gap-6 text-center sm:gap-8">
        <div aria-hidden>
          <Seat arrives="scene-step-1" them={<span className="grid h-full w-full place-items-center rounded-full bg-accent text-lg font-semibold text-on-accent">{t("landing.you")}</span>} />
        </div>
        <h2 className="text-headline font-semibold text-balance">{t("landing.seatOpen")}</h2>
        <div className="flex w-full justify-center">{signIn}</div>
      </div>
    </ScrollScene>
  );
}

const principles = ["principle1", "principle2", "principle3", "principle4"] as const;

// Four principles, one a line, taking turns left and right
export function LandingPrinciples() {
  const t = useTranslations();
  return (
    <section aria-label={t("landing.principles")} className="border-t border-border px-4 py-12 sm:px-6 sm:py-20">
      <ul className="mx-auto max-w-page text-headline font-semibold text-balance">
        {principles.map((p) => (
          <li key={p} className="border-b border-border py-6 last:border-b-0 even:text-right last:text-accent">{t(`landing.${p}`)}</li>
        ))}
      </ul>
    </section>
  );
}

export function LandingFounder() {
  const t = useTranslations();
  return (
    <section aria-label={t("landing.fromFounder")} className="border-t border-border bg-surface px-4 py-12 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-page">
        <p className="max-w-statement text-xl font-medium text-pretty sm:text-2xl">
          {t("landing.founder")}
        </p>
      </div>
    </section>
  );
}
