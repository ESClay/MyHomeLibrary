/** Pure parts of "Report an issue": the fixed choices and the public GitHub issue's title and body. */

export const ISSUE_REPO = "ESClay/MyHomeLibrary";

export const REPORT_TYPES = [
  { value: "bug", label: "Something is broken" },
  { value: "enhancement", label: "An idea" },
] as const; // values are the GitHub labels

export const REPORT_AREAS = ["Library", "Shelves", "Add", "Discover", "Activity", "Stats", "Profile", "Somewhere else"] as const;

export const TITLE_MAX = 120;
export const DETAILS_MAX = 4000;

export function reportingConfigured() {
  return !!(process.env.GITHUB_ISSUES_TOKEN && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** One line: newlines, control characters and runs of spaces become a single space. */
export function issueTitle(title: string) {
  return title.replace(/[\s\p{Cc}]+/gu, " ").trim();
}

const BROWSERS = ["Samsung Internet", "Edge", "Opera", "Firefox", "Chrome", "Safari"];
const SYSTEMS = ["iOS", "Android", "Mac OS", "macOS", "Windows", "Chrome OS", "Chromium OS", "Ubuntu", "Linux"];

/** "Safari on iOS". Only names from the fixed lists, so nothing from the raw user agent reaches the issue. */
export function deviceLine(browser: string | undefined, os: string | undefined) {
  const b = BROWSERS.find((name) => browser?.includes(name)) ?? "Unknown browser";
  const o = SYSTEMS.find((name) => os?.includes(name)) ?? "unknown system";
  return `${b} on ${o}`;
}

/** The details sit in a code fence longer than any backtick run in them, so mentions, references, HTML and images are inert. */
export function issueBody(details: string, area: string, device: string) {
  const longest = Math.max(0, ...(details.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}text\n${details}\n${fence}\n\nArea: ${area}\nDevice: ${device}`;
}
