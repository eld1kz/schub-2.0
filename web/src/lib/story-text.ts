import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { label, type T } from "@/i18n/t";
import { SOON_DAYS, daysUntil, nextDate } from "./opportunities";
import { withArticle, type Lang } from "./story";

// The words on the share images and link previews that aren't the team's own: English and Russian from the messages,
// Korean (not an interface language) here. Server only: it holds every message.

type Dates = { deadline: string | null; starts_at: string | null; ends_at: string | null };

const translators = {
  en: createTranslator({ locale: "en", messages: en }) as unknown as T,
  ru: createTranslator({ locale: "ru", messages: ru }) as unknown as T,
};

// Korean particles depend on whether the word before ends in a consonant (받침). Known for Hangul and digits;
// for anything else (a Latin word) the particle is left out, which reads naturally in casual Korean.
function hasBatchim(word: string): boolean | null {
  const last = [...word.trim()].pop() ?? "";
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/\d/.test(last)) return "013678".includes(last); // 영 일 삼 육 칠 팔 end in a consonant
  return null;
}
const particle = (word: string, withBatchim: string, without: string) => {
  const b = hasBatchim(word);
  return b === null ? "" : b ? withBatchim : without;
};

const korean = { lead: "팀장", ownProject: "자체 프로젝트", ideaOpen: "아이디어는 함께 정해요", scan: "스캔해서 Schub에서 지원하기" };

// The fixed words on an image
export function storyWords(lang: Lang) {
  if (lang === "ko") return korean;
  const t = translators[lang];
  return { lead: t("story.lead"), ownProject: t("story.ownProject"), ideaOpen: t("story.ideaOpen"), scan: t("story.scan") };
}

// A role as the image names it: listed roles are translated, typed-in ones stay as written
export const storyRole = (role: string, lang: Lang) => (lang === "ru" ? label(translators.ru, "roles", role) : role);

// Members' first names under the link preview: "Minji, Aru, Dana + 2"
export const andMore = (names: string, n: number, lang: Lang) => (lang === "ko" ? `${names} 외 ${n}명` : translators[lang]("story.andMore", { names, n }));

// The big line, and the roles listed under it when there are too many to say. `ideaOpen`: the team hasn't picked its
// idea yet, which the line ends by saying.
export function headline(open: string[], event: string | null, lang: Lang = "en", ideaOpen = false): { line: string; list: string[] } {
  const said = roleLine(open, event, lang);
  return ideaOpen ? { ...said, line: `${said.line} · ${storyWords(lang).ideaOpen}` } : said;
}

function roleLine(open: string[], event: string | null, lang: Lang): { line: string; list: string[] } {
  if (lang === "ko") {
    if (open.length === 0) return { line: event ? `${event} 팀 구성 완료` : "팀 구성 완료", list: [] };
    if (open.length === 1) return { line: `${open[0]}${particle(open[0], "을", "를")} 찾고 있어요`, list: [] };
    if (open.length === 2) {
      const and = particle(open[0], "과", "와");
      return { line: `${open[0]}${and || ","} ${open[1]}${particle(open[1], "을", "를")} 찾고 있어요`, list: [] };
    }
    return { line: `팀원 ${open.length}명을 더 찾고 있어요`, list: open };
  }
  const t = translators[lang];
  const named = open.map((role) => (lang === "en" ? withArticle(role) : storyRole(role, lang)));
  if (open.length === 0) return { line: event ? t("story.teamSetFor", { event }) : t("story.teamSet"), list: [] };
  if (open.length === 1) return { line: t("story.needOne", { role: named[0] }), list: [] };
  if (open.length === 2) return { line: t("story.needTwo", { first: named[0], second: named[1] }), list: [] };
  return { line: t("story.needMore", { n: open.length }), list: open.map((role) => storyRole(role, lang)) };
}

// "IMAGINE CUP · 12 DAYS LEFT" ("12일 남음"), "OWN PROJECT", or just the name once the event is over.
// `soon`: the time left is within a week, so it shows in the accent.
export function eventLine(opportunity: ({ title: string } & Dates) | null, day: string, lang: Lang = "en") {
  if (!opportunity) return { name: storyWords(lang).ownProject, left: null, soon: false };
  const next = nextDate(opportunity, day).date;
  const n = next === null ? null : daysUntil(next, day);
  const left = n === null ? null : lang === "ko" ? (n === 0 ? "오늘까지" : `${n}일 남음`) : translators[lang]("story.daysLeft", { n });
  return { name: opportunity.title.toLocaleUpperCase(lang === "ru" ? "ru-RU" : "en-US"), left, soon: n !== null && n <= SOON_DAYS };
}

// The link preview's description: the open roles, the event, and that the idea is open
export function previewDescription(open: string[], event: string | null, ideaOpen: boolean, lang: Lang) {
  const roles = open.map((role) => storyRole(role, lang)).join(", ");
  const parts =
    lang === "ko"
      ? [open.length > 0 ? `모집 중: ${roles}` : "팀 구성 완료", event ?? "자체 프로젝트"]
      : [open.length > 0 ? translators[lang]("story.needs", { roles }) : translators[lang]("story.allFilled"), event ? translators[lang]("story.forEvent", { event }) : translators[lang]("story.previewOwn")];
  return [...parts, ...(ideaOpen ? [storyWords(lang).ideaOpen] : [])].join(" · ");
}
