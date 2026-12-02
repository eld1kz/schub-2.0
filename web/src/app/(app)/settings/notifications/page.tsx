import { requireUser } from "@/lib/supabase/server";
import { setNotificationGroup } from "@/app/actions";
import { Section } from "@/components/ui";
import { SignInPrompt } from "../../sign-in";
import { SavedSwitch } from "../../saved-switch";
import { NOTIFICATION_GROUPS } from "@/lib/settings";
import { getTranslations } from "next-intl/server";

export const instant = false;

// Each kind of notification on or off (supabase/settings.sql: notify() skips what you turned off)
export default async function NotificationsPage() {
  const t = await getTranslations("settings");
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToSee")} />;
  const { data } = await supabase.rpc("my_settings").maybeSingle<{ notification_mutes: string[] }>();
  const off = new Set(data?.notification_mutes ?? []);
  return (
    <Section title={t("sections.notifications")}>
      <div className="flex max-w-measure flex-col gap-4">
        <p className="text-meta text-ink2">{t("notificationsHint")}</p>
        {NOTIFICATION_GROUPS.map((group) => (
          <SavedSwitch key={group} name={group} label={t(`notificationGroups.${group}`)} on={!off.has(group)} save={setNotificationGroup.bind(null, group)} />
        ))}
      </div>
    </Section>
  );
}
