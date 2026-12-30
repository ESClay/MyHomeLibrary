import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "@/test/supabase-fake";
import { inventoryCsv, inventoryFilename, inventoryTotals, loadInventory, type InventoryRow } from "./inventory";

const copy = (i: number, over: Record<string, unknown> = {}) => ({
  id: `c${String(i).padStart(5, "0")}`,
  format: "paperback",
  condition: "good",
  edition_isbn: null,
  current_price: 1,
  current_price_currency: "CAD",
  price_approximate: false,
  price_checked_at: "2026-03-01T12:00:00Z",
  books: { title: `T${i}`, authors: ["A"], isbn13: "9781234567897" },
  "books.library_id": "lib",
  "books.ownership": "owned",
  ...over,
});

const load = (rows: Record<string, unknown>[]) => {
  const db = fakeSupabase({ copies: rows });
  return { db, rows: loadInventory(db as unknown as SupabaseClient, "lib") };
};

const row = (over: Partial<InventoryRow> = {}): InventoryRow => ({ copyId: "c", title: "T", authors: ["A"], isbn: "9781234567897", format: "Paperback", condition: "Good", price: 2.5, currency: "CAD", approximate: false, checkedOn: "2026-03-01", ...over });

describe("loadInventory", () => {
  it("pages past the API's 1000 row limit", async () => {
    const { db, rows } = load(Array.from({ length: 2345 }, (_, i) => copy(i)));
    const out = await rows;
    expect(out).toHaveLength(2345);
    expect(new Set(out.map((r) => r.copyId)).size).toBe(2345);
    expect(db.calls).toHaveLength(3);
  });

  it("keeps unpriced copies, prefers the edition ISBN, and skips e-books and other libraries", async () => {
    const out = await load([
      copy(1, { current_price: null, current_price_currency: null, price_checked_at: null, condition: null }),
      copy(2, { edition_isbn: "1234567890" }),
      copy(3, { format: "ebook" }),
      copy(4, { "books.library_id": "other" }),
      copy(5, { "books.ownership": "wishlist" }),
    ]).rows;
    expect(out.map((r) => [r.title, r.price, r.isbn, r.condition, r.checkedOn])).toEqual([
      ["T1", null, "9781234567897", "", ""],
      ["T2", 1, "1234567890", "Good", "2026-03-01"],
    ]);
  });
});

describe("inventoryTotals", () => {
  it("leaves unpriced and other-currency copies out of the total, without float drift", () => {
    const rows = [row({ price: 0.1 }), row({ price: 0.2 }), row({ price: null, currency: null }), row({ price: 50, currency: "USD" }), row({ price: 7, currency: null })];
    expect(inventoryTotals(rows, "CAD")).toEqual({ total: 0.3, copies: 5, priced: 2, unpriced: 1, otherCurrency: 2 });
  });
});

describe("inventoryCsv", () => {
  it("writes BOM, CRLF, quoted text, plain numbers and a readable ISBN", () => {
    const csv = inventoryCsv([row({ title: 'Été, "a" story', approximate: true }), row({ price: null, currency: null, isbn: "", checkedOn: "" })], "CAD");
    expect(csv.startsWith("\uFEFFTitle,")).toBe(true);
    const lines = csv.split("\r\n");
    expect(lines[1]).toBe('"Été, ""a"" story","A",="9781234567897","Paperback","Good",2.50,"CAD",Yes,Yes,2026-03-01');
    expect(lines[2]).toBe('"T","A",,"Paperback","Good",,,,No: not priced,');
    expect(lines).toHaveLength(4);
  });

  it("neutralises formulas in text cells", () => {
    for (const lead of ["=", "+", "-", "@", "\t", "\r"]) {
      const csv = inventoryCsv([row({ title: `${lead}x`, authors: [`${lead}y`], isbn: `${lead}z` })], "CAD");
      expect(csv).toContain(`"'${lead}x","'${lead}y","'${lead}z"`);
    }
  });

  it("names the file after the library and the date", () => {
    expect(inventoryFilename("Harrow Street: Library!", "2026-12-24")).toBe("insurance-inventory-harrow-street-library-2026-12-24.csv");
  });
});
