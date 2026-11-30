"use client";

import { useRef, useState } from "react";
import { completeOnboarding } from "@/app/actions";
import { GOALS } from "@/lib/goals";
import { LANGUAGES } from "@/lib/languages";
import { SkillPicker } from "@/app/(app)/profile/skill-picker";
import { CheckChip, Combobox, ErrorText, FieldLabel, Input, buttonClass, SubmitButton } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

const years = [2025, 2026, 2027, 2028, 2029, 2030];
const yearOptions = years.map((y) => ({ value: String(y), label: String(y) }));
// The first step asks for a name too when the account doesn't have one
const steps = ["study", "build", "looking"] as const;

type Props = { needsName: boolean; university: string; graduationYear: number; skills: string[]; goals: string[]; languages: string[]; error?: string };

function FieldMessage({ text }: { text: string }) {
  return text ? <ErrorText under>{text}</ErrorText> : null;
}

// One form across three screens: earlier steps are only hidden, so Finish submits everything at once
export function OnboardingFlow({ needsName, university, graduationYear, skills, goals, languages, error }: Props) {
  const t = useTranslations("onboarding");
  const root = useTranslations();
  const [step, setStep] = useState(0);
  // A step's own check, shown under the field it's about
  const [problem, setProblem] = useState("");
  const [year, setYear] = useState(years.includes(graduationYear) ? String(graduationYear) : "");
  const form = useRef<HTMLFormElement>(null);
  const last = step === steps.length - 1;
  const current = step === 0 && needsName ? ("about" as const) : steps[step];
  const noName = t("noName");

  const next = () => {
    const data = new FormData(form.current ?? undefined);
    if (step === 0 && needsName && !String(data.get("name") ?? "").trim()) return setProblem(noName);
    if (step === 0 && !String(data.get("university") ?? "").trim()) return setProblem(t("noUniversity"));
    if (step === 1 && data.getAll("skills").length === 0) return setProblem(t("noSkill"));
    setProblem("");
    setStep(step + 1);
  };
  const back = () => {
    setProblem("");
    setStep(step - 1);
  };

  return (
    <form
      ref={form}
      action={completeOnboarding}
      // Enter moves to the next step instead of submitting early; the skill search handles its own Enter
      onKeyDown={(e) => {
        if (e.key !== "Enter" || last || e.defaultPrevented || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        next();
      }}
      // Any click or typing clears the last step's message. Capture runs before Next's own check, so that can set it again.
      onClickCapture={() => setProblem("")}
      onInput={() => setProblem("")}
      className="flex flex-col"
    >
      <div className="flex flex-col gap-3 pb-8">
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((s, i) => <span key={s} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-accent" : "bg-line2"}`} />)}
        </div>
        <p className="font-mono text-xs font-medium tracking-wide text-muted">{t("step", { step: step + 1, total: steps.length })}</p>
        <h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl sm:tracking-tighter">{t(`${current}Title`)}</h1>
        <p className="text-base text-ink2">{t(`${current}Note`)}</p>
      </div>

      <div className={step === 0 ? "space-y-4" : "hidden"}>
        {needsName && (
          <div>
            <FieldLabel htmlFor="name" required>{t("name")}</FieldLabel>
            <Input id="name" name="name" maxLength={80} autoFocus autoComplete="name" placeholder={t("namePlaceholder")} />
            {step === 0 && problem === noName && <FieldMessage text={problem} />}
          </div>
        )}
        <div>
          <FieldLabel htmlFor="university" required>{t("university")}</FieldLabel>
          <Input id="university" name="university" defaultValue={university} maxLength={120} autoFocus={!needsName} placeholder={t("universityPlaceholder")} />
          {step === 0 && problem !== noName && <FieldMessage text={problem} />}
        </div>
        <div>
          <FieldLabel htmlFor="graduation_year" optional>{t("gradYear")}</FieldLabel>
          <Combobox id="graduation_year" label={t("gradYear")} labelled name="graduation_year" placeholder={t("selectYear")} value={year} onChange={setYear} options={yearOptions} required={false} />
        </div>
        <fieldset>
          <FieldLabel as="legend" optional>{t("languages")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {LANGUAGES.map((l) => (
              <CheckChip key={l} name="languages" value={l} defaultChecked={languages.includes(l)}>{label(root, "languages", l)}</CheckChip>
            ))}
          </div>
        </fieldset>
      </div>

      <div className={step === 1 ? "[&_input[type=search]]:h-11 sm:[&_input[type=search]]:h-10" : "hidden"}>
        <FieldLabel htmlFor="skills" required>{t("skills")}</FieldLabel>
        <SkillPicker id="skills" defaultValue={skills} />
        {step === 1 && <FieldMessage text={problem} />}
      </div>

      <fieldset className={step === 2 ? "flex flex-col gap-2" : "hidden"}>
        <legend className="sr-only">{t("looking")}</legend>
        {GOALS.map((g) => (
          <label
            key={g}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line2 px-4 py-3 text-base transition-colors hover:border-muted has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
          >
            <input type="checkbox" name="goals" value={g} defaultChecked={goals.includes(g)} className="h-4.5 w-4.5 shrink-0 accent-accent" />
            {label(root, "goals", g)}
          </label>
        ))}
      </fieldset>

      {error && <ErrorText size="sm" className="pt-4">{error}</ErrorText>}

      {/* Phones: pinned to the bottom with a full-width main button */}
      <div className="fixed inset-x-0 bottom-0 flex items-center gap-4 border-t border-border bg-background px-4 py-4 pb-safe-4 sm:static sm:mt-8 sm:px-0 sm:pb-0 sm:pt-4">
        {step > 0 && <button type="button" onClick={back} className="text-base text-ink2 hover:text-foreground">{t("back")}</button>}
        {last ? (
          <SubmitButton size="touch" className="ml-auto flex-1 sm:flex-none">{t("finish")}</SubmitButton>
        ) : (
          <button type="button" onClick={next} className={`${buttonClass({ size: "touch" })} ml-auto flex-1 sm:flex-none`}>{t("next")}</button>
        )}
      </div>
    </form>
  );
}
