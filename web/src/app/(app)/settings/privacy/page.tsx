import { requireUser } from "@/lib/supabase/server";
import { setDiscoverable, setSharePhoto, setTagPolicy } from "@/app/actions";
import { Section } from "@/components/ui";
import { SignInPrompt } from "../../sign-in";
import { SavedSwitch } from "../../saved-switch";
import { getTranslations } from "next-intl/server";

export const instant = false;

// Who can find you, use your photo, or tag you
export default async function PrivacyPage() {
  const t = await getTranslations("settings");
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const [{ data: me }, { data: mine }] = await Promise.all([
    supabase.from("profiles").select("share_photo, discoverable").eq("id", userId).maybeSingle(),
    supabase.rpc("my_settings").maybeSingle<{ tag_policy: string }>(),
  ]);
  return (
    <>
      <Section title={t("shareImages")}>
        <div className="flex max-w-measure flex-col gap-2">
          <SavedSwitch name="share_photo" label={t("allowPhoto")} on={me?.share_photo === true} save={setSharePhoto} />
          <p className="text-meta text-ink2">{t("shareHint")}</p>
        </div>
      </Section>
      <Section title={t("discover")}>
        <div className="flex max-w-measure flex-col gap-2">
          <SavedSwitch name="discoverable" label={t("showInDiscover")} on={me?.discoverable !== false} save={setDiscoverable} />
          <p className="text-meta text-ink2">{t("discoverHint")}</p>
        </div>
      </Section>
      <Section title={t("tagging")}>
        <div className="flex max-w-measure flex-col gap-2">
          <SavedSwitch name="tag_policy" label={t("allowTags")} on={mine?.tag_policy !== "nobody"} save={setTagPolicy} />
          <p className="text-meta text-ink2">{t("tagHint")}</p>
        </div>
      </Section>
    </>
  );
}
