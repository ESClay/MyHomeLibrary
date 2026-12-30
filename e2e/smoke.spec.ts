import { expect, test } from "@playwright/test";

test("sign-in page loads", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  // The Apple button exists only when NEXT_PUBLIC_APPLE_SIGNIN_ENABLED is exactly "true" (see .env.example).
  const apple = page.getByRole("button", { name: "Continue with Apple" });
  if (process.env.NEXT_PUBLIC_APPLE_SIGNIN_ENABLED === "true") await expect(apple).toBeVisible();
  else await expect(apple).toHaveCount(0);
});

test("sign-in page does not scroll horizontally", async ({ page }) => {
  await page.goto("/sign-in");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
