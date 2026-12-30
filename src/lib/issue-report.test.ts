import { describe, expect, it } from "vitest";
import { deviceLine, issueBody, issueTitle } from "./issue-report";

describe("issueBody", () => {
  it("fences the details with more backticks than they contain", () => {
    const details = "```\n@someone #1 <img src=x>\n````";
    expect(issueBody(details, "Add", "Safari on iOS")).toBe(`\`\`\`\`\`text\n${details}\n\`\`\`\`\`\n\nArea: Add\nDevice: Safari on iOS`);
  });

  it("keeps mentions unescaped inside an ordinary fence", () => {
    expect(issueBody("@someone", "Stats", "x")).toMatch(/^```text\n@someone\n```\n/);
  });
});

it("collapses newlines and control characters in the title", () => {
  expect(issueTitle("  one\r\ntwo\u0000\u007f\u2028three \t ")).toBe("one two three");
});

it("names only known browsers and systems", () => {
  expect(deviceLine("Mobile Safari", "iOS")).toBe("Safari on iOS");
  expect(deviceLine("@evil", undefined)).toBe("Unknown browser on unknown system");
});
