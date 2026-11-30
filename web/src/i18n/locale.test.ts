import { describe, expect, it } from "vitest";
import { preferredLocale, requestLocale } from "./locale";

describe("preferredLocale", () => {
  it.each(["ru-RU,ru;q=0.9", "kk", "uz-UZ", "ky", "be-BY,en;q=0.8", "en;q=0.5,ru;q=0.9"])("is Russian for %s", (header) => {
    expect(preferredLocale(header)).toBe("ru");
  });
  it.each(["en-US,en;q=0.9,ru;q=0.8", "ko-KR", "de,ru", "ru;q=0", "", null])("is English for %s", (header) => {
    expect(preferredLocale(header)).toBe("en");
  });
});

describe("requestLocale", () => {
  it("takes the saved choice over the browser", () => {
    expect(requestLocale("en", "ru")).toBe("en");
    expect(requestLocale("ru", "en")).toBe("ru");
  });
  it("ignores a cookie that isn't a language", () => {
    expect(requestLocale("fr", "ru")).toBe("ru");
  });
});
