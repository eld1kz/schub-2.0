import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { LOCALE_COOKIE, isLocale, requestLocale } from "./locale";
import { messageHandlers } from "./errors";

// `locale` is passed when something is drawn in a language other than the visitor's (the share images)
export default getRequestConfig(async ({ locale: asked }) => {
  const locale = isLocale(asked) ? asked : requestLocale((await cookies()).get(LOCALE_COOKIE)?.value, (await headers()).get("accept-language"));
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "UTC",
    ...messageHandlers,
  };
});
