"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { messageHandlers } from "./errors";
import type { Locale } from "./locale";

// The messages are part of the app's scripts, which the CDN serves. Passed down as a prop, all of them were in every
// page the server sent (about 20 KB compressed). Both languages come along, so nothing has to wait for one to load.
const messages = { en, ru };

// The error handlers are functions, which a server component can't pass to the browser. The locale and time
// zone come from the layout: next-intl only fills them in for its own provider.
export function IntlProvider({ locale, ...props }: Omit<ComponentProps<typeof NextIntlClientProvider>, "messages" | "locale"> & { locale: Locale }) {
  return <NextIntlClientProvider {...props} locale={locale} messages={messages[locale]} {...messageHandlers} />;
}
