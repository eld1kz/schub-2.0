// The interface languages. No language in the URL: the choice is a cookie, and profiles.locale for members
// (supabase/locale.sql). What people write is never translated.
export const LOCALES = ["en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "locale";

// A year, kept on sign-out
export const localeCookie = { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" } as const;

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

// Browser languages whose readers get Russian on a first visit
const RUSSIAN = ["ru", "kk", "uz", "ky", "be"];

// Russian when the browser's most preferred language is one of those, else English
export function preferredLocale(acceptLanguage: string | null | undefined): Locale {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { language: tag.split("-")[0].toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((l) => l.language && l.q > 0)
    .sort((a, b) => b.q - a.q);
  return RUSSIAN.includes(ranked[0]?.language) ? "ru" : "en";
}

export const requestLocale = (cookie: string | undefined, acceptLanguage: string | null | undefined): Locale =>
  isLocale(cookie) ? cookie : preferredLocale(acceptLanguage);

// For Intl: dates and numbers as each language writes them
export const intlLocale = (locale: string) => (locale === "ru" ? "ru-RU" : "en-US");
