import type { ReactNode } from "react";
import { deleteAward, deleteExperience, deleteProject, saveAbout, saveAward, saveContact, saveExperience, saveHero, saveInterests, saveLinks, saveProject, saveSkills } from "@/app/actions";
import type { Award } from "@/lib/awards";
import { label } from "@/i18n/t";
import { GOALS } from "@/lib/goals";
import { ROLES } from "@/lib/roles";
import { HOURS, LANGUAGES, WORK_MODES, workModeLabel } from "@/lib/languages";
import { knownSkills } from "@/lib/skills";
import type { Experience, Project } from "@/lib/portfolio";
import { AttachPanel } from "../../attach";
import type { Attachment, AttachmentTarget } from "@/lib/attachments";
import { SkillPicker } from "../../profile/skill-picker";
import { AwardFields, type AwardOptions } from "./award-fields";
import { EditDialog } from "./edit-dialog";
import { PhotoField } from "./photo-field";
import { ExperienceFields } from "./experience-fields";
import { GitHubIcon, LinkedInIcon, WebsiteIcon } from "./link-icons";
import type { ProfileData } from "./profile-view";
import { Avatar, CheckChip, Combobox, FieldLabel, Input, Switch, Textarea, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";

// The owner's edit modals, one per profile section. Each saves only its own fields.

type Trigger = "edit" | "link" | "button";

// A labelled row of fields: the label sits in its own column from sm up
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-3 border-b border-border py-4 last:border-b-0 sm:grid sm:grid-cols-label-sm sm:gap-6 sm:space-y-0 sm:py-6">
      <div className="text-meta font-semibold text-ink2 sm:pt-2 sm:text-sm sm:text-foreground">{label}</div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  );
}

// `name`: of a field that can be wrong, so what's missing shows under it; `missing` words it when it's empty
function Field({ label, name, missing, className = "", children }: { label: string; name?: string; missing?: string; className?: string; children: ReactNode }) {
  return (
    <div className={className} data-missing={missing}>
      <label className="block">
        <FieldLabel as="span" quiet>{label}</FieldLabel>
        {children}
      </label>
      {name && <FieldError field={name} />}
    </div>
  );
}

function LinkField({ name, label, icon, defaultValue, placeholder }: { name: string; label: string; icon: ReactNode; defaultValue: string; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">{icon}</span>
      <Input name={name} defaultValue={defaultValue} placeholder={placeholder} className="pl-8" />
    </label>
  );
}

// An existing item's attachments, saved on their own
function AttachGroup({ targetType, targetId, items }: { targetType: AttachmentTarget; targetId: string; items: Attachment[] }) {
  const t = useTranslations("attach");
  return (
    <Group label={t("attachments")}>
      <AttachPanel targetType={targetType} targetId={targetId} items={items} />
    </Group>
  );
}

