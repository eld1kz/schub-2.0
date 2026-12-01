"use client";

import { useState } from "react";
import { Autocomplete, ChipPicker } from "@/components/ui";

const skills = ["React", "TypeScript", "Figma", "Python", "Go", "Rust", "SQL", "Docker"];

export function PickerDemo({ id }: { id: string }) {
  const [picked, setPicked] = useState(["React", "Figma"]);
  const [university, setUniversity] = useState("");
  return (
    <div className="flex max-w-narrow flex-col gap-6">
      <ChipPicker
        id={`${id}-picker`}
        name={`${id}-skills`}
        options={skills.map((s) => ({ value: s, label: s }))}
        value={picked}
        onChange={setPicked}
        labels={{ picked: "Your skills", none: "None yet: pick below.", search: "Search skills", noMatch: "No skills match.", all: "You picked every skill.", remove: (s) => `Remove ${s}` }}
      />
      <Autocomplete id={`${id}-university`} aria-label="University" placeholder="Korea University" options={["Korea University", "KAIST", "Yonsei University"]} value={university} onChange={setUniversity} />
    </div>
  );
}
