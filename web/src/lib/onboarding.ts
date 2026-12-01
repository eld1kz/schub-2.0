import { knownSkills } from "./skills";

// "What brings you here?" (profiles.intent; the database only accepts these, supabase/onboarding.sql)
export const INTENTS = ["find", "build", "browse"] as const;
export type Intent = (typeof INTENTS)[number];
export const isIntent = (value: unknown): value is Intent => INTENTS.includes(value as Intent);

// The questions, then "You're in"
export const STEPS = [1, 2, 3, 4] as const;
export type Step = (typeof STEPS)[number];

// The skills picked for you when you tap a role: a short start, not everything the role might use (lib/invites.ts)
export const STARTER_SKILLS: Record<string, string[]> = {
  Frontend: ["JavaScript", "TypeScript", "React"],
  Backend: ["Node.js", "Python", "SQL"],
  "Full-stack": ["TypeScript", "React", "Node.js"],
  iOS: ["Swift"],
  Android: ["Kotlin", "Java"],
  "ML / AI": ["Python", "Machine Learning"],
  Data: ["Python", "SQL", "Data Science"],
  Designer: ["Figma", "UI/UX Design"],
  "Product / PM": ["Product Management", "UI/UX Design"],
  Marketing: ["Marketing"],
  Business: ["Business Development", "Finance"],
};

// The years offered as chips: this one and the six after it
export const gradYears = (now = new Date()) => Array.from({ length: 7 }, (_, i) => now.getFullYear() + i);

// Suggested under the university field, beside what members already wrote
export const UNIVERSITIES = [
  "Korea University", "Seoul National University", "Yonsei University", "KAIST", "POSTECH", "Hanyang University",
  "Sungkyunkwan University", "Sogang University", "Kyung Hee University", "Chung-Ang University", "Ewha Womans University",
  "Pusan National University", "UNIST", "GIST", "Inha University", "Ajou University", "Nazarbayev University",
  "KIMEP University", "Al-Farabi Kazakh National University", "Astana IT University", "Satbayev University",
  "Inha University in Tashkent", "Westminster International University in Tashkent", "National University of Uzbekistan",
  "American University of Central Asia", "National University of Mongolia", "HSE University", "ITMO University",
  "Lomonosov Moscow State University", "Moscow Institute of Physics and Technology",
];

// Universities to suggest: what members wrote, most common first, then the list; each once, whatever its case
export function universityOptions(written: string[]) {
  const counts = new Map<string, { name: string; n: number }>();
  for (const value of written) {
    const name = value.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    counts.set(key, { name: counts.get(key)?.name ?? name, n: (counts.get(key)?.n ?? 0) + 1 });
  }
  const mine = [...counts.values()].sort((a, b) => b.n - a.n).map((c) => c.name);
  return [...mine, ...UNIVERSITIES.filter((u) => !counts.has(u.toLowerCase()))];
}

// GitHub's names for languages that are one of our skills under another name; the rest match by name
const GITHUB_ALIASES: Record<string, string> = { Dart: "Flutter", PLpgSQL: "PostgreSQL", TSQL: "SQL", PLSQL: "SQL", Dockerfile: "Docker", "Jupyter Notebook": "Python" };

// Up to 6 skills from the main languages of someone's own repos, the most used first
export function githubSkills(repos: { language?: string | null; fork?: boolean }[]) {
  const counts = new Map<string, number>();
  for (const { language, fork } of repos) {
    if (fork || !language) continue;
    const [skill] = knownSkills([GITHUB_ALIASES[language] ?? language]);
    if (skill) counts.set(skill, (counts.get(skill) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([skill]) => skill);
}

// The skills from a GitHub account's public repos. Only a suggestion: any failure (GitHub allows 60 of these an hour
// per server address) or a slow answer means none.
export async function fetchGithubSkills(login: string) {
  if (!/^[a-z\d-]{1,39}$/i.test(login)) return [];
  try {
    const response = await fetch(`https://api.github.com/users/${login}/repos?per_page=50&sort=pushed`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "schub" },
      signal: AbortSignal.timeout(2500),
    });
    const repos: unknown = response.ok ? await response.json() : [];
    return Array.isArray(repos) ? githubSkills(repos) : [];
  } catch {
    return [];
  }
}
