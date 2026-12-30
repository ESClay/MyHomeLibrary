import { beforeEach, describe, expect, it, vi } from "vitest";
import { GUIDE_IDS } from "@/lib/guides";
import { saveTourProgress } from "./tour-actions";

const db = vi.hoisted(() => ({ row: { tour_state: "done", guides_seen: [] as string[] }, saved: null as unknown }));

vi.mock("@/lib/library", () => ({ requireUser: async () => ({ id: "me", email: null }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.row, error: null }) }) }),
      update: (values: unknown) => ({
        eq: async () => {
          db.saved = values;
          return { error: null };
        },
      }),
    }),
  }),
}));

beforeEach(() => {
  db.row = { tour_state: "done", guides_seen: [] };
  db.saved = null;
});

describe("saveTourProgress", () => {
  it("rejects an unknown guide id without writing", async () => {
    expect(await saveTourProgress({ tour: false, guides: ["nope"] })).toEqual({ ok: false });
    expect(db.saved).toBeNull();
  });

  it("merges with what is already saved", async () => {
    db.row.guides_seen = ["retired-guide"];
    await saveTourProgress({ tour: false, guides: ["insurance-inventory"] });
    expect(db.saved).toEqual({ guides_seen: ["retired-guide", "insurance-inventory"] });
  });

  it("marks every guide seen when a new account finishes the walkthrough, not an existing one", async () => {
    db.row.tour_state = "pending";
    await saveTourProgress({ tour: true, guides: [] });
    expect(db.saved).toEqual({ tour_state: "done", guides_seen: GUIDE_IDS });
    db.row.tour_state = "offered";
    await saveTourProgress({ tour: true, guides: [] });
    expect(db.saved).toEqual({ tour_state: "done", guides_seen: [] });
  });
});
