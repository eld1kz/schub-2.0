"use client";

import { Lightbulb } from "lucide-react";
import { useOptimistic, useRef, useState, useTransition, type FormEvent } from "react";
import { pickIdea, proposeIdea, voteForIdea } from "@/app/actions";
import { IDEA_PITCH_MAX, IDEA_TITLE_MAX } from "@/lib/ideas";
import { Button, EmptyState, ErrorText, Input, Section, SubmitButton, Textarea, ToggleChip } from "@/components/ui";

export type Idea = { id: string; title: string; pitch: string; author_id: string | null; author: { name: string } | null; team_idea_votes: { user_id: string }[] };

function IdeaLine({ idea, userId, isOwner }: { idea: Idea; userId: string; isOwner: boolean }) {
  const mine = idea.team_idea_votes.some((v) => v.user_id === userId);
  const others = idea.team_idea_votes.length - (mine ? 1 : 0);
  const [voted, setVoted] = useOptimistic(mine);
  const [error, setError] = useState("");
  const [, startVote] = useTransition();
  const [picking, startPick] = useTransition();
  const count = others + (voted ? 1 : 0);

  function toggle() {
    startVote(async () => {
      setVoted(!voted);
      setError((await voteForIdea(idea.id, !voted)).error ?? "");
    });
  }
  function pick() {
    if (!confirm(`Pick "${idea.title}"? It replaces the team's name and description, and voting ends.`)) return;
    startPick(async () => setError((await pickIdea(idea.id)).error ?? ""));
  }

  const by = idea.author_id === userId ? "You" : idea.author?.name || "Someone";
  return (
    <article aria-label={idea.title} className="flex flex-col gap-3 border-b border-border py-4 first:pt-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-lg font-semibold break-words">{idea.title}</h3>
        {idea.pitch && <p className="max-w-measure text-base leading-normal break-words whitespace-pre-wrap">{idea.pitch}</p>}
        <p className="text-meta text-muted">Proposed by {by}</p>
        {error && <ErrorText>{error}</ErrorText>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ToggleChip on={voted} onClick={toggle} aria-label={`Vote for ${idea.title}`}>
          {/* One piece of text, so the chip keeps the spaces */}
          <span className="tabular-nums">{voted ? "Voted" : "Vote"} · {count}</span>
        </ToggleChip>
        {isOwner && <Button type="button" variant="secondary" size="sm" pending={picking} onClick={pick}>Pick this idea</Button>}
      </div>
    </article>
  );
}

// While the team hasn't decided what to build: anyone in the room proposes and votes; the owner picks
export function Ideas({ teamId, ideas, userId, isOwner }: { teamId: string; ideas: Idea[]; userId: string; isOwner: boolean }) {
  const [error, setError] = useState("");
  const [adding, startAdd] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  // Not a form `action`: React would clear the fields even when saving failed
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startAdd(async () => {
      const result = await proposeIdea(teamId, data);
      setError(result.error ?? "");
      if (!result.error) form.current?.reset();
    });
  }
  return (
    <Section stacked id="ideas" title="Ideas" count={ideas.length}>
      {ideas.length > 0 ? (
        <div className="flex flex-col pb-4">
          {ideas.map((idea) => <IdeaLine key={idea.id} idea={idea} userId={userId} isOwner={isOwner} />)}
        </div>
      ) : (
        <div className="pb-4">
          <EmptyState icon={Lightbulb} action={<Button type="button" variant="secondary" size="sm" onClick={() => form.current?.querySelector("input")?.focus()}>Propose one</Button>}>
            No ideas yet. Anyone here can propose one and vote for as many as they like.
          </EmptyState>
        </div>
      )}
      <form ref={form} onSubmit={onSubmit} onInput={() => setError("")} className="flex flex-col items-start gap-2">
        <Input small name="title" aria-label="Your idea" placeholder="Your idea" maxLength={IDEA_TITLE_MAX} />
        <Textarea name="pitch" aria-label="A line or two about it" placeholder="A line or two about it (optional)" rows={2} maxLength={IDEA_PITCH_MAX} />
        {error && <ErrorText>{error}</ErrorText>}
        <SubmitButton variant="secondary" size="sm" pending={adding}>Propose idea</SubmitButton>
      </form>
    </Section>
  );
}
