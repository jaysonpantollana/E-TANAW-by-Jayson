import { $, escapeHtml } from "./dom";
import { marketFeed } from "./marketFeed";
import { dateLabel, seriesName, type Series } from "./marketChart";

type History = { currency: string; unit: string; series: Series[] };

const target = $("dashPrice");
const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
});

// A compact candle strip for the dashboard. It follows the same rule as the
// Market chart: a candle's open is the previous report and its close is this
// one, so the colour always means a real move between published prices.
function spark(series: Series) {
  const points = series.points.slice(-45);
  const W = 600;
  const H = 104;
  const L = 8;
  const R = 66;
  const T = 12;
  const B = 18;
  const prices = points.map((p) => p.price);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const span = hi - lo || 2, pad = span * 0.14;
  const min = (lo + hi - span) / 2 - pad, max = (lo + hi + span) / 2 + pad;
  const x = (i: number) => L + (points.length <= 1 ? 0 : (i / (points.length - 1)) * (W - L - R));
  const y = (v: number) => T + ((max - v) / (max - min)) * (H - T - B);
  const slot = points.length > 1 ? (W - L - R) / (points.length - 1) : 20;
  const body = Math.min(3.5, slot * 0.32);
  const candles = points
    .slice(1)
    .map((p, i) => {
      const open = points[i].price;
      const raw = Math.abs(y(p.price) - y(open));
      const height = Math.max(1.2, raw);
      const top = Math.min(y(open), y(p.price)) - (height - raw) / 2;
      // Wrap each candle in a group with a staggered grow-in delay, matching
      // the Market chart candle animation.
      const dir = p.price >= open ? "up" : "down";
      const delay = Math.min(i * 14, 420);
      return `<g class="pp-candle ${dir}" style="animation-delay:${delay}ms"><rect class="${dir}" x="${x(i + 1) - body / 2}" y="${top}" width="${body}" height="${height}"/></g>`;
    })
    .join("");
  const last = points.at(-1)!;
  const previous = points.at(-2);
  const dir = !previous || last.price >= previous.price ? "up" : "down";
  const axis = [max, min]
    .map(
      (v) =>
        `<text class="axis" x="${W - R + 8}" y="${y(v)}" dominant-baseline="middle">${escapeHtml(peso.format(v))}</text>`,
    )
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(seriesName(series))} price, ${points.length} reports, latest ${escapeHtml(peso.format(last.price))}">${candles}${axis}<g class="last ${dir}"><rect x="${W - R + 4}" y="${y(last.price) - 8}" width="${R - 10}" height="16" rx="9"/><text x="${W - R + 8}" y="${y(last.price)}" dominant-baseline="middle">${escapeHtml(peso.format(last.price))}</text></g></svg>`;
}

function render(data: History) {
  const series = data.series.find((s) => s.points.length);
  if (!series) {
    target.innerHTML = '<p class="mute">No published prices yet.</p>';
    return;
  }
  const points = series.points;
  const last = points.at(-1)!;
  const previous = points.at(-2);
  const delta = previous ? ((last.price - previous.price) / previous.price) * 100 : 0;
  // Latest candle figures, like the Market & ROI OHLC header: open is the
  // previous print, close is this one, H/L are their extremes.
  const open = previous ? previous.price : null;
  const high = Math.max(...(open != null ? [open, last.price] : [last.price]));
  const low = Math.min(...(open != null ? [open, last.price] : [last.price]));
  const ohlc = open
    ? `<span class="pp-ohlc"><span>O<b>${escapeHtml(peso.format(open))}</b></span><span>H<b>${escapeHtml(peso.format(high))}</b></span><span>L<b>${escapeHtml(peso.format(low))}</b></span><span>C<b>${escapeHtml(peso.format(last.price))}</b></span></span>`
    : "";
  target.innerHTML = `<div class="pp-top"><span class="pp-name">${escapeHtml(seriesName(series))}</span><strong>${escapeHtml(peso.format(last.price))}<small>/${escapeHtml(data.unit)}</small></strong><span class="pp-change ${delta >= 0 ? "up" : "down"}">${previous ? `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}%` : "Latest report"}</span>${ohlc}</div>${spark(series)}<p class="pp-foot">${escapeHtml(dateLabel(points[0].date, false))} – ${escapeHtml(dateLabel(last.date, false))} · ${points.length} reports</p>`;
}

const history = marketFeed(
  "/api/pineapple-history?days=90",
  (raw) => {
    const data = raw as History;
    if (!data?.series?.length) throw new Error("No price history");
    render(data);
  },
  () => {
    if (!target.children.length)
      target.innerHTML =
        '<p class="mute">Price history is temporarily unavailable. <a href="#market">Open Market &amp; ROI</a>.</p>';
  },
);

export function showPricePulse() {
  void history();
}
