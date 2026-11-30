"use client";

import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { openSpotTitle } from "@/lib/roles";
import { Avatar, type AvatarRing } from "./avatar";
import { Icon } from "./icon";
import { MonoLabel } from "./mono-label";
import { useLocale, useTranslations } from "next-intl";
import { label } from "@/i18n/t";

export type Slot = {
  // Stays the same when the slot is filled
  id: string;
  role: string;
  filled: boolean;
  // Who's in it. A filled slot can have none, when their profile can't be read.
  member?: { id: string; name: string; avatar_url: string; ring?: AvatarRing; you?: boolean };
  // Shown under a large slot, outside its link: headline, contact
  details?: ReactNode;
};

// What `wrapOpen` gets to build an open slot's link or button from
export type OpenSlot = { role: string; title: string; className: string; children: ReactNode };

// A team as a row of equal seats (DESIGN.md): filled ones show the member with their role under the photo, open ones
// are dashed outlines with a plus and the role, named in the "Open" line above, with how many spots are filled below.
// `closed`: the team's event is over, so open slots aren't recruiting.
// A slot that's filled while it's on screen drops its photo into place; nothing animates on load.
// `lg` is the team page's: a grid, with each member's name and `details` under their slot.
// `wrapMember` puts a filled slot in a link, and `wrapOpen` makes an open one clickable (null: it stays as it is);
// both come from the app's TeamRowSlots.
export function TeamSlots({ slots, size = "sm", closed = false, wrapMember, wrapOpen }: {
  slots: Slot[];
  size?: "sm" | "lg";
  closed?: boolean;
  wrapMember?: (memberId: string, content: ReactNode) => ReactNode;
  wrapOpen?: (slot: OpenSlot) => ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const name = (s: Slot) => (s.member?.you ? t("ui.you") : s.member ? s.member.name || t("common.unnamed") : t("ui.unavailable"));
  const roleName = (role: string) => label(t, "roles", role);
  // Slots seen open here: one of these that's filled now has just been filled
  const [wasOpen, setWasOpen] = useState<ReadonlySet<string>>(new Set());
  const unseen = slots.filter((s) => !s.filled && !wasOpen.has(s.id));
  if (unseen.length > 0) setWasOpen(new Set([...wasOpen, ...unseen.map((s) => s.id)]));

  const large = size === "lg";
  const filled = slots.filter((s) => s.filled).length;
  const type = large ? "text-meta" : "text-xs";
  const box = large ? "h-20" : "h-12";
  const open = closed ? [] : slots.filter((s) => !s.filled);

  function openSlot(role: string) {
    const children = (
      <>
        {!closed && <Icon icon={Plus} />}
        <span className={`line-clamp-2 leading-tight break-words ${type}`}>{roleName(role)}</span>
        <span className="sr-only">{closed ? t("ui.notRecruiting") : t("ui.open")}</span>
      </>
    );
    const look = `flex flex-col items-center justify-center rounded-md border border-dashed px-1 text-center ${large ? "w-28" : "w-full"} ${box} ${closed ? "border-border text-muted" : "border-line2 text-ink2"}`;
    const title = closed ? undefined : openSpotTitle(role, t, locale);
    const clickable = title && wrapOpen?.({ role, title, children, className: `${look} transition-colors hover:border-accent hover:text-accent` });
    return clickable || <span title={title} className={look}>{children}</span>;
  }

  return (
    <div className={`flex flex-col ${large ? "gap-3" : "gap-2"}`}>
      {open.length > 0 && <MonoLabel as="p" tone="muted">{t("ui.openRoles", { roles: open.map((s) => roleName(s.role)).join(", ") })}</MonoLabel>}
      <ul aria-label={t("ui.teamSlots")} className={large ? "grid grid-cols-2 items-start gap-x-4 gap-y-6 sm:grid-cols-4" : "flex flex-wrap items-start gap-2"}>
        {slots.map((s) => {
          const content = (
            <>
              <span className={`flex items-center justify-center ${box} ${wasOpen.has(s.id) ? "animate-slot-in" : ""}`}>
                <Avatar url={s.member?.avatar_url ?? ""} name={s.member?.name ?? ""} size={large ? "2xl" : "xl"} ring={s.member?.ring ?? null} />
              </span>
              {!large && <span className="sr-only">{name(s)}, </span>}
              <span className={`line-clamp-2 w-full text-center leading-tight break-words ${type} ${s.member?.you ? "font-semibold text-accent" : "text-ink2"}`}>{roleName(s.role)}</span>
              {large && <span className="w-full text-center text-base font-semibold break-words">{name(s)}</span>}
            </>
          );
          const column = "flex w-full flex-col items-center gap-1";
          return (
            <li key={s.id} className={`flex flex-col ${large ? "min-w-0 items-center gap-0.5 text-center" : "w-18"}`}>
              {s.filled ? (
                s.member && wrapMember ? (
                  wrapMember(s.member.id, content)
                ) : (
                  <span className={column}>{content}</span>
                )
              ) : (
                openSlot(s.role)
              )}
              {large && s.details}
            </li>
          );
        })}
      </ul>
      <p className="text-meta text-muted">{t("ui.filled", { filled, total: slots.length })}</p>
    </div>
  );
}
