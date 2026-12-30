import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shelf";
import { Button } from "@/components/ui/button";
import { getLibraryContext } from "@/lib/library";
import { loadInventory } from "@/lib/stats/inventory";
import { createClient } from "@/lib/supabase/server";
import { InventoryView } from "./inventory-view";

export const metadata: Metadata = { title: "Insurance inventory" };

export default async function InventoryPage() {
  const { current, currency } = await getLibraryContext();
  if (!current) return null; // The layout shows the create-library prompt.

  const rows = currency ? await loadInventory(await createClient(), current.id) : [];

  return (
    <div data-print-doc className="mx-auto flex w-full max-w-5xl flex-col gap-6 print:block">
      <Button asChild variant="link" className="w-fit print:hidden">
        <Link href="/stats" className="flex min-h-11 items-center">
          Back to Stats
        </Link>
      </Button>
      <PageHeader eyebrow={current.name} title="Insurance inventory" lede="What the printed books you own are worth today." />
      {currency ? (
        <InventoryView rows={rows} libraryName={current.name} currency={currency} nowIso={new Date().toISOString()} />
      ) : (
        <p className="panel p-5 text-base text-muted-foreground">Prices are off for this library. Once its owner chooses a price region in Settings, the shelves&rsquo; worth shows up here.</p>
      )}
    </div>
  );
}
