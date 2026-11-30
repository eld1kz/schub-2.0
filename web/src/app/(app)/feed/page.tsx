import Link from "next/link";
import { label } from "@/i18n/t";
import { createClient } from "@/lib/supabase/server";
import { createIdea, createPost } from "@/app/actions";
import { Combobox, Input, Textarea, SubmitButton } from "@/components/ui";
import { getTranslations } from "next-intl/server";
import { getLocale } from "next-intl/server";
import { intlLocale } from "@/i18n/locale";

type Author = { id: string; name: string; university: string } | null;
type Item =
  | { kind: "post"; id: string; created_at: string; author: Author; content: string }
  | { kind: "idea"; id: string; created_at: string; author: Author; title: string; description: string; skills_needed: string[]; stage: string };

export default async function FeedPage() {
  const t = await getTranslations("feed");
  const root = await getTranslations();
  const locale = await getLocale();
  const supabase = await createClient();
  const [posts, ideas] = await Promise.all([
    supabase.from("posts").select("id, created_at, content, author:profiles(id, name, university)").order("created_at", { ascending: false }).limit(50),
    supabase.from("ideas").select("id, created_at, title, description, skills_needed, stage, author:profiles(id, name, university)").order("created_at", { ascending: false }).limit(50),
  ]);

  const items = [
    ...(posts.data ?? []).map((p) => ({ ...p, kind: "post" }) as unknown as Item),
    ...(ideas.data ?? []).map((i) => ({ ...i, kind: "idea" }) as unknown as Item),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-8">
      <section className="grid gap-6 sm:grid-cols-2">
        <form action={createPost} className="space-y-2">
          <h2 className="text-sm font-medium">{t("postTitle")}</h2>
          <Textarea name="content" rows={4} placeholder={t("working")} required maxLength={2000} />
          <SubmitButton>{t("post")}</SubmitButton>
        </form>
        <form action={createIdea} className="space-y-2">
          <h2 className="text-sm font-medium">{t("ideaTitle")}</h2>
          <Input name="title" placeholder={t("title")} required maxLength={200} />
          <Textarea name="description" rows={2} placeholder={t("description")} />
          <Input name="skills_needed" placeholder={t("skills")} />
          <div className="flex gap-2">
            <Combobox name="stage" label={t("stage")} options={(["idea", "building", "launched"] as const).map((value) => ({ value, label: t(value) }))} />
            <SubmitButton>{t("share")}</SubmitButton>
          </div>
        </form>
      </section>

      <section className="divide-y divide-border border-t border-border">
        {items.length === 0 && <p className="py-6 text-sm text-muted">{t("empty")}</p>}
        {items.map((item) => (
          <article key={item.kind + item.id} className="py-4">
            <p className="text-sm">
              <Link href={`/u/${item.author?.id}`} className="font-medium hover:underline">{item.author?.name || root("common.unnamed")}</Link>
              <span className="text-muted"> · {item.author?.university || "—"} · {new Date(item.created_at).toLocaleDateString(intlLocale(locale))}</span>
            </p>
            {item.kind === "post" ? (
              <p className="mt-2 whitespace-pre-wrap">{item.content}</p>
            ) : (
              <div className="mt-2">
                <p className="font-medium">{item.title} <span className="ml-1 text-xs font-normal text-muted uppercase">{label(root, "stages", item.stage)}</span></p>
                {item.description && <p className="mt-1 whitespace-pre-wrap text-sm">{item.description}</p>}
                {item.skills_needed.length > 0 && <p className="mt-2 text-sm text-muted">{t("needs", { list: item.skills_needed.join(", ") })}</p>}
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
