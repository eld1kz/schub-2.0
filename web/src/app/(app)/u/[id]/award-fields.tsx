"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { searchPeople, type PersonResult } from "@/app/actions";
import { AWARD_DESCRIPTION_MAX, AWARD_TEAMMATES_MAX, PLACEMENTS, type Award } from "@/lib/awards";
import { label } from "@/i18n/t";
import { nextOnEnter } from "./experience-fields";
import { monthChoices, yearOptions } from "./period-fields";
import { Avatar, Combobox, Field, FieldLabel, Input, Textarea, type ComboboxHandle, FieldError } from "@/components/ui";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";

export type AwardOptions = { opportunities: { id: string; title: string }[]; projects: { id: string; title: string }[] };

type Teammate = { id: string; name: string; avatar_url: string; status?: "pending" | "confirmed" };

const shownMatches = 6;
const option = "block w-full truncate px-3 py-2 text-left text-base hover:bg-chip focus-visible:bg-chip focus-visible:outline-none";

// Enter in a search box picks its first option instead of moving on
function pickOnEnter(e: KeyboardEvent<HTMLInputElement>, pick: () => void) {
  if (e.key !== "Enter") return;
  e.preventDefault();
  pick();
}

// The add/edit award form: one column, like experience. No `award` starts empty.
export function AwardFields({ award: a, opportunities, projects }: { award?: Award } & AwardOptions) {
  const t = useTranslations("awards");
  const root = useTranslations();
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const monthOptions = monthChoices(locale);
  const placementOptions = PLACEMENTS.map((p) => ({ value: p, label: label(root, "placements", p) }));
  const eventInput = useRef<HTMLInputElement>(null);
  const placementRef = useRef<ComboboxHandle>(null);
  const monthRef = useRef<ComboboxHandle>(null);

  // A Schub opportunity ({ id, title }), or a typed-in name (id "")
  const [event, setEvent] = useState(a ? { id: a.opportunity?.id ?? "", title: a.opportunity?.title ?? a.event_name } : null);
  const [eventQuery, setEventQuery] = useState("");
  const [placement, setPlacement] = useState(a?.placement ?? "");
  const [month, setMonth] = useState(a?.awarded_on.slice(5, 7) ?? "");
  const [year, setYear] = useState(a?.awarded_on.slice(0, 4) ?? "");
  const [project, setProject] = useState(a?.project_id ?? "");
  const [teammates, setTeammates] = useState<Teammate[]>(
    (a?.award_teammates ?? []).flatMap((t) => (t.person && t.status !== "declined" ? [{ ...t.person, status: t.status }] : [])),
  );
  const [peopleQuery, setPeopleQuery] = useState("");
  const [people, setPeople] = useState<PersonResult[] | null>(null);
  const [description, setDescription] = useState(a?.description ?? "");

  const q = eventQuery.trim();
  const matches = q ? opportunities.filter((o) => o.title.toLowerCase().includes(q.toLowerCase())).slice(0, shownMatches) : [];
  const thisMonth = new Date().toISOString().slice(0, 7);
  const future = month !== "" && year !== "" && `${year}-${month}` > thisMonth;
  const found = (people ?? []).filter((p) => !teammates.some((t) => t.id === p.id));

  // An award needs an event. Choosing one is a click on a list that then goes away, so an input event tells the
  // dialog to check again.
  useEffect(() => {
    eventInput.current?.setCustomValidity(event ? "" : t("chooseEvent"));
    box.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [event, t]);

  useEffect(() => {
    monthRef.current?.setCustomValidity(future ? t("pastMonth") : "");
  }, [future, t]);

  // Waits 300ms after the last keystroke; answers to older queries are ignored
  useEffect(() => {
    if (peopleQuery.trim().length < 2) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const results = await searchPeople(peopleQuery);
      if (!stale) setPeople(results);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [peopleQuery]);

  function chooseEvent(choice: { id: string; title: string }) {
    if (!choice.title) return;
    setEvent(choice);
    setEventQuery("");
    placementRef.current?.focus();
  }

  function addTeammate(person: PersonResult) {
    setTeammates([...teammates, person]);
    setPeopleQuery("");
    setPeople(null);
  }

  return (
    <div ref={box} onKeyDown={nextOnEnter} className="space-y-4 py-6">
      <Field id="award-event" label={t("event")} required>
        <div data-field="event">
        {event ? (
          <div className="flex h-11 items-center justify-between gap-3 rounded-md border border-line2 px-3 sm:h-10">
            <input type="hidden" name="opportunity_id" value={event.id} />
            <input type="hidden" name="event_name" value={event.title} />
            <span className="min-w-0 truncate text-base">{event.title}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="hidden text-meta text-muted sm:inline">{event.id ? t("onSchub") : t("typedIn")}</span>
              <button
                type="button"
                onClick={() => {
                  setEvent(null);
                  setEventQuery(event.title);
                }}
                className="text-sm font-semibold text-accent hover:underline"
              >
                {t("change")}
              </button>
            </span>
          </div>
        ) : (
          <>
            <Input
              ref={eventInput}
              id="award-event"
              value={eventQuery}
              onChange={(e) => setEventQuery(e.target.value)}
              onKeyDown={(e) => pickOnEnter(e, () => chooseEvent(matches[0] ?? { id: "", title: q }))}
              placeholder={t("searchEvents")}
              autoComplete="off"
            />
            {q && (
              <ul className="mt-1.5 divide-y divide-border overflow-hidden rounded-md border border-line2">
                {matches.map((o) => (
                  <li key={o.id}><button type="button" onClick={() => chooseEvent(o)} className={option}>{o.title}</button></li>
                ))}
                <li>
                  <button type="button" onClick={() => chooseEvent({ id: "", title: q })} className={`${option} font-medium text-accent`}>
                    {t("useName", { name: q })}
                  </button>
                </li>
              </ul>
            )}
          </>
        )}
        </div>
        <FieldError field="event" />
      </Field>

      <Field id="award-placement" label={t("placement")} required>
        <div data-missing={t("placementMissing")}>
        <Combobox id="award-placement" label={t("placement")} labelled name="placement" placeholder={t("choosePlacement")} value={placement} onChange={setPlacement} options={placementOptions} ref={placementRef} />
        </div>
        <FieldError field="placement" />
      </Field>

      <Field id="award-prize" label={t("prize")}>
        <Input id="award-prize" name="prize_name" defaultValue={a?.prize_name} maxLength={100} placeholder={t("prizePlaceholder")} />
      </Field>

      <fieldset data-field="awarded_on" data-missing={t("dateMissing")}>
        <FieldLabel as="legend" required>{t("date")}</FieldLabel>
        <input type="hidden" name="awarded_on" value={month && year ? `${year}-${month}` : ""} />
        <div className="grid grid-cols-2 gap-3">
          <Combobox label={root("edit.month")} placeholder={root("edit.month")} value={month} onChange={setMonth} options={monthOptions} ref={monthRef} />
          <Combobox label={root("edit.yearField")} placeholder={root("edit.yearField")} value={year} onChange={setYear} options={yearOptions(new Date().getFullYear())} />
        </div>
        <FieldError field="awarded_on" message={future ? t("pastMonth") : ""} />
      </fieldset>

      <Field id="award-project" label={t("project")}>
        {projects.length > 0 ? (
          <Combobox id="award-project" label={t("project")} labelled name="project_id" placeholder={t("noProject")} value={project} onChange={setProject} options={projects.map((p) => ({ value: p.id, label: p.title }))} required={false} />
        ) : (
          <p className="text-sm text-ink2">{t("addProjectFirst")}</p>
        )}
      </Field>

      <div>
        <FieldLabel htmlFor="award-teammates">{t("teammates")}</FieldLabel>
        {teammates.length > 0 && (
          <ul className="mb-3 flex flex-col">
            {teammates.map((mate) => (
              <li key={mate.id} className="flex items-center justify-between gap-3 border-b border-border py-2">
                <input type="hidden" name="teammates" value={mate.id} />
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar url={mate.avatar_url} name={mate.name} size="sm" />
                  <span className="truncate text-base">{mate.name || root("common.unnamed")}</span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  {mate.status && <span className="text-meta text-muted">{mate.status === "confirmed" ? t("isConfirmed") : t("notYet")}</span>}
                  <button type="button" onClick={() => setTeammates(teammates.filter((x) => x.id !== mate.id))} aria-label={t("removeNamed", { name: mate.name || t("teammate") })} className="text-sm text-ink2 hover:text-foreground">
                    {t("remove")}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {teammates.length < AWARD_TEAMMATES_MAX && (
          <>
            <Input
              id="award-teammates"
              value={peopleQuery}
              onChange={(e) => {
                setPeopleQuery(e.target.value);
                if (e.target.value.trim().length < 2) setPeople(null);
              }}
              onKeyDown={(e) => pickOnEnter(e, () => found[0] && addTeammate(found[0]))}
              placeholder={t("searchTeammates")}
              autoComplete="off"
            />
            {people && (
              <ul className="mt-1.5 divide-y divide-border overflow-hidden rounded-md border border-line2">
                {found.length === 0 && <li className="px-3 py-2 text-sm text-muted">{t("noneNamed")}</li>}
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => addTeammate(p)} className={`${option} flex items-center gap-2`}>
                      <Avatar url={p.avatar_url} name={p.name} size="sm" />
                      <span className="min-w-0 truncate">
                        {p.name}
                        {p.headline && <span className="text-muted"> · {p.headline}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <p className="mt-1.5 text-meta text-muted">{t("notifyNote")}</p>
        <FieldError field="teammates" />
      </div>

      <Field id="award-proof" label={t("proofLink")}>
        <Input id="award-proof" name="proof_url" defaultValue={a?.proof_url} placeholder={t("proofPlaceholder")} />
      </Field>

      <Field id="award-description" label={t("description")}>
        <Textarea
          id="award-description"
          name="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={AWARD_DESCRIPTION_MAX}
          placeholder={t("descriptionPlaceholder")}
        />
        <div className="mt-1 flex justify-between gap-4">
          <FieldError field="description" />
          <span className="ml-auto text-meta text-muted tabular-nums">{description.length}/{AWARD_DESCRIPTION_MAX}</span>
        </div>
      </Field>
    </div>
  );
}
