import { Check } from "lucide-react";
import { Medal } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { answerAwardTag } from "@/app/actions";
import { confirmedTeammates, formedOnSchub, type Award, type AwardPerson } from "@/lib/awards";
import { label } from "@/i18n/t";
import { formatMonth, webLink } from "@/lib/portfolio";
import type { AwardOptions } from "./award-fields";
import { RemoveMeButton } from "./remove-me-button";
import { AwardEdit } from "./section-edits";
import type { Attachment } from "@/lib/attachments";
import { Attachments } from "../../attachments";
import { Avatar, EmptyState, MonoLabel, Section, SubmitButton, Icon } from "@/components/ui";
import { PersonLink } from "../../person-link";
import { useLocale, useTranslations } from "next-intl";

const outLink = "font-medium text-accent hover:underline";

// "1ST PLACE", in mono caps and the accent color
export function Placement({ placement, className = "" }: { placement: string; className?: string }) {
  const t = useTranslations();
  return <MonoLabel tone="accent" className={className}>{label(t, "placements", placement)}</MonoLabel>;
}

// The event's name, linked when it's a Schub opportunity
export function EventName({ award: a }: { award: Award }) {
  return a.opportunity ? <Link href={`/opportunities/${a.opportunity.id}`} className="hover:text-accent">{a.opportunity.title}</Link> : <>{a.event_name}</>;
}

// "Confirmed by teammates · Team formed on Schub", or nothing
export function TrustLabels({ award: a, className = "" }: { award: Award; className?: string }) {
  const t = useTranslations("awards");
  const labels = [confirmedTeammates(a).length > 0 && t("confirmed"), formedOnSchub(a) && t("formed")].filter(Boolean);
  if (labels.length === 0) return null;
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted ${className}`}>
      {labels.map((l) => (
        <span key={String(l)} className="flex items-center gap-1.5">
          <Icon icon={Check} />
          {l}
        </span>
      ))}
    </p>
  );
}

// The owner and everyone who confirmed, leaving out `except`
export function awardPeople(a: Award, except?: string) {
  const everyone = [a.owner, ...confirmedTeammates(a).map((t) => t.person)].filter((p): p is AwardPerson => p !== null);
  return everyone.filter((p) => p.id !== except);
}

function PeopleStack({ people }: { people: AwardPerson[] }) {
  const t = useTranslations("common");
  return (
    <ul className="flex">
      {people.map((p) => (
        <li key={p.id} className="-mr-1.5">
          <PersonLink id={p.id} title={p.name || t("unnamed")} className="block rounded-full border-2 border-background hover:opacity-80">
            <Avatar url={p.avatar_url} name={p.name} size="sm" />
          </PersonLink>
        </li>
      ))}
    </ul>
  );
}

// One award on the profile of `profileId`: their own, or one they confirmed as a teammate ("with Hana")
export function AwardItem({ award: a, profileId, edit, waiting, attachments = [] }: { award: Award; profileId: string; edit?: ReactNode; waiting: number; attachments?: Attachment[] }) {
  const t = useTranslations("awards");
  const root = useTranslations();
  const locale = useLocale();
  const byTeammate = a.user_id !== profileId;
  const others = awardPeople(a, profileId);
  const proof = webLink(a.proof_url);
  return (
    <article id={`award-${a.id}`} className="flex flex-col gap-1 border-b border-border pb-4 sm:pb-6 [&+&]:pt-4 sm:[&+&]:pt-6">
      <div className="flex items-start justify-between gap-4">
        <Placement placement={a.placement} className="pt-0.5" />
        {edit && <span className="-my-2">{edit}</span>}
      </div>
      <h3 className="text-base font-semibold sm:text-lg"><EventName award={a} /></h3>
      <p className="text-meta text-ink2 sm:text-sm">
        {[a.prize_name, formatMonth(a.awarded_on, locale)].filter(Boolean).join(" · ")}
        {byTeammate && (
          <>
            {" "}
            {t.rich("with", { a: () => <PersonLink id={a.user_id} className="font-medium text-foreground hover:text-accent">{a.owner?.name || root("common.unnamed")}</PersonLink> })}
          </>
        )}
      </p>
      {a.description && <p className="mt-1 max-w-prose text-sm leading-normal whitespace-pre-wrap sm:text-base">{a.description}</p>}
      {(others.length > 0 || a.project || proof) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {others.length > 0 && <PeopleStack people={others} />}
          {a.project && (
            <span>
              <span className="text-muted">{t("project")} </span>
              <Link href={`/u/${a.user_id}#project-${a.project.id}`} className={outLink}>{a.project.title}</Link>
            </span>
          )}
          {proof && <a href={proof} target="_blank" rel="noreferrer" className={outLink}>{t("proof")}</a>}
        </div>
      )}
      <Attachments items={attachments} />
      <TrustLabels award={a} className="mt-1" />
      {waiting > 0 && <p className="text-meta text-muted">{t("waiting", { n: waiting })}</p>}
    </article>
  );
}

