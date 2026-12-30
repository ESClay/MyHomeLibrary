// Seeds the LOCAL Supabase stack (Docker) with throwaway accounts and a realistic library, for the e2e suite and the
// design gate. It refuses to run against anything but 127.0.0.1 / localhost, and takes the URL and service role key
// from `npx supabase status -o env`, never from .env.local.
//
//   npm run seed:local
//
// Idempotent: every account ending in @example.test is deleted (with the libraries it owns) and recreated, so it also
// works straight after `npx supabase db reset`. Rewrites .env.e2e.local (git-ignored, mode 600) with the local
// Supabase values and the new random passwords. Prints only emails and counts.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { GUIDE_IDS } from "../src/lib/guides.ts";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ENV_FILE = path.join(ROOT, ".env.e2e.local");
const DOMAIN = "@example.test";

function fail(msg) {
  console.error(`seed-local: ${msg}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Local stack only
// ---------------------------------------------------------------------------
let status;
try {
  status = execFileSync("npx", ["supabase", "status", "-o", "env"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
  fail("could not read `npx supabase status -o env`. Start the local stack first (npx supabase start).");
}
const stack = Object.fromEntries(
  status
    .split("\n")
    .map((l) => l.match(/^([A-Z0-9_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const url = stack.API_URL;
const serviceKey = stack.SERVICE_ROLE_KEY;
const anonKey = stack.ANON_KEY;
if (!url || !serviceKey || !anonKey) fail("the supabase status output has no API_URL, ANON_KEY or SERVICE_ROLE_KEY.");
let host;
try {
  host = new URL(url).hostname;
} catch {
  fail("the Supabase URL is not valid.");
}
if (host !== "127.0.0.1" && host !== "localhost") fail(`refusing to seed ${host}: only the local Supabase (127.0.0.1 or localhost) is allowed.`);

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const check = (what, { error, data }) => {
  if (error) fail(`${what}: ${error.message}`);
  return data;
};
const insert = async (table, rows, select = "*") => {
  const out = [];
  for (let i = 0; i < rows.length; i += 400) {
    out.push(...(check(`insert ${table}`, await db.from(table).insert(rows.slice(i, i + 400)).select(select)) ?? []));
  }
  return out;
};

// Deterministic data: the same seed gives the same library every run.
let rngState = 20261209;
const rand = () => {
  rngState |= 0;
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);
const day = (d) => d.toISOString().slice(0, 10);

let isbnCounter = 100;
function isbn13() {
  const body = `978${String(1_000_000_00 + isbnCounter++ * 37).padStart(9, "0").slice(0, 9)}`;
  const sum = [...body].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

// ---------------------------------------------------------------------------
// 1. Clean up earlier seeded accounts
// ---------------------------------------------------------------------------
const SERIES = [
  { name: "The Ashfall Cycle", author: "Mara Voss", total: 7, own: [1, 2, 3, 5], synced: true },
  { name: "Harbour Lights", author: "Tomas Reyes", total: 5, own: [1, 2, 3, 4, 5], synced: true },
  { name: "Brass and Cinder", author: "Idris Calloway", total: 6, own: [2, 3], synced: true },
  { name: "The Quiet Meridian", author: "Ines Okafor", total: 4, own: [1, 2], synced: true },
  { name: "Wren of the Marsh", author: "Hollis Dray", total: 8, own: [1, 2, 3, 4, 6, 7], synced: true },
  { name: "Salt Road Chronicles", author: "Priya Anand", total: 3, own: [1], synced: false },
];

const old = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) fail(`list users: ${error.message}`);
  old.push(...data.users.filter((u) => u.email?.endsWith(DOMAIN)));
  if (data.users.length < 200) break;
}
if (old.length) {
  const ids = old.map((u) => u.id);
  // libraries.owner_id is ON DELETE RESTRICT, so the libraries go first (books, copies, shelves, jobs cascade from them).
  check("delete libraries", await db.from("libraries").delete().in("owner_id", ids));
  for (const u of old) {
    const { error } = await db.auth.admin.deleteUser(u.id);
    if (error) fail(`delete ${u.email}: ${error.message}`);
  }
}
// The shared series cache has no owner: remove the seeded series by name (entries cascade).
check("delete series", await db.from("series").delete().in("name", SERIES.map((s) => s.name)));

// ---------------------------------------------------------------------------
// 2. Accounts
// ---------------------------------------------------------------------------
const password = () => randomBytes(15).toString("base64url");
const accounts = {
  owner: { email: `e2e-owner${DOMAIN}`, name: "Ada Owner", password: password() },
  noaccess: { email: `e2e-noaccess${DOMAIN}`, name: "Noor Ordinary", password: password() },
  admin: { email: `e2e-admin${DOMAIN}`, name: "Ari Admin", password: password() },
  viewer: { email: `e2e-viewer${DOMAIN}`, name: "Vic Viewer", password: password() },
};
for (const a of Object.values(accounts)) {
  const { data, error } = await db.auth.admin.createUser({
    email: a.email,
    password: a.password,
    email_confirm: true,
    user_metadata: { full_name: a.name },
  });
  if (error) fail(`create ${a.email}: ${error.message}`);
  a.id = data.user.id;
  // The handle_new_user trigger made the profile; the region step is already answered, and the walkthrough and every
  // feature guide count as seen so neither covers the screens under test.
  check("profile region", await db.from("profiles").update({ region: "EBAY_CA", locale: "en-CA", tour_state: "done", guides_seen: GUIDE_IDS }).eq("id", a.id));
}

// Full access for the main account (what set_full_access does, written as the service role) and the admin row.
check("entitlement", await db.from("user_entitlements").insert({ user_id: accounts.owner.id, full_access: true, granted_by: accounts.admin.id, granted_at: new Date().toISOString() }));
check("admin", await db.from("app_admins").insert({ user_id: accounts.admin.id }));

const newLibrary = async (name, ownerId) => {
  const [lib] = await insert("libraries", [{ name, owner_id: ownerId, price_region: "EBAY_CA" }]);
  return lib.id;
};
const mainLib = await newLibrary("Harrow Street Library", accounts.owner.id);
const noaccessLib = await newLibrary("Noor's Shelf", accounts.noaccess.id);
await newLibrary("Admin Desk", accounts.admin.id);
check("viewer member", await db.from("library_members").insert({ library_id: mainLib, user_id: accounts.viewer.id, role: "viewer" }));

// ---------------------------------------------------------------------------
// 3. Series cache (global) and the main library's books
// ---------------------------------------------------------------------------
const seriesRows = await insert(
  "series",
  SERIES.map((s) => ({ name: s.name, author_name: s.author, hardcover_id: null, synced_at: s.synced ? new Date().toISOString() : null })),
);
const seriesId = Object.fromEntries(seriesRows.map((r) => [r.name, r.id]));

const ordinal = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const volumeTitle = (s, n) => `${s.name.replace(/^The /, "")}: Book ${ordinal[n - 1]}`;
let hardcoverBookId = 880_000;
const entries = [];
for (const s of SERIES) {
  if (!s.synced) continue;
  for (let n = 1; n <= s.total; n++) {
    entries.push({
      series_id: seriesId[s.name],
      position: n,
      title: volumeTitle(s, n),
      authors: [s.author],
      hardcover_book_id: hardcoverBookId++,
      isbn13: isbn13(),
      is_compilation: false,
      release_date: day(daysAgo(2000 - n * 150)),
    });
  }
}
// One omnibus and one volume that is not out yet: neither counts as missing.
entries.push({ series_id: seriesId["The Ashfall Cycle"], position: 8, title: "The Ashfall Cycle: Book Eight", authors: ["Mara Voss"], hardcover_book_id: hardcoverBookId++, isbn13: null, is_compilation: false, release_date: day(daysAgo(-200)) });
entries.push({ series_id: seriesId["Wren of the Marsh"], position: 1, title: "Wren of the Marsh: Collected", authors: ["Hollis Dray"], hardcover_book_id: hardcoverBookId++, isbn13: null, is_compilation: true, release_date: day(daysAgo(300)) });
await insert("series_entries", entries, "id");

const genresPool = [["Fantasy"], ["Science Fiction"], ["Mystery", "Thriller"], ["Historical Fiction"], ["Literary Fiction"], ["Non-fiction", "History"], ["Romance"], ["Horror"], ["Biography"], ["Fantasy", "Adventure"]];
const authorPool = ["Elena Marsh", "Jonas Whitlock", "Amara Nwosu", "Felix Hartmann", "Lucia Ferrante", "Rhys Penhallow", "Sana Qureshi", "Oskar Lindqvist", "Beatrix Cole", "Mateo Salgado", "Yuki Tanabe", "Cormac Doyle", "Imogen Hale", "Dmitri Volkov", "Nadia Haddad"];
const adjectives = ["Silent", "Burning", "Last", "Hollow", "Glass", "Winter", "Distant", "Crooked", "Gilded", "Northern", "Paper", "Salt", "Midnight"];
const nouns = ["Orchard", "Lighthouse", "Cartographer", "Garden", "Archive", "Bridge", "Almanac", "Harvest", "Courier", "Tide"];
const standaloneTitles = shuffle(adjectives.flatMap((a) => nouns.map((n) => `The ${a} ${n}`)));

const bookRows = [];
const bookMeta = []; // parallel to bookRows: what to attach after insert
const addBook = (b, meta = {}) => {
  bookRows.push({
    library_id: mainLib,
    added_by: accounts.owner.id,
    ownership: "owned",
    authors: [pick(authorPool)],
    genres: pick(genresPool),
    page_count: 180 + Math.floor(rand() * 520),
    published_date: String(1985 + Math.floor(rand() * 40)),
    description: "A seeded book for local testing. The story is made up.",
    isbn13: isbn13(),
    public_rating: Math.round((3 + rand() * 1.9) * 100) / 100,
    public_rating_count: 50 + Math.floor(rand() * 9000),
    rating_source: "hardcover",
    series_checked_at: new Date().toISOString(),
    ...b,
  });
  bookMeta.push(meta);
};

for (const s of SERIES) {
  for (const n of s.own) {
    addBook({ title: volumeTitle(s, n), authors: [s.author], series_id: seriesId[s.name], series_name: s.name, series_position: n, genres: ["Fantasy"] }, { series: s.name });
  }
}
// Series named only as text (never looked up): feeds "have not been looked up yet" and the Activity review.
for (let n = 1; n <= 3; n++) {
  addBook({ title: `Tin Kingdom ${ordinal[n - 1]}`, authors: ["Gwen Aldous"], series_name: "Tin Kingdom", series_position: n, series_checked_at: null }, { series: "Tin Kingdom" });
}
const seriesBookCount = bookRows.length;
const TOTAL_BOOKS = 130; // the library page loads 48 at a time; e2e/library-scroll.spec.ts needs more than 110
const wishlistFrom = TOTAL_BOOKS - 8;
for (let i = 0; bookRows.length < TOTAL_BOOKS; i++) {
  const wish = bookRows.length >= wishlistFrom;
  addBook(
    { title: standaloneTitles[i], ownership: wish ? "wishlist" : "owned", subtitle: i % 9 === 0 ? "A Novel" : null, series_checked_at: i % 4 === 0 ? null : new Date().toISOString() },
    { wish },
  );
}
const books = await insert("books", bookRows, "id, title");
const bookByTitle = Object.fromEntries(books.map((b) => [b.title, b.id]));

// Copies: one each for owned books, extra copies on a dozen books (bulk edit and merge want multi-copy books).
const formats = ["hardcover", "paperback", "paperback", "ebook", "audiobook"];
const conditions = ["new", "like_new", "very_good", "good", "acceptable"];
const copyRows = [];
books.forEach((b, i) => {
  if (bookMeta[i].wish) return;
  const count = i < 12 ? 2 + (i % 2) : 1;
  for (let c = 0; c < count; c++) {
    const format = c === 0 ? formats[i % formats.length] : formats[(i + c) % 2];
    const physical = format === "hardcover" || format === "paperback";
    copyRows.push({
      book_id: b.id,
      format,
      condition: physical ? conditions[(i + c) % conditions.length] : null,
      purchase_price: physical ? 8 + (i % 20) : null,
      purchase_date: day(daysAgo(30 + i * 7)),
      current_price: physical && i % 3 !== 0 ? 6 + ((i * 7) % 30) : null,
      current_price_currency: physical && i % 3 !== 0 ? "CAD" : null,
      price_checked_at: physical && i % 3 !== 0 ? daysAgo(i % 20).toISOString() : null,
      price_source: physical && i % 3 !== 0 ? "ebay" : null,
    });
  }
});
const copies = await insert("copies", copyRows, "id, book_id, current_price, price_checked_at");
await insert(
  "price_history",
  copies
    .filter((c) => c.current_price !== null)
    .slice(0, 25)
    .flatMap((c) => [3, 2, 1].map((k) => ({ copy_id: c.id, price: Math.max(1, Number(c.current_price) + (k - 2) * 1.5), currency: "CAD", source: "ebay", checked_at: daysAgo(k * 30).toISOString() }))),
  "copy_id",
);

// Reading data for the owner (and a few rows for the viewer).
const statuses = ["read", "read", "reading", "want", "read", "dnf", "want", "read"];
const ownedIdx = books.map((_, i) => i).filter((i) => !bookMeta[i].wish);
const userBooks = [];
const reads = [];
ownedIdx.forEach((i, k) => {
  if (k % 5 === 4) return; // leave some unrated and untracked
  const status = statuses[k % statuses.length];
  userBooks.push({
    user_id: accounts.owner.id,
    book_id: books[i].id,
    status,
    rating: status === "read" ? [3, 3.5, 4, 4.5, 5, 2.5][k % 6] : status === "dnf" ? 2 : null,
    notes: k % 6 === 0 ? "Seeded note: lovely pacing, would lend." : null,
  });
  if (status === "read") {
    const finished = daysAgo(10 + k * 6);
    reads.push({ user_id: accounts.owner.id, book_id: books[i].id, started_at: day(new Date(finished.getTime() - 9 * 86_400_000)), finished_at: day(finished) });
    if (k % 11 === 0) reads.push({ user_id: accounts.owner.id, book_id: books[i].id, started_at: day(daysAgo(500 + k)), finished_at: day(daysAgo(490 + k)) });
  } else if (status === "reading") {
    reads.push({ user_id: accounts.owner.id, book_id: books[i].id, started_at: day(daysAgo(5 + k % 9)), finished_at: null });
  }
});
for (let k = 0; k < 6; k++) userBooks.push({ user_id: accounts.viewer.id, book_id: books[ownedIdx[k * 3]].id, status: k % 2 ? "read" : "want", rating: k % 2 ? 4 : null });
await insert("user_books", userBooks, "book_id");
await insert("reads", reads, "id");

// Shelves.
const shelfNames = ["Currently reading", "Sci-fi and fantasy", "Lend-outs", "Favourites", "Unread pile"];
const shelves = await insert("shelves", shelfNames.map((name, i) => ({ library_id: mainLib, name, color: `spine-${i + 1}`, sort_order: i })), "id");
await insert(
  "shelf_books",
  shelves.flatMap((s, si) => ownedIdx.filter((_, k) => k % shelves.length === si).slice(0, 12).map((bi, pos) => ({ shelf_id: s.id, book_id: books[bi].id, position: pos }))),
  "book_id",
);

// Loans: one overdue, one lent and still in date, one returned. Plus a borrowed-in book.
const borrowers = await insert("borrowers", ["Dana Whitfield", "Sam Okoye", "Priya Nair"].map((name) => ({ library_id: mainLib, name })), "id, name");
const copyOf = (bookIdx) => copies.find((c) => c.book_id === books[bookIdx].id).id;
await insert("loans", [
  { direction: "out", copy_id: copyOf(ownedIdx[20]), borrower_id: borrowers[0].id, loaned_at: daysAgo(90).toISOString(), due_at: daysAgo(45).toISOString() },
  { direction: "out", copy_id: copyOf(ownedIdx[21]), borrower_id: borrowers[1].id, loaned_at: daysAgo(10).toISOString(), due_at: daysAgo(-20).toISOString() },
  { direction: "out", copy_id: copyOf(ownedIdx[22]), borrower_id: borrowers[2].id, loaned_at: daysAgo(120).toISOString(), due_at: daysAgo(90).toISOString(), returned_at: daysAgo(95).toISOString() },
], "id");
{
  const [borrowedBook] = await insert("books", [{ library_id: mainLib, added_by: accounts.owner.id, title: "The Borrowed Atlas", authors: ["Elena Marsh"], ownership: "borrowed", genres: ["History"], series_checked_at: new Date().toISOString() }], "id");
  await insert("loans", [{ direction: "in", book_id: borrowedBook.id, borrower_id: borrowers[1].id, loaned_at: daysAgo(14).toISOString(), due_at: daysAgo(-14).toISOString() }], "id");
}

// A few books for the ordinary (no access) account, so its library is not empty.
await insert(
  "books",
  ["Moss and Lantern", "A Field Guide to Weather", "The Long Ferry"].map((title, i) => ({ library_id: noaccessLib, added_by: accounts.noaccess.id, title, authors: [authorPool[i]], series_checked_at: new Date().toISOString() })),
  "id",
);

// ---------------------------------------------------------------------------
// 4. Background jobs for the Activity page: two finished, unseen series lookups with changes to review, one seen.
// ---------------------------------------------------------------------------
const finishedAt = (hoursAgo) => daysAgo(hoursAgo / 24).toISOString();
const summary = (changedBooks) => ({ linkedBooks: changedBooks, syncedSeries: 2, errors: [], changedBooks });
const jobs = await insert(
  "jobs",
  [
    { library_id: mainLib, user_id: accounts.owner.id, kind: "series_lookup", status: "done", total: 12, processed: 12, summary: summary(3), created_at: finishedAt(3), started_at: finishedAt(3), finished_at: finishedAt(2.9) },
    { library_id: mainLib, user_id: accounts.owner.id, kind: "series_lookup", status: "done", total: 9, processed: 9, summary: summary(2), created_at: finishedAt(30), started_at: finishedAt(30), finished_at: finishedAt(29.9) },
    { library_id: mainLib, user_id: accounts.owner.id, kind: "series_lookup", status: "done", total: 4, processed: 4, summary: summary(0), created_at: finishedAt(200), started_at: finishedAt(200), finished_at: finishedAt(199.9), seen_at: finishedAt(190) },
  ],
  "id, created_at",
);
const byNewest = [...jobs].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
const changeFor = (title, series, position) => ({
  book_id: bookByTitle[title],
  before: { series_id: null, series_name: null, series_position: null },
  after: { series_id: seriesId[series], series_name: series, series_position: position },
});
await insert(
  "job_changes",
  [
    ...[1, 2, 3].map((n) => ({ job_id: byNewest[0].id, ...changeFor(volumeTitle(SERIES[0], n), SERIES[0].name, n) })),
    ...[2, 3].map((n) => ({ job_id: byNewest[1].id, ...changeFor(volumeTitle(SERIES[2], n), SERIES[2].name, n) })),
  ],
  "id",
);

// ---------------------------------------------------------------------------
// 5. .env.e2e.local
// ---------------------------------------------------------------------------
const env = [
  "# Local-only e2e config (git-ignored). Written by `npm run seed:local`; points the dev server at the local Supabase in Docker.",
  "# Throwaway test accounts that exist only in the local database. DEV_AUTO_SIGNIN=1 is NOT set here on purpose: the e2e server never auto-signs-in.",
  `NEXT_PUBLIC_SUPABASE_URL=${url}`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY=${anonKey}`,
  `SUPABASE_SERVICE_ROLE_KEY=${serviceKey}`,
  `E2E_EMAIL=${accounts.owner.email}`,
  `E2E_PASSWORD=${accounts.owner.password}`,
  `E2E_NOACCESS_EMAIL=${accounts.noaccess.email}`,
  `E2E_NOACCESS_PASSWORD=${accounts.noaccess.password}`,
  `E2E_ADMIN_EMAIL=${accounts.admin.email}`,
  `E2E_ADMIN_PASSWORD=${accounts.admin.password}`,
  `E2E_VIEWER_EMAIL=${accounts.viewer.email}`,
  `E2E_VIEWER_PASSWORD=${accounts.viewer.password}`,
  "E2E_EXPECT_UNSEEN_JOB=1",
  `DEV_AUTO_SIGNIN_EMAIL=${accounts.owner.email}`,
  `DEV_AUTO_SIGNIN_PASSWORD=${accounts.owner.password}`,
  "",
].join("\n");
fs.writeFileSync(ENV_FILE, env, { mode: 0o600 });
fs.chmodSync(ENV_FILE, 0o600);

console.log("seed-local: done (local Supabase only)");
console.log(`  accounts: ${Object.values(accounts).map((a) => a.email).join(", ")}`);
console.log(`  full access: ${accounts.owner.email}; admin: ${accounts.admin.email}; viewer of the main library: ${accounts.viewer.email}`);
console.log(
  `  main library: ${books.length + 1} books (${seriesBookCount} in series), ${copies.length} copies, ${shelves.length} shelves, ${userBooks.length} reading records, ${reads.length} reads, 4 loans, ${jobs.length} jobs`,
);
console.log(`  wrote ${path.relative(ROOT, ENV_FILE)} (mode 600)`);
