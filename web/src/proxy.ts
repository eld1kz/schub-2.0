import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { tooManySkills } from "./app/(app)/people/people-query";

const isAdminPath = (path: string) => path === "/admin" || path.startsWith("/admin/");

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // More skills than the page offers (people-query.ts): only crawlers and old links ask. A few bytes instead of a
  // page; a browser moves on to the unfiltered list.
  if (request.nextUrl.pathname === "/people" && tooManySkills(request.nextUrl.searchParams.get("skills"))) {
    return new NextResponse('<meta http-equiv="refresh" content="0;url=/people">', { status: 404, headers: { "Content-Type": "text/html", "X-Robots-Tag": "noindex, nofollow" } });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Refreshes the session cookie; must run before the response is returned.
  // Visitors without a session browse read-only, with no account (supabase/public-read.sql).
  const { data } = await supabase.auth.getClaims();
  const { pathname, searchParams } = request.nextUrl;

  // The admin area: an extra layer only. Every page and action checks again (lib/admin.ts), and so does the
  // database. Anyone who isn't an admin gets the not-found page with a real 404, as for any address that doesn't
  // exist (a page's own notFound() comes after its first bytes are sent, so its status stays 200).
  if (isAdminPath(pathname)) {
    const signedIn = Boolean(data?.claims.sub) && data?.claims.is_anonymous !== true;
    if (!signedIn || (await supabase.rpc("admin_access")).data === "none") {
      const notFound = NextResponse.rewrite(new URL("/404", request.url));
      response.cookies.getAll().forEach((cookie) => notFound.cookies.set(cookie));
      response = notFound;
    }
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  // A team page opened from a story image's QR code or a shared link: counted per day, nothing about who
  // (supabase/admin.sql). Only real page loads, not the app's own prefetches and navigations.
  const ref = searchParams.get("ref");
  // Only the server knows the secret count_visit asks for; without it nothing is counted.
  const secret = process.env.VISIT_SECRET;
  if (secret && (ref === "story" || ref === "link") && /^\/teams\/[^/]+$/.test(pathname) && request.method === "GET" && !request.headers.has("rsc")) {
    event.waitUntil(Promise.resolve(supabase.rpc("count_visit", { source: ref, secret })));
  }

  return response;
}

// Static files and the share images need no session, so they skip the proxy. The images also must not: a refreshed
// session's cookie on one would stop the CDN caching it. Named one by one, so no /admin address can slip past.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon\\.png|icon-192\\.png|icon-512\\.png|manifest\\.webmanifest|robots\\.txt|teams/[^/]+/(?:og|story)\\.png).*)",
  ],
};
