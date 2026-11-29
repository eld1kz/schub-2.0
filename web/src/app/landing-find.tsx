import { Plus } from "lucide-react";
import { Avatar, Icon, MonoLabel, ScrollScene } from "@/components/ui";

// The story's first scene: a sample team's open seats fill as you scroll. `arrives`: the scroll step someone takes
// their seat on.
const seats = [
  { role: "Lead", name: "Aruzhan Sample" },
  { role: "Frontend", name: "Minjun Example" },
  { role: "Designer", name: "Dana Placeholder", arrives: "scene-step-1 scene-from-left" },
  { role: "Backend", name: "Timur Demo", arrives: "scene-step-2 scene-from-right" },
];

export function LandingFind() {
  return (
    <ScrollScene label="Find">
      <div aria-hidden className="h-px bg-border">
        <div className="scene-fill scene-step-all h-px w-1/4 origin-left bg-accent" />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="text-headline font-semibold">Find the seat.</h2>
        <MonoLabel as="p" tone="muted">Find · 1 of 4</MonoLabel>
      </div>
      <figure className="flex flex-col gap-3">
        <figcaption className="sr-only">A sample team for a hackathon: a designer and a backend developer take its two open seats, and the team is complete.</figcaption>
        <div data-sample inert aria-hidden className="flex flex-col gap-8 rounded-lg border border-border bg-surface p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-lg font-semibold sm:text-xl">Sample Hack Week</p>
            <MonoLabel tone="accent">5 days left</MonoLabel>
          </div>
          <ul className="grid grid-cols-4 gap-2 text-center">
            {seats.map((s) => (
              <li key={s.role} className="flex min-w-0 flex-col items-center gap-3">
                <span className="relative block h-16 w-16 sm:h-20 sm:w-20">
                  {s.arrives && (
                    <span className={`scene-leave absolute inset-0 grid place-items-center rounded-full border border-dashed border-line2 text-ink2 opacity-0 ${s.arrives}`}>
                      <Icon icon={Plus} />
                    </span>
                  )}
                  <span className={`absolute inset-0 ${s.arrives ? `scene-arrive ${s.arrives}` : ""}`}>
                    <Avatar url="" name={s.name} size="2xl" className={`max-sm:h-16 max-sm:w-16 ${s.arrives ? "ring-1 ring-accent" : ""}`} />
                  </span>
                </span>
                <span className="text-meta text-ink2">{s.role}</span>
              </li>
            ))}
          </ul>
          <MonoLabel as="p" tone="accent" className="scene-appear scene-step-3 text-center">Team complete</MonoLabel>
        </div>
        <p className="font-mono text-xs text-muted">Sample data, not real people</p>
      </figure>
    </ScrollScene>
  );
}
