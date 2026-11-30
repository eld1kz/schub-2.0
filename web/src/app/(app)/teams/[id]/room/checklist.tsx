"use client";

import { X } from "lucide-react";
import { useOptimistic, useRef, useState, useTransition, type FormEvent } from "react";
import { addTask, changeTask } from "@/app/actions";
import { TASK_TITLE_MAX, type Task } from "@/lib/room";
import { CheckRow, Combobox, ErrorText, Icon, IconButton, Input, SubmitButton } from "@/components/ui";
import { useTranslations } from "next-intl";

// Everyone who can be named: those in the room, and anyone who left but still has a ticked task
export type Person = { id: string; name: string; left: boolean };

function TaskLine({ entryId, task, people }: { entryId: string; task: Task; people: Person[] }) {
  const t = useTranslations("room");
  const [shown, show] = useOptimistic(task);
  const [error, setError] = useState("");
  const [, start] = useTransition();

  function change(next: { done?: boolean; assignee?: string | null; removed?: boolean }) {
    start(async () => {
      show({ ...shown, ...next });
      const result = await changeTask(entryId, task.ref, next);
      setError(result.error ?? "");
    });
  }

  const options = people.filter((p) => !p.left || p.id === shown.assignee).map((p) => ({ value: p.id, label: p.name }));
  return (
    <div role="group" aria-label={task.title}>
      <CheckRow label={task.title} checked={shown.done} onChange={(done) => change({ done })}>
        <div className="w-40">
          <Combobox label={t("whoDoes", { task: task.title })} placeholder={t("nobody")} required={false} small value={shown.assignee ?? ""} onChange={(assignee) => change({ assignee: assignee || null })} options={options} />
        </div>
        {task.fixed ? (
          // Keeps the dropdowns in one column
          <span aria-hidden className="w-8.5" />
        ) : (
          <IconButton label={t("removeNamed", { task: task.title })} onClick={() => confirm(t("removeTask")) && change({ removed: true })}>
            <Icon icon={X} />
          </IconButton>
        )}
      </CheckRow>
      {error && <ErrorText under>{error}</ErrorText>}
    </div>
  );
}

export function Checklist({ entryId, tasks, people }: { entryId: string; tasks: Task[]; people: Person[] }) {
  const t = useTranslations("room");
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);

  async function add(formData: FormData) {
    const result = await addTask(entryId, formData);
    setError(result.error ?? "");
    if (!result.error) form.current?.reset();
  }
  // Not a form `action`: React would clear the field even when saving failed
  const [adding, startAdd] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startAdd(() => add(data));
  }

  return (
    <div className="flex flex-col">
      {tasks.map((task) => <TaskLine key={task.key} entryId={entryId} task={task} people={people} />)}
      <form ref={form} onSubmit={onSubmit} className="flex gap-2 pt-4">
        <Input small name="title" aria-label={t("newTask")} placeholder={t("addTask")} maxLength={TASK_TITLE_MAX} />
        <SubmitButton variant="secondary" size="sm" pending={adding}>{t("add")}</SubmitButton>
      </form>
      {error && <ErrorText under>{error}</ErrorText>}
    </div>
  );
}
