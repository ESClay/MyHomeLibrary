import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { GUIDE_IDS, TOUR_STEPS } from "../src/lib/guides";

/*
 * The walkthrough, the offer notice and /help. Needs the local stack: it flips the ordinary seeded account's tour state
 * with the service role and puts it back to "done" afterwards.
 */
const email = process.env.E2E_NOACCESS_EMAIL;
const password = process.env.E2E_NOACCESS_PASSWORD;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.skip(!email || !password || !serviceKey || !/\/\/(127\.0\.0\.1|localhost)[:/]/.test(url), "Needs the seeded local stack (.env.e2e.local).");
test.describe.configure({ mode: "serial" });

async function setState(tour_state: "pending" | "offered" | "done", guides_seen: string[]) {
  const db = createClient(url, serviceKey!, { auth: { persistSession: false } });
  const { error } = await db.from("profiles").update({ tour_state, guides_seen }).eq("email", email!);
  if (error) throw new Error(error.message);
}

async function savedState() {
  const db = createClient(url, serviceKey!, { auth: { persistSession: false } });
  const { data } = await db.from("profiles").select("tour_state, guides_seen").eq("email", email!).single();
  return data;
}

test.afterAll(async () => {
  if (serviceKey) await setState("done", GUIDE_IDS);
});

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"));
}

const card = (page: Page) => page.getByTestId("tour-card");

/** Each step: the real control is highlighted, the card is on screen and does not cover it. */
async function expectStep(page: Page, i: number) {
  const step = TOUR_STEPS[i];
  await expect(card(page).getByRole("heading", { name: step.title })).toBeVisible();
  await expect(page).toHaveURL((u) => u.pathname === step.path);
  await expect(page.getByTestId("tour-spotlight")).toHaveAttribute("data-target", step.target);
  await expect(card(page)).toBeFocused();
  await expect
    .poll(async () => {
      const a = (await card(page).boundingBox())!;
      const b = (await page.getByTestId("tour-spotlight").boundingBox())!;
      const { width, height } = page.viewportSize()!;
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      const inside = a.x >= 0 && a.y >= 0 && a.x + a.width <= width + 1 && a.y + a.height <= height + 1;
      return { overlap, inside };
    })
    .toEqual({ overlap: false, inside: true });

  // The sidebar or top bar stays put while the tour scrolls, and on a phone nothing hides under the bars.
  const bar = page.locator("aside, header.sticky").filter({ visible: true });
  expect((await bar.boundingBox())!.y).toBe(0);
  if (page.viewportSize()!.width < 768) {
    await expect
      .poll(async () => {
        const top = (await bar.boundingBox())!;
        const tabs = (await page.locator("nav.fixed").boundingBox())!;
        const a = (await card(page).boundingBox())!;
        const b = (await page.getByTestId("tour-spotlight").boundingBox())!;
        // The spotlight is drawn 6px around its target.
        return { underTopBar: b.y + 6 < top.height, cardOnTabs: a.y + a.height > tabs.y };
      })
      .toEqual({ underTopBar: false, cardOnTabs: false });
  }
  if (step.target === "profile-members") expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
}

test("a new account is walked through the whole app once", async ({ page }) => {
  test.setTimeout(90_000);
  await setState("pending", []);
  await signIn(page);
  await page.goto("/library");

  for (let i = 0; i < TOUR_STEPS.length; i++) {
    await expectStep(page, i);
    const next = card(page).getByRole("button", { name: i === TOUR_STEPS.length - 1 ? "Done" : "Next" });
    expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await next.click();
  }
  await expect(card(page)).toBeHidden();
  await expect(page).toHaveURL(/\/library$/);
  await expect.poll(savedState).toEqual({ tour_state: "done", guides_seen: GUIDE_IDS });

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId("tour-offer")).toHaveCount(0);
});

test("Skip and Escape close it for good", async ({ page }) => {
  await setState("pending", []);
  await signIn(page);
  await page.goto("/library");
  await card(page).getByRole("button", { name: "Next" }).click();
  await expectStep(page, 1);
  await card(page).getByRole("button", { name: "Back" }).click();
  await expectStep(page, 0);
  await card(page).getByRole("button", { name: "Skip" }).click();
  await expect(card(page)).toBeHidden();
  await expect.poll(savedState).toEqual({ tour_state: "done", guides_seen: GUIDE_IDS });

  await setState("pending", []);
  await page.reload();
  await expectStep(page, 0);
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  await expect.poll(async () => (await savedState())?.tour_state).toBe("done");
});

test("an existing account gets the offer, not the walkthrough", async ({ page }) => {
  await setState("offered", GUIDE_IDS);
  await signIn(page);
  await page.goto("/library");
  const offer = page.getByTestId("tour-offer");
  await expect(offer).toBeVisible();
  await expect(card(page)).toBeHidden();
  await offer.getByRole("button", { name: "Dismiss this notice" }).click();
  await expect(offer).toHaveCount(0);
  await expect.poll(async () => (await savedState())?.tour_state).toBe("done");
});

test("new feature guides play once, in one run, ahead of the offer", async ({ page }) => {
  await setState("offered", []);
  await signIn(page);
  await page.goto("/library");
  await expect(card(page).getByRole("heading", { name: "New: insurance inventory" })).toBeVisible();
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(page).toHaveURL(/\/stats\/inventory$/);
  // This account has no printed copies, so there are no print buttons to point at: the card settles in the middle.
  await expect(card(page).getByRole("heading", { name: "Keep a copy" })).toBeVisible();
  await expect(card(page)).toHaveAttribute("data-settled", "true");
  await expect(page.getByTestId("tour-spotlight")).not.toHaveAttribute("data-target");
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page).getByRole("heading", { name: "New: report an issue" })).toBeVisible();
  await expect(page.getByTestId("tour-spotlight")).toHaveAttribute("data-target", "profile-report");
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(page).toHaveURL(/\/settings\/report$/);
  // Reporting may not be set up here: then there is no form to point at and the card settles in the middle.
  await expect(card(page).getByRole("heading", { name: "What to send" })).toBeVisible();
  await expect(card(page)).toHaveAttribute("data-settled", "true");
  await card(page).getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect.poll(savedState).toEqual({ tour_state: "offered", guides_seen: GUIDE_IDS });
  await expect(page.getByTestId("tour-offer")).toBeVisible();
});

test("help lists the how-tos and replays the walkthrough", async ({ page }) => {
  await setState("done", GUIDE_IDS);
  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("link", { name: /^Help/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Help" })).toBeVisible();
  await page.getByText("Insurance inventory", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Show me" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);

  await page.getByRole("link", { name: "Replay the walkthrough" }).click();
  await expectStep(page, 0);
  await expect(page).toHaveURL((u) => u.search === "");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/help$/);

  await page.getByText("Insurance inventory", { exact: true }).click();
  await page.getByRole("link", { name: "Show me" }).click();
  await expect(card(page).getByRole("heading", { name: "New: insurance inventory" })).toBeVisible();
});
