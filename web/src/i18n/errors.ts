import type { IntlError } from "next-intl";

// A missing or broken message is logged, and shows as "⟦key⟧" where tests look for it (tests/e2e/i18n.spec.ts)
export const messageHandlers = {
  onError: (error: IntlError) => console.error(`i18n: ${error.message}`),
  getMessageFallback: ({ namespace, key }: { namespace?: string; key: string }) => `⟦${[namespace, key].filter(Boolean).join(".")}⟧`,
};
