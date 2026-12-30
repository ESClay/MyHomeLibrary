import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/shelf";
import { Button } from "@/components/ui/button";
import { HELP } from "@/lib/guides";

export const metadata: Metadata = { title: "Help" };

export default function HelpPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <Link href="/settings" className="-ml-2 flex h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Settings
      </Link>
      <PageHeader title="Help" lede="How to do everything, one step at a time." />
      <Button asChild className="w-full sm:w-fit">
        <Link href="/help?guide=tour" scroll={false}>
          Replay the walkthrough
        </Link>
      </Button>

      {HELP.map(({ group, topics }) => (
        <section key={group} aria-label={group} className="flex flex-col gap-3">
          <h2 className="text-2xl leading-tight font-medium">{group}</h2>
          <div className="panel divide-y divide-border px-4">
            {topics.map((t) => (
              <details key={t.id} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 font-medium [&::-webkit-details-marker]:hidden">
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-[var(--dur-fast)] group-open:rotate-90" />
                  {t.title}
                </summary>
                <div className="flex flex-col gap-3 pb-4 pl-8">
                  <ol className="flex list-decimal flex-col gap-2 pl-4 text-[0.9375rem] leading-relaxed marker:text-muted-foreground">
                    {t.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                  {t.guide && (
                    <Button asChild variant="outline" className="w-fit">
                      <Link href={`/help?guide=${t.guide}`} scroll={false}>
                        Show me
                      </Link>
                    </Button>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
