import { $ } from "./dom";
import { marketFeed } from "./marketFeed";
import { renderChart, type Series } from "./marketChart";

type History = { currency: string; unit: string; series: Series[] };

const target = $("dashPrice");
let snapshot: History | undefined;
let lastWidth = 0;

function render() {
  if (!snapshot || !target.clientWidth) return;
  const { series, currency, unit } = snapshot;
  const money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
  lastWidth = target.clientWidth;
  renderChart(
    series.map((s, styleIndex) => ({ ...s, styleIndex })),
    money,
    false,
    `Pineapple retail price in ${currency} per ${unit}`,
    target,
  );
}

const history = marketFeed(
  "/api/pineapple-history?days=0",
  (raw) => {
    const data = raw as History;
    if (!data?.series?.length || !data.unit || !/^[A-Z]{3}$/.test(data.currency)) {
      throw new Error("No price history");
    }
    const series = data.series
      .map((s) => ({
        ...s,
        points: s.points
          .filter((p) => Number.isFinite(p.price) && p.price > 0 && Number.isFinite(Date.parse(p.date)))
          .sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .filter((s) => s.region && s.points.length);
    if (!series.length) throw new Error("No published prices");
    snapshot = { ...data, series };
    render();
  },
  () => {
    if (!snapshot)
      target.innerHTML =
        '<p class="desk-empty">Price history is temporarily unavailable. <a href="#market">Open Market &amp; ROI</a>.</p>';
  },
);

export function showPricePulse() {
  if (target.clientWidth && target.clientWidth !== lastWidth) render();
  void history();
}

// Keep chart geometry in actual CSS pixels when the dashboard is resized or
// becomes visible after the feed has already returned.
new ResizeObserver(() => {
  const width = target.clientWidth;
  if (width > 0 && Math.abs(width - lastWidth) > 2) render();
}).observe(target);
