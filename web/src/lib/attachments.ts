// Links and files attached to skills, projects, experience, awards and team entries (supabase/attachments.sql)

export const ATTACHMENT_TARGETS = ["skill", "project", "experience", "award", "entry"] as const;
export type AttachmentTarget = (typeof ATTACHMENT_TARGETS)[number];
export const isAttachmentTarget = (value: string): value is AttachmentTarget => (ATTACHMENT_TARGETS as readonly string[]).includes(value);

export const VISIBILITIES = ["public", "team", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const ATTACHMENT_TITLE_MAX = 120;
export const FILE_MAX = 5 * 1024 * 1024;
export const STORED_MAX = 50 * 1024 * 1024;

// The accepted files: their extension and type
export const FILE_TYPES = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;
export type FileType = keyof typeof FILE_TYPES;

export type Attachment = {
  id: string;
  owner_id: string;
  target_type: AttachmentTarget;
  target_id: string;
  kind: "link" | "file";
  title: string;
  issuer: string;
  year: number | null;
  url: string;
  visibility: Visibility;
};

export const attachmentColumns = "id, owner_id, target_type, target_id, kind, title, issuer, year, url, visibility";

// Where "Open" goes: a link itself, a file through /attachments/[id], which signs a short-lived address
export const attachmentHref = (a: Attachment) => (a.kind === "link" ? a.url : `/attachments/${a.id}`);

// By target id: a skill's name, or an item's id
export function byTarget(attachments: Attachment[], type: AttachmentTarget) {
  const grouped: Record<string, Attachment[]> = {};
  for (const a of attachments) if (a.target_type === type) (grouped[a.target_id] ??= []).push(a);
  return grouped;
}

// What a file is, by its first bytes: its name and declared type are only claims
export function fileType(bytes: Uint8Array): FileType | null {
  const has = (signature: number[], at = 0) => signature.every((byte, i) => bytes[at + i] === byte);
  if (has([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // %PDF-
  if (has([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (has([0xff, 0xd8, 0xff])) return "jpg";
  if (has([0x52, 0x49, 0x46, 0x46]) && has([0x57, 0x45, 0x42, 0x50], 8)) return "webp"; // RIFF....WEBP
  return null;
}
