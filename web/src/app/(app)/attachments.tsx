"use client";

import { BadgeCheck, Paperclip } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { removeAttachment } from "@/app/actions";
import { attachmentHref, type Attachment } from "@/lib/attachments";
import { Button, ErrorText, Icon, Popover } from "@/components/ui";
import { useTranslations } from "next-intl";

function Item({ item: a, view, removable }: { item: Attachment; view: string; removable: boolean }) {
  const t = useTranslations("attach");
  const [error, setError] = useState("");
  const [removing, startRemove] = useTransition();
  const details = [a.issuer, a.year, a.visibility !== "public" && a.target_type !== "entry" && t(a.visibility)].filter(Boolean).join(" · ");
  const remove = () =>
    confirm(t("removeConfirm")) &&
    startRemove(async () => {
      setError((await removeAttachment(a.id)).error ?? "");
    });
  return (
    <li className="flex flex-col gap-0.5 border-b border-border py-2 first:pt-0 last:border-b-0 last:pb-0">
      <span className="text-sm font-medium break-words">{a.title}</span>
      {details && <span className="text-meta text-ink2">{details}</span>}
      <span className="flex items-center gap-4">
        <a href={attachmentHref(a)} target="_blank" rel="noreferrer" aria-label={t("openNamed", { action: view, name: a.title })} className="text-sm font-medium text-accent hover:underline">
          {view}
        </a>
        {removable && (
          <Button type="button" variant="bare" onClick={remove} pending={removing} aria-label={t("removeNamed", { name: a.title })} className="text-sm text-ink2 hover:text-danger">
            {t("remove")}
          </Button>
        )}
      </span>
      {error && <ErrorText>{error}</ErrorText>}
    </li>
  );
}

// `removable`: which of them the viewer may remove from this list. `view`: what "Open" reads.
export function AttachmentList({ items, removable, view }: { items: Attachment[]; removable?: (a: Attachment) => boolean; view?: string }) {
  const t = useTranslations("attach");
  return (
    <ul className="w-full">
      {items.map((a) => <Item key={a.id} item={a} view={view ?? t("open")} removable={removable?.(a) ?? false} />)}
    </ul>
  );
}

// A paperclip with how many an item has; it opens the list. Nothing when there are none.
export function Attachments({ items = [] }: { items?: Attachment[] }) {
  const t = useTranslations("attach");
  if (items.length === 0) return null;
  return (
    <span>
      <Popover
        label={t("count", { n: items.length })}
        className="pressable inline-flex items-center gap-1 rounded-sm text-sm text-ink2 hover:text-accent"
        button={<><Icon icon={Paperclip} /><span className="tabular-nums">{items.length}</span></>}
      >
        <AttachmentList items={items} />
      </Popover>
    </span>
  );
}

// A skill chip with certificates: the whole chip opens them
export function CertifiedSkill({ skill, items, own, children }: { skill: string; items: Attachment[]; own: boolean; children: ReactNode }) {
  const t = useTranslations("attach");
  return (
    <Popover
      label={t("certificatesOf", { skill })}
      className="pressable flex items-center gap-2 text-left hover:text-accent"
      button={<><Icon icon={BadgeCheck} className="text-accent" /><span>{children}</span></>}
    >
      <AttachmentList items={items} view={t("view")} removable={own ? () => true : undefined} />
    </Popover>
  );
}
