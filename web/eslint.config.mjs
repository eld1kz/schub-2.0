import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import designTokens from "./eslint-rules/design-tokens.mjs";
import noUiText from "./eslint-rules/no-ui-text.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Pages use the tokens and src/components/ui only (DESIGN.md)
  {
    files: ["src/**/*.{ts,tsx}"],
    // story-image.tsx draws the share PNGs with next/og, which only takes inline styles
    ignores: ["src/components/ui/**", "src/lib/story-image.tsx", "**/*.test.{ts,tsx}"],
    plugins: { design: designTokens },
    rules: { "design/no-raw-styles": "error" },
  },
  // Interface text lives in messages/, in every language
  {
    files: ["src/**/*.tsx"],
    // /design is for development only; story-image.tsx takes its words from lib/story.ts
    ignores: ["src/app/design/**", "src/app/global-error.tsx", "**/*.test.tsx"],
    plugins: { i18n: noUiText },
    rules: { "i18n/no-ui-text": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
