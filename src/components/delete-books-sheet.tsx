"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkDeleteBooks } from "@/app/(app)/library/bulk-actions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";

/** The confirm step before deleting the selected books for good. */
export function DeleteBooksSheet({
  libraryId,
  bookIds,
  onClose,
  onDone,
}: {
  libraryId: string;
  bookIds: string[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = bookIds.length;
  const noun = n === 1 ? "book" : "books";

  function confirm() {
    setError(null);
    start(async () => {
      const res = await bulkDeleteBooks({ libraryId, bookIds }).catch(() => ({ ok: false as const, error: "Could not delete those books." }));
      if (!res.ok) return setError(res.error);
      router.refresh();
      onDone(`Deleted ${res.deleted} ${res.deleted === 1 ? "book" : "books"}.`);
      onClose();
    });
  }

  return (
    <Sheet open onOpenChange={(o) => !o && !pending && onClose()}>
      <SheetContent title={`Delete ${n} ${noun}?`} description="This cannot be undone.">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
          <p className="text-sm">
            {n === 1 ? "This book goes" : `These ${n} books go`} from the library for everyone who shares it, with its copies, loans, reading records and notes.
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="destructive" size="lg" className="w-full" disabled={pending} onClick={confirm}>
            {pending ? "Deleting…" : `Delete ${n} ${noun}`}
          </Button>
          <Button type="button" variant="ghost" size="lg" className="w-full" disabled={pending} onClick={onClose}>
            Keep them
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
