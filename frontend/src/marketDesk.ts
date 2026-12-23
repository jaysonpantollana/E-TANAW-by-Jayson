import { $, $$, escapeHtml } from "./dom";
import "./marketDesk.css";

type Point = { date: string; price: number };
type Series = { region: string; variety: string | null; points: Point[] };
type History = {
  commodity: string;
  currency: string;
  unit: string;
  source: string;
  series: Series[];
};
type Provider = {
  id: string;
  label: string;
  access: string;
  role: string;
  configured: boolean;
};

const RANGES = [
  ["1W", 7],
  ["1M", 30],
  ["3M", 90],
  ["All", 0],
] as const;
const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
});
const dayMonth = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  timeZone: "Asia/Manila",
});
const fullDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});
const asDate = (iso: string) => new Date(iso + "T00:00:00Z");
const isDate = (iso: string) => !Number.isNaN(asDate(iso).getTime());
const shift = (iso: string, days: number) => {
  const d = asDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

let history: History | null = null;
let range = 30;
let pending = false;
let nextCheck = 0;
let lastWidth = 0;
let cursorIndex: number | null = null;
let desk: {
  dates: string[];
  series: Series[];
  x: (date: string) => number;
  y: (price: number) => number;
  width: number;
  svg: SVGSVGElement;
  tip: HTMLElement;
  readout: HTMLElement;
} | null = null;
const PATTERNS = ["", "6 4", "2 3", "10 4 2 4"];
const lineStyle = (i: number) =>
  `stroke:var(--s${(i % 4) + 1})${PATTERNS[Math.floor(i / 4) % PATTERNS.length] ? `;stroke-dasharray:${PATTERNS[Math.floor(i / 4) % PATTERNS.length]}` : ""}`;

const seriesName = (s: Series) =>
  s.variety ? `${s.region} · ${s.variety}` : s.region;

function visible(): Series[] {
  if (!history) return [];
  const dates = history.series
    .flatMap((s) => s.points.map((p) => p.date))
    .filter(isDate)
    .sort();
  if (!dates.length) return [];
  const cutoff = range ? shift(dates[dates.length - 1], -(range - 1)) : "";
  return history.series
    .map((s) => ({
      ...s,
      points: s.points.filter((p) => isDate(p.date) && p.date >= cutoff),
    }))
    .filter((s) => s.points.length);
}

function renderRanges() {
  $("deskRange").innerHTML = RANGES.map(
    ([label, days]) =>
      `<button type="button" data-days="${days}">${label}</button>`,
  ).join("");
  $$<HTMLButtonElement>("#deskRange button").forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      String(Number(button.dataset.days) === range),
    );
    button.onclick = () => {
      range = Number(button.dataset.days);
      $$<HTMLButtonElement>("#deskRange button").forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      renderChart();
    };
  });
}

function setCursor(index: number | null) {
  if (!desk) return;
  const cursor = desk.svg.querySelector<SVGGElement>(".desk-cursor");
  const tip = desk.tip;
  if (!cursor || index === null || !desk.dates[index]) {
    cursor?.setAttribute("hidden", "");
    tip.hidden = true;
    desk.readout.textContent = "";
    return;
  }
  const date = desk.dates[index];
  const x = desk.x(date);
  cursor.removeAttribute("hidden");
  const line = cursor.querySelector("line")!;
  line.setAttribute("x1", String(x));
  line.setAttribute("x2", String(x));
  const rows = desk.series
    .map((s, i) => ({ s, i, point: s.points.find((p) => p.date === date) }))
    .filter((row) => row.point);
  cursor.querySelector(".desk-dots")!.innerHTML = rows
    .map(
      ({ s, i, point }) =>
        `<circle cx="${x}" cy="${desk!.y(point!.price)}" r="4" style="fill:var(--s${(i % 4) + 1})"/>`,
    )
    .join("");
  tip.innerHTML =
    `<b>${escapeHtml(fullDate.format(asDate(date)))}</b>` +
    rows
      .map(
        ({ s, i, point }) =>
          `<span><svg width="18" height="8" aria-hidden="true"><line class="desk-swatch" x1="0" y1="4" x2="18" y2="4" style="${lineStyle(i)}"/></svg><span class="name">${escapeHtml(seriesName(s))}</span><b>${peso.format(point!.price)}</b></span>`,
      )
      .join("");
  tip.hidden = false;
  desk.readout.textContent = `${fullDate.format(asDate(date))}: ${rows
    .map(({ s, point }) => `${seriesName(s)} ${peso.format(point!.price)}`)
    .join(", ")}`;
  const box = tip.parentElement!.clientWidth;
  const half = tip.offsetWidth / 2 + 6;
  const at =
    box <= half * 2
      ? box / 2
      : Math.min(Math.max((x / desk.width) * box, half), box - half);
  tip.style.left = `${at}px`;
}

