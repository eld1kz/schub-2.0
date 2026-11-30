"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { confirmTwoFactor, removeTwoFactor, startTwoFactor, type SaveResult, type TwoFactorSetup } from "@/app/actions";
import { qrPath } from "@/lib/story";
import { CodeField } from "../code-field";
import { Button, ErrorText, SubmitButton } from "@/components/ui";
import { useTranslations } from "next-intl";

// Two-factor authentication: off, setting it up (a QR code for an authenticator app, then its first code), or on
// (turning it off takes a current code). `on` comes from the server, so finishing either way re-renders this.
export function TwoFactor({ on }: { on: boolean }) {
  return on ? <TurnOff /> : <SetUp />;
}

function SetUp() {
  const t = useTranslations("settings");
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [starting, start] = useTransition();
  if (!setup?.factorId) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-base text-ink2">{t("offText")}</p>
        <Button type="button" variant="secondary" pending={starting} onClick={() => start(async () => setSetup(await startTwoFactor()))} className="w-fit">
          {t("setUp")}
        </Button>
        {setup?.error && <ErrorText size="sm">{setup.error}</ErrorText>}
      </div>
    );
  }
  return <Confirm factorId={setup.factorId} uri={setup.uri ?? ""} secret={setup.secret ?? ""} />;
}

function Confirm({ factorId, uri, secret }: { factorId: string; uri: string; secret: string }) {
  const t = useTranslations("settings");
  const [state, action] = useActionState<SaveResult, FormData>(confirmTwoFactor.bind(null, factorId), {});
  const codeId = useId();
  const { size, d } = qrPath(uri);
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-base text-ink2">{t("scan")}</p>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={t("qr")} shapeRendering="crispEdges" className="h-28 w-28 rounded-sm bg-qr-paper">
        <path d={d} className="fill-qr-ink" />
      </svg>
      <p className="text-sm text-ink2">
        {t.rich("cantScan", { code: () => <code data-testid="totp-secret" className="font-mono text-foreground break-all">{secret}</code> })}
      </p>
      <CodeField id={codeId} />
      {state.error && <ErrorText size="sm">{state.error}</ErrorText>}
      <SubmitButton className="w-fit">{t("turnOn")}</SubmitButton>
    </form>
  );
}

function TurnOff() {
  const t = useTranslations("settings");
  const [state, action] = useActionState<SaveResult, FormData>(removeTwoFactor, {});
  const codeId = useId();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base">{t.rich("on", { b: (c) => <span className="font-medium">{c}</span>, s: (c) => <span className="text-ink2">{c}</span> })}</p>
      <details>
        <summary className="w-fit cursor-pointer list-none text-sm text-ink2 hover:text-foreground [&::-webkit-details-marker]:hidden">{t("turnOffSummary")}</summary>
        <form action={action} className="mt-3 flex flex-col gap-3">
          <CodeField id={codeId} label={t("currentCode")} />
          {state.error && <ErrorText size="sm">{state.error}</ErrorText>}
          <SubmitButton variant="secondary" className="w-fit">{t("turnOff")}</SubmitButton>
        </form>
      </details>
    </div>
  );
}
