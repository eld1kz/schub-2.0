import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config } from "./proxy";

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

describe("the proxy matcher", () => {
  it("skips static files and the share images", () => {
    for (const path of ["/_next/static/chunks/a.js", "/_next/image?url=x", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/icon-192.png", "/icon-512.png", "/manifest.webmanifest", "/robots.txt", "/teams/abc/og.png?v=1", "/teams/abc/story.png?theme=dark"]) {
      expect(matches(path), path).toBe(false);
    }
  });

  it("runs on pages, and on every /admin address", () => {
    for (const path of ["/", "/people", "/teams/abc", "/teams/abc?ref=story", "/teams/abc/share", "/people/preview/abc", "/auth/callback", "/admin", "/admin/people/x.png", "/admin/events/robots.txt"]) {
      expect(matches(path), path).toBe(true);
    }
  });
});
