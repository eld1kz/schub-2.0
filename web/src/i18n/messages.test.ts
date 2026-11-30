import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { tEn, tRu } from "./testing";

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[`${prefix}${key}`, value] as [string, string]] : flatten(value, `${prefix}${key}.`)));

const english = new Map(flatten(en));
const russian = new Map(flatten(ru));

// The values and tags a message takes, and the plural forms each of its counts has
function read(elements: MessageFormatElement[], args = new Set<string>(), plurals: string[][] = []) {
  for (const e of elements) {
    if (e.type === TYPE.literal || e.type === TYPE.pound) continue;
    args.add(e.type === TYPE.tag ? `<${e.value}>` : e.value);
    if (e.type === TYPE.tag) read(e.children, args, plurals);
    if (e.type === TYPE.plural) plurals.push(Object.keys(e.options));
    if (e.type === TYPE.plural || e.type === TYPE.select) for (const option of Object.values(e.options)) read(option.value, args, plurals);
  }
  return { args: [...args].sort(), plurals };
}

describe("messages", () => {
  it("have the same keys in both languages, none of them empty", () => {
    expect([...russian.keys()].sort()).toEqual([...english.keys()].sort());
    for (const [key, message] of [...english, ...russian]) expect(message.trim(), key).not.toBe("");
  });

  it("take the same values in both languages", () => {
    // Russian wording may do without a value English needs for "is" or "are", never the other way round
    for (const [key, message] of english) {
      const wanted = read(parse(message)).args;
      const got = read(parse(russian.get(key) ?? "")).args;
      expect(wanted, key).toEqual(expect.arrayContaining(got));
      expect(got, key).toEqual(expect.arrayContaining(wanted));
    }
  });

  it("give every Russian count its three forms", () => {
    for (const [key, message] of russian) {
      for (const forms of read(parse(message)).plurals) expect(forms, key).toEqual(expect.arrayContaining(["one", "few", "many", "other"]));
    }
  });

  it("count days the Russian way", () => {
    expect([1, 2, 5, 11, 21].map((n) => tRu("dates.days", { n }))).toEqual(["1 день", "2 дня", "5 дней", "11 дней", "21 день"]);
    expect([1, 2].map((n) => tEn("opportunities.going", { n }))).toEqual(["1 of your connections is going", "2 of your connections are going"]);
  });
});
