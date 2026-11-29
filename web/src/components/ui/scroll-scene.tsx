import type { ReactNode } from "react";

// A scene that stays pinned to the screen while scrolling drives it (DESIGN.md). Inside it, mark what moves with
// `scene-arrive`, `scene-appear`, `scene-leave`, `scene-fill`, `scene-land` or `scene-tick`, and when with `scene-step-1` to `-3` or
// `scene-step-all` (globals.css). CSS only. Without scroll-driven animations, with reduced motion or on a very short
// screen, it's an ordinary section showing the finished state.
export function ScrollScene({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="scene-track">
      <div className="scene-pin flex flex-col justify-center gap-6 overflow-x-clip px-4 py-16 sm:gap-8 sm:px-6 sm:py-20">
        <div className="mx-auto flex w-full max-w-page flex-col gap-6 sm:gap-8">{children}</div>
      </div>
    </section>
  );
}
