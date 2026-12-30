import { describe, expect, it } from "vitest";
import { devAutoSigninEnabled, devAutoSigninSkipsPath, type DevAutoSigninInput } from "./dev-auto-signin";

const ok: DevAutoSigninInput = {
  nodeEnv: "development",
  flag: "1",
  supabaseUrl: "http://127.0.0.1:54321",
  requestHost: "localhost:3000",
};

describe("devAutoSigninEnabled", () => {
  it("is on when every condition holds", () => {
    expect(devAutoSigninEnabled(ok)).toBe(true);
    expect(devAutoSigninEnabled({ ...ok, supabaseUrl: "http://localhost:54321", requestHost: "127.0.0.1:3100" })).toBe(true);
  });

  it("is off outside development", () => {
    for (const nodeEnv of ["production", "test", undefined]) expect(devAutoSigninEnabled({ ...ok, nodeEnv })).toBe(false);
  });

  it("is off unless DEV_AUTO_SIGNIN is exactly 1", () => {
    for (const flag of [undefined, "", "0", "true", "yes"]) expect(devAutoSigninEnabled({ ...ok, flag })).toBe(false);
  });

  it("is off when Supabase is not local", () => {
    for (const supabaseUrl of [undefined, "", "not a url", "https://abc.supabase.co", "http://127.0.0.1.evil.test", "http://localhost.evil.test:54321"]) {
      expect(devAutoSigninEnabled({ ...ok, supabaseUrl })).toBe(false);
    }
  });

  it("is off when the request host is not local", () => {
    for (const requestHost of [undefined, null, "", "example.com", "192.168.1.5:3000", "localhost.evil.test", "127.0.0.1.evil.test:3000"]) {
      expect(devAutoSigninEnabled({ ...ok, requestHost })).toBe(false);
    }
  });
});

describe("devAutoSigninSkipsPath", () => {
  it("skips sign-in, sign-up, auth and api", () => {
    for (const p of ["/sign-in", "/sign-up", "/auth/callback", "/api/jobs/tick", "/api"]) expect(devAutoSigninSkipsPath(p)).toBe(true);
  });
  it("does not skip app pages", () => {
    for (const p of ["/library", "/books/1", "/authors", "/apiary"]) expect(devAutoSigninSkipsPath(p)).toBe(false);
  });
});
