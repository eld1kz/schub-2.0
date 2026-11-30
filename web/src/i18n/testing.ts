import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import type { T } from "./t";

// For unit tests of helpers that write text
export const tEn = createTranslator({ locale: "en", messages: en }) as unknown as T;
export const tRu = createTranslator({ locale: "ru", messages: ru }) as unknown as T;
