"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LANGUAGES } from "@/lib/languages";
import { FOCUS_AREAS } from "@/lib/ideas";
import { Combobox } from "@/components/ui";
import { useTranslations } from "next-intl";
import { label } from "@/i18n/t";

type Filters = { role: string; status: string; lang: string; mode: string; idea: string; focus: string };

// Filters live in the URL (?role=Designer&status=open&lang=Korean&mode=Remote&idea=open&focus=AI), so they can be shared and undone with Back
const href = (next: Filters) => {
  const params = new URLSearchParams();
  if (next.role) params.set("role", next.role);
  if (next.status) params.set("status", next.status);
  if (next.lang) params.set("lang", next.lang);
  if (next.mode) params.set("mode", next.mode);
  if (next.idea) params.set("idea", next.idea);
  if (next.focus) params.set("focus", next.focus);
  const query = params.toString();
  return query ? `/teams?${query}` : "/teams";
};

function RoleChip({ label, active, to }: { label: string; active: boolean; to: string }) {
  return (
    <Link
      href={to}
      aria-current={active ? "true" : undefined}
      className={`shrink-0 rounded-sm px-2 py-1 text-sm whitespace-nowrap ${active ? "bg-foreground font-medium text-background" : "border border-line2 hover:border-muted"}`}
    >
      {label}
    </Link>
  );
}

// Under the title: open roles as chips, then the dropdowns on a row of their own: language, work mode, status, idea
// and focus area. On phones the chips scroll sideways.
export function TeamFilters({ roles, filters }: { roles: string[]; filters: Filters }) {
  const t = useTranslations("teams");
  const root = useTranslations();
  const router = useRouter();
  const languageOptions = LANGUAGES.map((l) => ({ value: l, label: label(root, "languages", l) }));
  const modeOptions = ["In person", "Remote"].map((m) => ({ value: m, label: label(root, "workModes", m) }));
  const statusOptions = [
    { value: "open", label: t("openRoles") },
    { value: "full", label: t("full") },
  ];
  const ideaOptions = [{ value: "open", label: t("ideaOpen") }];
  const focusOptions = FOCUS_AREAS.map((a) => ({ value: a, label: label(root, "focusAreas", a) }));
  const { role, status } = filters;
  return (
    <div className="flex flex-col gap-3 border-b border-border py-3 sm:border-t sm:border-t-line2">
      <div className="flex min-w-0 items-center gap-4">
        <span className="hidden text-sm text-muted sm:inline">{t("role")}</span>
        <nav aria-label={t("filterRole")} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <RoleChip label={t("anyRole")} active={role === ""} to={href({ ...filters, role: "" })} />
          {roles.map((r) => <RoleChip key={r} label={label(root, "roles", r)} active={r === role} to={href({ ...filters, role: r })} />)}
        </nav>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <div className="min-w-0 sm:w-36">
          <Combobox label={t("teamLanguage")} placeholder={t("anyLanguage")} value={filters.lang} onChange={(lang) => router.push(href({ ...filters, lang }))} options={languageOptions} required={false} small />
        </div>
        <div className="min-w-0 sm:w-40">
          <Combobox label={t("workMode")} placeholder={t("anyWorkMode")} value={filters.mode} onChange={(mode) => router.push(href({ ...filters, mode }))} options={modeOptions} required={false} small />
        </div>
        <div className="min-w-0 sm:w-36">
          <Combobox label={t("status")} placeholder={t("allTeams")} value={status} onChange={(s) => router.push(href({ ...filters, status: s }))} options={statusOptions} required={false} small />
        </div>
        <div className="min-w-0 sm:w-40">
          <Combobox label={t("idea")} placeholder={t("anyIdea")} value={filters.idea} onChange={(idea) => router.push(href({ ...filters, idea }))} options={ideaOptions} required={false} small />
        </div>
        <div className="col-span-2 min-w-0 sm:w-44">
          <Combobox label={t("focusArea")} placeholder={t("anyFocus")} value={filters.focus} onChange={(focus) => router.push(href({ ...filters, focus }))} options={focusOptions} required={false} small />
        </div>
      </div>
    </div>
  );
}
