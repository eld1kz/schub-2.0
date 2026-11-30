import { useTranslations } from "next-intl";
import Link from "next/link";

export default function NotFound() {
  const t = useTranslations("teams");
  return <p className="text-sm text-muted">{t.rich("gone", { a: (c) => <Link href="/teams" className="underline">{c}</Link> })}</p>;
}