// The Awards section: your own awards and the ones you confirmed as a teammate, newest first
export function AwardsSection({ awards, profileId, canEdit, options, attachments }: { awards: Award[]; profileId: string; canEdit: boolean; options: AwardOptions; attachments: Record<string, Attachment[]> }) {
  const t = useTranslations("awards");
  if (awards.length === 0 && !canEdit) return null;
  return (
    <Section id="awards" title={t("title")} count={awards.length || undefined} quiet={awards.length === 0} owner={canEdit} add={canEdit && awards.length > 0 && <AwardEdit options={options} trigger="link" />}>
      {awards.length > 0 ? (
        <div className="flex flex-col">
          {awards.map((a) => {
            const own = a.user_id === profileId;
            const edit = canEdit && (own ? <AwardEdit award={a} options={options} attachments={attachments[a.id]} trigger="edit" /> : <RemoveMeButton action={answerAwardTag.bind(null, a.id, "declined")} />);
            const waiting = canEdit && own ? a.award_teammates.filter((t) => t.status === "pending").length : 0;
            return <AwardItem key={a.id} award={a} profileId={profileId} edit={edit} waiting={waiting} attachments={attachments[a.id]} />;
          })}
        </div>
      ) : (
        <EmptyState icon={Medal} action={<AwardEdit options={options} trigger="button" />}>
          {t("empty")}
        </EmptyState>
      )}
    </Section>
  );
}

// At the top of your own profile: awards you were tagged in that wait for your answer
export function PendingTags({ awards }: { awards: Award[] }) {
  const t = useTranslations("awards");
  const root = useTranslations();
  return (
    <section aria-label={t("toConfirm")} className="mb-8 flex flex-col border-b border-line2 sm:mb-12">
      {awards.map((a) => (
        <div key={a.id} className="flex flex-col gap-3 border-t border-border py-4 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p className="text-base leading-normal">
            {t.rich("tagged", {
              placement: label(root, "placements", a.placement),
              a: () => <PersonLink id={a.user_id} className="font-semibold hover:text-accent">{a.owner?.name || t("someone")}</PersonLink>,
              b: (c) => <span className="font-semibold">{c}</span>,
              event: () => <EventName award={a} />,
            })}
          </p>
          <div className="flex shrink-0 gap-2">
            <form action={answerAwardTag.bind(null, a.id, "confirmed")}><SubmitButton size="sm">{root("profile.confirm")}</SubmitButton></form>
            <form action={answerAwardTag.bind(null, a.id, "declined")}><SubmitButton variant="secondary" size="sm">{root("common.decline")}</SubmitButton></form>
          </div>
        </div>
      ))}
    </section>
  );
}

// One line under the headline: the best award
export function HeroAward({ award: a }: { award: Award }) {
  const locale = useLocale();
  return (
    <a href="#awards" className="flex w-fit flex-wrap items-baseline gap-x-2 gap-y-1 text-sm hover:opacity-80 sm:text-base">
      <Placement placement={a.placement} />
      <span className="font-medium">{a.opportunity?.title ?? a.event_name}</span>
      <span className="text-muted tabular-nums">{formatMonth(a.awarded_on, locale)}</span>
    </a>
  );
}
