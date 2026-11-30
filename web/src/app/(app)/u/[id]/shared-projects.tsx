import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { answerSharedProject, hideSharedProject } from "@/app/actions";
import { mediaUrl, webLink } from "@/lib/portfolio";
import { builtWith, type SharedProject } from "@/lib/shared-projects";
import type { Award } from "@/lib/awards";
import { Placement } from "./awards";
import { Avatar, SubmitButton } from "@/components/ui";
import { PersonLink } from "../../person-link";
import { useTranslations } from "next-intl";

const outLink = "text-accent hover:underline";

// "Built with" and the photos of everyone who confirmed, leaving out `except` (the profile it's shown on)
export function BuiltWith({ project, except }: { project: SharedProject; except?: string }) {
  const t = useTranslations("profile");
  const root = useTranslations();
  const people = builtWith(project, except);
  if (people.length === 0) return null;
  return (
    <div className="flex items-center gap-2 text-meta text-ink2 sm:text-sm">
      <span>{t("builtWith")}</span>
      <ul className="flex">
        {people.map((p) => (
          <li key={p.id} className="-mr-1.5">
            <PersonLink id={p.id} title={p.name || root("common.unnamed")} aria-label={p.name || root("common.unnamed")} className="block rounded-full border-2 border-background hover:opacity-80">
              <Avatar url={p.avatar_url} name={p.name} size="sm" />
            </PersonLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

// What a team built, as a project entry: on profiles and on the team page.
// `award`: the best award for this team, shown in place of the typed-in result. `except`: the profile it's on.
// `edit`: the owner's pencil on the team page, or "Hide from my profile" on your own profile.
export function SharedProjectBody({ project: p, award, except, edit, showTeam = true }: { project: SharedProject; award?: Award; except?: string; edit?: ReactNode; showTeam?: boolean }) {
  const t = useTranslations("profile");
  const image = mediaUrl(p.image_url);
  const live = webLink(p.url);
  const code = webLink(p.repo_url);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="min-w-0 text-lg font-semibold tracking-snug break-words">{p.title}</h3>
        <div className="flex shrink-0 items-center gap-2">
          {award ? <Placement placement={award.placement} /> : p.result && <span className="text-right text-meta font-semibold text-accent sm:text-sm">{p.result}</span>}
          {edit && <span className="-my-2">{edit}</span>}
        </div>
      </div>
      {p.pitch && <p className="max-w-prose text-sm leading-normal sm:text-base">{p.pitch}</p>}
      {showTeam && p.team && (
        <p className="text-meta text-ink2 sm:text-sm">
          {t.rich("team", { a: () => <Link href={`/teams/${p.team?.id}`} className="font-medium text-foreground hover:text-accent">{p.team?.title}</Link> })}
          {award && ` · ${award.opportunity?.title ?? award.event_name}`}
        </p>
      )}
      {image && (
        <div className="relative mt-1 aspect-photo w-60 overflow-hidden rounded-md border border-border">
          <Image src={image} alt="" fill sizes="240px" className="object-cover" />
        </div>
      )}
      <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <BuiltWith project={p} except={except} />
        {(live || code) && (
          <p className="flex gap-4 text-sm font-medium">
            {live && <a href={live} target="_blank" rel="noreferrer" className={outLink}>{t("live")}</a>}
            {code && <a href={code} target="_blank" rel="noreferrer" className={outLink}>{t("code")}</a>}
          </p>
        )}
      </div>
    </div>
  );
}

// On your own profile: hide a confirmed shared project from it (you stay in "Built with")
export function HideButton({ projectId }: { projectId: string }) {
  const t = useTranslations("profile");
  return (
    <form action={hideSharedProject.bind(null, projectId, true)}>
      <SubmitButton variant="bare" className="h-9 text-meta text-ink2 hover:text-foreground">{t("hide")}</SubmitButton>
    </form>
  );
}

// On your own profile: put a hidden shared project back
export function ShowAgainButton({ projectId }: { projectId: string }) {
  const t = useTranslations("profile");
  return (
    <form action={hideSharedProject.bind(null, projectId, false)}>
      <SubmitButton variant="bare" className="text-meta font-medium text-accent hover:underline">{t("show")}</SubmitButton>
    </form>
  );
}

// At the top of your own profile: projects your teams recorded that wait for your answer
export function PendingSharedProjects({ projects }: { projects: SharedProject[] }) {
  const t = useTranslations("profile");
  const root = useTranslations();
  return (
    <section aria-label={t("toConfirm")} className="mb-8 flex flex-col border-b border-line2 sm:mb-12">
      {projects.map((p) => (
        <div key={p.id} className="flex flex-col gap-3 border-t border-border py-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p className="text-base leading-normal">
            {t.rich("recorded", { title: p.title, team: () => <Link href={`/teams/${p.team_id}`} className="font-semibold hover:text-accent">{p.team?.title ?? ""}</Link>, b: (c) => <span className="font-semibold">{c}</span> })}
          </p>
          <div className="flex shrink-0 gap-2">
            <form action={answerSharedProject.bind(null, p.id, "confirmed")}><SubmitButton size="sm">{t("confirm")}</SubmitButton></form>
            <form action={answerSharedProject.bind(null, p.id, "declined")}><SubmitButton variant="secondary" size="sm">{root("common.decline")}</SubmitButton></form>
          </div>
        </div>
      ))}
    </section>
  );
}
