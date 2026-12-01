"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Input } from "./field";

export type PickerOption = { value: string; label: string };

const chip = "pressable inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-meta";

// Pick several from a long list (DESIGN.md): what's picked in a row at the top, a search, and the rest in a list that
// scrolls under soft edges. A tapped chip glides between the two, and searching fades chips out while the others slide
// into place (the View Transitions API; with reduced motion, or without it, everything changes at once). Each picked
// value is posted as `name`. `appear`: values that rise in one after another, 30ms apart, such as suggestions.
export function ChipPicker({ id, name, options, value, onChange, appear, labels, onEnterEmpty }: {
  id: string;
  name: string;
  options: PickerOption[];
  value: string[];
  onChange: (value: string[]) => void;
  appear?: string[];
  labels: { picked: string; none: string; search: string; noMatch: string; all: string; remove: (label: string) => string };
  // Enter in an empty search, for a form that moves on with it
  onEnterEmpty?: () => void;
}) {
  const [query, setQuery] = useState("");
  // The query the list is filtered by: it follows the typing inside a view transition, which the field can't wait for
  const [filter, setFilter] = useState("");
  // Suggestions rise in once: after a chip is tapped, moving it back and forth doesn't replay that
  const [settled, setSettled] = useState<string[] | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  // view-transition-name has to be a plain identifier, so it's made from ids and positions, never from the values
  const uid = useId().replace(/[^a-z0-9]/gi, "");

  const text = new Map(options.map((o) => [o.value, o.label]));
  const wanted = filter.trim().toLowerCase();
  const matches = (o: PickerOption) => `${o.value} ${o.label}`.toLowerCase().includes(wanted);
  const rest = options.filter((o) => !value.includes(o.value) && matches(o));

  // Names the chips on screen, so each moves on its own. Ones scrolled out of the list stay unnamed: a named chip is
  // drawn above everything, clipped or not.
  function nameChips(moved?: string) {
    const list = root.current?.querySelector("[data-list]")?.getBoundingClientRect();
    root.current?.querySelectorAll<HTMLElement>("[data-chip]").forEach((el) => {
      const box = el.getBoundingClientRect();
      const inList = el.closest("[data-list]");
      if (inList && list && (box.bottom <= list.top || box.top >= list.bottom)) return;
      const key = el.dataset.chip ?? "";
      el.style.viewTransitionName = `chip-${uid}-${options.findIndex((o) => o.value === key)}`;
      el.style.setProperty("view-transition-class", key === moved ? "chip chip-moved" : "chip");
    });
  }
  function unnameChips() {
    root.current?.querySelectorAll<HTMLElement>("[data-chip]").forEach((el) => {
      el.style.viewTransitionName = "";
    });
  }

  function animate(update: () => void, moved?: string) {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();
    const mine = ++run.current;
    nameChips(moved);
    const transition = document.startViewTransition(() => {
      flushSync(update);
      unnameChips();
      nameChips(moved);
    });
    // Skipped when the next tap starts before this one ends
    transition.ready.catch(() => {});
    transition.finished.finally(() => {
      if (mine === run.current) unnameChips();
    });
  }

  function toggle(picked: string) {
    animate(() => {
      setSettled(appear);
      onChange(value.includes(picked) ? value.filter((v) => v !== picked) : [...value, picked]);
      setQuery("");
      setFilter("");
    }, picked);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    // Enter picks the first match instead of submitting the form
    e.preventDefault();
    // What's typed, even if the list hasn't caught up with it yet
    const typed = query.trim().toLowerCase();
    if (!typed) return onEnterEmpty?.();
    const first = options.find((o) => !value.includes(o.value) && `${o.value} ${o.label}`.toLowerCase().includes(typed));
    if (first) toggle(first.value);
  }

  return (
    <div ref={root} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <p className="font-mono text-xs font-medium tracking-wide text-muted uppercase">{labels.picked}</p>
        {value.length > 0 ? (
          <ul aria-label={labels.picked} className="flex flex-wrap gap-2">
            {value.map((v) => {
              const order = settled === appear ? -1 : (appear?.indexOf(v) ?? -1);
              return (
                <li key={v} className={order >= 0 ? "chip-appear" : undefined} style={order >= 0 ? ({ "--i": order } as CSSProperties) : undefined}>
                  <input type="hidden" name={name} value={v} />
                  <button type="button" data-chip={v} onClick={() => toggle(v)} aria-label={labels.remove(text.get(v) ?? v)} className={`${chip} border-accent bg-accent text-on-accent`}>
                    {text.get(v) ?? v}<span aria-hidden className="opacity-70">×</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-1 text-sm text-muted">{labels.none}</p>
        )}
      </div>
      <Input
        id={id}
        type="search"
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          animate(() => setFilter(next));
        }}
        onKeyDown={onKeyDown}
        placeholder={labels.search}
        autoComplete="off"
      />
      {rest.length > 0 ? (
        // The padding is as tall as the fade, so nothing at rest looks faded at either end
        <ul data-list className="fade-y flex max-h-48 flex-wrap content-start gap-2 overflow-y-auto overscroll-contain scroll-smooth py-4">
          {rest.map((o) => (
            <li key={o.value}>
              <button type="button" data-chip={o.value} onClick={() => toggle(o.value)} className={`${chip} border-line2 text-ink2 hover:border-foreground hover:text-foreground`}>
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted">{filter ? labels.noMatch : labels.all}</p>
      )}
    </div>
  );
}
