# Chart accessibility audit

Scope: the frosted-glass price chart (`.desk-chart` in `marketDesk.css`, markup built by
`marketChart.ts`, inside `.card.desk`). Read against `.redesign/chart-spec.md`, `bento.css` and
the `styles.css` tokens.

Method: `--surface` is translucent, so every ratio composites the layers first:
light glass = 45–62% `#fff` over `--bg #f7f7f5` → **GL `#fbfbf9`**; dark glass = 55–72%
`#161616` over `#0a0a0a` → **GD `#121212`**. Blur does not change average luminance. Worst-case
light glass (a tinted ribbon behind the pane) is **GW `#d9d9d4`**. Thresholds: 4.5:1 text,
3:1 non-text (icons, candle fills, lines, focus).

Note: `frontend/src/marketDesk.css` still holds the old navy terminal (lines 62–134), so selectors
marked *spec* do not exist yet. The palette failures below appear the moment the spec palette
lands, which is why they are audited now.

## 1. Contrast

| Element | Selector | Foreground | Background | Ratio | Need | Verdict |
|---|---|---|---|---|---|---|
| Axis ticks, date labels | `.desk-chart > svg text` | `#5f5f5a` | GL | 6.20 | 4.5 | PASS |
| Axis over tinted glass | same | `#5f5f5a` | GW | 4.45 | 4.5 | **FAIL** C1 |
| Axis, dark | same | `#a8a8a2` | GD | 7.84 | 4.5 | PASS |
| OHLC letters | `.desk-ohlc dt` | `#5f5f5a` | GL | 6.20 | 4.5 | PASS |
| OHLC values | `.desk-ohlc dd` | `#1a1a18` | GL | 16.82 | 4.5 | PASS |
| Change, up | `.desk-ohlc strong.up` | `#137341` | GL | 5.70 | 4.5 | PASS |
| Change, down | `.desk-ohlc strong.down` | `#ac3228` | GL | 6.25 | 4.5 | PASS |
| Change capsule (proposed) | `.desk-ohlc strong` | up / down | `--soft #f0f0ec` | 5.17 / 5.67 | 4.5 | PASS |
| Candle up | `.desk-candle.up rect` | `#157a45` | GL | 5.19 | 3 | PASS |
| Candle down | `.desk-candle.down rect` | `#b3372c` | GL | 5.79 | 3 | PASS |
| Up vs down, as a pair | `.desk-candle rect` | `#157a45` vs `#b3372c` | — | 1.12 | 3 | **FAIL** C2 |
| Candles, dark | `.desk-candle rect` | `#5fd394` / `#ff8a80` | GD | 10.02 / 8.21 | 3 | PASS |
| Last tag text, current | `.desk-chart > svg .desk-last text` | `#06131f` | `#157a45` | 3.48 | 4.5 | **FAIL** C3 |
| Last tag text, current | same | `#06131f` | `#b3372c` | 3.12 | 4.5 | **FAIL** C3 |
| Last tag text, token | `var(--chart-on-tag)` | `#fff` | `#157a45` / `#b3372c` | 5.38 / 6.00 | 4.5 | PASS |
| Last tag text, dark | `var(--chart-on-tag)` | `#07130c` | `#5fd394` / `#ff8a80` | 10.14 / 8.31 | 4.5 | PASS |
| Legend | `.desk-legend` | `#5f5f5a` | GL | 6.20 | 4.5 | PASS |
| Tooltip text | `.desk-tip` | `#5f5f5a` | `#fff` | 6.42 | 4.5 | PASS |
| Crosshair | `.desk-cursor line` | ink 40% `#a1a19f` | GL | 2.50 | 3 | **FAIL** C4 |
| Crosshair at 55% | same | `#7f7f7d` | GL | 3.87 | 3 | PASS |
| Crosshair, dark 40% | same | `#6c6c6a` | GD | 3.56 | 3 | PASS |
| Grid | `.desk-grid line` | ink 9% `#e7e7e5` | GL | 1.20 | 3 (decorative) | note C5 |
| Cursor dot `--s2` | `.desk-dots circle` | `#b07d00` | GL | 3.51 | 3 | PASS, tight |
| Focus ring | `.desk-chart > svg:focus-visible` | `#1f6b3a` | GL | 6.29 | 3 | PASS |
| Focus ring, dark | same | `#6fcf97` | GD | 9.86 | 3 | PASS |

**C1 [should] `.desk-chart` / `--chart-axis`.** 4.45:1 on GW. The spec's "6.4:1 on light" assumes an
opaque near-white; the pane is 45–62% surface over a page that carries the fixed ribbon canvas.
Fix: `--chart-axis: #4a4a46` (8.60 on GL, 6.17 on GW) or `color-mix(in srgb, var(--ink) 80%, transparent)`.
Keep `#a8a8a2` for dark (7.84 on GD, still 6.0 on `#2a2a2a`).

