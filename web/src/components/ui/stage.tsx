import type { ReactNode } from "react";
import { MonoLabel } from "./mono-label";

// The landing page's story, told in the dark (DESIGN.md): always the dark scheme, in light mode too. `bleed`: the
// whole page from the screen's edges, the top bar to the bottom, taking back the app layout's padding around <main>
// (pt-8 sm:pt-12 pb-bar sm:pb-20) and filling at least the screen under the top bar (h-15); without it, a rounded
// block in its column (/design).
export function Stage({ bleed = true, children }: { bleed?: boolean; children: ReactNode }) {
  const shape = bleed
    ? "-mx-[calc(50vw-50%)] -mt-8 -mb-bar min-h-[calc(100svh-3.75rem)] px-4 pt-8 pb-bar sm:-mt-12 sm:-mb-20 sm:px-6 sm:pt-12 sm:pb-20"
    : "rounded-lg p-4 sm:p-8";
  return (
    <div className={`scheme-only-dark bg-background text-foreground ${shape}`}>
      <div className="mx-auto flex max-w-page flex-col gap-6 sm:gap-8">{children}</div>
    </div>
  );
}

// Tenths, written out so Tailwind finds them
const fills = ["scale-x-5", "scale-x-10", "scale-x-20", "scale-x-30", "scale-x-40", "scale-x-50", "scale-x-60", "scale-x-70", "scale-x-80", "scale-x-90", "scale-x-100"];

// A stage's head, like a story scene's: a line that fills to `progress` (0 to 1, how far through it is), the title,
// and a mono label on the right
export function StageHead({ title, label, progress }: { title: ReactNode; label?: ReactNode; progress?: number }) {
  return (
    <div className="flex flex-col gap-6 animate-enter">
      <div aria-hidden className="h-px bg-border">
        {progress !== undefined && <div className={`h-px origin-left bg-accent ${fills[Math.round(Math.min(1, Math.max(0, progress)) * 10)]}`} />}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-title font-semibold text-balance">{title}</h2>
        {label && <MonoLabel as="p" tone="muted">{label}</MonoLabel>}
      </div>
    </div>
  );
}
