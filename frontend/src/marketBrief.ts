import { createElement, ArrowUpRight } from "lucide";
import { $, escapeHtml } from "./dom";
import { showMarketDesk } from "./marketDesk";
import "./marketBrief.css";

type Quote = {
  region: string;
  variety: string | null;
  price: number;
  previous?: { price: number; date: string };
};
type PriceReport = { prices: Quote[]; lastUpdated: string };
type Article = { title: string; link: string; pubDate: string; source: string };

const dates = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const sixHours = 6 * 60 * 60 * 1000;

function dateLabel(iso: string) {
  return `<time datetime="${escapeHtml(iso)}">${dates.format(new Date(iso))}</time>`;
}

function priceMarkup({ prices, lastUpdated }: PriceReport) {
  if (!prices?.length || prices.some((q) => !q.region || !Number.isFinite(q.price) || q.price <= 0))
    throw new Error("Missing retail price");
  const rows = prices.map(({ region, variety, price, previous }) => {
    const label = variety ? [region, variety].join(", ") : region + " average";
    let trend = "";
    if (previous) {
      const change = Math.round((price - previous.price) * 100) / 100;
      const delta =
        change === 0 ? "Unchanged" : (change > 0 ? "Up " : "Down ") + pesos.format(Math.abs(change));
      trend = `<small>${delta} since ${dateLabel(previous.date)}</small>`;
    }
    return `<div class="quote"><span>${escapeHtml(label)}</span><strong>${pesos.format(price)}<span>/kg</span></strong>${trend}</div>`;
  });
  return rows.join("") + `<p class="report-date">Last updated ${dateLabel(lastUpdated)}</p>`;
}

function newsMarkup(articles: Article[]) {
  const links = articles
    .slice(0, 6)
    .filter(
      (article) =>
        article.title &&
        article.source &&
        /^https:\/\//i.test(article.link) &&
        Number.isFinite(Date.parse(article.pubDate)),
    );
  if (!links.length) throw new Error("No headlines");
  const arrow = createElement(ArrowUpRight, { "aria-hidden": "true" }).outerHTML;
  return (
    '<ul class="news-list">' +
    links
      .map(
        ({ title, source, link, pubDate }) =>
          `<li><a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">
       <span class="story-meta"><span>${escapeHtml(source)}</span>${dateLabel(pubDate)}</span>
       <span class="story-title">${escapeHtml(title)} ${arrow}</span></a></li>`,
      )
      .join("") +
    "</ul>"
  );
}

function skeleton(count: number) {
  return '<div aria-hidden="true" class="placeholders">' + "<span></span>".repeat(count) + "</div>";
}

function feed<T>(id: string, path: string, markup: (data: T) => string, message: string, count: number) {
  const target = $(id);
  let nextCheck = 0;
  let pending = false;
  return async function refresh() {
    if (pending || Date.now() < nextCheck) return;
    pending = true;
    target.setAttribute("aria-busy", "true");
    if (!target.children.length) target.innerHTML = skeleton(count);
    let retry = 60000;
    try {
      const response = await fetch(path, { signal: AbortSignal.timeout(25000), cache: "no-store" });
      retry = Number(response.headers.get("Retry-After")) * 1000 || retry;
      if (!response.ok) throw new Error("Feed unavailable");
      const content = markup(await response.json());
      const stale = response.headers.get("X-Data-Stale") === "true";
      target.innerHTML =
        content + (stale ? '<p class="feed-notice">Showing saved data. The latest update failed.</p>' : "");
      nextCheck = Date.now() + (Number(response.headers.get("X-Refresh-After")) * 1000 || sixHours);
    } catch {
      if (!target.querySelector(".quote, .news-list")) {
        target.innerHTML = '<p class="mute">' + message + " Please check again later.</p>";
      } else if (!target.querySelector(".feed-notice")) {
        target.insertAdjacentHTML(
          "beforeend",
          '<p class="feed-notice">Update failed. Showing saved data.</p>',
        );
      }
      nextCheck = Date.now() + retry;
    } finally {
      pending = false;
      target.removeAttribute("aria-busy");
    }
  };
}

const price = feed(
  "retailPrice",
  "/api/pineapple-price",
  priceMarkup,
  "Retail prices are temporarily unavailable.",
  1,
);
const news = feed(
  "marketNews",
  "/api/pineapple-news",
  newsMarkup,
  "Headlines are temporarily unavailable.",
  6,
);

export function showMarketBrief() {
  void price();
  void news();
  void showMarketDesk();
}

function refreshVisible() {
  if (!document.hidden && !$("market").hidden) showMarketBrief();
}
document.addEventListener("visibilitychange", refreshVisible);
window.setInterval(refreshVisible, 60000);
