import { requireUser } from "@/lib/supabase/server";
import { Section } from "@/components/ui";
import { SignInPrompt } from "../sign-in";
import { KeyValue } from "../u/[id]/profile-parts";
import { DeleteAccount } from "./delete-account";
import { UsernameForm } from "./username-form";
import { dbError } from "@/lib/db-errors";
import { getTranslations } from "next-intl/server";

const providers = [
  ["google", "Google"],
  ["github", "GitHub"],
] as const;

// Settings → Account (also what /settings shows from sm up): how you sign in, your handle, and deleting the account
export async function AccountSettings() {
  const t = await getTranslations("settings");
  const root = await getTranslations();
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const [{ data: auth }, { data: blocked }, { data: mine }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("my_account_deletion_blocker"),
    supabase.rpc("my_settings").maybeSingle<{ username: string | null }>(),
  ]);
  const linked = new Set((auth.user?.identities ?? []).map((i) => i.provider));

  return (
    <>
      <Section title={t("signIn")}>
        <div className="flex flex-col gap-3">
          <KeyValue label={root("common.email")}>{auth.user?.email || t("none")}</KeyValue>
          {providers.map(([id, name]) => (
            <KeyValue key={id} label={name}>
              {linked.has(id) ? <span className="font-medium">{t("linked")}</span> : <span className="text-muted">{t("notLinked")}</span>}
            </KeyValue>
          ))}
        </div>
      </Section>

      <Section title={t("username")}>
        <UsernameForm username={mine?.username ?? ""} />
      </Section>

      <Section title={t("danger")}>
        <div className="flex flex-col gap-2">
          <p className="text-base text-ink2">{t("deleteHint")}</p>
          <DeleteAccount blocked={blocked ? dbError(blocked as string, root) : ""} />
        </div>
      </Section>
    </>
  );
}
