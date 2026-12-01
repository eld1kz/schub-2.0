import { mediaUrl } from "@/lib/portfolio";
import { knownSkills } from "@/lib/skills";
import { useTranslations } from "next-intl";

type Fields = {
  avatar_url: string;
  name: string;
  headline: string;
  university: string;
  bio: string;
  skills: string[];
  interests: string[];
  languages: string[];
  hours_per_week: string;
  github: string;
  linkedin: string;
  // Projects and experience entries on the profile
  entries: number;
};

// Each check is worth `points`; together they add up to 100. `hint` is shown while it's missing.
function checks(p: Fields) {
  return [
    { points: 15, done: Boolean(mediaUrl(p.avatar_url)), hint: "photo" },
    { points: 10, done: p.name.trim() !== "", hint: "name" },
    { points: 10, done: p.headline.trim() !== "", hint: "headline" },
    { points: 10, done: p.university.trim() !== "", hint: "university" },
    { points: 10, done: p.bio.trim().length >= 20, hint: "bio" },
    // Only skills from the list count, since the form drops the rest on save
    { points: 15, done: knownSkills(p.skills).length >= 3, hint: "skills" },
    { points: 5, done: p.interests.length > 0, hint: "interest" },
    { points: 5, done: p.languages.length > 0, hint: "languages" },
    { points: 5, done: p.hours_per_week !== "", hint: "hours" },
    { points: 10, done: p.github !== "" || p.linkedin !== "", hint: "links" },
    { points: 5, done: p.entries > 0, hint: "entry" },
  ] as const;
}

// The score out of 100 and the hints for what's still missing
export function completionScore(profile: Fields) {
  const all = checks(profile);
  return { score: all.reduce((sum, c) => sum + (c.done ? c.points : 0), 0), missing: all.filter((c) => !c.done) };
}

export function ProfileCompletion({ profile }: { profile: Fields }) {
  const t = useTranslations("profile");
  const { score, missing } = completionScore(profile);

  if (score === 100) return <p className="text-sm text-ink2">{t("complete")}</p>;

  return (
    <div className="space-y-2">
      <p className="text-right text-meta text-muted tabular-nums">{t("percent", { score })}</p>
      <progress
        value={score}
        max={100}
        aria-label={t("completion")}
        className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-border [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent"
      />
      <ul className="list-disc space-y-0.5 pl-4 text-meta text-ink2">
        {missing.map((c) => <li key={c.hint}>{t(`hints.${c.hint}`)}</li>)}
      </ul>
    </div>
  );
}
