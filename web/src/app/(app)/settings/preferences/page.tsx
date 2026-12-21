import { cookies } from "next/headers";
import { requireUser } from "@/lib/supabase/server";
import { Section } from "@/components/ui";
import { SignInPrompt } from "../../sign-in";
import { LanguageSwitch } from "../../../language-switch";
import { ThemePicker } from "../theme-picker";
import { TimezoneField } from "../timezone-field";
import { THEME_COOKIE, isTheme } from "@/lib/settings";
import { getTranslations } from "next-intl/server";

export const instant = false;

export default async function PreferencesPage() {
  const t = await getTranslations("settings");
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const [{ data: mine }, cookie] = await Promise.all([
    supabase.rpc("my_settings").maybeSingle<{ timezone: string; timezone_manual: boolean }>(),
    cookies(),
  ]);
  const theme = cookie.get(THEME_COOKIE)?.value;
  return (
    <>
      <Section title={t("language")}>
        <LanguageSwitch />
      </Section>
      <Section title={t("timezone")}>
        <TimezoneField zone={mine?.timezone ?? ""} manual={mine?.timezone_manual === true} zones={Intl.supportedValuesOf("timeZone")} />
      </Section>
      <Section title={t("theme")}>
        <ThemePicker current={isTheme(theme) ? theme : "system"} />
      </Section>
    </>
  );
}
