"use client";

import { useEffect, useState, useTransition, type KeyboardEvent } from "react";
import { addAttachmentLink, finishAttachmentUpload, startAttachmentUpload, type SaveResult } from "@/app/actions";
import { ATTACHMENT_TITLE_MAX, FILE_MAX, FILE_TYPES, VISIBILITIES, fileType, type Attachment, type AttachmentTarget, type Visibility } from "@/lib/attachments";
import { browserClient } from "@/lib/supabase/client";
import { Button, Combobox, ErrorText, FieldLabel, Input, Modal, ModalHeader, buttonClass } from "@/components/ui";
import { AttachmentList } from "./attachments";
import { useTranslations } from "next-intl";

export type Draft = { title: string; issuer: string; year: string; url: string; visibility: Visibility; file: File | null };

const emptyDraft: Draft = { title: "", issuer: "", year: "", url: "", visibility: "public", file: null };

// Adds what was typed: a link directly, or a file in three steps (an address to upload to, the upload straight to
// Storage, then the server's check of what's in it)
export function useAttach() {
  const t = useTranslations("errors");
  return async (type: AttachmentTarget, id: string, { file, url, ...meta }: Draft): Promise<SaveResult> => {
    if (!file && !url.trim()) return { error: t("attachNeeds") };
    if (!file) return addAttachmentLink(type, id, { ...meta, url });
    if (file.size > FILE_MAX) return { error: t("fileTooBig") };
    // What's in it, not what it's called; the server looks again
    const found = fileType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (!found) return { error: t("fileWrong") };
    const start = await startAttachmentUpload(type, id, found, file.size);
    if (!start.path || !start.token) return { error: start.error ?? t("attachFailed") };
    const { error } = await browserClient().storage.from("attachments").uploadToSignedUrl(start.path, start.token, new Blob([file], { type: FILE_TYPES[found] }));
    if (error) return { error: t("attachFailed") };
    return finishAttachmentUpload(type, id, start.path, { ...meta, title: meta.title.trim() || file.name });
  };
}

// The fields of one link or file. They have no names, so a form around them doesn't post them. `personal`: the owner
// picks who sees it; a team's attachments are always the team's.
export function AttachmentFields({ personal, onChange }: { personal: boolean; onChange: (draft: Draft) => void }) {
  const t = useTranslations("attach");
  const [draft, setDraft] = useState(emptyDraft);
  // Whoever holds the draft starts from empty fields again too
  useEffect(() => onChange(draft), [draft, onChange]);
  const set = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));
  const text = (key: "title" | "issuer" | "year" | "url", max: number, placeholder = "") => (
    <label className="block">
      <FieldLabel as="span" quiet>{t(key)}</FieldLabel>
      <Input value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} maxLength={max} placeholder={placeholder} inputMode={key === "year" ? "numeric" : undefined} />
    </label>
  );
  return (
    <div className="space-y-3">
      {text("title", ATTACHMENT_TITLE_MAX)}
      <div className="grid grid-cols-fill-short gap-3">
        {text("issuer", ATTACHMENT_TITLE_MAX)}
        {text("year", 4)}
      </div>
      {text("url", 2000, "https://")}
      <label className="block">
        <FieldLabel as="span" quiet>{t("file")}</FieldLabel>
        <Input type="file" accept={Object.values(FILE_TYPES).join(",")} onChange={(e) => set({ file: e.target.files?.[0] ?? null })} />
      </label>
      <p className="text-meta text-muted">{t("fileHint")}</p>
      {personal ? (
        <div>
          <FieldLabel as="span" quiet>{t("visibility")}</FieldLabel>
          <Combobox label={t("visibility")} value={draft.visibility} onChange={(v) => set({ visibility: v as Visibility })} options={VISIBILITIES.map((v) => ({ value: v, label: t(v) }))} />
        </div>
      ) : (
        <p className="text-meta text-ink2">{t("teamOnly")}</p>
      )}
    </div>
  );
}

type PanelProps = {
  targetType: AttachmentTarget;
  targetId: string;
  items: Attachment[];
  // Set when only this person's can be removed; otherwise all (your own item, or your team's)
  onlyOwner?: string;
};

// An item's attachments and "Attach", for its edit modal. It saves by itself, apart from the form around it.
export function AttachPanel({ targetType, targetId, items, onlyOwner }: PanelProps) {
  const t = useTranslations("attach");
  const attach = useAttach();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState("");
  const [saving, startSave] = useTransition();

  const add = () =>
    startSave(async () => {
      const result = await attach(targetType, targetId, draft);
      setError(result.error ?? "");
      if (!result.error) setAdding(false);
    });
  // Enter here adds the attachment instead of saving the form around it
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement) || e.target.type === "file") return;
    e.preventDefault();
    if (!saving) add();
  };

  return (
    <div className="flex flex-col items-start gap-3" onKeyDown={onKeyDown}>
      {items.length > 0 && <AttachmentList items={items} removable={(a) => !onlyOwner || a.owner_id === onlyOwner} />}
      {adding ? (
        <div className="w-full space-y-3">
          <AttachmentFields personal={targetType !== "entry"} onChange={setDraft} />
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={add} pending={saving}>{t("add")}</Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => setAdding(false)}>{t("cancel")}</Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => { setError(""); setAdding(true); }} className={buttonClass({ variant: "secondary", size: "sm" })}>
          {t("attach")}
        </button>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

// A team entry's attachments in a modal of their own, from the team page and the room. `name`: what they're for.
export function AttachDialog({ name, ...panel }: PanelProps & { name: string }) {
  const t = useTranslations("attach");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("attachTo", { name })} className={buttonClass({ variant: "secondary", size: "sm" })}>
        {t("attach")}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={t("attachTo", { name })}>
        <ModalHeader title={t("attachments")} onClose={() => setOpen(false)} />
        <div className="flex flex-col gap-3 px-4 py-4 sm:px-6">
          <AttachPanel {...panel} />
        </div>
      </Modal>
    </>
  );
}
