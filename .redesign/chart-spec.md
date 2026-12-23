# Price chart redesign contract

Owner: lead agent. Every build agent must follow this file exactly.

## Direction (five lines)

- **Product.** A price desk for pineapple growers and agronomists inside a market-return workspace.
- **Character.** Calm, exact, sunlit.
- **World.** Plantation rows in morning light and a Manila market board behind glass instruments.
- **Moments.** The candle field is the one rich moment; everything around it stays quiet.
- **Signature.** A hairline glass edge with a warm inner highlight, and the last price pinned as a capsule on the right scale.

## The problem

The live chart (`frontend/src/marketChart.ts` + `frontend/src/marketDesk.css`) is a flat navy
terminal (`--chart-bg: #0b1a2c`) with rainbow-ish candles and a noise line behind them.
The user rejected that design. Replace the navy field with a frosted-glass instrument pane
that follows the app theme, and refine the candle drawing.

## Material

The chart pane is `.desk-chart`. It sits inside `.card.desk`, which already has the shared
frosted-glass recipe from `frontend/src/bento.css` (`--glass`, `--glass-line`, `--glass-hi`,
`--glass-blur`). The chart is a *denser inner pane*: same palette, stronger blur, its own
hairline and inner highlight. Never introduce a second brand color or a hue gradient.

Light theme (default `:root`):

```
--chart-surface-top: color-mix(in srgb, var(--surface) 62%, transparent);
--chart-surface:     color-mix(in srgb, var(--surface) 45%, transparent);
--chart-grid:        color-mix(in srgb, var(--ink) 9%, transparent);
--chart-axis:        var(--muted);            /* #5f5f5a, 6.4:1 on light */
--chart-up:          #157a45;
--chart-down:        #b3372c;
--chart-on-tag:      #ffffff;
--chart-cross:       color-mix(in srgb, var(--ink) 40%, transparent);
```

Dark theme (`:root[data-theme="dark"]`):

```
--chart-surface-top: color-mix(in srgb, var(--surface) 72%, transparent);
--chart-surface:     color-mix(in srgb, var(--surface) 55%, transparent);
--chart-grid:        color-mix(in srgb, var(--ink) 13%, transparent);
--chart-axis:        var(--muted);            /* #a8a8a2 on dark */
--chart-up:          #5fd394;
--chart-down:        #ff8a80;
--chart-on-tag:      #07130c;
--chart-cross:       color-mix(in srgb, var(--ink) 55%, transparent);
```

Pane recipe:

- `border-radius: 1rem`, `border: 1px solid var(--glass-line)`, translucent layered
  background from `--chart-surface-top` to `--chart-surface`.
- `backdrop-filter: blur(28px) saturate(150%)` plus the `-webkit-` twin.
- `box-shadow: inset 0 1px 0 var(--glass-hi), 0 12px 32px -28px #00000059`.
- One neutral sheen pseudo-element: a white radial highlight at the top-left and a faint
  neutral shade at the bottom. No color blobs, no glow, no gradient text.
- The `<svg>` is transparent, borderless, and inherits the pane radius. No navy.
- Reduced transparency: solid `var(--surface)`, no blur.
- `prefers-contrast: more`: `var(--border)` hairline and `var(--ink)` axis text.

## Type and numbers

- Keep Inter. Axis labels 11px, tabular figures, `var(--chart-axis)`.
- OHLC header: series name 600 weight, date muted, letters `O H L C` 10px muted,
  values tabular and `var(--ink)`. The change is a tinted capsule, not bare colored text.
- No uppercase tracked eyebrow, no emoji, no trailing periods on short strings.

## Candles

- Each report is one candle: open = previous print, close = this print.
- Rounded body: `rx = min(3, body / 2)`; body width `clamp(3px, slot * 0.6, 16px)`.
- Solid semantic fill; no hue gradient, no glow, no shadow.
- Wrap candles in `<g class="desk-candles">` and give the group one short entrance
  (opacity + 4px rise, 300ms, one easing). Disable under `prefers-reduced-motion: reduce`.
- In candle mode, hide the dimmed comparison polyline visually
  (`.desk-chart.is-candles .desk-line { opacity: 0 }`). Keep the elements in the DOM:
  the Playwright suite counts `.desk-line`.

## New SVG classes (contract between marketChart.ts and marketDesk.css)

- `desk-candles` - group around the candles.
- `desk-lastline` - dashed horizontal line at the last price, from plot left to the price scale.
- `desk-axis` - hairline baseline at the bottom of the plot.
- Keep every existing class: `desk-grid`, `desk-line`, `desk-area`, `desk-candle up|down`,
  `desk-last up|down`, `desk-cursor`, `desk-dots`, `desk-tip`, `desk-legend`, `desk-ohlc`, `desk-sr`.

## Multi-series filter (second round)

The comparison view (three markets: Formosa, Hawaiian, Native) draws three crossing
lines, which is confusing. The candle field must work for any series and the legend
becomes the filter.

- Module-level state persists across re-renders: `activeSeries` index plus a key made
  from the series names, reset to 0 when the key changes.
- Exactly one series is drawn as candles at a time: the active one. Its OHLC header,
  last-price line and capsule tag follow the active series.
- The tooltip keeps listing every series at the hovered date (tests depend on it), and
  every `.desk-line` stays in the DOM (tests count them), even though candle mode hides
  them visually.
- Each legend item becomes `<button type="button" class="desk-filter" data-series="i"
  aria-pressed="true|false">` only when there is more than one series. Clicking it sets
  the active series, re-renders, and restores focus to the matching button.
- The date axis and the shared price scale stay global, so switching series does not jump.
- Candle direction must not rely on color alone: up is filled, down is hollow
  (`fill: none; stroke: currentColor; stroke-width: 1.5`).
- The OHLC header is exposed to assistive tech (drop `aria-hidden`), and the live
  readout adds the active candle's O/H/L/C for the hovered date.
- Focus on the plot shows the cursor at the current index.

## Hard constraints

- Do not change any product copy, id, `data-*`, or control.
- Do not edit a file you do not own. File ownership is stated in each agent prompt.
- No new dependencies. No Tailwind.
- Keep `svg[tabindex="0"]`, `.desk-tip`, `.desk-legend`, `.desk-line`, `.desk-candle` intact:
  `frontend/tests/market.spec.ts` depends on them.
- Respect `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`,
  and `:root[data-theme="dark"]`.
- All CSS scoped to the chart or the page id; no global selectors.
- 4px spacing rhythm. Touch targets 44px.

## Verification

- `cd frontend; npm run check` (tsc) must pass after TypeScript edits.
- `cd frontend; npm test` runs Playwright against `PINETWIN_URL` (default the backend).
  The lead runs it against the Vite dev server with mocked APIs.
- Visual check: `.redesign/chart-shots.mjs` screenshots the real app at 1440 light/dark,
  1024, 768 and 375, plus a hover state.
