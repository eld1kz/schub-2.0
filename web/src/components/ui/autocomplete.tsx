"use client";

import { useId, useState, type ComponentProps, type KeyboardEvent } from "react";
import { Input } from "./field";

const SHOWN = 6;
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// A text field that suggests as you type, and takes anything else too (DESIGN.md). Up, Down and Enter pick a
// suggestion; Escape closes them. For a fixed list, use Combobox.
export function Autocomplete({ options, value, onChange, ...props }: { options: string[]; value: string; onChange: (value: string) => void } & Omit<ComponentProps<"input">, "value" | "onChange" | "size">) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = plain(value.trim());
  // Names that start with it first, then names containing it
  const found = typed ? options.filter((o) => plain(o).includes(typed) && o !== value) : [];
  const shown = [...found.filter((o) => plain(o).startsWith(typed)), ...found.filter((o) => !plain(o).startsWith(typed))].slice(0, SHOWN);
  const expanded = open && shown.length > 0;

  function pick(option: string) {
    onChange(option);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!expanded) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a < 0 ? (step > 0 ? 0 : shown.length - 1) : (a + step + shown.length) % shown.length));
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Input
        {...props}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={uid}
        aria-autocomplete="list"
        aria-activedescendant={expanded && shown[active] ? `${uid}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {expanded && (
        <ul id={uid} role="listbox" className="motion-in absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-line2 bg-background py-1 shadow-float">
          {shown.map((o, i) => (
            <li
              key={o}
              id={`${uid}-${i}`}
              role="option"
              aria-selected={i === active}
              // Before the field loses focus
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onPointerMove={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-chip" : ""}`}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
