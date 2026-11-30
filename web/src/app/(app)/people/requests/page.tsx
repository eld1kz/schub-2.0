import { Inbox, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { respond, withdrawRequest } from "@/app/actions";
import { awardedIds } from "@/lib/awards";
import { isShown } from "@/lib/connections";
import { PersonRow } from "../person-row";
import { AnswerButtons, SubmitButton, ButtonLink, EmptyState, Section } from "@/components/ui";
import { getLocale, getTranslations } from "next-intl/server";
import { intlLocale } from "@/i18n/locale";

type Person = { name: string; headline: string; avatar_url: string; open_to_collaborate: boolean; hidden_at: string | null } | null;
type Request = { id: string; sender_id: string; receiver_id: string; created_at: string; sender: Person; receiver: Person };

export const instant = false;

const sent = (iso: string, locale: string) => new Date(iso).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", timeZone: "UTC" });

// Pending requests: the ones waiting on you, and the ones you sent. Accepting moves the person to Connections.
export default async function RequestsPage() {
  const t = await getTranslations("people");
  const locale = await getLocale();
  const { supabase, userId } = await requireUser();
  const [{ data }, awarded] = await Promise.all([
    supabase
      .from("connections")
      .select("id, sender_id, receiver_id, created_at, sender:profiles!sender_id(name, headline, avatar_url, open_to_collaborate, hidden_at), receiver:profiles!receiver_id(name, headline, avatar_url, open_to_collaborate, hidden_at)")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    awardedIds(supabase),
  ]);
  // People an admin hid are left out
  const pending = ((data ?? []) as unknown as Request[]).filter((c) => isShown(c.sender_id === userId ? c.receiver : c.sender));
  const received = pending.filter((c) => c.receiver_id === userId);
  const sentByMe = pending.filter((c) => c.sender_id === userId);

  if (pending.length === 0) {
    return (
      <EmptyState icon={UserPlus} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("find")}</ButtonLink>}>{t("nonePending")}</EmptyState>
    );
  }

  return (
    <div>
      <Section stacked title={t("received")} count={received.length}>
        {received.length === 0 ? (
          <EmptyState icon={Inbox} action={<ButtonLink href="/people/connections" variant="secondary" size="sm">{t("seeConnections")}</ButtonLink>}>{t("nothingWaiting")}</EmptyState>
        ) : (
          received.map((c) => (
            <PersonRow
              key={c.id}
              id={c.sender_id}
              name={c.sender?.name ?? ""}
              headline={c.sender?.headline ?? ""}
              avatarUrl={c.sender?.avatar_url ?? ""}
              open={c.sender?.open_to_collaborate}
              awarded={awarded.has(c.sender_id)}
              actions={
                <AnswerButtons accept={respond.bind(null, c.id, "accepted")} decline={respond.bind(null, c.id, "declined")} />
              }
            >
              <p className="text-meta text-muted">{t("sentOn", { date: sent(c.created_at, locale) })}</p>
            </PersonRow>
          ))
        )}
      </Section>

      <Section stacked title={t("sent")} count={sentByMe.length}>
        {sentByMe.length === 0 ? (
          <EmptyState icon={UserPlus} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("find")}</ButtonLink>}>{t("noneSent")}</EmptyState>
        ) : (
          sentByMe.map((c) => (
            <PersonRow
              key={c.id}
              id={c.receiver_id}
              name={c.receiver?.name ?? ""}
              headline={c.receiver?.headline ?? ""}
              avatarUrl={c.receiver?.avatar_url ?? ""}
              open={c.receiver?.open_to_collaborate}
              awarded={awarded.has(c.receiver_id)}
              actions={<form action={withdrawRequest.bind(null, c.id)}><SubmitButton variant="quiet" size="sm">{t("withdraw")}</SubmitButton></form>}
            >
              <p className="text-meta text-muted">{t("sentWaiting", { date: sent(c.created_at, locale) })}</p>
            </PersonRow>
          ))
        )}
      </Section>
    </div>
  );
}
