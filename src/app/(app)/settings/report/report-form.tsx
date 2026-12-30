"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { DETAILS_MAX, ISSUE_REPO, REPORT_AREAS, REPORT_TYPES, TITLE_MAX } from "@/lib/issue-report";
import { reportIssue, type ReportState } from "./actions";

export function ReportForm() {
  const [state, action, pending] = useActionState<ReportState, FormData>(reportIssue, {});

  if (state.url)
    return (
      <div role="status" className="panel flex flex-col items-start gap-3 p-5">
        <h2 className="text-xl leading-snug font-medium">Report sent</h2>
        <p className="text-base text-muted-foreground">Thank you. You can follow what happens to it on GitHub.</p>
        <Button asChild>
          <a href={state.url} target="_blank" rel="noreferrer">
            See your issue
          </a>
        </Button>
      </div>
    );

  return (
    <form
      action={action}
      // Submitting through `action` alone makes React reset the fields, losing the text when an error comes back.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="panel flex flex-col gap-4 p-5"
    >
      <div data-tour="report-form" className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="report-type">Type</Label>
          <NativeSelect id="report-type" name="type" defaultValue="bug">
            {REPORT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="report-area">Where</Label>
          <NativeSelect id="report-area" name="area" defaultValue="" required>
            <option value="" disabled>
              Choose a part of the app
            </option>
            {REPORT_AREAS.map((area) => (
              <option key={area}>{area}</option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="report-title">Title</Label>
        <Input id="report-title" name="title" required maxLength={TITLE_MAX} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="report-details">Details</Label>
        <Textarea id="report-details" name="details" required maxLength={DETAILS_MAX} rows={7} />
      </div>
      <p id="report-public" className="text-sm text-foreground">
        Reports are public on{" "}
        <a
          href={`https://github.com/${ISSUE_REPO}/issues`}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground underline decoration-gilt decoration-2 underline-offset-4 hover:decoration-foreground"
        >
          GitHub
        </a>
        . Your name and email are not included. Leave out private details.
      </p>
      {state.error && (
        <p role="alert" className="rounded-lg border border-destructive/40 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} aria-describedby="report-public" className="sm:w-fit">
        {pending ? "Sending…" : "Send report"}
      </Button>
    </form>
  );
}
