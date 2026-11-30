import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("opportunities");
  return <p className="text-sm text-muted">{t("notFound")}</p>;
}
