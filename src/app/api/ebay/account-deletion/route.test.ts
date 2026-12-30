import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { GET, POST } from "./route";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "books.example.com", "x-forwarded-proto": "https" }),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: null }) } }),
}));

const URL_ = "https://books.example.com/api/ebay/account-deletion";
const TOKEN = "test_verification_token_0123456789abcdef";
const get = (query: string) => GET(new Request(`${URL_}${query}`));

afterEach(() => vi.unstubAllEnvs());

describe("eBay account deletion endpoint", () => {
  it("hashes challenge code, token, then endpoint without the query", async () => {
    vi.stubEnv("EBAY_VERIFICATION_TOKEN", TOKEN);
    const response = await get("?challenge_code=abc123&extra=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    // printf '%s' "abc123${TOKEN}${URL_}" | sha256sum
    expect(await response.json()).toEqual({
      challengeResponse: "23d7b3fa73cc09f4d693adeb8cb3a8378d4fcb409bec0c83c44a76e67c6a206f",
    });
  });

  it("answers 400 without a challenge code", async () => {
    vi.stubEnv("EBAY_VERIFICATION_TOKEN", TOKEN);
    expect((await get("")).status).toBe(400);
  });

  it.each(["", "too-short", `${TOKEN}!`, "a".repeat(81)])("answers 503 for the token %j", async (token) => {
    vi.stubEnv("EBAY_VERIFICATION_TOKEN", token);
    const response = await get("?challenge_code=abc123");
    expect(response.status).toBe(503);
    const { error } = await response.json();
    expect(error).toContain("EBAY_VERIFICATION_TOKEN");
    if (token) expect(error).not.toContain(token);
  });

  it("acknowledges a notice with 204", () => {
    expect(POST().status).toBe(204);
  });

  it("is reachable signed out, unlike other paths", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "dummy");
    const open = await updateSession(new NextRequest(URL_, { method: "POST" }));
    expect(open.headers.get("location")).toBeNull();
    const gated = await updateSession(new NextRequest("https://books.example.com/api/ebay/other"));
    expect(gated.headers.get("location")).toContain("/sign-in");
  });
});
