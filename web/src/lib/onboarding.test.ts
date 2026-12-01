import { describe, expect, it } from "vitest";
import { STARTER_SKILLS, githubSkills, gradYears, universityOptions } from "./onboarding";
import { ROLES } from "./roles";
import { knownSkills } from "./skills";

describe("starter skills", () => {
  it("has some for every role, all from the skill list", () => {
    for (const role of ROLES) {
      expect(STARTER_SKILLS[role]?.length, role).toBeGreaterThan(0);
      expect(knownSkills(STARTER_SKILLS[role])).toEqual(STARTER_SKILLS[role]);
    }
  });
});

describe("githubSkills", () => {
  it("maps languages to skills, most used first, skipping forks and unknown ones", () => {
    const repos = [
      { language: "Dart" }, { language: "TypeScript" }, { language: "TypeScript" }, { language: "HTML" },
      { language: null }, { language: "Rust", fork: true }, { language: "Jupyter Notebook" }, { language: "Python" },
    ];
    expect(githubSkills(repos)).toEqual(["TypeScript", "Python", "Flutter"]);
  });
});

describe("universityOptions", () => {
  it("puts what members wrote first, each once", () => {
    const options = universityOptions(["kaist", "KAIST ", "Tiny College", "kaist", ""]);
    expect(options.slice(0, 2)).toEqual(["kaist", "Tiny College"]);
    expect(options.filter((o) => o.toLowerCase() === "kaist")).toHaveLength(1);
  });
});

describe("gradYears", () => {
  it("starts this year", () => {
    expect(gradYears(new Date("2026-12-01"))).toEqual([2026, 2027, 2028, 2029, 2030, 2031, 2032]);
  });
});