function renderChart() {
  const target = $("deskChart");
  if (!history) {
    lastWidth = target.clientWidth;
    target.innerHTML = '<p class="desk-empty">Loading price history…</p>';
    return;
  }
  const series = visible();
  const dates = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.date))),
  ].sort();
  if (!dates.length) {
    lastWidth = target.clientWidth;
    target.innerHTML =
      '<p class="desk-empty">No recorded prices yet. The chart fills in after the first DA report.</p>';
    return;
  }
  const W = Math.max(300, Math.round(target.clientWidth || 760));
  const H = Math.round(Math.min(320, Math.max(190, W * 0.36)));
  const L = W < 480 ? 42 : 56;
  const R = 12;
  const T = 16;
  const B = 30;
  lastWidth = W;
  const prices = series.flatMap((s) => s.points.map((p) => p.price));
  let lo = prices[0];
  let hi = prices[0];
  for (const value of prices) {
    if (value < lo) lo = value;
    if (value > hi) hi = value;
  }
  if (lo === hi) {
    const pad = Math.max(1, lo * 0.05);
    lo = Math.max(0, lo - pad);
    hi += pad;
  } else {
    const pad = (hi - lo) * 0.12;
    lo = Math.max(0, lo - pad);
    hi += pad;
  }
  const position = new Map(dates.map((date, i) => [date, i]));
  const x = (date: string) =>
    dates.length === 1
      ? L + (W - L - R) / 2
      : L + (position.get(date)! / (dates.length - 1)) * (W - L - R);
  const y = (price: number) => T + (1 - (price - lo) / (hi - lo)) * (H - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const count = Math.min(W < 420 ? 3 : W < 560 ? 4 : 5, dates.length);
  const labelIndex = Array.from({ length: count }, (_, i) =>
    Math.round((i * (dates.length - 1)) / Math.max(1, count - 1)),
  );
  const grid = ticks
    .map(
      (v) =>
        `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v)}" text-anchor="end" dominant-baseline="middle">${peso.format(v)}</text>`,
    )
    .join("");
  const axisDates = labelIndex
    .map(
      (i) =>
        `<text x="${x(dates[i])}" y="${H - 9}" text-anchor="${i === 0 ? "start" : i === dates.length - 1 ? "end" : "middle"}">${dayMonth.format(asDate(dates[i]))}</text>`,
    )
    .join("");
  const primary = series[0];
  const area =
    series.length === 1 && primary.points.length > 1
      ? `<path class="desk-area" d="M${x(primary.points[0].date)},${H - B} ${primary.points
          .map((p) => `L${x(p.date)},${y(p.price)}`)
          .join(
            " ",
          )} L${x(primary.points[primary.points.length - 1].date)},${H - B} Z"/>`
      : "";
  const lines = series
    .map((s, i) => {
      const color = `var(--s${(i % 4) + 1})`;
      const dots =
        s.points.length <= 12
          ? s.points
              .map(
                (p) =>
                  `<circle cx="${x(p.date)}" cy="${y(p.price)}" r="3.2" style="fill:${color}"/>`,
              )
              .join("")
          : "";
      if (s.points.length === 1) {
        const p = s.points[0];
        return `<line class="desk-level" x1="${L}" x2="${W - R}" y1="${y(p.price)}" y2="${y(p.price)}" style="${lineStyle(i)}"/><circle cx="${x(p.date)}" cy="${y(p.price)}" r="4.5" style="fill:${color}"/>`;
      }
      return (
        `<polyline class="desk-line" points="${s.points.map((p) => `${x(p.date)},${y(p.price)}`).join(" ")}" style="${lineStyle(i)}"/>` +
        dots
      );
    })
    .join("");
  const legend = series
    .map(
      (s, i) =>
        `<li><svg width="18" height="8" aria-hidden="true"><line class="desk-swatch" x1="0" y1="4" x2="18" y2="4" style="${lineStyle(i)}"/></svg>${escapeHtml(seriesName(s))}</li>`,
    )
    .join("");
  const hadFocus = document.activeElement === target.querySelector("svg");
  target.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Pineapple retail price over time, ${range ? `last ${range} days` : "all history"}, ${series.length} market${series.length === 1 ? "" : "s"}. Focus and use the arrow keys to read each day." tabindex="0">
      <g class="desk-grid">${grid}</g>${axisDates}${area}${lines}
      <g class="desk-cursor" hidden><line y1="${T}" y2="${H - B}"/><g class="desk-dots"></g></g>
    </svg><div class="desk-tip" hidden aria-hidden="true"></div><p id="deskReadout" class="desk-sr" aria-live="polite"></p><ul class="desk-legend">${legend}</ul>`;
  const svg = target.querySelector("svg")!;
  if (hadFocus) svg.focus({ preventScroll: true });
  desk = {
    dates,
    series,
    x,
    y,
    width: W,
    svg,
    tip: target.querySelector<HTMLElement>(".desk-tip")!,
    readout: target.querySelector<HTMLElement>("#deskReadout")!,
  };
  let index: number | null = null;
  let lastIndex = Math.min(cursorIndex ?? dates.length - 1, dates.length - 1);
  const show = (next: number | null) => {
    index = next;
    if (next !== null) {
      lastIndex = next;
      cursorIndex = next;
    }
    setCursor(next);
  };
  if (hadFocus && cursorIndex !== null) show(lastIndex);
  const nearest = (vx: number) => {
    let a = 0;
    let b = dates.length - 1;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (x(dates[mid]) < vx) a = mid + 1;
      else b = mid;
    }
    const prev = Math.max(0, a - 1);
    return Math.abs(x(dates[a]) - vx) < Math.abs(x(dates[prev]) - vx)
      ? a
      : prev;
  };
  const move = (clientX: number) => {
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    show(nearest(vx));
  };
  svg.addEventListener("pointermove", (event) => move(event.clientX));
  svg.addEventListener("pointerdown", (event) => move(event.clientX));
  svg.addEventListener("pointerleave", () => show(null));
  svg.addEventListener("keydown", (event) => {
    const keys: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    if (event.key in keys) {
      show(
        Math.min(
          dates.length - 1,
          Math.max(0, (index ?? lastIndex) + keys[event.key]),
        ),
      );
    } else if (event.key === "Home") show(0);
    else if (event.key === "End") show(dates.length - 1);
    else if (event.key === "Escape") show(null);
    else return;
    event.preventDefault();
  });
}

function renderBoard() {
  if (!history?.series.length) {
    $("deskBoard").innerHTML = "";
    return;
  }
  const rows = history.series
    .filter((s) => s.points.length)
    .map((s) => {
      const last = s.points[s.points.length - 1];
      const prev = s.points[s.points.length - 2];
      const change = prev ? last.price - prev.price : null;
      const trend =
        change === null
          ? '<span class="desk-flat">No prior print</span>'
          : change === 0
            ? '<span class="desk-flat">Unchanged</span>'
            : `<span class="${change > 0 ? "desk-up" : "desk-down"}">${change > 0 ? "▲" : "▼"} ${peso.format(Math.abs(change))} · ${Math.abs((change / prev!.price) * 100).toFixed(1)}%</span>`;
      return { name: seriesName(s), price: last.price, trend };
    })
    .sort((a, b) => b.price - a.price)
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.name)}</td><td class="n">${peso.format(row.price)}</td><td class="n">${row.trend}</td></tr>`,
    )
    .join("");
  $("deskBoard").innerHTML =
    `<table><caption class="desk-cap">Latest print per market</caption><thead><tr><th>Market</th><th class="n">₱ / kg</th><th class="n">Change</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderHint() {
  if (!history) return;
  const dates = new Set(
    history.series.flatMap((s) => s.points.map((p) => p.date)).filter(isDate),
  ).size;
  const markets = history.series.filter((s) => s.points.length).length;
  $("deskHint").textContent = dates
    ? `${dates} recorded day${dates === 1 ? "" : "s"} · ${markets} market${markets === 1 ? "" : "s"}`
    : "Waiting for the first DA report";
}

async function loadSources() {
  try {
    const response = await fetch("/api/market/sources", { cache: "no-store" });
    if (!response.ok) return;
    const { providers } = (await response.json()) as { providers: Provider[] };
    const live = providers.filter((p) => p.configured).map((p) => p.label);
    $("deskSources").textContent = `Sources: ${live.join(", ")}`;
  } catch {
    // Source labels are optional; the chart already names its source.
  }
}

export async function showMarketDesk(force = false) {
  if (pending || (!force && Date.now() < nextCheck)) return;
  pending = true;
  $("deskChart").setAttribute("aria-busy", "true");
  try {
    const response = await fetch("/api/pineapple-history?days=0", {
      signal: AbortSignal.timeout(25000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("History unavailable");
    history = (await response.json()) as History;
    nextCheck = Date.now() + 6 * 60 * 60 * 1000;
    renderChart();
    renderBoard();
    renderHint();
  } catch {
    if (!history) {
      $("deskChart").innerHTML =
        '<p class="desk-empty">Price history is temporarily unavailable. Please check again later.</p>';
    }
    nextCheck = Date.now() + 60 * 1000;
  } finally {
    pending = false;
    $("deskChart").removeAttribute("aria-busy");
  }
  void loadSources();
}

renderRanges();
new ResizeObserver(() => {
  const width = $("deskChart").clientWidth;
  if (history && width > 0 && Math.abs(width - lastWidth) > 24) renderChart();
}).observe($("deskChart"));
