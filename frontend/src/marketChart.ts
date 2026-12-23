import { $, escapeHtml } from "./dom";

export type Point = { date: string; price: number };
export type Series = { region: string; variety: string | null; points: Point[] };
export const seriesName = (s: Pick<Series, "region" | "variety">) =>
  s.variety ? `${s.region}, ${s.variety}` : s.region;

const dayMonth = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  timeZone: "Asia/Manila",
});
const monthYear = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  year: "numeric",
  timeZone: "Asia/Manila",
});
const fullDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
export function dateLabel(iso: string, monthly: boolean) {
  return (monthly ? monthYear : fullDate).format(Date.parse(iso));
}

const patterns = ["", "7 4", "2 4", "10 4 2 4"];
function lineStyle(i: number) {
  const dash = patterns[i % patterns.length];
  return `stroke:var(--s${(i % 4) + 1})${dash ? ";stroke-dasharray:" + dash : ""}`;
}

// A missing month in OpenSTAT may mean many years without a quote.
// Keep each contiguous run separate, even if a run has just one dot.
function sequences(points: Point[], monthly: boolean) {
  if (!monthly) return [points];
  const groups: Point[][] = [];
  for (const point of points) {
    const previous = groups.at(-1)?.at(-1);
    if (!previous || Date.parse(point.date) - Date.parse(previous.date) > 31 * 86400000) groups.push([]);
    groups.at(-1)!.push(point);
  }
  return groups;
}

