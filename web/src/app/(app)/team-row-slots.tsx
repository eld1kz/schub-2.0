"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { PersonLink } from "./person-link";
import { ApplyButton } from "./teams/[id]/apply-button";
import { Modal, ModalGrabber, ModalHeader, TeamSlots, type OpenSlot, type Slot } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

// What clicking an open slot does for whoever is looking: go to the team (signing in first when signed out), ask to
// join for the role, or, for the owner, see who to invite. `picked`: the role from ?role=, opened on arrival.
export type OpenSlotAction =
  | { kind: "link"; teamId: string; guest: boolean }
  | { kind: "apply"; teamId: string; teamTitle: string; picked?: string }
  | { kind: "invite"; panels: Record<string, ReactNode>; picked?: string };

// A team's slots in the app: each member links to their profile, with the hover preview
export function TeamRowSlots({ open, ...props }: { slots: Slot[]; size?: "sm" | "lg"; closed?: boolean; open?: OpenSlotAction }) {
  const t = useTranslations("teams");
  const root = useTranslations();
  const picked = open && open.kind !== "link" ? open.picked : undefined;
  const dialog = useRef<HTMLDialogElement>(null);
  const [invite, setInvite] = useState({ role: picked ?? "", open: open?.kind === "invite" && picked !== undefined && Object.hasOwn(open.panels, picked) });

  function wrapOpen({ role, children, ...element }: OpenSlot) {
    if (!open) return null;
    if (open.kind === "link") {
      const page = `/teams/${open.teamId}?role=${encodeURIComponent(role)}`;
      return (
        <Link prefetch={false} {...element} href={open.guest ? `/login?next=${encodeURIComponent(page)}` : page} aria-label={t("slotLink", { what: open.guest ? t("signInToAsk") : t("openSpotShort"), role: label(root, "roles", role) })}>
          {children}
        </Link>
      );
    }
    if (open.kind === "apply") {
      return <ApplyButton teamId={open.teamId} teamTitle={open.teamTitle} role={role} defaultOpen={open.picked === role} custom={{ ...element, label: t("askToJoinAs", { role: label(root, "roles", role) }), children }} />;
    }
    if (!Object.hasOwn(open.panels, role)) return null;
    return (
      <button {...element} type="button" aria-label={t("inviteAs", { role: label(root, "roles", role) })} onClick={() => setInvite({ role, open: true })}>
        {children}
      </button>
    );
  }

  return (
    <>
      <TeamSlots
        {...props}
        wrapOpen={wrapOpen}
        wrapMember={(id, content) => (
          <PersonLink id={id} className="flex w-full flex-col items-center gap-1 rounded-md">
            {content}
          </PersonLink>
        )}
      />
      {open?.kind === "invite" && (
        <Modal open={invite.open} dialogRef={dialog} label={t("invitePeople", { role: label(root, "roles", invite.role) })} onClose={() => setInvite((i) => ({ ...i, open: false }))}>
          <ModalGrabber />
          <ModalHeader title={t("invitePeople", { role: label(root, "roles", invite.role) })} onClose={() => dialog.current?.close()} />
          <div className="px-4 pt-4 sm:px-2">{open.panels[invite.role]}</div>
        </Modal>
      )}
    </>
  );
}
