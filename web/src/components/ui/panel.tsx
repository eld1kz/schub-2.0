import type { ReactNode } from "react";
import { MonoLabel } from "./mono-label";

// A piece of the product set off from the page, as the landing page draws its samples (DESIGN.md): a rounded box on
// the surface color, with an optional mono `label` at its top. For one thing at a time (a countdown, a checklist),
// never around a whole list. `enter`: it rises in as the page opens, `1` or `2` beats after the header.
export function Panel({ label, enter, as: Tag = "div", className = "", children }: {
  label?: ReactNode;
  enter?: 0 | 1 | 2;
  as?: "div" | "section";
  className?: string;
  children: ReactNode;
}) {
  const motion = enter === undefined ? "" : `animate-enter ${enter === 1 ? "enter-delay-1" : enter === 2 ? "enter-delay-2" : ""}`;
  return (
    <Tag className={`flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-6 ${motion} ${className}`}>
      {label && <MonoLabel as="p" tone="muted">{label}</MonoLabel>}
      {children}
    </Tag>
  );
}
