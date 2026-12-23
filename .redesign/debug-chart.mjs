// Debug probe: why is #deskChart svg missing on the Vite dev server?
import { chromium } from "../frontend/node_modules/playwright/index.mjs";

const BASE = process.env.PINETWIN_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on("console", (m) => console.log("console", m.type(), m.text()));
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("requestfailed", (r) => console.log("requestfailed", r.url(), r.failure()?.errorText));

await page.route("**/api/**", (route) => {
  const path = new URL(route.request().url()).pathname;
  const responses = {
    "/api/fields": [],
    "/api/pineapple-price": {
      commodity: "Pineapple", currency: "PHP", unit: "kg", lastUpdated: "2025-12-22",
      prices: [{ region: "NCR", variety: "Hawaiian", price: 126.5,
        previous: { price: 129.5, date: "2025-12-21" } }],
    },
    "/api/pineapple-news": [],
    "/api/market/sources": { providers: [] },
    "/api/pineapple-history": {
      commodity: "Pineapple", currency: "PHP", unit: "kg",
      series: [{ region: "NCR", variety: "Hawaiian", points: [
        { date: "2025-12-01", price: 120 }, { date: "2025-12-02", price: 122 },
        { date: "2025-12-03", price: 121 }, { date: "2025-12-04", price: 125 },
        { date: "2025-12-05", price: 123 }, { date: "2025-12-06", price: 126 },
      ] }],
    },
  };
  return path in responses
    ? route.fulfill({ json: responses[path], headers: { "X-Refresh-After": "3600" } })
    : route.abort();
});

await page.goto(`${BASE}/#market`, { waitUntil: "networkidle", timeout: 30000 });
await page.waitForTimeout(3000);
console.log("hash:", await page.evaluate(() => location.hash));
console.log("market hidden:", await page.locator("#market").getAttribute("hidden"));
console.log("market display:", await page.locator("#market").evaluate((el) => getComputedStyle(el).display));
console.log("deskChart html:", (await page.locator("#deskChart").innerHTML()).slice(0, 600));
console.log("deskChart has svg:", (await page.locator("#deskChart svg").count()));
await page.locator("#market").screenshot({ path: ".redesign/shots/debug-market.png" });
await browser.close();
