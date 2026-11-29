import { FOCUS_AREAS } from "@/lib/ideas";
import { CheckChip, FieldLabel } from "@/components/ui";

// What a team without an idea is interested in, picked from the fixed list
export function FocusFields({ picked = [] }: { picked?: string[] }) {
  return (
    <fieldset>
      <FieldLabel as="legend" optional="optional, one or more">Focus areas</FieldLabel>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FOCUS_AREAS.map((a) => (
          <CheckChip key={a} name="focus_areas" value={a} defaultChecked={picked.includes(a)}>{a}</CheckChip>
        ))}
      </div>
    </fieldset>
  );
}
