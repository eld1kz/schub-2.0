import { label, type T } from "@/i18n/t";
import { PLACEMENTS } from "./awards";

// Notifications are written by database triggers, in English (supabase/*.sql). Each format there has a pattern here,
// which picks out the names and titles so the notification can be said in the reader's language; those stay as
// written. A format without a pattern shows in English (notification-text.test.ts fails when the SQL gains one).

// The triggers' wording of a placement ("1st" reads "1st place")
const placement = (text: string, t: T) => {
  const found = PLACEMENTS.find((p) => text === p || text === `${p} place`);
  return found ? label(t, "placements", found) : text;
};
// display_name() says "Someone" for a profile with no name
const person = (name: string, t: T) => (name === "Someone" ? t("notificationText.someone") : name);

type Key = Exclude<keyof import("next-intl").Messages["notificationText"], "someone">;

// In the order they're tried: a more specific one comes before one it would also match
const PATTERNS: [Key, RegExp, string[]][] = [
  ["invited", /^(.+?) invited you to join (.+) as (.+)$/, ["name", "team", "role"]],
  ["inviteAnswered", /^(.+?) (accepted|declined) your invitation to (.+)$/, ["name", "status", "team"]],
  ["applied", /^(.+?) applied for (.+?) on (.+)$/, ["name", "role", "team"]],
  ["applicationAnswered", /^Your application to (.+) was (accepted|declined)$/, ["team", "status"]],
  ["wantsToConnect", /^(.+) wants to connect$/, ["name"]],
  ["acceptedConnection", /^(.+) accepted your connection$/, ["name"]],
  ["awardTag", /^(.+?) tagged you in (.+?), (.+)$/, ["name", "placement", "event"]],
  ["awardChanged", /^(.+?) changed '(.+?), (.+)' to '(.+)'\. Confirm again\?$/, ["name", "placement", "event", "changes"]],
  ["ownerLeftYou", /^(.+?) deleted their account, so you now run (.+)$/, ["name", "team"]],
  ["ownerLeft", /^(.+?) deleted their account\. (.+?) now runs (.+)$/, ["name", "heir", "team"]],
  ["projectRecorded", /^(.+?) recorded what (.+?) built: (.+)\. Add it to your profile\?$/, ["name", "team", "project"]],
  ["projectChanged", /^(.+?) changed '(.+)'\. Confirm again\?$/, ["name", "project"]],
  ["teamEntered", /^Your team entered (.+)$/, ["event"]],
  ["roleRemoved", /^(.+) no longer needs a (.+?), so your (invitation|application) was declined$/, ["team", "role", "kind"]],
  ["deadline", /^Due within 24 hours: (.+)$/, ["title"]],
  ["checkin", /^Post today's check-in for (.+)$/, ["title"]],
  ["ideaPicked", /^Your team picked its idea: (.+)$/, ["title"]],
  ["wrapUp", /^Wrap up (.+): say who you'd build with again$/, ["title"]],
];

export function notificationText(message: string, t: T, locale: string) {
  if (locale === "en") return message;
  for (const [key, pattern, names] of PATTERNS) {
    const match = message.match(pattern);
    if (!match) continue;
    const values = Object.fromEntries(names.map((name, i) => [name, match[i + 1]]));
    if (values.name) values.name = person(values.name, t);
    if (values.heir) values.heir = person(values.heir, t);
    if (values.role) values.role = label(t, "roles", values.role);
    if (values.placement) values.placement = placement(values.placement, t);
    if (values.changes) values.changes = values.changes.split(", ").map((part) => placement(part, t)).join(", ");
    return t(`notificationText.${key}`, values);
  }
  return message;
}
