# Running the design gate on signed-in pages

The `design-taste-frontend` scripts start their own headless Chrome, which has no session. Locally the dev server can sign
a seeded test account in for it, so app pages open directly and `gate`, `consistency` and `shoot` all work on them with no
`design-login` step.

Google Chrome is installed at `/usr/bin/google-chrome`; the scripts find it on their own (set `CHROME_PATH` to override).

## 1. Seed the local database and start the design server (once per `supabase db reset`, or whenever you want fresh data)

```bash
npx supabase start          # local Supabase in Docker, if it is not running
npm run seed:local          # throwaway @example.test accounts + a 130-book library, writes .env.e2e.local
```

Then start the `next-dev-design` launch entry (`.claude/launch.json`, port 3000). It loads `.env.e2e.local` and sets
`DEV_AUTO_SIGNIN=1`, so a request with no session is signed in as the seeded full-access owner (`e2e-owner@example.test`).
Stop any other dev server on port 3000 first (`next-dev-e2e` is the same server without auto sign-in; use that one for
`npx playwright test`, which must never auto-sign-in).

The auto sign-in is on only when `NODE_ENV=development`, `DEV_AUTO_SIGNIN=1`, `NEXT_PUBLIC_SUPABASE_URL` is 127.0.0.1 or
localhost, and the request Host is localhost or 127.0.0.1 (`src/lib/dev-auto-signin.ts`). It skips `/sign-in`, `/sign-up`,
`/auth/*` and `/api/*`, so those behave as for a signed-out visitor. `DEV_AUTO_SIGNIN` is deliberately not in `.env.e2e.local`.

## 2. Check a page

```bash
S=~/.claude/skills/design-taste-frontend
node $S/scripts/shoot.mjs --url http://localhost:3000/library --w 390 --out .taste-skill/shots/library-390.png
```

Shoot each page at `--w 1440` and `--w 390`. Open every PNG and confirm it shows the app page (not `/sign-in`).
`scripts/consistency.mjs` and `gate.mjs --start` work the same way, with no `--profile`.

Still true for app pages:

- `assets/layout/check.mjs` expects `main > section` markup and can crash on app screens.
- Hand-check what the scripts cannot: 44px tap targets (inputs, buttons, sheet close), a visible focus ring on every
  control, one system (the app's own look, no violet), plain copy, a `role="status"` line for async state, no sideways
  scroll at 390.

### Fallback: a real login profile (hosted or non-seeded data)

`scripts/design-login.mjs` signs the e2e OWNER account into a Chrome profile folder that `shoot.mjs --profile` reuses:

```bash
node --env-file=.env.e2e.local scripts/design-login.mjs   # profile: .taste-skill/chrome-check
```

Load env files with `--env-file`, never `source` one that may hold shell-special characters, and never print its values. The
script refuses any host other than localhost, and the profile must sit inside `.taste-skill/` (git-ignored). Do not run two
scripts on the same profile at once (Chrome locks it). With a profile, `consistency.mjs` ignores `--profile` and
`gate.mjs --start` gives each check a fresh profile, which is why auto sign-in above is preferred.

## 3. Rules that do not apply to app screens

The skill is built for marketing pages. For app screens these do not apply: the hero and `hero-enter`,
one section per screen / section length, photo counts, and dealt moments (`moment-none`). When the gate
reports one as FAIL on a public page, record a waiver in `.taste-skill/waivers.json` (one per finding, a
reason of 12+ characters, at most 5 in total), as in `references/gate.md`:

```json
[{ "check": "moment-none", "target": "<where the gate prints>", "reason": "App screen: moments belong to marketing pages, not a working library list" }]
```

Never edit the skill's kit files and never change a page only to satisfy a check. Real findings (tap
size under 44px, sideways scroll, type and color consistency) are fixed, not waived.
