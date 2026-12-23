# Chart test compatibility sheet

Sources: `.redesign/chart-spec.md`, `frontend/tests/market.spec.ts`,
`frontend/src/marketChart.ts`, `frontend/src/marketDesk.css`,
`frontend/index.html` (#deskChart block, lines 427-466).

Every test in `market.spec.ts` runs with `afterEach` asserting **zero page errors**
(lines 113-115), so any runtime exception in the new chart code fails all of them.
The chart is also rendered in tests that never locate it, because `beforeEach`
always serves `/api/pineapple-history`.

## 1. Tests that touch the chart

### A. "retail and news work without a field..." (lines 117-153)
No chart locator, but the chart is mounted and measured indirectly.
- 148: `emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })` - the chart
  must render in dark theme and with reduced motion.
- 149-152: for widths 1440/820/390/320,
  `document.documentElement.scrollWidth <= width`. Any chart pane padding, fixed
  width, `min-width`, or unclipped decoration that exceeds the viewport fails here.
- 113-115 (afterEach): no page errors.

### B. "unavailable prices and empty headlines..." (lines 155-164)
- 162: `#deskChart` text matches `/unavailable|couldn.t load/i`. The error state
  must stay inside `#deskChart` and keep that wording.
- 163: `.placeholders` count 0.
- afterEach: no page errors (the 503 history path must not throw).

### C. "price lines use elapsed calendar days, range boundaries and keyboard readouts" (lines 166-201)
The heaviest chart dependency.
- 168: `chart = page.locator("#deskChart")`.
- 169: `chart.locator("polyline.desk-line").first()` - `.desk-line` must remain a
  **`<polyline>`** with a real `points` attribute.
- 170: `Array.from(el.points, p => p.x)` - reads the live `SVGPointsList` x values.
  Requires **x to be linear in elapsed calendar time** (marketChart.ts line 72).
- 171: `.desk-line` count **2** for the two-series fixture (NCR 1 sequence + Region XII
  1 sequence).
- 172-182: `#deskRange [data-days="0|90|30|7"]` buttons exist, get
  `aria-pressed="true"`, and the first polyline has **6 / 5 / 5 / 3** points.
- 184-185: `(middle - first) / (last - middle)` ≈ **5** (Dec 16->21 vs Dec 21->22).
  This only holds for a time-proportional x scale.
- 186: `chart.locator("svg[tabindex='0']")` - **exactly one** such svg (strict mode
  for `press`). 187: accessible name matches `/pineapple|price/i` (the `aria-label`).
- 188: `chart.locator(".desk-tip")` - exactly one tooltip.
- 189-190: Home -> tip contains `₱68.00` (NCR) **and** `₱60.00` (Region XII).
- 192-194: ArrowRight -> tip contains `₱69.00`, and **not** `Formosa`.
- 195: `chart.locator('[aria-live="polite"]')` contains `₱69.00` (the `.desk-sr`
  readout, marketChart.ts line 177).
- 196-198: End -> tip contains `₱70.50` and `₱55.00`.
- 199-200: Escape -> `tip` hidden (the `hidden` attribute + `.desk-tip[hidden]`
  `display:none`).

### D. "farmgate and paid benchmarks..." (lines 203-254)
- 239: `#deskRange [data-days='365']` visible.
- 241: `#deskChart .desk-line` count **2** with PSA selected (4 monthly points split
  into 2 sequences by the >31-day gap rule, marketChart.ts lines 31-40).
- 243: after 90 days, count **1**.
- 244: `#deskHint` contains "2 reports".
- Chart mode note: PSA is a single series with >1 point, so `is-candles` is on. The
  lines are visually dimmed today (opacity .16); the counts still pass because
  Playwright counts DOM nodes, not visible ones.
- afterEach: no page errors.

### E. "single report grows into a line and failed news refresh..." (lines 256-301)
- 286: `#deskChart svg[tabindex='0'] circle` **`.first()` is visible** - a single
  report must render as a `<circle>` (marketChart.ts lines 116-118), and nothing
  hidden may be painted as the first circle.
- 287: `.desk-line` count **0** for one report (no polyline).
- 290: after the refresh, `.desk-line` count **2**.
- afterEach: no page errors (the clock + refresh path must not throw).

### F. "a delayed farmgate response cannot overwrite..." (lines 303-342)
- 304: viewport 320x640.
- 323: `#deskChart .desk-legend`; 324/333/336/337/339/340: legend text must update to
  `Hawaiian`, then `Province 0`, then the CAR region, and drop the previous name.
  `.desk-legend` must stay inside `#deskChart` as text-bearing `<li>`s.
- 341: `scrollWidth <= 320`.
- afterEach: no page errors.

### G. Mobile chart (lines 344-364)
- 345-349: hasTouch, 320x568, `reducedMotion: "reduce"`.
- 352: tap `#deskRange [data-days="7"]`.
- 353-354: `#deskChart svg[tabindex='0']` visible.
- 355-356: taps the svg at `(width - 5, 45)` in element coordinates. Requires the
  rendered svg height at 320px to be **> 45px**, and the svg to receive the tap
  (no overlay above it).
- 358-359: `.desk-tip` visible and contains `₱70.50` (the tap must map to the last
  date; x scale must keep the last point near the right edge).
- 360-362: `tip.boundingBox()` must lie fully inside `[0, 320]`. This depends on the
  tip's clamping math (marketChart.ts lines 221-224) using
  `tip.parentElement.clientWidth`, i.e. `#deskChart`, plus the chart's own left
  offset and width.
- afterEach: no page errors.

## 2. Invariants the redesign must preserve

DOM / structure
- `#deskChart` stays the single container for the OHLC header, the svg, `.desk-tip`,
  `#deskReadout` (`.desk-sr` with `aria-live="polite"`), and `.desk-legend`.
- The plot svg stays the **first and only** `svg[tabindex='0']` inside `#deskChart`,
  and the first svg found by `target.querySelector("svg")` (marketChart.ts line 178).
- `#deskChart > svg` stays a **direct child**: the CSS at marketDesk.css lines 78,
  88, 96 and 130 uses the child combinator. A wrapper would drop `width:100%` and
  the focus/text styles.
- Exactly one `.desk-tip`; `hidden` attribute toggles visibility and
  `.desk-tip[hidden] { display:none }` stays.

SVG data
- One `<polyline class="desk-line">` per contiguous sequence, in series order, with
  a valid `points` list. Never convert to `<path>`.
- x is **linear in elapsed time** between observed dates (ratio 5 test), and the
  y/x mapping stays inside the viewBox.
- `.desk-line` counts: 2 (two series), 2/1 (PSA gap split, 90 days), 0/2
  (single report / refreshed).
- Single report renders a visible `<circle>` and no polyline.
- `.desk-candle.up|down` (rect) preserved; no test asserts candle geometry.
- `.desk-legend` contains one `<li>` per series with the series name as text.
- Tooltip text keeps `₱` + 2-decimal values for every series present at the date,
  and series names (Formosa must not appear on a date it has no point).
- `.desk-sr` readout text keeps `"<date>: <series> <price>, ..."`.

Geometry / layout
- No horizontal overflow at 320/390/768/820/1024/1440: `scrollWidth <= viewport`.
- At 320px the rendered svg is at least ~46px tall (tap y=45).
- The tip, clamped to `#deskChart`'s width, stays inside the viewport.
- Exactly one `#deskRange` segmented control with `data-days` buttons and
  `aria-pressed`.
- Zero page errors on every path (success, 503, single point, refresh, delayed
  source, mobile tap).

## 3. Planned changes vs assertions

| Planned change | Could break | Why |
| --- | --- | --- |
| Glass pane (padding, border, blur, sheen pseudo-element) | A (149-152), F (341), G (356-362) | Extra padding/border/min-width can push `scrollWidth` past 320. A sheen overlay without `pointer-events:none` swallows the tap at (width-5, 45). Padding changes the tip's containing block (`#deskChart` clientWidth) and its viewport offset, which the mobile bounding-box check measures. `overflow:hidden` for the radius can clip the tip or the focus ring. |
| New `desk-candles` group | E (286), G | Safe if it only wraps candle rects. It becomes risky if the group is inserted before the data and contains the first `<circle>` (hidden/decorative) - `.first()` must be visible. Entrance animation must respect reduced motion (mobile test sets it) and must not delay/remove data. |
| New `desk-lastline` | C (171), D (241/243), E (287/290) | If it is a `<polyline class="desk-line">` or reuses `desk-line`, every count assertion shifts by one. Keep it a `<line>`/`<path>` with its own class. If it adds a circle at the last price, make sure it is not the first hidden circle in the single-report case. |
| New `desk-axis` | A/F (overflow), B | Harmless if it stays inside the viewBox. Axis text drawn past `W` can add scroll width on mobile. Do not put it in a wrapper that changes `#deskChart` text for the "unavailable" assertion. |
| Hiding the comparison line visually in candle mode | C, D, E counts | `opacity:0` keeps the nodes and passes `toHaveCount`. Removing them, or rendering lines only when visible, fails D (241/243) and E (290). Even `display:none` still counts, but `opacity:0` is the spec and the safest. |
| Rounded candles (`rx`, new body clamp) | none | No test reads candle geometry. Keep `.desk-candle.up|down` for CSS only. |
| Content-width calculation | C (170/184-185), G (356/359), A/F overflow | If width becomes slot/categorical spacing, the x ratio 5 test fails. If it sets an explicit `width`/`min-width` attribute, 320px overflows. If the resulting aspect ratio makes the svg shorter than 45px at 320, the mobile tap misses. Deriving W from `#deskChart.clientWidth` (as now) with a linear time x keeps all three green. |
| Any extra tabbable svg or second `.desk-tip` | C (186/188), G (353/357) | Strict-mode locator violations. |

Also keep the two existing behaviours the tests lean on that are easy to lose:
the >31-day sequence split for monthly data (D, 241/243) and the
primary-series-first ordering (C, 169-170).

## 4. Recommended test updates

**None.** Every assertion above can be satisfied by the redesign as specified:
additive SVG groups with new class names, `opacity:0` instead of removal for the
comparison line, candles wrapped without touching `.desk-line`, and a CSS-only
glass pane that adds no fixed width and no pointer-intercepting layer.

There is no diff to paste. The only conceivable forced change would be relaxing
the x-ratio assertion at line 185 if x deliberately became slot-based, and that is
a product regression for a price-over-time chart, so the right fix is to keep
time-proportional x rather than to touch the test.

## 5. Risk verdict

**Low risk if the redesign stays CSS-only plus additive SVG groups that keep
time-proportional x, one polyline per sequence, exactly one `svg[tabindex=0]` and
one `.desk-tip` inside `#deskChart`; medium-high if content width, x scale, line
elements, or the glass pane's padding/overlay behaviour change. No test must
change.**
