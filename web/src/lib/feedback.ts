// Beta feedback. The same types are checked by the database (supabase/feedback.sql).
export const FEEDBACK_TYPES = ["bug", "confusing", "idea", "other"] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_MAX = 1000;

export const isFeedbackType = (type: unknown): type is FeedbackType => FEEDBACK_TYPES.includes(type as FeedbackType);
