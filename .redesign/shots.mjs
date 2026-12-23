// Screenshot the six redesigned pages for visual review.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.PINETWIN_URL || "http://127.0.0.1:8000";
const pages = ["dashboard", "twin", "phenology", "health", "market", "fields"];
const sizes = [
  { name: "desk", width: 1440, height: 900, theme: "light" },
  { name: "dark", width: 1440, height: 900, theme: "dark" },
  { name: "phone", width: 390, height: 844, theme: "light" },
];
mkdirSync(".redesign/shots", { recursive: true });

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const size of sizes) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    colorScheme: size.theme,
  });
  await context.addInitScript((theme) => {
    localStorage.setItem("pt_theme", theme);
  }, size.theme);
  const page = await context.newPage();
  for (const p of pages) {
    await page.goto(`${base}/#${p}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `.redesign/shots/${p}-${size.name}.png`, fullPage: false });
    console.log(p, size.name);
  }
  await context.close();
}
await browser.close();
