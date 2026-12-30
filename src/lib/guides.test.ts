import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_IDS, GUIDES, HELP, TOUR_STEPS, whatStarts } from "./guides";

const src = join(__dirname, "..");
const steps = [...TOUR_STEPS, ...GUIDES.flatMap((g) => g.steps)];

describe("guide registry", () => {
  it("has unique ids, and help only points at real guides", () => {
    expect(new Set(GUIDE_IDS).size).toBe(GUIDE_IDS.length);
    const topics = HELP.flatMap((g) => g.topics);
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
    for (const t of topics) if (t.guide) expect(GUIDE_IDS).toContain(t.guide);
  });

  it("only targets data-tour values that exist in the screens", () => {
    const tsx = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => readFileSync(join(src, f), "utf8"))
      .join("\n");
    for (const s of steps) expect(tsx, s.target).toMatch(new RegExp(`data-tour=(\\{[^}]*)?"${s.target}"`));
  });

  it("only visits real routes", () => {
    for (const s of steps) expect(existsSync(join(src, "app/(app)", s.path, "page.tsx")), s.path).toBe(true);
  });
});

describe("whatStarts", () => {
  it("starts the walkthrough for a new account, on the library only", () => {
    expect(whatStarts("pending", [], "/library")).toEqual({ kind: "tour" });
    expect(whatStarts("pending", [], "/add")).toBeNull();
  });

  it("plays unseen guides before offering the walkthrough", () => {
    expect(whatStarts("offered", [], "/library")).toEqual({ kind: "guides", guides: GUIDES });
    expect(whatStarts("done", [], "/library")).toEqual({ kind: "guides", guides: GUIDES });
    expect(whatStarts("done", [], "/add/scan")).toBeNull();
  });

  it("offers the walkthrough to an existing account that has seen every guide", () => {
    expect(whatStarts("offered", GUIDE_IDS, "/library")).toEqual({ kind: "offer" });
    expect(whatStarts("offered", GUIDE_IDS, "/shelves")).toBeNull();
    expect(whatStarts("done", GUIDE_IDS, "/library")).toBeNull();
  });
});
