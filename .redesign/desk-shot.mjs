// Screenshot the redesigned price desk comp in both themes and at phone width.
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const file = pathToFileURL(resolve(".redesign/market-desk.html")).href;
const out = ".redesign/shots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const shots = [
  { name: "desk-dark", width: 1440, height: 1000, scheme: "dark" },
  { name: "desk-light", width: 1440, height: 1000, scheme: "light" },
  { name: "desk-phone", width: 390, height: 844, scheme: "dark" },
];
for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    colorScheme: shot.scheme,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(file, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.locator(".desk").screenshot({ path: `${out}/${shot.name}.png` });
  if (shot.name === "desk-dark") {
    const box = await page.locator("#chart svg").boundingBox();
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.5);
    await page.waitForTimeout(200);
    await page.locator(".desk").screenshot({ path: `${out}/desk-hover.png` });
  }
  console.log(shot.name);
  await context.close();
}
await browser.close();
