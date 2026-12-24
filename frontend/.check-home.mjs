import { chromium } from "@playwright/test";

const url = process.argv[2] || "http://127.0.0.1:8000/";
const out = process.argv[3] || "C:\\Users\\hp\\AppData\\Local\\Temp\\opencode";

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

// Capture the very first paint window (transient loaders / skeletons).
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}\\home-early.png` });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}\\home-loaded.png` });
await page.screenshot({ path: `${out}\\home-full.png`, fullPage: true });

const suspects = await page.evaluate(() => {
  const sel =
    '[class*="sk"],[class*="skel"],[class*="Skel"],[class*="ldr"],[class*="load"],[class*="Load"],[class*="shim"],[id*="load"],[id*="Load"],[role="status"],[aria-busy="true"]';
  return [...document.querySelectorAll(sel)].map((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      tag: el.tagName,
      id: el.id,
      cls: el.className?.toString?.().slice(0, 80),
      hidden: el.hidden || cs.display === "none" || cs.visibility === "hidden",
      rect: [Math.round(r.width), Math.round(r.height)],
      text: (el.textContent || "").trim().slice(0, 60),
    };
  });
});

console.log(JSON.stringify({ url, suspects }, null, 2));
await browser.close();
