import en from "../../messages/en.json";
import type { T } from "@/i18n/t";

// The database's own refusals are written for people, in English: this says them in the reader's language. Anything
// it doesn't know is shown as it came.
const keys = new Map(Object.entries(en.dbErrors).map(([key, message]) => [message, key as keyof typeof en.dbErrors]));

export function dbError(message: string, t: T) {
  const key = keys.get(message);
  return key ? t(`dbErrors.${key}`) : message;
}
