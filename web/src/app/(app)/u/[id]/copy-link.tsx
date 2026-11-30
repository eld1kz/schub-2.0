"use client";

import { Link as LinkIcon } from "lucide-react";
import { buttonClass, useToast, Icon } from "@/components/ui";
import { useTranslations } from "next-intl";

export function CopyLinkButton({ path }: { path: string }) {
  const t = useTranslations("profile");
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(`${location.origin}${path}`).then(
          () => toast(t("linkCopied")),
          () => toast(t("copyFailed")),
        )
      }
      className={buttonClass({ variant: "secondary" })}
    >
      <Icon icon={LinkIcon} />
      {t("copy")}
    </button>
  );
}
