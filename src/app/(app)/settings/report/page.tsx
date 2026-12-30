import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shelf";
import { reportingConfigured } from "@/lib/issue-report";
import { requireUser } from "@/lib/library";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Report an issue" };

export default async function ReportIssuePage() {
  await requireUser();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Link href="/settings" className="-ml-2 flex h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Settings
      </Link>
      <PageHeader eyebrow="Profile" title="Report an issue" lede="Tell us what broke or what you would like to see." />
      {reportingConfigured() ? (
        <ReportForm />
      ) : (
        <p role="status" className="panel p-5 text-base text-muted-foreground">
          Reporting is not set up yet, so reports cannot be sent from here.
        </p>
      )}
    </div>
  );
}
