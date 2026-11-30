"use client";

import { useActionState } from "react";
import { report, type SaveResult } from "@/app/actions";
import { REPORT_NOTE_MAX, REPORT_REASONS, reasonLabel, type ReportKind } from "@/lib/reports";
import { Combobox, ErrorText, SubmitButton, Textarea } from "@/components/ui";
import { useTranslations } from "next-intl";

// A quiet "Report" link at the foot of a profile, team or event page. It opens a reason and an optional note;
// once sent it says what you reported it as. Admins see reports in /admin.
export function ReportLink({ kind, targetId, myReport }: { kind: ReportKind; targetId: string; myReport: string | null }) {
  const t = useTranslations();
  const [state, formAction] = useActionState<SaveResult, FormData>(report.bind(null, kind, targetId), {});
  if (myReport) return <p>{t("report.reported", { kind, reason: reasonLabel(kind, myReport, t).toLowerCase() })}</p>;
  return (
    <details className="group">
      <summary className="cursor-pointer list-none hover:text-foreground [&::-webkit-details-marker]:hidden">{t("report.report", { kind })}</summary>
      <form action={formAction} className="mt-3 flex max-w-dialog flex-col gap-2">
        <Combobox name="reason" label={t("report.wrong")} placeholder={t("report.wrongQ")} small options={REPORT_REASONS[kind].map((value) => ({ value, label: reasonLabel(kind, value, t) }))} />
        <Textarea name="note" aria-label={t("report.extra")} placeholder={t("report.extra")} maxLength={REPORT_NOTE_MAX} rows={2} className="text-sm" />
        <SubmitButton variant="secondary" size="sm" className="self-start">{t("report.send")}</SubmitButton>
        {state.error && <ErrorText under>{state.error}</ErrorText>}
      </form>
    </details>
  );
}
