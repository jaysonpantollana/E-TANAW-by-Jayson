import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const file = pathToFileURL(resolve(".redesign/market-desk.html")).href;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: "dark", deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto(file, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.click("#seg button[data-days='7']");
await page.waitForTimeout(200);
await page.locator(".desk").screenshot({ path: ".redesign/shots/desk-1w.png" });
await page.click("#seg button[data-days='30']");
await page.keyboard.press("Tab"); // skip select? focus order
// focus the chart and move with arrows
const svg = page.locator("#chart svg");
await svg.focus();
await page.keyboard.press("ArrowLeft");
await page.keyboard.press("ArrowLeft");
await page.waitForTimeout(150);
await page.locator(".desk").screenshot({ path: ".redesign/shots/desk-keyboard.png" });
await browser.close();
