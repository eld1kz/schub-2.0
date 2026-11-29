import { Tabs } from "@/components/ui";

// The team page's tabs, only for who may open the room; everyone else sees the page without them
export function TeamTabs({ teamId, current }: { teamId: string; current: "team" | "room" }) {
  return (
    <Tabs
      label="Team pages"
      tabs={[
        { href: `/teams/${teamId}`, label: "Team", current: current === "team" },
        { href: `/teams/${teamId}/room`, label: "Room", current: current === "room" },
      ]}
    />
  );
}
