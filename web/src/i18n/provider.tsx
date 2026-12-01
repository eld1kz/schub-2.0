"use client";

import { NextIntlClientProvider } from "next-intl";
import { use, type ComponentProps } from "react";
import { messageHandlers } from "./errors";
import type { Locale } from "./locale";

// The messages are a script the browser loads once and the CDN serves. Passed down as a prop, all of them were in
// every page the server sent (about 20 KB compressed).
const loaders = {
  en: () => import("../../messages/en.json"),
  ru: () => import("../../messages/ru.json"),
};
const loaded = new Map<Locale, Promise<ComponentProps<typeof NextIntlClientProvider>["messages"]>>();

function load(locale: Locale) {
  let messages = loaded.get(locale);
  if (!messages) {
    messages = loaders[locale]().then((m) => m.default);
    loaded.set(locale, messages);
  }
  return messages;
}

// The error handlers are functions, which a server component can't pass to the browser. The locale and time
// zone come from the layout: next-intl only fills them in for its own provider.
export function IntlProvider({ locale, ...props }: Omit<ComponentProps<typeof NextIntlClientProvider>, "messages" | "locale"> & { locale: Locale }) {
  return <NextIntlClientProvider {...props} locale={locale} messages={use(load(locale))} {...messageHandlers} />;
}
