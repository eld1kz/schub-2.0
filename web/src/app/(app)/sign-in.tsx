"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { useTranslations } from "next-intl";

// Goes to /login, which brings people back to this page after they sign in
export function SignInButton({ label, className = buttonClass() }: { label?: string; className?: string }) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const next = pathname + (search ? `?${search}` : "");
  return <Link prefetch={false} href={`/login?next=${encodeURIComponent(next)}`} className={className}>{label ?? t("signIn")}</Link>;
}

// Shown in place of a form guests can't use
export function SignInPrompt({ text }: { text: string }) {
  return (
    <div className="max-w-phone space-y-3 rounded-md border border-border p-4">
      <p className="text-sm">{text}</p>
      <SignInButton />
    </div>
  );
}
