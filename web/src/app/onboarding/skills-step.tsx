import { useTranslations } from "next-intl";
import { ErrorText, FieldLabel, ToggleChip } from "@/components/ui";
import { label } from "@/i18n/t";
import { ROLES } from "@/lib/roles";
import { SkillPicker } from "../(app)/profile/skill-picker";

type Props = {
  role: string;
  onRole: (role: string) => void;
  // Without a role: show the skills anyway
  onSkipRole: () => void;
  picking: boolean;
  skills: string[];
  onSkills: (skills: string[]) => void;
  appear?: string[];
  fromGithub: boolean;
  onEnterEmpty: () => void;
  problem?: string;
};

// "What do you do?": a role first, then its skills, already picked
export function SkillsStep({ role, onRole, onSkipRole, picking, skills, onSkills, appear, fromGithub, onEnterEmpty, problem }: Props) {
  const t = useTranslations("onboarding");
  const root = useTranslations();
  return (
    <div className="flex max-w-form flex-col gap-6">
      <fieldset>
        <FieldLabel as="legend" optional>{t("role")}</FieldLabel>
        <input type="hidden" name="role" value={role} />
        <div className="flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <ToggleChip key={r} on={role === r} onClick={() => onRole(r)}>{label(root, "roles", r)}</ToggleChip>
          ))}
        </div>
        {!picking && <button type="button" onClick={onSkipRole} className="mt-3 text-sm text-ink2 hover:text-foreground">{t("skip")}</button>}
      </fieldset>
      <div className={picking ? "animate-enter" : "hidden"}>
        <FieldLabel htmlFor="skills" required>{t("skills")}</FieldLabel>
        {fromGithub && <p className="mb-3 text-meta text-muted">{t("fromGithub")}</p>}
        <SkillPicker id="skills" value={skills} onChange={onSkills} appear={appear} onEnterEmpty={onEnterEmpty} />
      </div>
      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  );
}
