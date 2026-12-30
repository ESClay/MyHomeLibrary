"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Download, Printer } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { formatMoney, formatNumber } from "@/lib/regions";
import { inTotal, inventoryCsv, inventoryFilename, inventoryTotals, type InventoryRow } from "@/lib/stats/inventory";

const noSubscribe = () => () => {};
/** "en-CA" writes YYYY-MM-DD, here in the reader's own time zone. */
const localDay = () => new Date().toLocaleDateString("en-CA");

export function InventoryView({ rows, libraryName, currency, nowIso }: { rows: InventoryRow[]; libraryName: string; currency: string; nowIso: string }) {
  const locale = useLocale();
  // The server only knows the UTC date; the browser corrects it to the reader's own.
  const today = useSyncExternalStore(noSubscribe, localDay, () => nowIso.slice(0, 10));
  const n = (x: number) => formatNumber(x, locale);
  const sum = inventoryTotals(rows, currency);

  function download() {
    const url = URL.createObjectURL(new Blob([inventoryCsv(rows, currency)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = inventoryFilename(libraryName, today);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (rows.length === 0) {
    return (
      <p className="panel p-5 text-base text-muted-foreground">
        No hardcovers or paperbacks to list yet.{" "}
        <Link href="/add" className="text-foreground underline decoration-gilt decoration-2 underline-offset-4">
          Add a book
        </Link>{" "}
        and it shows up here.
      </p>
    );
  }

  return (
    <>
      <div className="panel flex flex-wrap items-end justify-between gap-4 p-5 md:p-7 print:mt-4 print:border-0 print:p-0">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">Estimated total on {formatDate(today)}</p>
          <p className="font-display text-2xl leading-tight sm:text-3xl font-medium tabular-nums">{formatMoney(sum.total, currency, locale)}</p>
          <p className="text-sm text-muted-foreground">
            {n(sum.priced)} of {n(sum.copies)} copies priced, in {currency}
            {sum.otherCurrency > 0 ? `. ${n(sum.otherCurrency)} priced in another currency, left out of the total` : ""}
          </p>
        </div>
        <div data-tour="inventory-actions" className="flex w-full flex-wrap gap-2 sm:w-auto print:hidden">
          <Button type="button" className="w-full sm:w-auto" onClick={() => window.print()}>
            <Printer aria-hidden />
            Print or save as PDF
          </Button>
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={download}>
            <Download aria-hidden />
            Download spreadsheet
          </Button>
        </div>
      </div>

      <p className="max-w-prose text-sm text-muted-foreground print:mt-3 print:max-w-none">
        Values are current eBay asking prices, shipping excluded. They are not an appraisal. &ldquo;Approx.&rdquo; means the price came from listings in any condition. E-books, audiobooks, wishlist
        and borrowed books are left out.
      </p>

      <div className="panel px-3 py-1 md:px-5 print:mt-4 print:border-0 print:p-0">
        <table className="w-full table-fixed text-left text-sm print:text-xs">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="w-[46%] py-2 pr-3 font-medium lg:w-[60%] print:w-[60%]">
                Book
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Copy
              </th>
              <th scope="col" className="w-[25%] py-2 text-right font-medium lg:w-[20%] print:w-[20%]">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.copyId} className="break-inside-avoid border-b border-border align-top last:border-0">
                <td className="py-2 pr-3 break-words">
                  <span className="block font-medium">{r.title}</span>
                  <span className="block text-muted-foreground">{r.authors.join(", ") || "Unknown author"}</span>
                  {r.isbn && <span className="block text-xs text-muted-foreground tabular-nums md:text-sm print:text-xs">ISBN {r.isbn}</span>}
                </td>
                <td className="py-2 pr-3 break-words">
                  <span className="block">{r.format}</span>
                  <span className="block text-muted-foreground">{r.condition || "Condition not set"}</span>
                </td>
                <td className="py-2 text-right break-words tabular-nums">
                  {r.price === null ? (
                    <span className="block text-muted-foreground">Not priced</span>
                  ) : (
                    <>
                      <span className="block font-semibold">{formatMoney(r.price, r.currency, locale)}</span>
                      {r.approximate && <span className="block text-muted-foreground">approx.</span>}
                      {!inTotal(r, currency) && (
                        <span className="block text-muted-foreground">
                          {r.currency ?? "Unknown currency"}, not in total
                        </span>
                      )}
                      {r.checkedOn && <span className="block text-xs text-muted-foreground">{formatDate(r.checkedOn)}</span>}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-border py-2 text-xs text-muted-foreground">Dates under each value show when that price was checked.</p>
      </div>
    </>
  );
}
