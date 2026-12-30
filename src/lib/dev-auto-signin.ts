/**
 * Dev-only auto sign-in: a cookie-less headless browser (the design gate's) lands signed in as the seeded test owner.
 * Every condition must hold, so it can never switch on in a build, on a hosted Supabase project or on a public host.
 */
export type DevAutoSigninInput = {
  nodeEnv: string | undefined;
  /** DEV_AUTO_SIGNIN */
  flag: string | undefined;
  /** NEXT_PUBLIC_SUPABASE_URL */
  supabaseUrl: string | undefined;
  /** The request's Host header (port allowed). */
  requestHost: string | null | undefined;
};

const LOCAL = new Set(["localhost", "127.0.0.1"]);

function hostnameOf(value: string, withScheme: boolean): string | null {
  try {
    return new URL(withScheme ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
}

export function devAutoSigninEnabled({ nodeEnv, flag, supabaseUrl, requestHost }: DevAutoSigninInput): boolean {
  if (nodeEnv !== "development") return false;
  if (flag !== "1") return false;
  const supabaseHost = supabaseUrl ? hostnameOf(supabaseUrl, true) : null;
  if (!supabaseHost || !LOCAL.has(supabaseHost)) return false;
  const reqHost = requestHost ? hostnameOf(requestHost, false) : null;
  return reqHost !== null && LOCAL.has(reqHost);
}

const SKIPPED = ["/sign-in", "/sign-up", "/auth", "/api"];

/** Pages that must keep behaving as for a signed-out visitor, so they stay testable. */
export function devAutoSigninSkipsPath(pathname: string): boolean {
  return SKIPPED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
