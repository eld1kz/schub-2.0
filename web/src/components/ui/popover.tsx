"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

// A button that opens a small panel under it, or over it when there's more room there. The native popover: a click
// outside or Escape closes it. `label` names the button and the panel.
export function Popover({ label, button, className = "", children }: { label: string; button: ReactNode; className?: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = panel.current;
    const at = trigger.current;
    if (!open || !box || !at) return;
    const place = () => {
      const from = at.getBoundingClientRect();
      const up = window.innerHeight - from.bottom < box.offsetHeight + 12 && from.top > window.innerHeight - from.bottom;
      box.style.left = `${Math.max(8, Math.min(from.left, window.innerWidth - box.offsetWidth - 8))}px`;
      box.style.top = up ? "auto" : `${from.bottom + 8}px`;
      box.style.bottom = up ? `${window.innerHeight - from.top + 8}px` : "auto";
      box.style.transformOrigin = up ? "bottom left" : "top left";
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return (
    <>
      <button ref={trigger} type="button" popoverTarget={id} aria-label={label} aria-expanded={open} className={className}>
        {button}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        onToggle={(e) => setOpen(e.newState === "open")}
        className="motion-popover fixed inset-auto m-0 max-h-80 w-72 overflow-y-auto rounded-lg border border-line2 bg-background p-4 text-left font-sans text-sm font-normal whitespace-normal text-foreground shadow-modal"
      >
        {children}
      </div>
    </>
  );
}
