import { useLocale, useTranslations } from "next-intl";
import { setLocale } from "@/app/actions";
import { LOCALES } from "@/i18n/locale";
import { LanguageSwitch as Switch } from "@/components/ui";

// Each language is named in itself, whatever the page's language
const NAMES = { en: "English", ru: "Русский" };

export function LanguageSwitch() {
  const t = useTranslations("common");
  return <Switch label={t("interfaceLanguage")} current={useLocale()} action={setLocale} languages={LOCALES.map((value) => ({ value, name: NAMES[value] }))} />;
}
