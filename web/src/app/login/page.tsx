import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { localPath } from "@/lib/redirect";
import { PublicHeader } from "../public-header";
import { LanguageSwitch } from "../language-switch";
import { SignInOptions } from "../sign-in-options";
import { getTranslations } from "next-intl/server";

// Every sign-in option. `next` is the page to go back to; `error` is set when the last attempt failed.
export const instant = false;

export default async function LoginPage(props: PageProps<"/login">) {
  const t = await getTranslations();
  const params = await props.searchParams;
  const next = localPath(typeof params.next === "string" ? params.next : null);
  const { isGuest } = await requireUser();
  if (!isGuest) redirect(next);

  return (
    <>
      <PublicHeader />
      <main className="w-full px-4 pt-12 pb-20 sm:pt-20">
        <div className="mx-auto max-w-narrow">
          <h1 className="text-2xl font-semibold tracking-tight">{t("auth.title")}</h1>
          <p className="mt-2 text-base leading-normal text-ink2">{t("auth.newHere")}</p>
          <div className="mt-8">
            <SignInOptions next={next} error={params.error !== undefined} />
          </div>
          <div className="mt-8 flex justify-end border-t border-border pt-4">
            <LanguageSwitch />
          </div>
        </div>
      </main>
    </>
  );
}
