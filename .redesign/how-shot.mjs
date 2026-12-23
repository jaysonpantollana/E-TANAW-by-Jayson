// Screenshot the home "How it works" accordion for review.
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";

const base = process.env.PINETWIN_URL || "http://127.0.0.1:5173";
mkdirSync(".redesign/shots", { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const view of [
  { name: "how-phone", width: 390, height: 844, theme: "dark" },
  { name: "how-phone-light", width: 390, height: 844, theme: "light" },
  { name: "how-desk", width: 1440, height: 1000, theme: "dark" },
  { name: "how-desk-light", width: 1440, height: 1000, theme: "light" },
]) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 2,
  });
  await context.addInitScript((theme) => localStorage.setItem("pt_theme", theme), view.theme);
  const page = await context.newPage();
  await page.goto(`${base}/#home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#how ol li");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  await page.locator("#how").screenshot({ path: `.redesign/shots/${view.name}.png` });
  const metrics = await page.evaluate(() =>
    [...document.querySelectorAll("#how ol li")].map((li) => {
      const badge = getComputedStyle(li, "::before");
      const summary = li.querySelector("summary");
      const h3 = summary.querySelector("h3");
      const chevron = getComputedStyle(summary, "::after");
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
      };
      return {
        li: box(li),
        summary: box(summary),
        h3: box(h3),
        badge: { top: badge.top, left: badge.left, w: badge.width, h: badge.height, font: badge.fontSize },
        chevron: { w: chevron.width, h: chevron.height, transform: chevron.transform },
      };
    }),
  );
  console.log(view.name, JSON.stringify(metrics, null, 1));
  await context.close();
}
await browser.close();
