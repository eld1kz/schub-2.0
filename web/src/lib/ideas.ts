// Teams without an idea yet (supabase/team-ideas.sql): the title is the team's name, with optional focus areas, until
// the owner picks an idea in the room.

// The database only accepts these (the same list is in team-ideas.sql)
export const FOCUS_AREAS = ["AI", "Fintech", "Health", "Education", "Social", "Climate", "Hardware", "Games", "Developer tools", "Other"];
// Keeps only areas from the list, each once, in the list's order
export const knownFocusAreas = (values: unknown[]) => FOCUS_AREAS.filter((a) => values.includes(a));

export type IdeaStatus = "set" | "open";

export const IDEA_TITLE_MAX = 120;
export const IDEA_PITCH_MAX = 300;
