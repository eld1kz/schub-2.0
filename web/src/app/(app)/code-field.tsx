import { Field, Input } from "@/components/ui";
import { useTranslations } from "next-intl";

// The 6-digit code from an authenticator app: in two-factor setup (/settings) and the admin code screen
export function CodeField({ id, label }: { id: string; label?: string }) {
  const t = useTranslations("settings");
  return (
    <Field id={id} label={label ?? t("code")}>
      <Input
        id={id}
        name="code"
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        placeholder="123 456"
        className="max-w-note font-mono"
      />
    </Field>
  );
}
