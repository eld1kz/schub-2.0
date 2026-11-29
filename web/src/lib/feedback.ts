// Beta feedback. The same types are checked by the database (supabase/feedback.sql).
export const FEEDBACK_TYPES = { bug: "Bug", confusing: "Confusing", idea: "Idea", other: "Other" } as const;

export type FeedbackType = keyof typeof FEEDBACK_TYPES;

export const FEEDBACK_MAX = 1000;

export const isFeedbackType = (type: unknown): type is FeedbackType => typeof type === "string" && Object.hasOwn(FEEDBACK_TYPES, type);
