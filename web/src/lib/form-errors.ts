// Errors a form's action sends back in the address (?error=<key>): keys under "errors" in the messages, never text,
// so the page says them in the reader's language and shows nothing a link made up
const ONBOARDING = ["addName", "nameTooLong", "needSchoolSkill", "saveRetry"] as const;
const NEW_TEAM = ["pickRole", "tooManyRoles", "teamName", "postFailed", "eventClosed", "eventsCap"] as const;

export const isOnboardingError = (key: string): key is (typeof ONBOARDING)[number] => ONBOARDING.includes(key as (typeof ONBOARDING)[number]);
export const isNewTeamError = (key: string): key is (typeof NEW_TEAM)[number] => NEW_TEAM.includes(key as (typeof NEW_TEAM)[number]);
