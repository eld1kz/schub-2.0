import { ButtonLink, EmptyState } from "@/components/ui";
import { Users } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { awardedIds } from "@/lib/awards";
import { isShown } from "@/lib/connections";
import { ConnectionList, type ConnectionItem } from "./connection-list";
import { getLocale, getTranslations } from "next-intl/server";

type Person = { name: string; headline: string; avatar_url: string; open_to_collaborate: boolean; hidden_at: string | null } | null;
type Connection = { sender_id: string; receiver_id: string; sender: Person; receiver: Person };

export const instant = false;

// Everyone you're connected with, A to Z, with their contact details since you're connected
export default async function ConnectionsPage() {
  const t = await getTranslations();
  const locale = await getLocale();
  const { supabase, userId } = await requireUser();
  const [{ data }, awarded] = await Promise.all([
    supabase
      .from("connections")
      .select("sender_id, receiver_id, sender:profiles!sender_id(name, headline, avatar_url, open_to_collaborate, hidden_at), receiver:profiles!receiver_id(name, headline, avatar_url, open_to_collaborate, hidden_at)")
      .eq("status", "accepted"),
    awardedIds(supabase),
  ]);
  // People an admin hid are left out
  const others = ((data ?? []) as unknown as Connection[]).flatMap((c) => {
    const sentByMe = c.sender_id === userId;
    const person = sentByMe ? c.receiver : c.sender;
    if (!person || !isShown(person)) return [];
    return [{ id: sentByMe ? c.receiver_id : c.sender_id, name: person.name, headline: person.headline, avatar_url: person.avatar_url, open: person.open_to_collaborate }];
  });

  // Telegram and email are only readable through contact_for, which checks the connection is accepted
  const contacts = await Promise.all(others.map((p) => supabase.rpc("contact_for", { profile_id: p.id })));
  const people: ConnectionItem[] = others
    .map((p, i) => {
      const contact = (contacts[i].data as { telegram: string; email: string }[] | null)?.[0];
      return { ...p, telegram: contact?.telegram ?? "", email: contact?.email ?? "", awarded: awarded.has(p.id) };
    })
    .sort((a, b) => (a.name || t("common.unnamed")).localeCompare(b.name || t("common.unnamed"), locale));

  if (people.length === 0) {
    return (
      <EmptyState icon={Users} action={<ButtonLink href="/people" variant="secondary" size="sm">{t("people.find")}</ButtonLink>}>{t("people.noConnections")}</EmptyState>
    );
  }

  return <ConnectionList people={people} />;
}
