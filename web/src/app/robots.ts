import type { MetadataRoute } from "next";

// Crawlers that collect for AI training or SEO databases: nothing here is for them
const unwanted = ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "Applebot-Extended", "Bytespider", "Amazonbot", "meta-externalagent", "PetalBot", "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "DataForSeoBot"];

// Search engines and link previews may read the public pages and share images. The rest is sign-in, members' own
// pages, and filtered lists, which are endless. A "?" rule for everything would block the images' ?v= addresses.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: unwanted, disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/login", "/auth/", "/onboarding", "/settings", "/profile", "/attachments/", "/people/preview/", "/people/requests", "/people/connections", "/people?", "/teams?", "/opportunities?", "/teams/new", "/teams/mine", "/teams/*/room", "/teams/*/share", "/opportunities/new"],
      },
    ],
  };
}
