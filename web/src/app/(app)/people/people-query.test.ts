import { describe, expect, it } from "vitest";
import { peopleHref, readPeopleQuery, tooManySkills } from "./people-query";

describe("readPeopleQuery", () => {
  it("keeps only known skills and roles, and a whole page number of at least 1", () => {
    expect(readPeopleQuery({ skills: "react,Cooking,Go", open: "1", role: "designer", lang: "korean", mode: "Remote", page: "2.7" })).toEqual({
      skills: ["React", "Go"],
      open: true,
      role: "Designer",
      lang: "Korean",
      mode: "Remote",
      page: 2,
    });
    expect(readPeopleQuery({ role: "Wizard", page: "-3", open: "yes", lang: "Klingon", mode: "Either" })).toEqual({ skills: [], open: false, role: "", lang: "", mode: "", page: 1 });
  });
});

describe("peopleHref", () => {
  it("writes only the filters that are set", () => {
    expect(peopleHref({ skills: [], open: false, role: "", lang: "", mode: "", page: 1 })).toBe("/people");
    expect(peopleHref({ skills: ["React", "C++"], open: true, role: "ML / AI", lang: "Korean", mode: "In person", page: 3 })).toBe(
      "/people?skills=React,C%2B%2B&open=1&role=ML%20%2F%20AI&lang=Korean&mode=In%20person&page=3",
    );
  });

  it("reads back what it writes", () => {
    const query = { skills: ["Go"], open: true, role: "Product / PM", lang: "English", mode: "Remote", page: 2 };
    const params = Object.fromEntries(new URL(peopleHref(query), "http://x").searchParams);
    expect(readPeopleQuery(params)).toEqual(query);
  });
});

describe("the skills limit", () => {
  it("keeps the first three, and tells an address with more apart", () => {
    expect(readPeopleQuery({ skills: "React,Go,Rust,Swift" }).skills).toHaveLength(3);
    expect(tooManySkills("React,Go,Rust,Swift")).toBe(true);
    expect(tooManySkills("React,Go,Rust")).toBe(false);
    expect(tooManySkills(null)).toBe(false);
  });
});
