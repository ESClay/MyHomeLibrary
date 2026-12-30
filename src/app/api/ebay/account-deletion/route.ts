import { createHash } from "node:crypto";
import { getOrigin } from "@/lib/origin";

// eBay Marketplace Account Deletion: a production keyset stays disabled until this endpoint is subscribed.

/** Answers eBay's ownership challenge: SHA-256 of challengeCode + verificationToken + endpoint, in that order. */
export async function GET(request: Request) {
  const challengeCode = new URL(request.url).searchParams.get("challenge_code");
  if (!challengeCode) return Response.json({ error: "challenge_code is required" }, { status: 400 });

  const token = process.env.EBAY_VERIFICATION_TOKEN;
  if (!token || !/^[A-Za-z0-9_-]{32,80}$/.test(token)) {
    return Response.json(
      { error: "EBAY_VERIFICATION_TOKEN is missing or is not 32-80 letters, digits, _ or -" },
      { status: 503 },
    );
  }

  const endpoint = `${await getOrigin()}/api/ebay/account-deletion`;
  const challengeResponse = createHash("sha256").update(challengeCode + token + endpoint).digest("hex");
  return Response.json({ challengeResponse });
}

// We store no eBay user data, so there is nothing to delete; the signature is not verified because the notice
// triggers no action. Verify it if eBay user data is ever stored.
export function POST() {
  return new Response(null, { status: 204 });
}
