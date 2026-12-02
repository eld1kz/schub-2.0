import { requireUser } from "@/lib/supabase/server";
import { Section } from "@/components/ui";
import { SignInPrompt } from "../../sign-in";
import { TwoFactor } from "../two-factor";
import { getTranslations } from "next-intl/server";

export const instant = false;

export default async function SecurityPage() {
  const t = await getTranslations("settings");
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const { data: factors } = await supabase.auth.mfa.listFactors();
  return (
    <Section title={t("twoFactor")}>
      <TwoFactor on={(factors?.totp ?? []).some((f) => f.status === "verified")} />
    </Section>
  );
}
