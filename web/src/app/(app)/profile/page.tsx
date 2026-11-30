import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { SignInPrompt } from "../sign-in";
import { getTranslations } from "next-intl/server";

export const instant = false;

// Profiles are edited in place on /u/[id]
export default async function ProfilePage() {
  const t = await getTranslations("profile");
  const { userId, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToCreate")} />;
  redirect(`/u/${userId}`);
}
