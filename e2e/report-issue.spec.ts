import { expect, test } from "@playwright/test";

/*
 * Profile links to "Report an issue" and the page renders. It never submits, so no GitHub issue can be filed.
 * Supply E2E_EMAIL and E2E_PASSWORD; without them the spec skips.
 */
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run the report page check.");

test("Profile links to Report an issue", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/library");

  await page.goto("/settings");
  await page.getByRole("link", { name: /Report an issue/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Report an issue" })).toBeVisible();
  // e2e has no GitHub token; a developer who set one gets the form instead.
  await expect(page.getByText("Reporting is not set up yet").or(page.getByRole("button", { name: "Send report" }))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});
