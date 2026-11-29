import { Inbox, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { respond, withdrawRequest } from "@/app/actions";
import { awardedIds } from "@/lib/awards";
import { isShown } from "@/lib/connections";
import { PersonRow } from "../person-row";
import { AnswerButtons, SubmitButton, ButtonLink, EmptyState } from "@/components/ui";

type Person = { name: string; headline: string; avatar_url: string; open_to_collaborate: boolean; hidden_at: string | null } | null;
type Request = { id: string; sender_id: string; receiver_id: string; created_at: string; sender: Person; receiver: Person };

export const instant = false;

const sent = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Heading({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="mb-4 text-base font-semibold">
      {title} <span className="font-normal text-muted">{count}</span>
    </h2>
  );
}

// Pending requests: the ones waiting on you, and the ones you sent. Accepting moves the person to Connections.
export default async function RequestsPage() {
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
      <EmptyState icon={UserPlus} action={<ButtonLink href="/people" variant="secondary" size="sm">Find people</ButtonLink>}>No pending requests.</EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <section>
        <Heading title="Received" count={received.length} />
        {received.length === 0 ? (
          <EmptyState icon={Inbox} action={<ButtonLink href="/people/connections" variant="secondary" size="sm">See your connections</ButtonLink>}>Nothing waiting on you.</EmptyState>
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
              <p className="text-meta text-muted">Sent {sent(c.created_at)}</p>
            </PersonRow>
          ))
        )}
      </section>

      <section>
        <Heading title="Sent" count={sentByMe.length} />
        {sentByMe.length === 0 ? (
          <EmptyState icon={UserPlus} action={<ButtonLink href="/people" variant="secondary" size="sm">Find people</ButtonLink>}>No requests waiting on others.</EmptyState>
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
              actions={<form action={withdrawRequest.bind(null, c.id)}><SubmitButton variant="quiet" size="sm">Withdraw</SubmitButton></form>}
            >
              <p className="text-meta text-muted">Sent {sent(c.created_at)} · waiting for a reply</p>
            </PersonRow>
          ))
        )}
      </section>
    </div>
  );
}