**C2 [blocker] `.desk-candle.up rect` / `.desk-candle.down rect`.** Direction is hue-only; the two
fills are 1.12:1 against each other and collapse to the same color under deuteranopia and in forced
colors (WCAG 1.4.1). Fix: encode shape as well as color.
```css
.desk-candle.up rect   { fill: none; stroke: var(--chart-up); stroke-width: 1.5; }
.desk-candle.down rect { fill: var(--chart-down); stroke: var(--chart-down); stroke-width: 1; }
```
Keep body width ≥ 4px so the hollow body reads (see C7). The `+`/`−` in the change capsule already
gives the text equivalent for the latest candle.

**C3 [blocker] `.desk-chart > svg .desk-last text`.** Hardcoded `#06131f` gives 3.48:1 on the up fill
and 3.12:1 on the down fill at 10.5px (needs 4.5). It also ignores the spec token.
Fix: `fill: var(--chart-on-tag);` → white in light (5.38 / 6.00), `#07130c` in dark (10.14 / 8.31).

**C4 [should] `.desk-cursor line` / `--chart-cross`.** ink 40% = 2.50:1 in light, below 3:1 for a
line that carries the active date. Fix: `--chart-cross: color-mix(in srgb, var(--ink) 55%, transparent)`
→ 3.87 light, 5.64 dark. Apply the same token to the new `.desk-lastline` (do not give it its own
weaker stroke).

**C5 [nice] `.desk-grid line`.** 1.20:1. Grid is decorative and already inside `aria-hidden`, so it is
exempt; do not raise it above ~12% or it competes with the candles.

**C6 [should] `.desk-ohlc strong`.** The spec asks for a tinted capsule, not bare colored text.
Fix: `padding: .08rem .4rem; border-radius: 999px; background: var(--soft);` keeping
`color: #137341` / `var(--danger)`. Measured on `--soft`: 5.17 / 5.67 (light), 8.51 / 7.79 (dark).
Avoid a `currentColor` tint (4.77 / 5.20), it leaves no headroom.

**C7 [nice] `.desk-candle rect`.** `height: Math.max(1.5, …)` in `marketChart.ts:151` makes doji candles
1.5px tall. Fix: `Math.max(3, …)`.

## 2. Keyboard and screen reader

**K1 [blocker] `svg[tabindex="0"][role="group"]`.** Focusing the plot shows nothing: `.desk-cursor` stays
`hidden`, `#deskReadout` stays empty, and `role="group"` announces no purpose or state. Under a screen
reader's browse mode the arrow keys are consumed by the virtual cursor anyway, so the key handler never fires.
Fix (minimum): on focus, call `show(index)`; give the plot a describedby and a role description.
```ts
svg.addEventListener("focus", () => show(index));
```
```html
<svg role="img" aria-roledescription="price chart" aria-label="…"
     aria-describedby="deskKeys deskReadout" aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape">
<p id="deskKeys" class="desk-sr">Arrow keys move between reports. Home and End jump to the first and last. Escape clears the readout.</p>
```
If arrow-key reading must work *inside* a screen reader, use `role="application"` instead of `role="img"`
(keys then reach the handler) and keep Escape as the exit. Do not ship `role="group"` + `tabindex`.

**K2 [blocker] `.desk-ohlc[aria-hidden="true"]` at `marketChart.ts:163`.** Hiding O/H/L/C and the change is
only acceptable if the same numbers are announced elsewhere; they aren't. The readout
(`marketChart.ts:218`) says `"24 Dec 2026: Baguio 69.00"` even in candle mode, i.e. close price only.
Fix inside `show()`:
```ts
readout.textContent = latest && date === latest.date
  ? `${dateLabel(date, monthly)}: open ${money.format(latest.open)}, high ${money.format(high)}, low ${money.format(low)}, close ${money.format(latest.close)}, ${changePct >= 0 ? "up" : "down"} ${Math.abs(changePct).toFixed(2)} percent`
  : `${dateLabel(date, monthly)}: ${rows.map(({ s, point }) => `${seriesName(s)} ${money.format(point!.price)}`).join(", ")}`;
```
Alternative: drop `aria-hidden` from `.desk-ohlc` and give it `role="group" aria-label="Latest report"`.

**K3 [should] `#deskReadout`.** `aria-live="polite"` without `aria-atomic`; each key replaces fragments
of text, so some screen readers announce only the changed node. Fix: add `aria-atomic="true"` (and
`role="status"`), and keep the existing `index === next` guard so held arrow keys don't queue duplicates.

