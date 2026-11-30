"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pop, TabUnderline } from "@/components/ui";
import { useTranslations } from "next-intl";

type Counts = Record<string, number>;

const tabs = [
  { href: "/people", label: "People" },
  { href: "/teams", label: "Teams" },
  { href: "/opportunities", label: "Opportunities" },
] as const;

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

// Counts that open a page of their own: pending connection requests go straight to the Requests tab,
// applicants to review and invitations to answer to Your teams
const countLinks: Record<string, { href: string; label: "requestsCount" | "waitingCount" }> = {
  "/people": { href: "/people/requests", label: "requestsCount" },
  "/teams": { href: "/teams/mine", label: "waitingCount" },
};

function Count({ n }: { n?: number }) {
  return n ? <Pop value={n} className="ml-1 font-semibold text-accent tabular-nums" /> : null;
}

// A tab's count: a link of its own when it has a page, otherwise part of the tab's label
function CountLink({ tab, n }: { tab: string; n?: number }) {
  const t = useTranslations("nav");
  const link = countLinks[tab];
  if (!n || !link) return null;
  return (
    <Link href={link.href} aria-label={t(link.label, { n })} className="ml-1 font-semibold text-accent tabular-nums hover:underline">
      <Pop value={n} />
    </Link>
  );
}

// Desktop: tabs in the top bar, the current one underlined
export function NavTabs({ counts = {} }: { counts?: Counts }) {
  const nav = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav className="relative hidden h-15 gap-6 text-sm font-medium text-ink2 sm:flex [&[data-slides]_a]:shadow-none">
      {tabs.map((t) => (
        <span key={t.href} className="flex items-center">
          <Link
            href={t.href}
            aria-current={isActive(pathname, t.href) ? "page" : undefined}
            className="flex h-full items-center transition-colors hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:shadow-tab"
          >
            {nav(t.label)}
            {!countLinks[t.href] && <Count n={counts[t.href]} />}
          </Link>
          <CountLink tab={t.href} n={counts[t.href]} />
        </span>
      ))}
      <TabUnderline />
    </nav>
  );
}

// Phones: the same tabs plus your profile, pinned to the bottom of the screen
export function TabBar({ counts = {}, profileHref }: { counts?: Counts; profileHref: string }) {
  const nav = useTranslations("nav");
  const pathname = usePathname();
  const all = [{ href: profileHref, label: "Profile" as const }, ...tabs];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-background pb-safe text-xs font-medium text-muted sm:hidden">
      {all.map((t) => (
        <span key={t.label} className="flex items-center justify-center">
          <Link
            href={t.href}
            aria-current={isActive(pathname, t.href) || (t.label === "Profile" && pathname === "/profile") ? "page" : undefined}
            className="flex h-16 items-center aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
          >
            {nav(t.label)}
            {!countLinks[t.href] && <Count n={counts[t.href]} />}
          </Link>
          <CountLink tab={t.href} n={counts[t.href]} />
        </span>
      ))}
    </nav>
  );
}
