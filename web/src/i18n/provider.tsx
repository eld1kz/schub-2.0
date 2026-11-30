"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { messageHandlers } from "./errors";

// The error handlers are functions, which a server component can't pass to the browser. The locale, messages and time
// zone come from the layout: next-intl only fills them in for its own provider.
export function IntlProvider(props: ComponentProps<typeof NextIntlClientProvider>) {
  return <NextIntlClientProvider {...props} {...messageHandlers} />;
}
