import type { ReactNode } from "react";
import { formatPeriod, type Experience } from "@/lib/portfolio";
import { today } from "@/lib/opportunities";
import { Chip, ChipList, MonoLabel, TimelineEntry } from "@/components/ui";
import { useLocale, useTranslations } from "next-intl";
import type { Attachment } from "@/lib/attachments";
import { Attachments, CertifiedSkill } from "../../attachments";
import { label } from "@/i18n/t";

// The profile's own pieces, built from src/components/ui

// A sidebar block: the first one has no rule above it
export function SideBlock({ title, aside, quiet = false, edit, children }: { title: string; aside?: ReactNode; quiet?: boolean; edit?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line2 py-6 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className={`text-base font-semibold ${quiet ? "text-ink2" : ""}`}>{title}</h2>
        {aside && <span className="text-sm text-ink2">{aside}</span>}
        {edit && <span className="-my-2 -mr-2">{edit}</span>}
      </div>
      {children}
    </section>
  );
}

// Label on the left, value on the right: links, contact details
export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  );
}

// Skills by category, spaced like timeline entries: a mono caps label, then the skills with where each is used
// `certificates`: by skill; a skill with one opens them. `own`: yours, so they can be removed there.
export function SkillRows({ groups, certificates = {}, own = false }: { groups: { name: string; skills: { name: string; uses: string; top: boolean }[] }[]; certificates?: Record<string, Attachment[]>; own?: boolean }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col gap-2">
          <MonoLabel className="sm:text-meta">{label(t, "skillGroups", g.name)}</MonoLabel>
          <ChipList className="gap-2">
            {g.skills.map((s) => {
              const text = (
                <>
                  {label(t, "skills", s.name)}
                  {s.uses && <span className="ml-2 text-meta font-normal text-muted">{s.uses}</span>}
                </>
              );
              return (
                <Chip key={s.name} size="md" className={s.top ? "font-medium" : ""}>
                  {certificates[s.name] ? <CertifiedSkill skill={label(t, "skills", s.name)} items={certificates[s.name]} own={own}>{text}</CertifiedSkill> : text}
                </Chip>
              );
            })}
          </ChipList>
        </div>
      ))}
    </div>
  );
}

// One Experience entry on the timeline; current roles fill the dot with the accent. `edit`: the owner's pencil
export function ExperienceEntry({ experience: e, edit, attachments }: { experience: Omit<Experience, "id">; edit?: ReactNode; attachments?: Attachment[] }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <TimelineEntry
      period={formatPeriod(e.start_date, e.end_date, t, locale, new Date(today()))}
      title={e.role}
      meta={[e.company, e.type && label(t, "experienceTypes", e.type), e.location, e.remote && t("profile.remote")].filter(Boolean).join(" · ")}
      description={e.description}
      chips={e.skills.map((s) => label(t, "skills", s))}
      current={!e.end_date}
      edit={edit}
      foot={attachments && <Attachments items={attachments} />}
    />
  );
}