export function HeroEdit({ profile: p }: { profile: ProfileData }) {
  const t = useTranslations("edit");
  const root = useTranslations();
  return (
    <EditDialog title={t("editIntro")} trigger="edit" label={t("editIntro")} save={saveHero}>
      <Group label={t("intro")}>
        <div className="flex gap-4">
          <PhotoField current={<Avatar url={p.avatar_url} name={p.name} size="2xl" square />} />
          <div className="min-w-0 flex-1 space-y-3">
            <Field label={t("name")} name="name" missing={t("nameMissing")}><Input name="name" defaultValue={p.name} required maxLength={80} className="font-semibold" /></Field>
            <Field label={t("headline")}><Input name="headline" defaultValue={p.headline} maxLength={100} placeholder={t("headlinePlaceholder")} /></Field>
          </div>
        </div>
      </Group>
      <Group label={t("school")}>
        <div className="grid grid-cols-fill-short gap-3">
          <Field label={t("university")}><Input name="university" defaultValue={p.university} maxLength={120} /></Field>
          <Field label={t("gradYear")} name="graduation_year"><Input name="graduation_year" type="number" defaultValue={p.graduation_year || ""} /></Field>
        </div>
      </Group>
      <Group label={t("workStyle")}>
        <fieldset>
          <FieldLabel as="legend" quiet>{t("languages")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {LANGUAGES.map((l) => (
              <CheckChip key={l} name="languages" value={l} defaultChecked={p.languages.includes(l)}>{label(root, "languages", l)}</CheckChip>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel as="span" quiet>{t("hours")}</FieldLabel>
            <Combobox name="hours_per_week" label={t("hours")} defaultValue={p.hours_per_week} placeholder={t("notSet")} required={false} options={HOURS.map((h) => ({ value: h, label: label(root, "hours", h) }))} />
          </div>
          <div>
            <FieldLabel as="span" quiet>{t("workMode")}</FieldLabel>
            <Combobox name="work_mode" label={t("workMode")} defaultValue={p.work_mode} placeholder={t("notSet")} required={false} options={WORK_MODES.map((m) => ({ value: m, label: workModeLabel(m, root) }))} />
          </div>
        </div>
        <Field label={t("city")}><Input name="city" defaultValue={p.city} maxLength={60} placeholder={t("cityPlaceholder")} /></Field>
        <p className="text-meta text-ink2">{t("public")}</p>
      </Group>
      <Group label={t("open")}>
        <Switch name="open_to_collaborate" label={t("open")} defaultChecked={p.open_to_collaborate} />
        <p className="text-meta text-ink2">{t("ringHint")}</p>
        <fieldset>
          <FieldLabel as="legend" quiet>{t("roles")}</FieldLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ROLES.map((r) => (
              <CheckChip key={r} name="wanted_roles" value={r} defaultChecked={p.wanted_roles.includes(r)}>{label(root, "roles", r)}</CheckChip>
            ))}
          </div>
        </fieldset>
      </Group>
    </EditDialog>
  );
}

export function AboutEdit({ bio, trigger }: { bio: string; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog title={t("editAbout")} trigger={trigger} label={t("editAbout")} cta={t("writeAbout")} save={saveAbout}>
      <Group label={t("about")}>
        <Field label={t("aboutYou")}><Textarea name="bio" rows={6} defaultValue={bio} maxLength={2000} /></Field>
      </Group>
    </EditDialog>
  );
}

export function SkillsEdit({ skills, trigger }: { skills: string[]; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog title={t("editSkills")} trigger={trigger} label={t("editSkills")} cta={t("addSkills")} save={saveSkills}>
      <Group label={t("skills")}>
        <label htmlFor="skill-search" className="sr-only">{t("skills")}</label>
        <SkillPicker id="skill-search" defaultValue={knownSkills(skills)} />
      </Group>
    </EditDialog>
  );
}

export function InterestsEdit({ profile: p, trigger }: { profile: ProfileData; trigger: Trigger }) {
  const t = useTranslations("edit");
  const root = useTranslations();
  return (
    <EditDialog title={t("editInterests")} trigger={trigger} label={t("editInterestsLabel")} cta={t("addInterests")} save={saveInterests}>
      <Group label={t("lookingFor")}>
        <fieldset>
          <legend className="sr-only">{t("lookingLegend")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <CheckChip key={g} name="goals" value={g} defaultChecked={p.goals.includes(g)}>{label(root, "goals", g)}</CheckChip>
            ))}
          </div>
        </fieldset>
      </Group>
      <Group label={t("interests")}>
        <Field label={t("comma")}><Input name="interests" defaultValue={p.interests.join(", ")} maxLength={500} placeholder={t("interestsPlaceholder")} /></Field>
      </Group>
      <Group label={t("teamUp")}>
        <Field label={t("wantWith")}><Input name="looking_for" defaultValue={p.looking_for.join(", ")} maxLength={500} placeholder={t("wantPlaceholder")} /></Field>
      </Group>
    </EditDialog>
  );
}

export function LinksEdit({ profile: p, trigger }: { profile: ProfileData; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog title={t("editLinks")} trigger={trigger} label={t("editLinks")} cta={t("addLinks")} note={t("visibleAll")} save={saveLinks}>
      <Group label={t("links")}>
        <LinkField name="github" label="GitHub" icon={<GitHubIcon />} defaultValue={p.github} placeholder={t("githubPlaceholder")} />
        <LinkField name="linkedin" label="LinkedIn" icon={<LinkedInIcon />} defaultValue={p.linkedin} placeholder={t("linkedinPlaceholder")} />
        <LinkField name="website" label={t("website")} icon={<WebsiteIcon />} defaultValue={p.website} placeholder="https://" />
      </Group>
    </EditDialog>
  );
}

export function ContactEdit({ contact, trigger }: { contact?: { telegram: string; email: string }; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog title={t("editContact")} trigger={trigger} label={t("editContact")} cta={t("addContact")} note={t("onlyConnections")} save={saveContact}>
      <Group label={t("contact")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("telegram")}><Input name="telegram" defaultValue={contact?.telegram} maxLength={32} placeholder={t("username")} /></Field>
          <Field label={t("contactEmail")} name="email"><Input name="email" type="email" defaultValue={contact?.email} maxLength={254} /></Field>
        </div>
      </Group>
    </EditDialog>
  );
}

// No `experience` adds a new entry
export function ExperienceEdit({ experience: e, attachments = [], trigger }: { experience?: Experience; attachments?: Attachment[]; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog
      title={e ? t("editExperience") : t("addExperience")}
      noun="experience"
      trigger={trigger}
      label={e ? t("editNamed", { name: e.role }) : t("addExperience")}
      save={saveExperience.bind(null, e?.id ?? null)}
      remove={e && deleteExperience.bind(null, e.id)}
      tall
    >
      <ExperienceFields experience={e} />
      {e && <AttachGroup targetType="experience" targetId={e.id} items={attachments} />}
    </EditDialog>
  );
}

// No `award` adds a new one
export function AwardEdit({ award: a, options, attachments = [], trigger }: { award?: Award; options: AwardOptions; attachments?: Attachment[]; trigger: Trigger }) {
  const t = useTranslations("edit");
  const root = useTranslations();
  return (
    <EditDialog
      title={a ? t("editAward") : t("addAward")}
      noun="award"
      trigger={trigger}
      label={a ? t("editNamed", { name: `${label(root, "placements", a.placement)}, ${a.event_name}` }) : t("addAward")}
      save={saveAward.bind(null, a?.id ?? null)}
      remove={a && deleteAward.bind(null, a.id)}
      tall
    >
      <AwardFields award={a} {...options} />
      {a && <AttachGroup targetType="award" targetId={a.id} items={attachments} />}
    </EditDialog>
  );
}

// No `project` adds a new one
export function ProjectEdit({ project: p, attachments = [], trigger }: { project?: Project; attachments?: Attachment[]; trigger: Trigger }) {
  const t = useTranslations("edit");
  return (
    <EditDialog
      title={p ? t("editProject") : t("addProject")}
      noun="project"
      trigger={trigger}
      label={p ? t("editNamed", { name: p.title }) : t("addProject")}
      save={saveProject.bind(null, p?.id ?? null)}
      remove={p && deleteProject.bind(null, p.id)}
    >
      <Group label={t("project")}>
        <Field label={t("projectName")} name="title" missing={t("addName")}><Input name="title" defaultValue={p?.title} required maxLength={80} /></Field>
        <Field label={t("tagline")}><Input name="tagline" defaultValue={p?.tagline} maxLength={140} placeholder={t("taglinePlaceholder")} /></Field>
        <Field label={p?.image_url ? t("replaceImage") : t("image")}><Input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      </Group>
      <Group label={t("yourPart")}>
        <div className="grid grid-cols-fill-short gap-3">
          <Field label={t("yourRole")}><Input name="role" defaultValue={p?.role} maxLength={60} placeholder={t("rolePlaceholder")} /></Field>
          <Field label={t("year")} name="year"><Input name="year" type="number" min={2000} max={2100} defaultValue={p?.year ?? ""} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("builtAt")}><Input name="built_at" defaultValue={p?.built_at} maxLength={100} placeholder="HackNU 2026" /></Field>
          <Field label={t("result")}><Input name="result" defaultValue={p?.result} maxLength={60} placeholder={t("resultPlaceholder")} /></Field>
        </div>
      </Group>
      <Group label={t("details")}>
        <Field label={t("whatDid")}><Textarea name="description" rows={4} defaultValue={p?.description} maxLength={600} /></Field>
        <div>
          <FieldLabel htmlFor="project-skill-search" quiet>{t("skillsUsed")}</FieldLabel>
          <SkillPicker id="project-skill-search" defaultValue={knownSkills(p?.skills ?? [])} />
        </div>
      </Group>
      <Group label={t("links")}>
        <Field label={t("linkTo")}><Input name="url" defaultValue={p?.url} placeholder="https://" /></Field>
        <Field label={t("linkCode")}><Input name="repo_url" defaultValue={p?.repo_url} placeholder="https://github.com/..." /></Field>
      </Group>
      {p && <AttachGroup targetType="project" targetId={p.id} items={attachments} />}
    </EditDialog>
  );
}