**K4 [should] `.desk-cursor`.** The crosshair and dots are visual duplicates of the readout but are not
hidden from AT (dots are empty `<circle>`s, harmless but noisy in some tree views). Fix:
`<g class="desk-cursor" hidden aria-hidden="true">`.

**K5 [should] `.desk-dots circle`.** Dots map series by hue only, while the legend swatches also carry
dash patterns. Fix: give dots the series dash, e.g. `style="fill:var(--s2);stroke-dasharray:7 4"` with
`stroke: var(--s2); stroke-width: 1`, or drop dots and keep the cursor line.

**K6 [should] `.desk-legend` in candle mode.** The single legend swatch is the line color, but candles
are drawn in `--chart-up` / `--chart-down`, so the key is wrong for both sighted and AT users.
Fix: when `candleData.length`, render two 6×10 rects (hollow up, solid down) instead of the 18×8 line
and label the item `"…"` unchanged (no copy change; the shape carries the meaning).

**K7 [pass] `.desk-tip`.** `aria-hidden="true"` + a live-region mirror is the right pattern; no duplicate
announcement. Keep it.

## 3. Pointer and touch

**P1 [pass] `.desk-tip` horizontal clamp.** `at` is clamped to `[half, box - half]` with
`half = tip.offsetWidth / 2 + 6`, and `max-width: min(22rem, 100%)` is border-box, so the tip stays inside
the pane at 375px.

**P2 [should] `.desk-tip` vertical position.** `top: 0.5rem` is relative to `.desk-chart`, whose first
child is the ~2.4rem OHLC header, so the tooltip covers the figures it explains. Fix in `show()`:
```ts
tip.style.top = `${svg.offsetTop + 8}px`;
```

**P3 [should] Touch tooltip never dismisses.** `pointerleave` is ignored for touch
(`marketChart.ts:252`) and there is no `pointerup` or outside handler, so the tip stays until a
`pointercancel`. Fix:
```ts
let hideTimer = 0;
svg.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch") return;
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => show(null), 2500);
});
document.addEventListener("pointerdown", (e) => {
  if (!svg.contains(e.target as Node)) show(null);
});
```
Clear the timer on the next `pointerdown`.

**P4 [should] 44px targets.** `.seg button { min-height: 2.25rem }` = 36px and `.desk select` ≈ 2.3rem on a
fine pointer; 2.75rem is only applied under `(pointer: coarse)` and the 28rem container. Fix: set
`min-height: 2.75rem` unconditionally on `.seg button` and `.desk select`, and confirm `#deskRefresh`
is ≥ 44×44. The plot itself is one large target, so it passes.

**P5 [pass] `.desk-chart > svg`.** `touch-action: pan-y` lets vertical scroll through while horizontal
drags read the chart; `cursor: crosshair` is fine, but scope it to `@media (pointer: fine)` so touch
devices don't get a crosshair cursor.

**P6 [nice] `pointerdown` on touch.** The tip appears under the finger that just tapped. Fix: place the
tip at the top of the plot (P2) and it no longer covers the tapped candle.

## 4. Motion

**M1 [should] `.desk-candles` entrance is missing.** `marketChart.ts` has no `.desk-candles` group and
`marketDesk.css` has no keyframes, so the spec's 300ms opacity + 4px rise is unimplemented. Fix in TS
(wrap the candle map output) and CSS:
```css
.desk-candles { animation: desk-rise .3s cubic-bezier(.2,.7,.3,1) both; }
@keyframes desk-rise { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .desk-candles { animation: none; } }
```
`styles.css` already has a global `animation: none !important` kill switch, but keep the scoped rule so
the chart survives a future refactor of the global one.

**M2 [should] Animation replay.** `target.innerHTML` is replaced on every range change and resize
(`marketChart.ts:174`), so the entrance would replay on each interaction. Fix: only add the class on
first paint, e.g. `const first = !target.dataset.painted; target.dataset.painted = "1";` and emit
`<g class="desk-candles${first ? " is-entering" : ""}">` (animate `.is-entering` only). Also
`animation-fill-mode: both` must not leave a transform behind after it ends.

**M3 [pass] Reduced motion elsewhere.** The existing global rule covers the `links .thumb` and
`gallery` marquee; the chart just needs M1.

## 5. Transparency and contrast preferences

