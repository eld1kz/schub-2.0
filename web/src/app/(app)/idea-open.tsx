import { Chip, ChipList, MonoLabel } from "@/components/ui";

// A team still choosing its idea, where its pitch would be: the label, then its focus areas
export function IdeaOpen({ areas }: { areas: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <MonoLabel tone="accent">Idea open</MonoLabel>
      {areas.length > 0 && (
        <ChipList>
          {areas.map((a) => <Chip key={a}>{a}</Chip>)}
        </ChipList>
      )}
    </div>
  );
}
