import { useTranslations } from "next-intl";
import { Autocomplete, Avatar, ErrorText, FieldLabel, Input, ToggleChip } from "@/components/ui";
import { PhotoField } from "../(app)/u/[id]/photo-field";

type Props = {
  name: string;
  onName: (name: string) => void;
  avatarUrl: string;
  onPhoto: (preview: string) => void;
  university: string;
  onUniversity: (university: string) => void;
  universities: string[];
  year: string;
  onYear: (year: string) => void;
  years: number[];
  // What's missing, under its field
  problems: { name?: string; university?: string; photo?: string };
};

// "Who are you?": name, photo, university and graduation year on one screen
export function WhoStep({ name, onName, avatarUrl, onPhoto, university, onUniversity, universities, year, onYear, years, problems }: Props) {
  const t = useTranslations("onboarding");
  return (
    <div className="flex max-w-form flex-col gap-6">
      <div className="flex items-start gap-4">
        <div className="flex flex-col items-center gap-1">
          <PhotoField current={<Avatar url={avatarUrl} name={name} size="2xl" square />} onChange={onPhoto} />
          <span className="text-xs text-muted">{t("photoOptional")}</span>
        </div>
        <div className="min-w-0 flex-1">
          <FieldLabel htmlFor="name" required>{t("name")}</FieldLabel>
          <Input id="name" name="name" value={name} onChange={(e) => onName(e.target.value)} maxLength={80} autoComplete="name" placeholder={t("namePlaceholder")} />
          {problems.name && <ErrorText under>{problems.name}</ErrorText>}
        </div>
      </div>
      {problems.photo && <ErrorText>{problems.photo}</ErrorText>}
      <div>
        <FieldLabel htmlFor="university" required>{t("university")}</FieldLabel>
        <Autocomplete id="university" name="university" options={universities} value={university} onChange={onUniversity} maxLength={120} placeholder={t("universityPlaceholder")} />
        {problems.university && <ErrorText under>{problems.university}</ErrorText>}
      </div>
      <fieldset>
        <FieldLabel as="legend" optional>{t("gradYear")}</FieldLabel>
        <input type="hidden" name="graduation_year" value={year} />
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <ToggleChip key={y} on={year === String(y)} onClick={() => onYear(year === String(y) ? "" : String(y))} className="font-mono">{y}</ToggleChip>
          ))}
          <ToggleChip on={year === ""} onClick={() => onYear("")}>{t("skip")}</ToggleChip>
        </div>
      </fieldset>
    </div>
  );
}
