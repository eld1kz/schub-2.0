"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// A list of sibling pages, each its own route (settings). From sm up it's a column beside the page; on phones it is
// the page itself at `listAt` and hidden on the pages under it (those show a back link to `listAt`).
// `listAt` also counts as the first item, so the list has a current page there.
export function SideNav({ label, items, listAt }: { label: string; items: { href: string; label: string }[]; listAt: string }) {
  const pathname = usePathname();
  const current = pathname === listAt ? items[0]?.href : pathname;
  return (
    <nav aria-label={label} className={`${pathname === listAt ? "" : "hidden"} sm:block`}>
      <ul className="flex flex-col border-t border-line2 sm:border-t-0">
        {items.map((i) => (
          <li key={i.href} className="border-b border-border sm:border-b-0">
            <Link
              prefetch={false}
              href={i.href}
              aria-current={i.href === current ? "page" : undefined}
              className="flex items-center justify-between py-3 text-base font-medium text-ink2 transition-colors hover:text-foreground aria-[current=page]:sm:text-foreground sm:py-1.5"
            >
              {i.label}
              <span aria-hidden className="text-muted sm:hidden">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
