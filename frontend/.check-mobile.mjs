import { chromium } from "@playwright/test";

const url = process.argv[2] || "http://127.0.0.1:8000/";
const out = "C:\\Users\\hp\\AppData\\Local\\Temp\\opencode";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });

// Mobile pass on Home (the "intro" hero + home page).
const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
await m.goto(url, { waitUntil: "domcontentloaded" });
await m.waitForTimeout(300);
await m.screenshot({ path: `${out}\\home-mobile-early.png` });
await m.waitForTimeout(2500);
await m.screenshot({ path: `${out}\\home-mobile.png`, fullPage: true });

// Boot state: is the top loading bar / any placeholder visible on Home?
const boot = await m.evaluate(() => {
  const tb = document.getElementById("topbar");
  const cs = tb ? getComputedStyle(tb) : null;
  return {
    topbarOn: tb?.classList.contains("on") ?? null,
    topbarDisplay: cs?.display ?? null,
    fieldLoadingHidden: document.getElementById("fieldLoading")?.hidden ?? null,
    bodyPage: document.body.dataset.page,
  };
});
console.log(JSON.stringify(boot, null, 2));

// Dark theme pass on Home.
const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await d.goto(url, { waitUntil: "domcontentloaded" });
await d.waitForTimeout(2500);
await d.screenshot({ path: `${out}\\home-dark.png` });

await browser.close();
