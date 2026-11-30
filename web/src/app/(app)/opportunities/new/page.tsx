import { requireUser } from "@/lib/supabase/server";
import { SignInPrompt } from "../../sign-in";
import { countryChoices } from "./country-choices";
import { OpportunityForm } from "./opportunity-form";
import { getTranslations } from "next-intl/server";

export const instant = false;

export default async function NewOpportunityPage() {
  const t = await getTranslations("opportunities");
  const { supabase, isGuest } = await requireUser();
  if (isGuest) return <SignInPrompt text={t("signInToAdd")} />;
  return <OpportunityForm countries={await countryChoices(supabase)} />;
}