export function renderChart(
  series: (Series & { styleIndex: number })[],
  money: Intl.NumberFormat,
  monthly: boolean,
  label: string,
) {
  const target = $("deskChart");
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort();

  const W = Math.max(200, target.clientWidth || 760);
  const H = Math.round(Math.min(340, Math.max(232, W * 0.34)));
  const prices = series.flatMap((s) => s.points.map((p) => p.price));
  const min = prices.reduce((a, b) => Math.min(a, b));
  const max = prices.reduce((a, b) => Math.max(a, b));
  // Round ticks to familiar steps without rounding the underlying observations.
  const span = max - min || Math.max(0.04, min * 0.1);
  const scale = 10 ** Math.floor(Math.log10(span / 4));
  const step = Math.max(0.0001, [1, 2, 2.5, 5, 10].find((n) => n * scale >= span / 4)! * scale);
  const lo = Math.max(0, Math.floor((min - span * 0.08) / step) * step);
  const hi = Math.ceil((max + span * 0.08) / step) * step;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const tickLabels = ticks.map((v) => money.format(v));
  // Price scale sits on the right, like a trading terminal, so the plot keeps
  // its full width on phones.
  const L = 12;
  const R = Math.max(48, ...tickLabels.map((v) => v.length * 7.2 + 18));
  const T = 16;
  const B = 34;
  const first = Date.parse(dates[0]);
  const duration = Date.parse(dates.at(-1)!) - first;
  const x = (date: string) => L + (duration ? (Date.parse(date) - first) / duration : 0.5) * (W - L - R);
  const y = (price: number) => T + ((hi - price) / (hi - lo)) * (H - T - B);
  const showYear = dates[0].slice(0, 4) !== dates.at(-1)!.slice(0, 4);
  const formatTick = monthly || duration > 365 * 86400000 ? monthYear : showYear ? fullDate : dayMonth;
  // Use observed dates, reserving room for both endpoints on sparse or narrow charts.
  const spacing = showYear || monthly ? 96 : 68;
  let prior = L + spacing / 2;
  const axisDates = dates
    .map((date, i) => {
      const px = x(date);
      const anchor =
        dates.length === 1 ? "middle" : i === 0 ? "start" : i === dates.length - 1 ? "end" : "middle";
      if (anchor === "middle" && dates.length > 1) {
        if (px - prior < spacing || W - R - px < spacing * 1.5) return "";
        prior = px;
      }
      return `<text x="${px}" y="${H - 8}" text-anchor="${anchor}">${formatTick.format(Date.parse(date))}</text>`;
    })
    .join("");
  const grid = ticks
    .map(
      (v, i) =>
        `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${W - R + 8}" y="${y(v)}" text-anchor="start" dominant-baseline="middle">${tickLabels[i]}</text>`,
    )
    .join("");

  const primary = series[0];
  const area =
    !monthly && series.length === 1 && primary.points.length > 1
      ? `<path class="desk-area" d="M${x(primary.points[0].date)},${H - B} ${primary.points
          .map((p) => `L${x(p.date)},${y(p.price)}`)
          .join(" ")} L${x(primary.points[primary.points.length - 1].date)},${H - B} Z"/>`
      : "";
  const lines = series
    .flatMap((s) => sequences(s.points, monthly).map((points) => ({ points, styleIndex: s.styleIndex })))
    .map((s) => {
      const i = s.styleIndex;
      const color = `var(--s${(i % 4) + 1})`;
      const dots =
        s.points.length <= 12
          ? s.points
              .map((p) => `<circle cx="${x(p.date)}" cy="${y(p.price)}" r="3.2" style="fill:${color}"/>`)
              .join("")
          : `<circle cx="${x(s.points.at(-1)!.date)}" cy="${y(s.points.at(-1)!.price)}" r="4" style="fill:${color}"/>`;
      if (s.points.length === 1) {
        const p = s.points[0];
        return `<circle cx="${x(p.date)}" cy="${y(p.price)}" r="4.5" style="fill:${color}"/>`;
      }
      return (
        `<polyline class="desk-line" points="${s.points.map((p) => `${x(p.date)},${y(p.price)}`).join(" ")}" style="${lineStyle(i)}"/>` +
        dots
      );
    })
    .join("");
  const legend = series
    .map(
      (s) =>
        `<li><svg width="18" height="8" aria-hidden="true"><line class="desk-swatch" x1="0" y1="4" x2="18" y2="4" style="${lineStyle(s.styleIndex)}"/></svg>${escapeHtml(seriesName(s))}</li>`,
    )
    .join("");

  // A single market reads as a candlestick chart: each report is one candle
  // whose open is the previous print and whose close is this one. Multi-market
  // views keep the comparison lines so series never overlap into soup. The
  // lines stay in the DOM for keyboard and screen-reader users.
  const candleSeries = series.length === 1 ? series[0] : null;
  const candleData =
    candleSeries && candleSeries.points.length > 1
      ? candleSeries.points.slice(1).map((point, i) => ({
          date: point.date,
          open: candleSeries.points[i].price,
          close: point.price,
        }))
      : [];
  const slot = dates.length > 1 ? (W - L - R) / (dates.length - 1) : 24;
  const body = Math.max(3, Math.min(13, slot * 0.58));
  const candles = candleData
    .map((c) => {
      const top = Math.min(y(c.open), y(c.close));
      const height = Math.max(1.5, Math.abs(y(c.close) - y(c.open)));
      return `<g class="desk-candle ${c.close >= c.open ? "up" : "down"}"><rect x="${x(c.date) - body / 2}" y="${top}" width="${body}" height="${height}" rx="${Math.min(2, body / 3)}"/></g>`;
    })
    .join("");
  target.classList.toggle("is-candles", candleData.length > 0);

  // The latest candle's figures, printed above the plot like a terminal header.
  const latest = candleData.at(-1);
  const high = latest ? Math.max(latest.open, latest.close) : 0;
  const low = latest ? Math.min(latest.open, latest.close) : 0;
  const changePct = latest && latest.open ? ((latest.close - latest.open) / latest.open) * 100 : 0;
  const ohlc = latest
    ? `<div class="desk-ohlc" aria-hidden="true"><b>${escapeHtml(seriesName(candleSeries!))}</b><span>${escapeHtml(dateLabel(latest.date, monthly))}</span><dl><dt>O</dt><dd>${escapeHtml(money.format(latest.open))}</dd><dt>H</dt><dd>${escapeHtml(money.format(high))}</dd><dt>L</dt><dd>${escapeHtml(money.format(low))}</dd><dt>C</dt><dd>${escapeHtml(money.format(latest.close))}</dd></dl><strong class="${latest.close >= latest.open ? "up" : "down"}">${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%</strong></div>`
    : "";

  // A price tag pinned to the current print on the right scale.
  const lastPoint = primary.points.at(-1)!;
  const lastPrev = primary.points.at(-2);
  const lastDir = !lastPrev || lastPoint.price >= lastPrev.price ? "up" : "down";
  const lastTag = `<g class="desk-last ${lastDir}"><rect x="${W - R + 4}" y="${y(lastPoint.price) - 9}" width="${R - 8}" height="18" rx="3"/><text x="${W - R + 8}" y="${y(lastPoint.price)}" dominant-baseline="middle">${escapeHtml(money.format(lastPoint.price))}</text></g>`;

  const hadFocus = document.activeElement === target.querySelector("svg");
  const previousDate = hadFocus ? target.querySelector("svg")?.dataset.date : null;
  target.innerHTML = `${ohlc}<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${escapeHtml(label)}. Use arrow keys to read each report." tabindex="0">
      <g aria-hidden="true"><g class="desk-grid">${grid}</g>${axisDates}${area}${lines}${candles}${lastTag}</g>
      <g class="desk-cursor" hidden><line y1="${T}" y2="${H - B}"/><g class="desk-dots"></g></g>
    </svg><div class="desk-tip" hidden aria-hidden="true"></div><p id="deskReadout" class="desk-sr" aria-live="polite"></p><ul class="desk-legend">${legend}</ul>`;
  const svg = target.querySelector("svg")!;
  const tip = target.querySelector<HTMLElement>(".desk-tip")!;
  const readout = $("deskReadout");
  const cursor = svg.querySelector<SVGGElement>(".desk-cursor")!;
  let index = dates.length - 1;
  function show(next: number | null) {
    if (next === null) {
      cursor.setAttribute("hidden", "");
      tip.hidden = true;
      readout.textContent = "";
      delete svg.dataset.date;
      return;
    }
    if (index === next && !tip.hidden) return;
    index = next;
    const date = dates[index];
    svg.dataset.date = date;
    const px = x(date);
    cursor.removeAttribute("hidden");
    const line = cursor.querySelector("line")!;
    line.setAttribute("x1", String(px));
    line.setAttribute("x2", String(px));
    const rows = series
      .map((s) => ({ s, i: s.styleIndex, point: s.points.find((p) => p.date === date) }))
      .filter((row) => row.point);
    cursor.querySelector(".desk-dots")!.innerHTML = rows
      .map(
        ({ s, i, point }) =>
          `<circle cx="${px}" cy="${y(point!.price)}" r="4" style="fill:var(--s${(i % 4) + 1})"/>`,
      )
      .join("");
    tip.innerHTML =
      `<b>${escapeHtml(dateLabel(date, monthly))}</b>` +
      rows
        .map(
          ({ s, i, point }) =>
            `<span><svg width="18" height="8" aria-hidden="true"><line class="desk-swatch" x1="0" y1="4" x2="18" y2="4" style="${lineStyle(i)}"/></svg><span class="name">${escapeHtml(monthly && s.variety ? s.variety : seriesName(s))}</span><b>${money.format(point!.price)}</b></span>`,
        )
        .join("");
    tip.hidden = false;
    readout.textContent = `${dateLabel(date, monthly)}: ${rows
      .map(({ s, point }) => `${seriesName(s)} ${money.format(point!.price)}`)
      .join(", ")}`;
    const box = tip.parentElement!.clientWidth;
    const half = tip.offsetWidth / 2 + 6;
    const at = box <= half * 2 ? box / 2 : Math.min(Math.max((px / W) * box, half), box - half);
    tip.style.left = `${at}px`;
  }
  if (hadFocus) {
    svg.focus({ preventScroll: true });
    if (previousDate && dates.includes(previousDate)) show(dates.indexOf(previousDate));
  }
  const nearest = (vx: number) => {
    let a = 0;
    let b = dates.length - 1;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (x(dates[mid]) < vx) a = mid + 1;
      else b = mid;
    }
    const prev = Math.max(0, a - 1);
    return Math.abs(x(dates[a]) - vx) < Math.abs(x(dates[prev]) - vx) ? a : prev;
  };
  const move = (clientX: number) => {
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    show(nearest(vx));
  };

  svg.addEventListener("pointermove", (event) => move(event.clientX));
  svg.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") svg.setPointerCapture(event.pointerId);
    move(event.clientX);
  });
  svg.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") show(null);
  });
  svg.addEventListener("pointercancel", () => show(null));
  svg.addEventListener("blur", () => show(null));
  svg.addEventListener("keydown", (event) => {
    const keys: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    if (event.key in keys) {
      show(Math.min(dates.length - 1, Math.max(0, index + keys[event.key])));
    } else if (event.key === "Home") show(0);
    else if (event.key === "End") show(dates.length - 1);
    else if (event.key === "Escape") show(null);
    else return;
    event.preventDefault();
  });
}
