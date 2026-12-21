// Settings (supabase/settings.sql): the notification groups that can be turned off, the private handle and the theme

// Same names as the check on profiles.notification_mutes; `notification_group()` in settings.sql says which kinds each covers
export const NOTIFICATION_GROUPS = ["checkins", "deadlines", "teams", "connections", "confirmations"] as const;

// Same pattern as the check on profiles.username
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = "theme";
export const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);
