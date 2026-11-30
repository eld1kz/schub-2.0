import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { adminFeedbackDone } from "@/app/actions";
import { FEEDBACK_TYPES, isFeedbackType, type FeedbackType } from "@/lib/feedback";
import { AdminShell, when } from "../admin-shell";
import { EmptyState, MonoLabel, SectionTitle, SubmitButton } from "@/components/ui";
import { getLocale, getTranslations } from "next-intl/server";

export const instant = false;

type Item = {
  id: string;
  type: FeedbackType;
  message: string;
  page_url: string;
  browser: string;
  created_at: string;
  done_at: string | null;
  sender: { id: string; name: string } | null;
};

const perPage = 50;

// What people sent with the Feedback button (supabase/feedback.sql), newest first. The page address and browser come
// from the sender, so they're shown as text, never as a link.
export default async function AdminFeedbackPage(props: PageProps<"/admin/feedback">) {
  const t = await getTranslations("admin");
  const root = await getTranslations();
  const locale = await getLocale();
  const { supabase } = await requireAdmin("/admin/feedback");
  const params = await props.searchParams;
  const type = isFeedbackType(params.type) ? params.type : null;
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  let query = supabase
    .from("feedback")
    .select("id, type, message, page_url, browser, created_at, done_at, sender:profiles(id, name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1);
  if (type) query = query.eq("type", type);
  const { data, count } = await query;
  const items = (data ?? []) as unknown as Item[];
  const pages = Math.ceil((count ?? 0) / perPage);

  const href = (t: string | null, p = 1) => {
    const q = new URLSearchParams();
    if (t) q.set("type", t);
    if (p > 1) q.set("page", String(p));
    return `/admin/feedback${q.size ? `?${q}` : ""}`;
  };
  const filter = (t: FeedbackType | null, label: string) => (
    <Link key={label} href={href(t)} aria-current={type === t ? "page" : undefined} className="rounded-sm px-2 py-1 text-sm text-ink2 hover:text-foreground aria-[current=page]:bg-chip aria-[current=page]:text-foreground">
      {label}
    </Link>
  );

  return (
    <AdminShell>
      <div className="flex flex-wrap gap-1 pb-6">
        {filter(null, t("all"))}
        {FEEDBACK_TYPES.map((value) => filter(value, root(`lists.feedbackTypes.${value}`)))}
      </div>

      <SectionTitle title={t("tabs.feedback")} count={count ?? 0} />
      {items.length === 0 ? (
        <EmptyState>{t("nothing")}</EmptyState>
      ) : (
        <ul>
          {items.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 border-b border-border py-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <MonoLabel tone="muted">{root(`lists.feedbackTypes.${f.type}`)}</MonoLabel>
                {f.done_at && <span className="text-sm text-ink2">{t("done")}</span>}
              </div>
              <p className="max-w-measure text-base break-words whitespace-pre-wrap">{f.message}</p>
              <p className="text-meta break-all text-ink2">{f.page_url}</p>
              <p className="text-meta break-words text-muted">{f.browser}</p>
              <p className="text-meta text-muted">
                {f.sender ? <Link href={`/admin/people/${f.sender.id}`} className="hover:text-foreground">{f.sender.name || root("common.unnamed")}</Link> : t("signedOut")} · {when(f.created_at, locale)}
              </p>
              {!f.done_at && (
                <form action={adminFeedbackDone.bind(null, f.id)}>
                  <SubmitButton variant="secondary" size="sm">{t("markDone")}</SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label={t("pages")} className="flex justify-between pt-4 text-sm font-medium">
          {page > 1 ? <Link href={href(type, page - 1)} className="hover:text-accent">{t("newer")}</Link> : <span />}
          {page < pages ? <Link href={href(type, page + 1)} className="hover:text-accent">{t("older")}</Link> : <span />}
        </nav>
      )}
    </AdminShell>
  );
}
