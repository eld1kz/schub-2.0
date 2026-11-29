"use client";

import { useState } from "react";
import { FieldError, FieldLabel, Input, Textarea, ToggleChip } from "@/components/ui";
import { FocusFields } from "./focus-fields";

// The top of "Post a team": with an idea, the pitch and more about it; deciding together, the team's name and its
// focus areas (lib/ideas.ts)
export function IdeaFields() {
  const [open, setOpen] = useState(false);
  // Kept while switching between the two
  const [title, setTitle] = useState("");
  return (
    <>
      <div role="group" aria-label="Do you have an idea?" className="grid grid-cols-2 gap-2">
        <ToggleChip on={!open} onClick={() => setOpen(false)}>We have an idea</ToggleChip>
        <ToggleChip on={open} onClick={() => setOpen(true)}>We&apos;ll decide together</ToggleChip>
        <input type="hidden" name="idea_status" value={open ? "open" : "set"} />
      </div>
      <div data-missing="The name should be 3 to 120 characters.">
        <FieldLabel htmlFor="title" required>{open ? "Team name" : "What are you building?"}</FieldLabel>
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={120} placeholder={open ? "KU builders for Imagine Cup" : "AI study buddy for university students"} />
        <FieldError field="title" />
      </div>
      {open ? (
        <FocusFields />
      ) : (
        <div>
          <FieldLabel htmlFor="description" optional>More about it</FieldLabel>
          <Textarea id="description" name="description" rows={4} maxLength={2000} placeholder="One or two lines on the idea and where it's at." />
        </div>
      )}
    </>
  );
}
