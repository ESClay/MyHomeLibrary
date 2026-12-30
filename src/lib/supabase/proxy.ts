import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { devAutoSigninEnabled, devAutoSigninSkipsPath } from "@/lib/dev-auto-signin";
import { getSupabaseEnv } from "./env";

/** Paths reachable without a session. Everything else requires sign-in. */
// /api/cron has no session: it checks the CRON_SECRET bearer token itself.
// eBay calls /api/ebay/account-deletion signed out; it holds no user data.
const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/auth", "/invite", "/api/cron", "/api/ebay/account-deletion"];

function isPublic(pathname: string) {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Refreshes the Supabase session cookie and gates the (app) routes. */
export async function updateSession(request: NextRequest) {
  const env = getSupabaseEnv();
  // Without credentials there is no session to refresh; let the page render its own error.
  if (!env) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  let signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  // Local design/QA only (see src/lib/dev-auto-signin.ts): sign the seeded test owner in so a cookie-less headless browser
  // lands on the app. The session cookies go on this response (setAll above) and on the request, so this very render is signed in.
  if (
    !signedIn &&
    !devAutoSigninSkipsPath(pathname) &&
    devAutoSigninEnabled({
      nodeEnv: process.env.NODE_ENV,
      flag: process.env.DEV_AUTO_SIGNIN,
      supabaseUrl: env.url,
      requestHost: request.headers.get("host"),
    })
  ) {
    const email = process.env.DEV_AUTO_SIGNIN_EMAIL;
    const password = process.env.DEV_AUTO_SIGNIN_PASSWORD;
    if (email && password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      signedIn = !error;
    }
  }

  if (!signedIn && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (signedIn && (pathname === "/sign-in" || pathname === "/sign-up")) {
    const url = request.nextUrl.clone();
    url.pathname = "/library";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
