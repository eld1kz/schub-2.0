import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { PeopleTabs } from "./people-tabs";
import { MonoLabel, PageHeader } from "@/components/ui";

// Incoming requests waiting on you, for the Requests tab
async function TabsWithCount() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <PeopleTabs requests={0} />;
  const { count } = await supabase.from("connections").select("id, sender:profiles!sender_id!inner(id)", { count: "exact", head: true }).eq("receiver_id", userId).eq("status", "pending").is("sender.hidden_at", null);
  return <PeopleTabs requests={count ?? 0} />;
}

export default function PeopleLayout({ children }: LayoutProps<"/people">) {
  return (
    <div>
      <PageHeader big title="People" eyebrow={<MonoLabel as="p" tone="muted">Students who build</MonoLabel>} className="pb-6 sm:pb-12" />
      <Suspense fallback={<PeopleTabs requests={0} />}>
        <TabsWithCount />
      </Suspense>
      <div className="animate-enter enter-delay-1 pt-6 sm:pt-8">{children}</div>
    </div>
  );
}
