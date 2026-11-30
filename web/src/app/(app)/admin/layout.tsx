import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// Never indexed (the proxy also sends X-Robots-Tag and no-store for every /admin address)
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("title")} · Schub`, robots: { index: false, follow: false } };
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
