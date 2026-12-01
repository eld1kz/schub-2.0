import Image from "next/image";
import { useTranslations } from "next-intl";
import { Avatar, Chip, ChipList, MonoLabel, Panel } from "@/components/ui";
import { label } from "@/i18n/t";
import type { Intent } from "@/lib/onboarding";

export type CardProfile = { name: string; photo: string; university: string; year: string; role: string; intent: Intent | ""; skills: string[] };

// Your profile card, filling in as you answer. On phones it stays short: five skills, the rest counted.
// `building`: its parts rise in one after another ("You're in").
export function ProfileCard({ profile: p, building = false, className = "" }: { profile: CardProfile; building?: boolean; className?: string }) {
  const t = useTranslations("onboarding");
  const root = useTranslations();
  const rise = (delay = "") => (building ? `animate-enter ${delay}` : "");
  const study = [p.university, p.year && t("classOf", { year: p.year })].filter(Boolean).join(" · ");
  const few = 5;
  return (
    <Panel as="section" label={t("yourCard")} enter={building ? 0 : undefined} className={className}>
      <div className={`flex items-center gap-3 ${rise()}`}>
        {p.photo.startsWith("blob:") ? (
          // A photo just chosen, not uploaded yet
          <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-full">
            <Image src={p.photo} alt="" fill unoptimized className="object-cover" />
          </span>
        ) : (
          <Avatar url={p.photo} name={p.name} size="xl" />
        )}
        <div className="min-w-0">
          <p className={`truncate text-lg font-semibold ${p.name ? "" : "text-muted"}`}>{p.name || t("yourName")}</p>
          <p className={`truncate text-meta ${study ? "text-ink2" : "text-muted"}`}>{study || t("yourStudy")}</p>
        </div>
      </div>
      {(p.role || p.intent) && (
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${rise("enter-delay-1")}`}>
          {p.role && <MonoLabel as="p" tone="accent">{label(root, "roles", p.role)}</MonoLabel>}
          {p.intent && <p className="text-meta text-ink2">{t(`intents.${p.intent}.title`)}</p>}
        </div>
      )}
      {p.skills.length > 0 && (
        <div className={rise("enter-delay-2")}>
          <ChipList>
            {p.skills.map((s, i) => <Chip key={s} className={i >= few ? "hidden lg:block" : ""}>{label(root, "skills", s)}</Chip>)}
            {p.skills.length > few && <Chip className="text-muted lg:hidden">+{p.skills.length - few}</Chip>}
          </ChipList>
        </div>
      )}
    </Panel>
  );
}
