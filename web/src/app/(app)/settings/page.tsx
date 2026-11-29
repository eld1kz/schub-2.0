import { requireUser } from "@/lib/supabase/server";
import { setSharePhoto, signOut } from "@/app/actions";
import { SignInPrompt } from "../sign-in";
import { KeyValue } from "../u/[id]/profile-parts";
import { DeleteAccount } from "./delete-account";
import { PageHeader, Section, SubmitButton } from "@/components/ui";
import { TwoFactor } from "./two-factor";
import { SavedSwitch } from "../saved-switch";

export const instant = false;

const providers = [
  ["google", "Google"],
  ["github", "GitHub"],
] as const;

// Your account: how you sign in, two-factor authentication, signing out, and deleting it
export default async function SettingsPage() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text="Sign in to see your account settings." />;
  const [{ data: auth }, { data: blocked }, { data: factors }, { data: me }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("my_account_deletion_blocker"),
    supabase.auth.mfa.listFactors(),
    supabase.from("profiles").select("share_photo").eq("id", userId).maybeSingle(),
  ]);
  const linked = new Set((auth.user?.identities ?? []).map((i) => i.provider));

  return (
    <div className="max-w-column">
      <PageHeader title="Settings" className="pb-8" />

      <Section title="Account">
        <div className="flex flex-col gap-3">
          <KeyValue label="Email">{auth.user?.email || "None"}</KeyValue>
          {providers.map(([id, name]) => (
            <KeyValue key={id} label={name}>
              {linked.has(id) ? <span className="font-medium">Linked</span> : <span className="text-muted">Not linked</span>}
            </KeyValue>
          ))}
          <form action={signOut} className="pt-2">
            <SubmitButton variant="secondary">Sign out</SubmitButton>
          </form>
        </div>
      </Section>

      <Section title="Share images">
        <div className="flex max-w-measure flex-col gap-2">
          <SavedSwitch name="share_photo" label="Allow my photo in share images" on={me?.share_photo === true} save={setSharePhoto} />
          <p className="text-meta text-ink2">Share images of your teams show your initials. With this on, a team&apos;s owner can show your photo instead.</p>
        </div>
      </Section>

      <Section title="Two-factor authentication">
        <TwoFactor on={(factors?.totp ?? []).some((f) => f.status === "verified")} />
      </Section>

      <Section title="Danger zone">
        <div className="flex flex-col gap-2">
          <p className="text-base text-ink2">Delete your account and everything on it. Teams you own go to a teammate.</p>
          <DeleteAccount blocked={(blocked as string | null) ?? ""} />
        </div>
      </Section>
    </div>
  );
}
