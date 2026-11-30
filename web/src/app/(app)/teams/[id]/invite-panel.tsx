import { UserSearch } from "lucide-react";
import { withdrawInvite } from "@/app/actions";
import { knownRoles } from "@/lib/roles";
import { ROLE_SKILLS, type Candidate } from "@/lib/invites";
import { InviteButton } from "./invite-button";
import { Avatar, MonoLabel, SubmitButton, ButtonLink, EmptyState } from "@/components/ui";
import { PersonLink } from "../../person-link";
import { useTranslations } from "next-intl";
import { label, type T } from "@/i18n/t";

export type PendingInvite = { id: string; user_id: string; role: string; person: { name: string; avatar_url: string; open_to_collaborate: boolean } | null };

// Why someone is suggested for a role, in a few words
function why(role: string, c: Candidate, t: T) {
  // Only open people and your connections are suggested
  if (!c.open_to_collaborate) return t("teams.whyConnection");
  const listed = knownRoles([role])[0];
  if (listed && c.wanted_roles.includes(listed)) return t("teams.whyWants", { role: label(t, "roles", listed) });
  const skills = c.skills.filter((s) => listed && ROLE_SKILLS[listed].includes(s));
  return skills.length > 0 ? t("teams.whyHas", { skills: skills.slice(0, 2).map((s) => label(t, "skills", s)).join(", ") }) : c.headline;
}

// Under one of your team's open roles: who you've invited (with Withdraw), then up to 5 people who fill the role.
// `showRole`: the invites are for several roles (the ones filled meanwhile), so each says which.
export function InvitePanel({ teamId, role, invites, suggestions, showRole = false }: { teamId: string; role: string; invites: PendingInvite[]; suggestions: Candidate[]; showRole?: boolean }) {
  const t = useTranslations();
  if (invites.length === 0 && suggestions.length === 0) {
    return (
      <div className="pb-4 sm:pl-4">
        <EmptyState icon={UserSearch} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("teams.browsePeople")}</ButtonLink>}>
          {t("teams.noSuggestions")}
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 pb-4 sm:pl-4">
      {invites.length > 0 && (
        <ul className="flex flex-col gap-2">
          {invites.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3">
              <PersonLink id={i.user_id} className="flex min-w-0 items-center gap-2 hover:text-accent">
                <Avatar url={i.person?.avatar_url ?? ""} name={i.person?.name ?? ""} size="sm" ring={i.person?.open_to_collaborate ? "open" : null} />
                <span className="truncate text-sm font-medium">{i.person?.name || t("common.unnamed")}</span>
                <span className="shrink-0 text-meta text-accent">{showRole ? t("teams.invitedAsRole", { role: label(t, "roles", i.role) }) : t("teams.invited")}</span>
              </PersonLink>
              <form action={withdrawInvite.bind(null, teamId, i.id)}>
                <SubmitButton variant="bare" aria-label={t("teams.withdrawInvite", { name: i.person?.name || t("common.unnamed") })} className="h-9 text-meta text-ink2 hover:text-foreground">{t("teams.withdraw")}</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <MonoLabel as="p" tone="muted">{t("teams.fillRole")}</MonoLabel>
          <ul className="flex flex-col gap-2">
            {suggestions.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3">
                <PersonLink id={c.id} className="flex min-w-0 items-center gap-2 hover:opacity-80">
                  <Avatar url={c.avatar_url} name={c.name} size="md" ring={c.open_to_collaborate ? "open" : null} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    {why(role, c, t) && <span className="block truncate text-meta text-ink2">{why(role, c, t)}</span>}
                  </span>
                </PersonLink>
                <InviteButton teamId={teamId} personId={c.id} personName={c.name} role={role} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
