import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { knownSkills } from "@/lib/skills";
import { knownRoles } from "@/lib/roles";
import { fetchGithubSkills, gradYears, isIntent, universityOptions } from "@/lib/onboarding";
import { OnboardingFlow } from "./onboarding-flow";
import { OnboardingShell } from "./shell";

// Outside the (app) group, so there's no nav. New accounts land here from /auth/callback.
export const instant = false;

export default async function OnboardingPage() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) redirect("/opportunities");
  const [{ data: p }, { data: written }, { data: auth }] = await Promise.all([
    supabase.from("profiles").select("name, university, graduation_year, skills, wanted_roles, intent, avatar_url").eq("id", userId).maybeSingle(),
    supabase.from("profiles").select("university").neq("university", "").limit(1000),
    supabase.auth.getUser(),
  ]);
  const github = auth.user?.identities?.find((i) => i.provider === "github")?.identity_data;
  const login = typeof github?.user_name === "string" ? github.user_name : "";
  const years = gradYears();

  return (
    <OnboardingShell>
      <OnboardingFlow
        start={{
          intent: isIntent(p?.intent) ? p.intent : "",
          // A GitHub account without a display name still has its username
          name: p?.name.trim() || login,
          avatarUrl: p?.avatar_url ?? "",
          university: p?.university ?? "",
          year: years.includes(p?.graduation_year) ? String(p?.graduation_year) : "",
          role: knownRoles(p?.wanted_roles ?? [])[0] ?? "",
          skills: knownSkills(p?.skills ?? []),
        }}
        universities={universityOptions((written ?? []).map((w) => w.university))}
        years={years}
        // Not awaited: the page doesn't wait for GitHub
        github={login ? fetchGithubSkills(login) : Promise.resolve([])}
      />
    </OnboardingShell>
  );
}
