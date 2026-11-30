import type { ReactNode } from "react";
import { MonoLabel } from "./mono-label";

// A count after a title, in the muted color
export function Count({ n }: { n?: number }) {
  return n === undefined ? null : <span className="ml-1.5 font-normal text-muted">{n}</span>;
}

const hoverOnly = "transition-opacity [@media(hover:hover)]:opacity-0 group-focus-within/section:opacity-100 group-hover/section:opacity-100";

// A section with its title in a fixed label column, ruled off from the one above (DESIGN.md). The structure comes
// from alignment, not cards: from sm up the title sits in a 152px column; with `owner` there's a third column for
// the pencil (`edit`). On phones the title sits above and the pencil at the top right.
// `stacked`: the landing page's scene head: a larger title across the top with the count as a
// mono label on the right, `add` and `edit` beside it, the content under it with more room. For list pages; profile,
// team page and settings keep the label column. The first one in its parent has no rule (the tabs above have one).
export function Section({ id, title, quiet = false, count, add, edit, beside, editOnHover = false, owner = false, stacked = false, children }: {
  // For links to the section, like "#awards"
  id?: string;
  title: string;
  // An empty section on your own page: the title steps back
  quiet?: boolean;
  count?: number;
  // "+ Add" under the title
  add?: ReactNode;
  edit?: ReactNode;
  // A button next to the pencil, always showing (not on `stacked`)
  beside?: ReactNode;
  // The pencil shows on hover or keyboard focus (touch screens always show it)
  editOnHover?: boolean;
  owner?: boolean;
  stacked?: boolean;
  children: ReactNode;
}) {
  if (stacked) {
    return (
      <section id={id} className="group/section flex scroll-mt-6 flex-col gap-6 border-t border-line2 py-8 first:border-t-0 first:pt-0 sm:gap-8 sm:py-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          {/* The count is part of the heading's name, as in the label column's; it shows as the mono label */}
          <h2 className={`text-xl font-semibold sm:text-2xl ${quiet ? "text-ink2" : ""}`}>
            {title}
            {count !== undefined && <span className="sr-only">{count}</span>}
          </h2>
          <div className="flex items-center gap-4">
            {count !== undefined && <span aria-hidden><MonoLabel tone="muted">{count}</MonoLabel></span>}
            {add}
            {edit && <div className={editOnHover ? "transition-opacity [@media(hover:hover)]:opacity-0 group-focus-within/section:opacity-100 group-hover/section:opacity-100" : ""}>{edit}</div>}
          </div>
        </div>
        <div className="min-w-0">{children}</div>
      </section>
    );
  }
  return (
    <section id={id} className={`group/section relative border-t border-line2 py-6 sm:grid sm:gap-8 sm:py-8 ${owner ? "sm:grid-cols-label-edit" : "sm:grid-cols-label"}`}>
      <div className="mb-4 flex items-baseline justify-between gap-4 sm:mb-0 sm:flex-col sm:justify-start sm:gap-2">
        <h2 className={`text-base font-semibold ${quiet ? "text-ink2" : ""}`}>
          {title}
          <Count n={count} />
        </h2>
        {add}
      </div>
      <div className="min-w-0">{children}</div>
      {beside ? (
        // Overflows the pencil's column to the left, just above where the content's second line starts
        <div className="absolute top-4 right-0 flex items-center justify-end gap-2 self-start sm:static sm:-mt-3">
          {beside}
          {edit && <div className={editOnHover ? hoverOnly : ""}>{edit}</div>}
        </div>
      ) : (
        edit && <div className={`absolute top-4 right-0 sm:static sm:-mt-1.5 ${editOnHover ? hoverOnly : ""}`}>{edit}</div>
      )}
    </section>
  );
}

// A full-width section title over a ruled list, for pages without a label column (an event's teams and people).
// `action` sits at the right of the title.
export function SectionTitle({ title, count, action, as: Tag = "h2" }: { title: string; count?: number; action?: ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line2 pb-3">
      <Tag className="text-lg font-semibold">
        {title}
        <Count n={count} />
      </Tag>
      {action}
    </div>
  );
}
