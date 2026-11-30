import type en from "../../messages/en.json";
import type { Locale } from "./locale";

// Makes a key that isn't in en.json a type error
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof en;
  }
}
