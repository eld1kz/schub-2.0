import { Linter, type ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import noUiText from "./no-ui-text.mjs";

describe("no-ui-text", () => {
  const linter = new Linter({ configType: "flat" });
  // The rule is plain JavaScript, so its object has no ESLint types
  const plugin = noUiText as unknown as ESLint.Plugin;
  const config: Linter.Config[] = [{ files: ["**/*.tsx"], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } }, plugins: { i18n: plugin }, rules: { "i18n/no-ui-text": "error" } }];
  const lint = (code: string) => linter.verify(code, config, "page.tsx").map((m) => m.message);

  it("catches text between tags, in expressions and in the attributes people read", () => {
    for (const bad of [
      "<p>Hello there</p>",
      "<p>Привет</p>",
      '<p>{open ? "Open" : t("closed")}</p>',
      "<p>{`${n} days left`}</p>",
      '<input placeholder="Search" />',
      '<button aria-label={`Remove ${name}`} />',
      '<Section title={x || "Teams"} />',
    ]) {
      expect(lint(`const a = ${bad};`), bad).toHaveLength(1);
    }
  });

  it("allows messages, class names, addresses, names and punctuation", () => {
    for (const ok of [
      '<p className="text-sm font-semibold">{t("hello")}</p>',
      "<p> · {count} / ↗</p>",
      '<input type="search" name="query" placeholder="https://" />',
      '<a href="/teams" title={team.title}>GitHub</a>',
      '<Avatar url={""} name="Aruzhan Sample" />',
      '<input placeholder="you@university.edu" />',
    ]) {
      expect(lint(`const a = ${ok};`), ok).toEqual([]);
    }
  });
});
