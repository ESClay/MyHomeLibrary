"use server";

import { headers } from "next/headers";
import { userAgent } from "next/server";
import { z } from "zod";
import { DETAILS_MAX, ISSUE_REPO, REPORT_AREAS, REPORT_TYPES, TITLE_MAX, deviceLine, issueBody, issueTitle, reportingConfigured } from "@/lib/issue-report";
import { requireUser } from "@/lib/library";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "../../actions";

export type ReportState = ActionState & { url?: string };

const DAILY_CAP = 5;
const FAILED: ReportState = { error: "Your report could not be sent. Try again later." };
const UNSURE: ReportState = {
  error: "GitHub did not answer, so your report may or may not have gone through. Check the public issue list before you send it again.",
};

const schema = z.object({
  type: z.enum(REPORT_TYPES.map((t) => t.value), { error: "Choose what kind of report this is." }),
  area: z.enum(REPORT_AREAS, { error: "Choose where in the app it is." }),
  title: z
    .string({ error: "Give your report a title." })
    .transform(issueTitle)
    .pipe(z.string().min(1, "Give your report a title.").max(TITLE_MAX, `Keep the title to ${TITLE_MAX} characters.`)),
  details: z
    .string({ error: "Describe what happened." })
    // Browsers send line breaks as \r\n; the textarea's limit counts one.
    .transform((s) => s.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().min(1, "Describe what happened.").max(DETAILS_MAX, `Keep the details to ${DETAILS_MAX} characters.`)),
});

export async function reportIssue(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireUser();
  if (!reportingConfigured()) return { error: "Reporting is not set up yet." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { type, area, title, details } = parsed.data;

  // Insert first, then count: two requests at once can never both slip under the cap.
  const reports = () => createAdminClient().from("issue_reports");
  const { data: row, error: insertError } = await reports().insert({ user_id: user.id }).select("id").single();
  if (insertError || !row) {
    console.error("issue report: insert failed", insertError?.code);
    return FAILED;
  }
  const forget = async () => {
    const { error } = await reports().delete().eq("id", row.id);
    if (error) console.error("issue report: delete failed", error.code);
  };

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await createAdminClient()
    .from("issue_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since);
  if (countError || count === null) {
    console.error("issue report: count failed", countError?.code);
    await forget();
    return FAILED;
  }
  if (count > DAILY_CAP) {
    await forget();
    return { error: `You can send ${DAILY_CAP} reports a day. Try again tomorrow.` };
  }

  const { browser, os } = userAgent({ headers: await headers() });
  let number: number;
  try {
    const res = await fetch(`https://api.github.com/repos/${ISSUE_REPO}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_ISSUES_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "issue-reporter",
      },
      body: JSON.stringify({ title, body: issueBody(details, area, deviceLine(browser.name, os.name)), labels: [type] }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("issue report: GitHub answered", res.status);
      await forget();
      return FAILED;
    }
    number = z.object({ number: z.number().int() }).parse(await res.json()).number;
  } catch {
    // The issue may exist, so the row stays and still counts.
    console.error("issue report: no usable answer from GitHub");
    return UNSURE;
  }

  const { error: storeError } = await reports().update({ issue_number: number }).eq("id", row.id);
  if (storeError) console.error("issue report: could not store the issue number", storeError.code);
  return { url: `https://github.com/${ISSUE_REPO}/issues/${number}` };
}
