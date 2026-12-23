/* Reusable skeleton loading states (see skeleton.css for the styling).

   The primitives mirror real content proportions: tapered text lines, round
   avatars, and aspect-ratio media boxes. Presets compose them into a full
   dashboard or profile, and withSkeleton() swaps the placeholder in while a
   promise is in flight, then hands off to the real renderer.

   Usage:
     withSkeleton(host, api<Dashboard>("/api/dashboard"), renderDashboard);

   The container exposes aria-busy="true" and a visually hidden label; every
   decorative shape is aria-hidden, so screen readers hear one "Loading…"
   instead of a wall of empty blocks. */

import "./skeleton.css";

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function sizeVar(value: string): string {
  return `--skel-w: ${value};`;
}

function shape(className: string, style = ""): HTMLElement {
  const node = h("span", "sk " + className);
  if (style) node.setAttribute("style", style);
  node.setAttribute("aria-hidden", "true");
  return node;
}

function skCard(children: Node[], className = ""): HTMLElement {
  const card = h("div", "sk-card" + (className ? " " + className : ""));
  card.append(...children);
  return card;
}

/* ------------------------------------------------------------------ */
/* Primitives                                                         */
/* ------------------------------------------------------------------ */

/** One rounded placeholder line. Pass a percentage to vary its width. */
export function skLine(percent = 100): HTMLElement {
  return shape("sk-line", sizeVar(`${percent}%`));
}

/** A stack of text lines whose widths taper the way real copy does. */
export function skLines(widths: number[] = [100, 85, 60]): HTMLElement {
  const stack = h("div", "sk-lines");
  for (const width of widths) stack.append(skLine(width));
  return stack;
}

/** An avatar or icon placeholder. */
export function skCircle(size = "2.5rem"): HTMLElement {
  return shape("sk-circle", `--skel-size: ${size};`);
}

/** An image, chart or video placeholder that keeps its aspect ratio. */
export function skMedia(ratio = "16 / 9"): HTMLElement {
  return shape("sk-media", `--skel-ratio: ${ratio};`);
}

/** A button or chip placeholder. */
export function skPill(width = "7rem"): HTMLElement {
  return shape("sk-pill", sizeVar(width));
}

/* ------------------------------------------------------------------ */
/* Presets                                                            */
/* ------------------------------------------------------------------ */

/** A list of feed rows: avatar plus three tapering lines. */
export function skFeed(count = 3): HTMLElement {
  const list = h("div", "sk-feed");
  for (let i = 0; i < count; i++) {
    const row = h("div", "sk-row");
    const body = h("div", "sk-stack");
    body.append(skLine(55), skLine(100), skLine(70));
    row.append(skCircle("2.25rem"), body);
    list.append(row);
  }
  return list;
}

/** A profile header: large avatar, name lines, and three stat columns. */
export function skProfile(): HTMLElement {
  const row = h("div", "sk-row");
  const body = h("div", "sk-stack");
  body.append(shape("sk-title", sizeVar("9rem")), skLine(60), skLine(35));
  row.append(skCircle("4rem"), body);

  const stats = h("div", "sk-stats");
  for (const width of [70, 55, 60]) {
    const stat = h("div", "sk-stat");
    stat.append(shape("sk-num", sizeVar(`${width}%`)), skLine(90));
    stats.append(stat);
  }
  return skCard([row, stats], "sk-profile");
}

/** A dashboard page matching the bento bands of #dashboard. */
export function skDashboard(): HTMLElement {
  const page = h("div", "sk-page");

  const head = h("div", "sk-head");
  const titles = h("div", "sk-stack");
  titles.append(shape("sk-title", sizeVar("14rem")), skLine(72), skLine(46));
  const actions = h("div", "sk-row");
  actions.append(skPill("8rem"), skPill("8rem"));
  head.append(titles, actions);
  page.append(head);

  const top = h("div", "sk-topband");
  top.append(skCard([skLine(38), shape("sk-media sk-map")], "sk-mapcard"));
  const kpis = h("div", "sk-kpis");
  for (let i = 0; i < 4; i++) {
    kpis.append(
      skCard(
        [skLine(45), shape("sk-num", sizeVar("55%")), skLine(75)],
        "sk-kpi",
      ),
    );
  }
  top.append(kpis);
  page.append(top);

  const band = h("div", "sk-two");
  const plan = h("div", "sk-table");
  for (let i = 0; i < 3; i++) {
    const row = h("div", "sk-table-row");
    row.append(skLine(100), skLine(100), skLine(100));
    plan.append(row);
  }
  band.append(
    skCard([shape("sk-title", sizeVar("45%")), skFeed(3)]),
    skCard([shape("sk-title", sizeVar("38%")), plan]),
  );
  page.append(band);

  const band2 = h("div", "sk-two");
  const sources = h("div", "sk-feed");
  for (let i = 0; i < 4; i++) {
    const row = h("div", "sk-row");
    row.append(skCircle("1.1rem"), skLine(80));
    sources.append(row);
  }
  const days = h("div", "sk-days");
  for (let i = 0; i < 7; i++) {
    const day = h("div", "sk-day");
    day.append(skLine(70), skCircle("1.6rem"), skLine(50));
    days.append(day);
  }
  band2.append(
    skCard([shape("sk-title", sizeVar("50%")), sources]),
    skCard([shape("sk-title", sizeVar("32%")), days]),
  );
  page.append(band2);

  const priceHead = h("div", "sk-head");
  priceHead.append(shape("sk-title", sizeVar("9rem")), skLine(8));
  page.append(
    skCard([priceHead, shape("sk-media sk-chart", "--skel-ratio: 24 / 7;")]),
  );

  return page;
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                          */
/* ------------------------------------------------------------------ */

/** The accessible loading container: aria-busy plus a hidden label. */
export function createSkeleton(label = "Loading…"): HTMLElement {
  const root = h("div", "sk-root");
  root.setAttribute("aria-busy", "true");
  const hidden = h("span", "sk-sr");
  hidden.textContent = label;
  root.append(hidden);
  return root;
}

/**
 * Renders a skeleton into `host` and returns a function that clears it.
 * Use it when you control the fetch yourself; withSkeleton() wraps this.
 */
export function showSkeleton(
  host: HTMLElement,
  build: () => Node = skDashboard,
  label = "Loading…",
): () => void {
  const root = createSkeleton(label);
  root.append(build());
  host.append(root);
  return () => {
    root.setAttribute("aria-busy", "false");
    root.remove();
  };
}

/**
 * Conditionally renders a skeleton while `loading` is pending, then calls
 * `render` with the result. Errors clear the skeleton and rethrow.
 */
export async function withSkeleton<T>(
  host: HTMLElement,
  loading: Promise<T>,
  render: (data: T) => void,
  build: () => Node = skDashboard,
  label = "Loading…",
): Promise<T> {
  const done = showSkeleton(host, build, label);
  try {
    const data = await loading;
    done();
    render(data);
    return data;
  } catch (error) {
    done();
    throw error;
  }
}
