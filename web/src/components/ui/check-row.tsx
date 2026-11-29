"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "./icon";

// One line of a checklist, in a ruled list: a checkbox with its label, struck through once ticked, and what goes with
// it (an assignee, a remove button) at the right from sm up, underneath on phones (DESIGN.md)
export function CheckRow({ label, checked, onChange, disabled, children }: {
  label: string;
  checked: boolean;
  // Left out on /design, a server component, which can't pass a function: the box then stays as it is
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-border py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <label className="flex min-w-0 cursor-pointer items-start gap-3 text-base">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} className="peer sr-only" />
        <span aria-hidden className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-sm border border-line2 text-transparent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2">
          <Icon icon={Check} />
        </span>
        <span className={`min-w-0 break-words ${checked ? "text-muted line-through" : ""}`}>{label}</span>
      </label>
      {children && <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">{children}</div>}
    </div>
  );
}
