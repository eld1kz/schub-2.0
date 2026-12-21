import { notFound, redirect } from "next/navigation";
import { adminAccess } from "@/lib/admin";
import { localPath } from "@/lib/redirect";
import { VerifyForm } from "./verify-form";
import { ButtonLink, PageHeader } from "@/components/ui";
import { getTranslations } from "next-intl/server";

export const instant = false;

// An admin signed in without their second factor: "Enter your 6-digit code", or, with no authenticator yet,
// where to set one up. Anyone who isn't an admin gets the not-found page, like every /admin address.
export default async function AdminVerifyPage(props: PageProps<"/admin/verify">) {
  const t = await getTranslations("admin");
  const { next } = await props.searchParams;
  const back = localPath(typeof next === "string" ? next : "/admin");
  const { access } = await adminAccess();
  if (access === "none") notFound();
  if (access === "admin") redirect(back.startsWith("/admin") ? back : "/admin");

  return (
    <div className="mx-auto flex max-w-column flex-col gap-4 py-8">
      {access === "code" ? (
        <>
          <PageHeader title={t("enterCode")} description={t("codeNeeded")} />
          <VerifyForm next={back} />
        </>
      ) : (
        <>
          <PageHeader title={t("setUpFirst")} description={t("setUpHint")} />
          <ButtonLink href="/settings/security" className="w-fit">{t("goSettings")}</ButtonLink>
        </>
      )}
    </div>
  );
}
