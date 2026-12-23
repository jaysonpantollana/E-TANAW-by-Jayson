// Automated checks for the redesigned price desk comp.
// Usage: node .redesign/desk-test.mjs [--verbose]
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const file = pathToFileURL(resolve(".redesign/market-desk.html")).href;
const failures = [];
const passes = [];
const ok = (name, cond, detail = "") => {
  if (cond) passes.push(name);
  else failures.push(`${name}${detail ? `: ${detail}` : ""}`);
};

const browser = await chromium.launch();
const views = [
  { name: "phone 375 dark", w: 375, h: 812, scheme: "dark", touch: true },
  { name: "tablet 768 light", w: 768, h: 1024, scheme: "light" },
  { name: "laptop 1024 dark", w: 1024, h: 800, scheme: "dark" },
  { name: "desk 1440 dark", w: 1440, h: 900, scheme: "dark" },
  { name: "desk 1440 light", w: 1440, h: 900, scheme: "light" },
];

for (const v of views) {
  const context = await browser.newContext({
    viewport: { width: v.w, height: v.h },
    colorScheme: v.scheme,
    hasTouch: !!v.touch,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(file, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  ok(`${v.name} · no runtime errors`, errors.length === 0, errors.join(" | "));

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  ok(`${v.name} · no horizontal overflow`, overflow <= 0, `${overflow}px`);

  const counts = await page.evaluate(() => ({
    seg: document.querySelectorAll("#seg button").length,
    ohlc: document.querySelectorAll(".ohlc div").length,
    candles: document.querySelectorAll(".candle").length,
    tag: document.querySelectorAll(".last").length,
    svg: document.querySelectorAll("#chart svg").length,
    help: !!document.getElementById("chartHelp"),
    h1: document.querySelectorAll("h1").length,
    xlabels: [...document.querySelectorAll("#chart svg text")].filter(
      (t) => !t.hasAttribute("dominant-baseline"),
    ).length,
  }));
  ok(`${v.name} · four range buttons`, counts.seg === 4);
  ok(`${v.name} · four OHLC groups`, counts.ohlc === 4);
  ok(`${v.name} · exactly one chart`, counts.svg === 1);
  ok(`${v.name} · candlesticks drawn`, counts.candles > 20, `${counts.candles} candles`);
  ok(`${v.name} · one last-price tag`, counts.tag === 1);
  ok(`${v.name} · keyboard help`, counts.help);
  ok(`${v.name} · one page heading`, counts.h1 === 1);

  const geom = await page.evaluate(() => {
    const svg = document.querySelector("#chart svg");
    const vb = svg.viewBox.baseVal;
    const tag = svg.querySelector(".last rect").getBBox();
    const ylabels = [...svg.querySelectorAll(".grid text")].map((t) => t.getBBox());
    const xlabels = [...svg.querySelectorAll("text")]
      .filter((t) => !t.hasAttribute("dominant-baseline"))
      .map((t) => t.getBBox());
    const overlaps = xlabels
      .slice(1)
      .filter((b, i) => b.x < xlabels[i].x + xlabels[i].width + 4).length;
    const underTag = ylabels.filter(
      (l) => !(l.y + l.height < tag.y || l.y > tag.y + tag.height),
    ).length;
    return {
      vw: vb.width,
      tagX: tag.x,
      tagRight: tag.x + tag.width,
      underTag,
      overlaps,
    };
  });
  ok(
    `${v.name} · price tag inside plot`,
    geom.tagX >= 0 && geom.tagRight <= geom.vw - 2,
    JSON.stringify({ x: geom.tagX, right: geom.tagRight, width: geom.vw }),
  );
  ok(`${v.name} · no axis label under the price tag`, geom.underTag === 0, `${geom.underTag}`);
  ok(`${v.name} · date labels do not collide`, geom.overlaps === 0, `${geom.overlaps}`);

  // Range control
  const before = await page.textContent("#reportCount");
  await page.click("#seg button[data-days='7']");
  const after = await page.textContent("#reportCount");
  const pressed = await page.getAttribute("#seg button[data-days='7']", "aria-pressed");
  ok(`${v.name} · 1W filters the chart`, before !== after && /^\d+ reports$/.test(after), `${before} -> ${after}`);
  ok(`${v.name} · 1W is the pressed range`, pressed === "true");
  await page.click("#seg button[data-days='30']");

  // Keyboard chart reading
  const svg = page.locator("#chart svg");
  await svg.focus();
  await page.keyboard.press("ArrowLeft");
  const reading = await svg.getAttribute("aria-valuetext");
  const tipVisible = await page.isVisible(".tip");
  ok(`${v.name} · arrow keys read a report`, !!reading && tipVisible, reading || "no value");
  await page.keyboard.press("Escape");
  ok(`${v.name} · Escape dismisses the tooltip`, !(await page.isVisible(".tip")));

  // Pointer hover
  const box = await svg.boundingBox();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
  const tipText = await page.textContent(".tip");
  ok(`${v.name} · hover shows the report`, /₱/.test(tipText || ""), tipText || "empty");

  // Contrast of the text roles that matter, composited over real backgrounds.
  // Freeze transitions so colors are measured at rest, not mid-tween.
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  const contrast = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const parse = (s) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0, 0, 0, 0)";
      ctx.fillStyle = s;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    };
    const over = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const lum = ({ r, g, b }) => {
      const ch = (c) => {
        c /= 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
    };
    const ratio = (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const root = getComputedStyle(document.documentElement);
    const pageBg = parse(root.getPropertyValue("--bg"));
    const backdrop = (el) => {
      let bg = pageBg;
      const chain = [];
      for (let n = el; n; n = n.parentElement) chain.push(n);
      for (const n of chain.reverse()) {
        const c = parse(getComputedStyle(n).backgroundColor);
        if (c.a > 0) bg = over(c, bg);
      }
      return bg;
    };
    const plot = parse(root.getPropertyValue("--plot"));
    const card = backdrop(document.querySelector(".desk"));
    const measure = (sel, bg) => {
      const el = document.querySelector(sel);
      return +ratio(parse(getComputedStyle(el).color), bg).toFixed(2);
    };
    const tag = document.querySelector(".last text");
    const out = {
      "price ink": measure(".price", card),
      "price peso gold": measure(".price .cur", card),
      "delta down": measure(".delta .move", card),
      "delta since": measure(".delta .since", card),
      meta: measure(".meta", card),
      "plot id": measure(".plot-id span", plot),
      "ohlc letter": measure(".ohlc dt", plot),
      "ohlc value": measure(".ohlc dd", plot),
      "range idle": measure(".seg button:not([aria-pressed='true'])", card),
      "range active": +ratio(
        parse(getComputedStyle(document.querySelector(".seg button[aria-pressed='true']")).color),
        parse(getComputedStyle(document.querySelector(".seg button[aria-pressed='true']")).backgroundColor),
      ).toFixed(2),
      "axis text": +ratio(parse(getComputedStyle(document.querySelector("#chart svg text")).fill), plot).toFixed(2),
      "tag text": +ratio(parse(getComputedStyle(tag).fill), parse(getComputedStyle(tag.parentElement.querySelector("rect")).fill)).toFixed(2),
    };
    return out;
  });
  for (const [name, value] of Object.entries(contrast)) {
    const large = name === "price ink" || name === "price peso gold";
    ok(`${v.name} · contrast ${name} ${value}`, value >= (large ? 3 : 4.5));
  }

  await context.close();
}

await browser.close();
console.log(`PASS ${passes.length}`);
if (failures.length) {
  console.log(`FAIL ${failures.length}`);
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
console.log("All desk checks passed.");
