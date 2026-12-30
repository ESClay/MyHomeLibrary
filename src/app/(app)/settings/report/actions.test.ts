import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rows: [] as { id: string; user_id: string; issue_number?: number }[] }));
const USER = { id: "2f6e1a52-8f33-4c1b-9b9e-0f5b3a7d1c11", email: "reader@example.test" };

vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T,>(fn: T) => fn }));
vi.mock("@/lib/library", () => ({ requireUser: async () => USER }));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => {
      let id: string | undefined;
      let run = (): object => ({ count: db.rows.length, error: null });
      const api = {
        insert: (row: { user_id: string }) => {
          const added = { id: `row-${db.rows.length + 1}`, ...row };
          db.rows.push(added);
          run = () => ({ data: added, error: null });
          return api;
        },
        update: (patch: object) => {
          run = () => {
            Object.assign(db.rows.find((r) => r.id === id)!, patch);
            return { error: null };
          };
          return api;
        },
        delete: () => {
          run = () => {
            db.rows = db.rows.filter((r) => r.id !== id);
            return { error: null };
          };
          return api;
        },
        select: () => api,
        single: () => api,
        gte: () => api,
        eq: (col: string, val: string) => {
          if (col === "id") id = val;
          return api;
        },
        then: (resolve: (v: object) => unknown) => Promise.resolve(run()).then(resolve),
      };
      return api;
    },
  }),
}));

const fetchMock = vi.fn();

function form(over: Record<string, string> = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({ type: "bug", area: "Add", title: "Scan\nfails", details: "It stops.\r\nEvery time.", ...over })) data.set(k, v);
  return data;
}

async function send(data = form()) {
  const { reportIssue } = await import("./actions");
  return reportIssue({}, data);
}

beforeEach(() => {
  db.rows = [];
  fetchMock.mockReset().mockResolvedValue(Response.json({ number: 42 }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GITHUB_ISSUES_TOKEN", "test-token");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("reportIssue", () => {
  it("files the issue, stores its number and returns its URL", async () => {
    expect(await send()).toEqual({ url: "https://github.com/ESClay/MyHomeLibrary/issues/42" });
    expect(db.rows).toEqual([{ id: "row-1", user_id: USER.id, issue_number: 42 }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/ESClay/MyHomeLibrary/issues");
    expect(JSON.parse(init.body)).toEqual({
      title: "Scan fails",
      body: "```text\nIt stops.\nEvery time.\n```\n\nArea: Add\nDevice: Safari on iOS",
      labels: ["bug"],
    });
    const sent = JSON.stringify([url, init.headers, init.body]);
    expect(sent).not.toContain(USER.email);
    expect(sent).not.toContain(USER.id);
  });

  it("refuses the sixth report of the day and removes its row", async () => {
    db.rows = Array.from({ length: 5 }, (_, i) => ({ id: `old-${i}`, user_id: USER.id }));
    expect((await send()).error).toMatch(/5 reports a day/);
    expect(db.rows).toHaveLength(5);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses without a token", async () => {
    vi.stubEnv("GITHUB_ISSUES_TOKEN", "");
    expect(await send()).toEqual({ error: "Reporting is not set up yet." });
    expect(db.rows).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("removes the row when GitHub refuses", async () => {
    fetchMock.mockResolvedValue(new Response("secret detail", { status: 422 }));
    expect(await send()).toEqual({ error: "Your report could not be sent. Try again later." });
    expect(db.rows).toHaveLength(0);
  });

  it("keeps the row when GitHub times out", async () => {
    fetchMock.mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    expect((await send()).error).toMatch(/may or may not/);
    expect(db.rows).toHaveLength(1);
  });

  it.each<Record<string, string>>([{ area: "Admin" }, { type: "question" }, { title: " \n " }, { details: "x".repeat(4001) }])("rejects bad input %#", async (bad) => {
    expect((await send(form(bad))).error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
