"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { completeOnboarding, trackOnboarding } from "@/app/actions";
import { Button, ErrorText, MonoLabel } from "@/components/ui";
import { STARTER_SKILLS, type Intent } from "@/lib/onboarding";
import { IntentStep } from "./intent-step";
import { ProfileCard } from "./profile-card";
import { SkillsStep } from "./skills-step";
import { WhoStep } from "./who-step";

const PHOTO_MAX = 4 * 1024 * 1024;

type Props = {
  start: { intent: Intent | ""; name: string; avatarUrl: string; university: string; year: string; role: string; skills: string[] };
  universities: string[];
  years: number[];
  // Skills from their GitHub repos, once GitHub answers; empty for everyone else
  github: Promise<string[]>;
};

// One form across three screens: the other steps are only hidden, so Finish submits everything at once
export function OnboardingFlow({ start, universities, years, github }: Props) {
  const t = useTranslations("onboarding");
  const errors = useTranslations("errors");
  const [step, setStep] = useState(1);
  const [intent, setIntent] = useState(start.intent);
  const [name, setName] = useState(start.name);
  const [preview, setPreview] = useState("");
  const [university, setUniversity] = useState(start.university);
  const [year, setYear] = useState(start.year);
  const [role, setRole] = useState(start.role);
  const [skills, setSkills] = useState(start.skills);
  const [picking, setPicking] = useState(start.role !== "" || start.skills.length > 0);
  // Suggestions rising into the picker
  const [appear, setAppear] = useState<string[]>();
  const [fromGithub, setFromGithub] = useState<string[]>([]);
  const [problems, setProblems] = useState<{ name?: string; university?: string; photo?: string; skills?: string; save?: string }>({});
  const [saving, startSave] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  // Picked for you (by a role or GitHub), so another role replaces them and keeps what you picked yourself
  const suggested = useRef<string[]>([]);
  const roleNow = useRef(start.role);

  function suggest(list: string[], keep: string[]) {
    const added = list.filter((s) => !keep.includes(s));
    suggested.current = added;
    setSkills([...added, ...keep]);
    setAppear(added);
  }

  useEffect(() => {
    let gone = false;
    github.then((found) => {
      if (gone || found.length === 0) return;
      setFromGithub(found);
      // A role picked before GitHub answered gets them added now
      if (roleNow.current) {
        setSkills((have) => {
          const added = found.filter((s) => !have.includes(s));
          suggested.current = [...suggested.current, ...added];
          setAppear(added);
          return [...have, ...added];
        });
      }
    });
    return () => {
      gone = true;
    };
  }, [github]);

  // Each step counts as reached once (the database ignores repeats), and takes the keyboard, so Enter works at once
  useEffect(() => {
    trackOnboarding(step, false);
    const field = step === 2 ? [...(form.current?.querySelectorAll<HTMLInputElement>("#name, #university") ?? [])].find((i) => !i.value) : undefined;
    (field ?? form.current)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  function pickRole(next: string) {
    roleNow.current = next;
    setRole(next);
    setPicking(true);
    const mine = skills.filter((s) => !suggested.current.includes(s));
    suggest([...new Set([...(STARTER_SKILLS[next] ?? []), ...fromGithub])], mine);
    setProblems({});
  }

  function skipRole() {
    setPicking(true);
    suggest(fromGithub, skills);
  }

  function advance() {
    trackOnboarding(step, true);
    setProblems({});
    setStep(step + 1);
  }

  function next() {
    if (step === 1) return advance();
    if (step === 2) {
      const missing = {
        ...(name.trim() ? {} : { name: t("noName") }),
        ...(university.trim() ? {} : { university: t("noUniversity") }),
      };
      return Object.keys(missing).length > 0 ? setProblems(missing) : advance();
    }
    if (skills.length === 0) {
      setPicking(true);
      return setProblems({ skills: t("noSkill") });
    }
    const data = new FormData(form.current ?? undefined);
    const photo = data.get("photo");
    if (photo instanceof File && photo.size > PHOTO_MAX) {
      setStep(2);
      return setProblems({ photo: errors("imageType") });
    }
    startSave(async () => {
      // Success goes on to "You're in"
      const result = await completeOnboarding(data);
      if (result?.error) setProblems({ save: result.error });
    });
  }

  // Enter continues. On a button it presses that button, unless it's already picked.
  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented || saving) return;
    const on = e.target as HTMLElement;
    if (on.closest("button:not([aria-pressed=true]), a, input[type=file]")) return;
    e.preventDefault();
    next();
  }

  return (
    <form
      ref={form}
      tabIndex={-1}
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        next();
      }}
      onKeyDown={onKeyDown}
      className="grid items-start gap-6 outline-none lg:grid-cols-sidebar lg:gap-16"
    >
      {/* First on phones, on the side from lg up */}
      <aside className="lg:sticky lg:top-6 lg:order-last">
        <ProfileCard profile={{ name, photo: preview || start.avatarUrl, university, year, role, intent, skills }} />
      </aside>

      <div className="flex min-w-0 flex-col gap-8">
        <div key={step} className="flex animate-enter flex-col gap-3">
          <MonoLabel as="p" tone="muted">{t("step", { step, total: 3 })}</MonoLabel>
          <h1 className="text-title font-semibold text-balance">{t(step === 1 ? "intentTitle" : step === 2 ? "whoTitle" : "doTitle")}</h1>
        </div>

        <div className={step === 1 ? "animate-enter enter-delay-1" : "hidden"}>
          <input type="hidden" name="intent" value={intent} />
          <IntentStep
            value={intent}
            onPick={(picked) => {
              setIntent(picked);
              advance();
            }}
          />
        </div>
        <div className={step === 2 ? "animate-enter enter-delay-1" : "hidden"}>
          <WhoStep name={name} onName={setName} avatarUrl={start.avatarUrl} onPhoto={setPreview} university={university} onUniversity={setUniversity} universities={universities} year={year} onYear={setYear} years={years} problems={problems} />
        </div>
        <div className={step === 3 ? "animate-enter enter-delay-1" : "hidden"}>
          <SkillsStep role={role} onRole={pickRole} onSkipRole={skipRole} picking={picking} skills={skills} onSkills={setSkills} appear={appear} fromGithub={fromGithub.length > 0} onEnterEmpty={next} problem={problems.skills} />
        </div>

        {problems.save && <ErrorText size="sm">{problems.save}</ErrorText>}

        {/* Phones: pinned to the bottom with a full-width main button */}
        <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-4 border-t border-border bg-background px-4 py-4 pb-safe-4 sm:static sm:max-w-form sm:px-0 sm:pb-0">
          {step > 1 && <Button type="button" variant="bare" onClick={() => setStep(step - 1)} className="text-base text-ink2 hover:text-foreground">{t("back")}</Button>}
          {step === 1 && (
            <Button
              type="button"
              variant="bare"
              onClick={() => {
                setIntent("");
                advance();
              }}
              className="text-base text-ink2 hover:text-foreground"
            >
              {t("skip")}
            </Button>
          )}
          {(step > 1 || intent) && (
            <Button type="button" size="touch" onClick={next} pending={saving} className="ml-auto flex-1 sm:flex-none">{t(step === 3 ? "finish" : "next")}</Button>
          )}
        </div>
      </div>
    </form>
  );
}
