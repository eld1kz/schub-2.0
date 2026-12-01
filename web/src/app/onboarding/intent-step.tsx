import { Compass, Hammer, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui";
import { INTENTS, type Intent } from "@/lib/onboarding";

const icons = { find: Users, build: Hammer, browse: Compass };

// "What brings you here?": three big cards; tapping one moves on
export function IntentStep({ value, onPick }: { value: Intent | ""; onPick: (intent: Intent) => void }) {
  const t = useTranslations("onboarding");
  return (
    <div role="group" aria-label={t("intentTitle")} className="grid gap-3 sm:grid-cols-3">
      {INTENTS.map((intent) => (
        <button
          key={intent}
          type="button"
          aria-pressed={value === intent}
          onClick={() => onPick(intent)}
          className={`pressable flex items-center gap-3 rounded-lg border p-4 text-left sm:flex-col sm:items-start sm:gap-8 sm:p-6 ${value === intent ? "border-accent bg-accent-soft" : "border-line2 bg-surface hover:border-muted"}`}
        >
          <span className="text-accent"><Icon icon={icons[intent]} /></span>
          <span className="flex flex-col gap-1">
            <span className="text-xl font-semibold">{t(`intents.${intent}.title`)}</span>
            <span className="text-sm text-ink2">{t(`intents.${intent}.note`)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
