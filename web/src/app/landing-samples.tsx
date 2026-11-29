import type { ReactNode } from "react";
import { matchReason } from "@/lib/match";
import { goingLabel } from "@/lib/connections";
import type { Award } from "@/lib/awards";
import { TrustLabels } from "./(app)/u/[id]/awards";
import { Avatar, Chip, ChipList, MonoLabel, buttonClass } from "@/components/ui";

// Made-up people and teams for the landing page's previews, drawn with the app's own components.
// Every preview is `inert` (not clickable or focusable) and marked `data-sample`, so tests can tell it from real data.
// The ids match nothing in the database.

const alex = { id: "00000000-0000-4000-f000-000000000001", name: "Alex Sample", avatar_url: "", university: "Example University", open_to_collaborate: false, share_photo: false };
const jordan = { id: "00000000-0000-4000-f000-000000000002", name: "Jordan Example", avatar_url: "", university: "Example University", open_to_collaborate: false, share_photo: false };

const sampleAward: Award = {
  id: "00000000-0000-4000-f000-000000000030",
  user_id: alex.id,
  placement: "1st",
  prize_name: "Best student project",
  opportunity_id: null,
  event_name: "Sample Hack 2025",
  awarded_on: "2025-08-01",
  project_id: null,
  team_id: null,
  proof_url: "",
  description: "",
  opportunity: null,
  project: null,
  team: null,
  owner: alex,
  award_teammates: [{ user_id: jordan.id, status: "confirmed", person: jordan }],
};

// Looks like a piece of a screenshot: a light border and a soft shadow
const frame = "rounded-md border border-border bg-background shadow-frame";

function Sample({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div data-sample inert className={className}>{children}</div>;
}

// "Looking for a team": an event with the time left, your connections going, and its open roles
export function LookingPreview() {
  return (
    <Sample className={`flex flex-col gap-3 p-4 ${frame}`}>
      <div className="flex flex-col gap-1">
        <MonoLabel as="p">
          Sample Hack Seoul · <span className="font-semibold text-accent">5 days left</span>
        </MonoLabel>
        <p className="text-sm font-medium text-accent">{goingLabel(2)}</p>
      </div>
      <div className="flex flex-col">
        {["iOS developer", "Designer"].map((role) => (
          <div key={role} className="flex items-center justify-between gap-4 border-t border-border py-2 last:pb-0">
            <span className="text-base font-semibold">{role}</span>
            <span className={buttonClass({ variant: "secondary", size: "xs" })}>Ask to join</span>
          </div>
        ))}
      </div>
    </Sample>
  );
}

// "Building a team": one application waiting for the owner, as the team page shows it
export function BuildingPreview() {
  return (
    <Sample className={`flex flex-col gap-3 p-4 ${frame}`}>
      <p className="border-b border-line2 pb-2 text-sm font-semibold">iOS developer <span className="font-normal text-muted">1</span></p>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex items-center gap-2">
            <Avatar url="" name={jordan.name} size="md" />
            <span className="text-base font-medium">{jordan.name}</span>
          </span>
          <span className="text-sm text-ink2">{jordan.university}</span>
        </div>
        <p className="text-base leading-normal">Built two iOS apps in SwiftUI, free every evening.</p>
        <ChipList>
          {["Swift", "SwiftUI", "Figma"].map((s) => <Chip key={s}>{s}</Chip>)}
        </ChipList>
      </div>
      <div className="flex gap-2">
        <span className={buttonClass({ size: "xs" })}>Accept</span>
        <span className={buttonClass({ variant: "secondary", size: "xs" })}>Decline</span>
      </div>
    </Sample>
  );
}

// The small marks above each "What makes Schub different" block
export function EventMark() {
  return (
    <Sample>
      <MonoLabel as="p">
        Sample Hack Seoul · <span className="font-semibold text-accent">5 days left</span>
      </MonoLabel>
    </Sample>
  );
}

export function ConfirmedMark() {
  return <Sample><TrustLabels award={sampleAward} /></Sample>;
}

// matchReason's own words for someone with Swift and Figma, seen by someone who knows React
export function MatchMark() {
  const reason = matchReason({ skills: ["Swift", "Figma"], interests: [], open_to_collaborate: true }, { skills: ["React"], interests: [], open_to_collaborate: true });
  return <Sample><p className="text-meta font-medium text-accent">{reason}</p></Sample>;
}
