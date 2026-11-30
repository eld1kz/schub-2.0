import type { useTranslations } from "next-intl";

// The translator for every namespace, as useTranslations() and getTranslations() give it: what text helpers take
export type T = ReturnType<typeof useTranslations<never>>;
export type MessageKey = Parameters<T>[0];

// A stored value's name in the reader's language. The database keeps the English value; anything that isn't on the
// list (a role someone typed in before the list existed) is shown as written.
export function label(t: T, list: string, value: string) {
  const key = `lists.${list}.${value}` as MessageKey;
  return !value.includes(".") && t.has(key) ? t(key) : value;
}