**R1 [blocker] `prefers-reduced-transparency: reduce` is not handled for `.desk-chart`.** `bento.css`
makes `.card` solid, but the inner pane keeps its translucent gradient and `blur(28px)`, so text still sits
on an unstable backdrop. Fix:
```css
@media (prefers-reduced-transparency: reduce) {
  .desk-chart { background: var(--surface); -webkit-backdrop-filter: none; backdrop-filter: none; }
  .desk-chart::before { display: none; }
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .desk-chart { background: var(--surface); }
  .desk-chart::before { display: none; }
}
```

**R2 [should] `prefers-contrast: more`.** The chart stays translucent and the grid jumps to full `--ink`
(global `--border: var(--ink)` plus `.desk-grid line { stroke: var(--border) }`), which makes the grid as
loud as the candles. Fix:
```css
@media (prefers-contrast: more) {
  .desk-chart { background: var(--surface); border-color: var(--ink); }
  .desk-grid line { stroke: color-mix(in srgb, var(--ink) 25%, transparent); }
  .desk-candle.up rect { stroke-width: 2; }
  .desk-candle.down rect { stroke-width: 1.5; }
}
```
Axis text already becomes `--ink` through the global `--muted: var(--ink)`.

**R3 [blocker] `forced-colors: active`.** `fill`, `stroke`, `background-color` and `box-shadow` are all
forced, so up and down candles become identical `CanvasText` and the last-price tag becomes
`CanvasText` text on a `CanvasText` rect (invisible). The inner highlight and sheen also disappear.
Fix with system colors:
```css
@media (forced-colors: active) {
  .desk-chart > svg { background: Canvas; border-color: CanvasText; }
  .desk-candle.up rect   { fill: Canvas; stroke: CanvasText; stroke-width: 1.5; }
  .desk-candle.down rect { fill: CanvasText; stroke: CanvasText; }
  .desk-last rect { fill: CanvasText; stroke: CanvasText; }
  .desk-chart > svg .desk-last text { fill: Canvas; }
  .desk-cursor line { stroke: CanvasText; }
  .desk-chart > svg text { fill: CanvasText; }
  .desk-chart > svg:focus-visible { outline-color: Highlight; }
}
```
Note `currentColor` on `.desk-candle` cannot rescue this, because `color` is forced too.

**R4 [nice] `prefers-contrast: more` and the sheen.** Disable `.desk-chart::before` there as well; a white
highlight lowers the contrast of dark text near the top-left.

## 6. Dark theme

**D1 [should] `.desk-chart > svg .desk-last text`.** The hardcoded `#06131f` ignores
`--chart-on-tag: #07130c`. It happens to pass on the dark fills (10.14 / 8.31), but it is the same
token bug as C3; use `var(--chart-on-tag)` so both themes stay correct.

**D2 [pass] Dark palette.** Axis 7.84, candles 10.02 / 8.21, change 10.02 / 9.17, legend and tooltip
7.6+ on GD. `--chart-grid` at 13% is 1.4:1 (decorative, fine; raise to 18% only if the grid is meant to
be seen).

**D3 [nice] `.desk-area`.** `color-mix(accent 12%)` is near-invisible on the dark glass; it is hidden in
candle mode anyway. If it is kept for multi-series, use `color-mix(in srgb, var(--accent) 18%, transparent)`
in dark.

## Current-source deltas (navy still live)

- `.desk-chart > svg { background: var(--chart-bg) }` is an opaque navy field, not the transparent
  glass plot the spec requires; `--chart-axis: #93aec9` is only valid on that navy (7.6:1). Switch axis
  and background together, never one without the other.
- `.desk-chart.is-candles .desk-line { opacity: .16 }` contradicts the spec (`0`) and leaves a 1.3:1
  noise line behind the candles. Keep the elements, set `opacity: 0`.
- `.desk-last text { fill: #06131f }` passes on today's `#2ecc71` (8.86) but fails on the new
  `#157a45` (3.48); this is the regression to catch in review.
- No `.desk-candles` group, no `.desk-lastline`, no `.desk-axis`, no chart-specific reduced-motion,
  reduced-transparency or forced-colors rules exist yet.

## Top five

1. **blocker** `.desk-last text` `#06131f` → 3.48 / 3.12:1 on the new fills; use `var(--chart-on-tag)`.
2. **blocker** `.desk-candle` up/down is color-only (1.12:1 pair, identical in forced colors); make up hollow and down solid.
3. **blocker** `.desk-ohlc` is `aria-hidden` and `#deskReadout` omits O/H/L/C/change; announce them in candle mode.
4. **should** `svg[tabindex="0"][role="group"]` shows no state on focus; call `show(index)` and use `role="img"` + `aria-describedby`.
5. **should** `.desk-cursor line` at ink 40% = 2.50:1; raise `--chart-cross` to 55% (3.87:1 light, 5.64:1 dark).
