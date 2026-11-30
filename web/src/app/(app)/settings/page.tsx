import { requireUser } from "@/lib/supabase/server";
import { setSharePhoto, signOut } from "@/app/actions";
import { SignInPrompt } from "../sign-in";
import { KeyValue } from "../u/[id]/profile-parts";
import { DeleteAccount } from "./delete-account";
import { PageHeader, Section, SubmitButton } from "@/components/ui";
import { TwoFactor } from "./two-factor";
import { SavedSwitch } from "../saved-switch";
import { LanguageSwitch } from "../../language-switch";
import { dbError } from "@/lib/db-errors";
import { getTranslations } from "next-intl/server";

export const instant = false;

const providers = [
  ["google", "Google"],
  ["github", "GitHub"],
] as const;

// Your account: how you sign in, two-factor authentication, signing out, and deleting it
export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const root = await getTranslations();
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const [{ data: auth }, { data: blocked }, { data: factors }, { data: me }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("my_account_deletion_blocker"),
    supabase.auth.mfa.listFactors(),
    supabase.from("profiles").select("share_photo").eq("id", userId).maybeSingle(),
  ]);
  const linked = new Set((auth.user?.identities ?? []).map((i) => i.provider));

  return (
    <div className="max-w-column">
      <PageHeader title={t("title")} className="pb-8" />

      <Section title={t("account")}>
        <div className="flex flex-col gap-3">
          <KeyValue label={root("common.email")}>{auth.user?.email || t("none")}</KeyValue>
          {providers.map(([id, name]) => (
            <KeyValue key={id} label={name}>
              {linked.has(id) ? <span className="font-medium">{t("linked")}</span> : <span className="text-muted">{t("notLinked")}</span>}
            </KeyValue>
          ))}
          <form action={signOut} className="pt-2">
            <SubmitButton variant="secondary">{root("nav.signOut")}</SubmitButton>
          </form>
        </div>
      </Section>

      <Section title={t("language")}>
        <LanguageSwitch />
      </Section>

      <Section title={t("shareImages")}>
        <div className="flex max-w-measure flex-col gap-2">
          <SavedSwitch name="share_photo" label={t("allowPhoto")} on={me?.share_photo === true} save={setSharePhoto} />
          <p className="text-meta text-ink2">{t("shareHint")}</p>
        </div>
      </Section>

      <Section title={t("twoFactor")}>
        <TwoFactor on={(factors?.totp ?? []).some((f) => f.status === "verified")} />
      </Section>

      <Section title={t("danger")}>
        <div className="flex flex-col gap-2">
          <p className="text-base text-ink2">{t("deleteHint")}</p>
          <DeleteAccount blocked={blocked ? dbError(blocked as string, root) : ""} />
        </div>
      </Section>
    </div>
  );
}
