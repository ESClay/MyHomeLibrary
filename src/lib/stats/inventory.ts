/** The insurance inventory: one row per physical copy owned, with its current market value. Purchase prices are never read. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { CONDITION_LABEL, FORMAT_LABEL, type Condition, type Format } from "@/lib/books/constants";

export type InventoryRow = {
  copyId: string;
  title: string;
  authors: string[];
  isbn: string;
  format: string;
  condition: string;
  price: number | null;
  currency: string | null;
  approximate: boolean;
  /** YYYY-MM-DD, empty when never checked. */
  checkedOn: string;
};

const PAGE = 1000;

type Book = { title: string; authors: string[] | null; isbn13: string | null };
type CopyRecord = {
  id: string;
  format: Format;
  condition: Condition | null;
  edition_isbn: string | null;
  current_price: number | string | null;
  current_price_currency: string | null;
  price_approximate: boolean | null;
  price_checked_at: string | null;
  books: Book | Book[];
};

/** Same copies the stats_value SQL function counts (hardcovers and paperbacks of owned books), under the caller's RLS. */
export async function loadInventory(db: SupabaseClient, libraryId: string): Promise<InventoryRow[]> {
  const out: InventoryRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("copies")
      .select("id, format, condition, edition_isbn, current_price, current_price_currency, price_approximate, price_checked_at, books!inner(title, authors, isbn13, library_id, ownership)")
      .eq("books.library_id", libraryId)
      .eq("books.ownership", "owned")
      .in("format", ["hardcover", "paperback"])
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`inventory: ${error.message}`);
    for (const c of (data ?? []) as unknown as CopyRecord[]) {
      const book = Array.isArray(c.books) ? c.books[0] : c.books;
      out.push({
        copyId: c.id,
        title: book.title,
        authors: book.authors ?? [],
        isbn: c.edition_isbn || book.isbn13 || "",
        format: FORMAT_LABEL[c.format] ?? c.format,
        condition: c.condition ? CONDITION_LABEL[c.condition] : "",
        price: c.current_price === null ? null : Number(c.current_price),
        currency: c.current_price_currency,
        approximate: !!c.price_approximate,
        checkedOn: c.price_checked_at?.slice(0, 10) ?? "",
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return out.sort((a, b) => a.title.localeCompare(b.title) || (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "") || a.copyId.localeCompare(b.copyId));
}

export const inTotal = (r: InventoryRow, currency: string) => r.price !== null && r.currency === currency;

export function inventoryTotals(rows: InventoryRow[], currency: string): { total: number; copies: number; priced: number; unpriced: number; otherCurrency: number } {
  const counted = rows.filter((r) => inTotal(r, currency));
  const unpriced = rows.filter((r) => r.price === null).length;
  // Summed in cents so the total matches the database's exact numeric sum.
  const total = counted.reduce((a, r) => a + Math.round(r.price! * 100), 0) / 100;
  return { total, copies: rows.length, priced: counted.length, unpriced, otherCurrency: rows.length - counted.length - unpriced };
}

/** A quoted text cell that a spreadsheet will not run as a formula. */
function text(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Excel turns a bare 13-digit number into 9.78E+12; ="..." keeps the digits. Only ever wraps digits. */
const isbnCell = (v: string) => (/^(\d{9}[\dX]|\d{13})$/.test(v) ? `="${v}"` : v ? text(v) : "");

/** CRLF CSV with a UTF-8 byte order mark, so Excel reads accents. */
export function inventoryCsv(rows: InventoryRow[], currency: string): string {
  const head = ["Title", "Author(s)", "ISBN", "Format", "Condition", "Estimated value", "Currency", "Approximate", "In total", "Price checked"];
  const lines = rows.map((r) =>
    [
      text(r.title),
      text(r.authors.join(", ")),
      isbnCell(r.isbn),
      text(r.format),
      text(r.condition),
      r.price === null ? "" : r.price.toFixed(2),
      r.price === null ? "" : text(r.currency ?? ""),
      r.price === null ? "" : r.approximate ? "Yes" : "No",
      inTotal(r, currency) ? "Yes" : r.price === null ? "No: not priced" : "No: other currency",
      r.checkedOn,
    ].join(","),
  );
  return `\uFEFF${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

export function inventoryFilename(libraryName: string, date: string): string {
  const slug = libraryName.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return `insurance-inventory-${slug ? `${slug}-` : ""}${date}.csv`;
}
