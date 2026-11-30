import { describe, expect, it } from "vitest";
import { byTarget, fileType, type Attachment } from "./attachments";

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...Buffer.from(p, "latin1")] : p)));

describe("fileType", () => {
  it("knows PDF, PNG, JPG and WebP by their first bytes", () => {
    expect(fileType(bytes("%PDF-1.7\n"))).toBe("pdf");
    expect(fileType(bytes([0x89], "PNG\r\n", [0x1a, 0x0a, 0]))).toBe("png");
    expect(fileType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(fileType(bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 "))).toBe("webp");
  });

  it("refuses everything else", () => {
    for (const other of ["", "%PDF", "<html><script>", "<svg xmlns=", "GIF89a", "PK\u0003\u0004", "RIFF0000WAVE", " %PDF-1.7"]) {
      expect(fileType(bytes(other)), other).toBeNull();
    }
  });
});

describe("byTarget", () => {
  it("groups one kind of item by id", () => {
    const a = (target_type: Attachment["target_type"], target_id: string) => ({ target_type, target_id }) as Attachment;
    expect(byTarget([a("skill", "React"), a("project", "1"), a("skill", "React")], "skill")).toEqual({ React: [a("skill", "React"), a("skill", "React")] });
  });
});
