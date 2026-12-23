// Screenshot the real market desk (served by Vite) at five widths/themes, plus a hover state.
// Run from the repo root: node .redesign/chart-shots.mjs
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";

const BASE = process.env.PINETWIN_URL || "http://127.0.0.1:5173";
const out = ".redesign/shots";
mkdirSync(out, { recursive: true });

// --- Local fixtures, modeled on frontend/tests/market.spec.ts -------------

const report = {
  commodity: "Pineapple",
  currency: "PHP",
  unit: "kg",
  lastUpdated: "2025-12-22",
  prices: [
    {
      region: "NCR",
      variety: "Hawaiian",
      price: 126.5,
      previous: { price: 129.5, date: "2025-12-21" },
    },
    { region: "Region XII", variety: "Formosa", price: 118 },
    {
      region: "Region XI",
      variety: "Smooth Cayenne",
      price: 132.25,
      previous: { price: 131, date: "2025-12-21" },
    },
    { region: "CAR", variety: "Queen", price: 141 },
  ],
};

const stories = [
  {
    title: "Pineapple arrivals steady as holiday demand climbs",
    source: "Agriculture & trade",
    pubDate: "2025-12-22T17:00:00Z",
    link: "https://example.org/news/0",
    topic: "Exports",
  },
  {
    title: "Cold snap trims Hawaiian variety volumes in the north",
    source: "Market bulletin",
    pubDate: "2025-12-21T09:30:00Z",
    link: "https://example.org/news/1",
    topic: "Weather",
  },
  {
    title: "Farm-gate prices soften as new plantings come online",
    source: "PSA OpenSTAT",
    pubDate: "2025-12-20T12:15:00Z",
    link: "https://example.org/news/2",
    topic: "Prices",
  },
];

// One NCR/Hawaiian series, 29 daily points spanning about a month,
// plausible prices within 120-165 and a downward end.
const days = 29;
const points = Array.from({ length: days }, (_, i) => {
  const date = new Date(Date.UTC(2025, 10, 24));
  date.setUTCDate(date.getUTCDate() + i);
  const drift = 163 - i * 1.1;
  const wobble = 4 * Math.sin(i / 3.1) + 1.5 * Math.cos(i / 1.7);
  const lateDrop = i > 20 ? (i - 20) * 0.6 : 0;
  const price = Math.min(165, Math.max(120, drift + wobble - lateDrop));
  return {
    date: date.toISOString().slice(0, 10),
    price: Math.round(price * 10) / 10,
  };
});

// Three markets under one region, the case where lines used to cross.
const markets = [
  { variety: "Formosa", base: 132, end: 118, phase: 0.4 },
  { variety: "Hawaiian", base: 150, end: 127, phase: 1.7 },
  { variety: "Native", base: 141, end: 136, phase: 3.1 },
];
const history = {
  commodity: "Pineapple",
  currency: "PHP",
  unit: "kg",
  source: "Department of Agriculture daily price index",
  series: markets.map(({ variety, base, end, phase }, m) => ({
    region: "Philippines",
    variety,
    points: points.map((p, i) => ({
      date: p.date,
      price:
        Math.round(
          (base + ((end - base) * i) / (days - 1) + 2.4 * Math.sin(i / 2.6 + phase - m * 0.3)) * 10,
        ) / 10,
    })),
  })),
};

const providers = [
  {
    id: "da",
    label: "DA Bantay Presyo",
    role: "Retail prices",
    configured: true,
    free: true,
    access: "PDF",
    cadence: "Daily",
  },
  {
    id: "psa",
    label: "PSA OpenSTAT",
    role: "Farm-gate prices",
    configured: true,
    free: true,
    access: "PX-Web",
    cadence: "Monthly observations, released quarterly",
  },
  {
    id: "tridge",
    label: "Tridge",
    role: "Global benchmarks",
    configured: true,
    free: false,
    access: "REST API",
    cadence: "Weekly",
  },
  {
    id: "expana",
    label: "Expana",
    role: "Global benchmarks",
    configured: false,
    free: false,
    access: "REST API",
    cadence: "Monthly",
  },
];

const responses = {
  "/api/fields": [],
  "/api/pineapple-price": report,
  "/api/pineapple-news": stories,
  "/api/pineapple-history": history,
  "/api/market/sources": { providers },
};

async function mockApi(page) {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return path in responses
      ? route.fulfill({
          json: responses[path],
          headers: { "X-Refresh-After": "3600" },
        })
      : route.abort();
  });
}

// --- Views ----------------------------------------------------------------

const views = [
  { name: "chart-1440-light", w: 1440, h: 1000, scheme: "light" },
  { name: "chart-1440-dark", w: 1440, h: 1000, scheme: "dark", hover: true },
  { name: "chart-1024-dark", w: 1024, h: 900, scheme: "dark" },
  { name: "chart-768-light", w: 768, h: 1000, scheme: "light" },
  { name: "chart-375-dark", w: 375, h: 812, scheme: "dark" },
];

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
let failed = false;

for (const view of views) {
  const context = await browser.newContext({
    viewport: { width: view.w, height: view.h },
    colorScheme: view.scheme,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  try {
    await mockApi(page);
    await page.goto(`${BASE}/#market`, { waitUntil: "domcontentloaded", timeout: 30000 });
    try {
      await page.locator("#deskChart > svg").waitFor({ state: "visible", timeout: 15000 });
    } catch {
      throw new Error(
        `Missing selector "#deskChart > svg" for ${view.name} at ${BASE}/#market after 15s`,
      );
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.locator("#market .desk").screenshot({ path: `${out}/${view.name}.png` });
    console.log(`saved ${view.name}.png`);

    if (view.hover) {
      const box = await page.locator("#deskChart > svg").boundingBox();
      if (!box) throw new Error(`Could not measure "#deskChart > svg" for the hover shot`);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(200);
      await page.locator("#market .desk").screenshot({ path: `${out}/chart-hover-dark.png` });
      console.log("saved chart-hover-dark.png");
    }
  } catch (error) {
    failed = true;
    console.error(`FAILED ${view.name}: ${error.message}`);
  } finally {
    await context.close();
  }
}

await browser.close();
if (failed) {
  console.error("chart-shots finished with failures");
  process.exitCode = 1;
} else {
  console.log("chart-shots done");
}
