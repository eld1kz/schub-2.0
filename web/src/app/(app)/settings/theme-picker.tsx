import { setTheme } from "@/app/actions";
import { SubmitButton } from "@/components/ui";
import { THEMES, type Theme } from "@/lib/settings";
import { useTranslations } from "next-intl";

// System, Light or Dark: each button posts its choice, like the language switch
export function ThemePicker({ current }: { current: Theme }) {
  const t = useTranslations("settings");
  return (
    <form action={setTheme} aria-label={t("theme")} className="flex flex-wrap gap-2">
      {THEMES.map((value) => (
        <SubmitButton key={value} name="theme" value={value} variant={value === current ? "primary" : "secondary"} aria-pressed={value === current}>
          {t(`themes.${value}`)}
        </SubmitButton>
      ))}
    </form>
  );
}
