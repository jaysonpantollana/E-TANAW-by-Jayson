import { expect, test } from "@playwright/test";

const report = {
  commodity: "Pineapple",
  currency: "PHP",
  unit: "kg",
  lastUpdated: "2025-12-22",
  prices: [
    { region: "NCR", variety: "Hawaiian", price: 70.5, previous: { price: 69, date: "2025-12-21" } },
    { region: "Region XII", variety: "Formosa", price: 55 },
  ],
};
const stories = Array.from({ length: 6 }, (_, n) => ({
  title: "Pineapple crop <report> " + n,
  source: "Agriculture & trade",
  pubDate: "2025-12-22T17:00:00Z",
  link: "https://example.org/news/" + n,
}));

test.beforeEach(async ({ page }) => {
  await page.route("**/api/fields", (route) => route.fulfill({ json: [] }));
});

test("retail and news work without a field, with safe links and independent loading", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/pineapple-price", async (route) => {
    await pending;
    await route.fulfill({ json: report, headers: { "X-Data-Stale": "true" } });
  });
  await page.route("**/api/pineapple-news", (route) => route.fulfill({ json: stories }));
  await page.goto("/#market");
  await expect(page.locator("#marketModel")).toBeHidden();
  await expect(page.locator("#marketPrompt")).toBeVisible();
  await expect(page.locator("#retailPrice .placeholders")).toBeVisible();
  const links = page.locator("#marketNews a");
  await expect(links).toHaveCount(6);
  await expect(links.first()).toHaveAttribute("target", "_blank");
  await expect(links.first()).toHaveAttribute("rel", "noopener noreferrer");
  await expect(links.first()).toContainText(stories[0].title);
  await expect(links.first()).toContainText(stories[0].source);
  await expect(links.first()).toContainText("23");
  release();
  const price = page.locator("#retailPrice");
  for (const text of ["NCR, Hawaiian", "₱70.50/kg", "Up ₱1.50", "Formosa", "Last updated", "saved data"])
    await expect(price).toContainText(text);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("unavailable prices and empty headlines show inline fallbacks", async ({ page }) => {
  await page.route("**/api/pineapple-price", (route) => route.fulfill({ status: 503 }));
  await page.route("**/api/pineapple-news", (route) => route.fulfill({ json: [] }));
  await page.goto("/#market");
  await expect(page.locator("#retailPrice")).toContainText("temporarily unavailable");
  await expect(page.locator("#marketNews")).toContainText("temporarily unavailable");
  await expect(page.locator(".placeholders")).toHaveCount(0);
});
