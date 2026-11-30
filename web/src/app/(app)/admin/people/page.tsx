import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { AdminShell } from "../admin-shell";
import { Button, EmptyState, Input, SectionTitle } from "@/components/ui";
import { getTranslations } from "next-intl/server";

export const instant = false;

type Person = { id: string; name: string; headline: string; university: string; hidden_at: string | null };

// % and _ are wildcards in ilike; match them literally
const containing = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// Search people by name; each opens their activity summary
export default async function AdminPeoplePage(props: PageProps<"/admin/people">) {
  const t = await getTranslations("admin");
  const root = await getTranslations();
  const { supabase } = await requireAdmin("/admin/people");
  const { q: param } = await props.searchParams;
  const q = typeof param === "string" ? param.trim().slice(0, 50) : "";
  const [{ data }, { data: suspended }] = await Promise.all([
    q.length >= 2 ? supabase.from("profiles").select("id, name, headline, university, hidden_at").ilike("name", containing(q)).order("name").limit(50) : { data: [] },
    supabase.from("suspensions").select("user_id"),
  ]);
  const people = (data ?? []) as Person[];
  const isSuspended = new Set((suspended ?? []).map((s) => s.user_id));

  return (
    <AdminShell>
      <form className="flex max-w-dialog gap-2 pb-6" role="search">
        <label htmlFor="admin-people-q" className="sr-only">{t("name")}</label>
        <Input id="admin-people-q" name="q" search defaultValue={q} placeholder={t("searchName")} minLength={2} />
        <Button variant="secondary">{t("search")}</Button>
      </form>
      {q.length >= 2 && (
        <>
          <SectionTitle title={t("tabs.people")} count={people.length} />
          {people.length === 0 ? (
            <EmptyState>{t("nobody")}</EmptyState>
          ) : (
            <ul>
              {people.map((p) => (
                <li key={p.id} className="border-b border-border">
                  <Link href={`/admin/people/${p.id}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 hover:text-accent">
                    <span className="text-base font-semibold">{p.name || root("common.unnamed")}</span>
                    <span className="text-sm text-ink2">{[p.headline, p.university].filter(Boolean).join(" · ")}</span>
                    {p.hidden_at && <span className="text-sm text-ink2">{t("hidden")}</span>}
                    {isSuspended.has(p.id) && <span className="text-sm text-danger">{t("suspendedLabel")}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AdminShell>
  );
}
