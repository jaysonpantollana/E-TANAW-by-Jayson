# Chart glass fallback matrix

Scope: only the `.desk-chart` subtree (pane, SVG, tooltip). Every selector below is scoped to
`.desk-chart`; nothing leaks to the page. Paste these blocks **after** the base chart material
rules in the chart stylesheet so equal-specificity fallbacks win by source order.

Reference tokens (from `frontend/src/styles.css`):

| token | light | dark (`:root[data-theme="dark"]`) |
| --- | --- | --- |
| `--surface` | `#fff` | `#161616` |
| `--ink` | `#1a1a18` | `#f2f2ef` |
| `--muted` | `#5f5f5a` (6.4:1 on surface) | `#a8a8a2` (7.7:1 on surface) |
| `--line` | `#e4e4df` | `#2e2e2e` |
| `--border` | `#c9c9c2` | `#555550` |
| `--glass-line` | `color-mix(ink 7%)` ≈ `#efefed` | `#ffffff14` |
| `--glass-hi` | `#ffffff8c` | `#ffffff1a` |

Each case below states what changes and why.

---

## 1. No `backdrop-filter` support

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .desk-chart {
    background: var(--surface);
    border-color: var(--line);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .desk-chart::before {
    display: none;
  }
}
```

Why: without blur the translucent layers composite over the page's WebGL ribbon, so the pane
becomes a moving, unpredictable ground. Solid `var(--surface)` gives the axis a known 6.4:1
(light) / 7.7:1 (dark) ground. `--line` replaces the near-invisible `--glass-line` edge on an
opaque fill.

- Light: pane `#fff`, edge `#e4e4df`, axis `#5f5f5a`, candles `#157a45` / `#b3372c`.
- Dark: pane `#161616`, edge `#2e2e2e`, axis `#a8a8a2`, candles `#5fd394` / `#ff8a80`.

---

## 2. `prefers-reduced-transparency: reduce`

Same block as case 1, under this query.

---

## 3. `prefers-contrast: more`

```css
@media (prefers-contrast: more) {
  .desk-chart {
    --chart-grid: var(--border);
    --chart-axis: var(--ink);
    --chart-cross: var(--ink);
    background: var(--surface);
    border-color: var(--border);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: inset 0 1px 0 var(--glass-hi);
  }
  .desk-chart::before {
    display: none;
  }
  .desk-chart > svg text {
    fill: var(--chart-axis);
  }
  .desk-chart .desk-grid line {
    stroke: var(--chart-grid);
  }
  .desk-chart .desk-axis {
    stroke: var(--ink);
  }
}
```

Why: the default grid is `ink 9%` (≈1.2:1 light / 1.45:1 dark), effectively invisible. Under
this query `styles.css` remaps `--muted`, `--border` and `--line` to `--ink`, so
`--chart-grid: var(--border)` becomes full ink, matching the existing
`.desk-grid line { stroke: var(--border) }` contrast rule. Axis text at `--ink` is the spec's
explicit requirement. The pane is made solid so the text contrast is not diluted by the ribbon.

- Light: pane `#fff`, edge/grid/axis `#1a1a18` (because `--border`/`--muted` remap to ink).
- Dark: pane `#161616`, edge/grid/axis `#f2f2ef`.
- Without the `styles.css` remap, `--border` is `#c9c9c2` light / `#555550` dark; still a visible
  hairline, just not ink.

---

## 4. `forced-colors: active`

```css
@media (forced-colors: active) {
  .desk-chart {
    --chart-grid: GrayText;
    --chart-axis: CanvasText;
    --chart-up: CanvasText;
    --chart-down: CanvasText;
    --chart-on-tag: Canvas;
    --chart-cross: CanvasText;
    background: Canvas;
    border: 1px solid CanvasText;
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .desk-chart::before {
    display: none;
  }
  .desk-chart > svg text {
    fill: CanvasText;
  }
  .desk-chart .desk-grid line {
    stroke: GrayText;
  }
  .desk-chart .desk-axis {
    stroke: CanvasText;
  }
  .desk-chart .desk-line {
    stroke: CanvasText;
  }
  .desk-chart .desk-area {
    fill: none;
  }
  .desk-chart .desk-cursor line,
  .desk-chart .desk-lastline {
    stroke: CanvasText;
  }
  .desk-chart .desk-candle {
    color: CanvasText;
  }
  .desk-chart .desk-candle.up rect {
    fill: CanvasText;
    stroke: CanvasText;
  }
  .desk-chart .desk-candle.down rect {
    fill: Canvas;
    stroke: CanvasText;
    stroke-width: 1.5;
  }
  .desk-chart .desk-last rect {
    fill: CanvasText;
    stroke: CanvasText;
  }
  .desk-chart > svg .desk-last text {
    fill: Canvas;
  }
  .desk-chart .desk-tip {
    background: Canvas;
    color: CanvasText;
    border-color: CanvasText;
    box-shadow: none;
  }
}
```

Why: forced-colors replaces author colors with a system palette. Mapping explicitly keeps the
pane, axis, crosshair and tag legible instead of being inverted unpredictably. The important
move is `up` = filled `CanvasText`, `down` = `Canvas` fill with a `CanvasText` outline: the
up/down meaning survives even though both are forced to one text color. There is no light/dark
variant here; the system palette is identical in both themes.

---

## 5. `prefers-reduced-motion: reduce`

```css
@media (prefers-reduced-motion: reduce) {
  .desk-chart .desk-candles {
    opacity: 1;
    transform: none;
  }
}
```

Why: the candle group's entrance is the only motion in the chart. Pinning `opacity: 1` and
`transform: none` is not optional: `styles.css` already kills animations globally with
`animation: none !important`, but it does **not** reset `opacity`/`transform`. If the entrance
keyframe starts at `opacity: 0` with `animation-fill-mode: both`, a reduced-motion user would
otherwise get an empty candle field. Colors are unchanged in both themes.

---

## Conflicts / gaps with `chart-spec.md`

1. **`--border` under contrast is not the normal border.** The spec says "`var(--border)`
   hairline" for `prefers-contrast: more`, but `frontend/src/styles.css:1247-1253` remaps
   `--border: var(--ink)` under the same query. The fallback is correct either way, but the
   resolved edge is ink (`#1a1a18` / `#f2f2ef`), not `#c9c9c2` / `#555550`.
2. **Reduced transparency is a coverage gap, not a contradiction.** `bento.css:161-174`
   solidifies `.card` but cannot clear `.desk-chart`'s own `backdrop-filter`; case 2 is required
   for the inner pane even though the outer card already complies.
3. **`--chart-axis: var(--muted)` already equals ink under contrast.** The spec's contrast
   requirement is therefore idempotent with the base token; the explicit `--chart-axis:
   var(--ink)` just makes it order-independent.
4. **The last-price tag text is still hardcoded.** `marketDesk.css:130-134` sets
   `.desk-chart > svg .desk-last text { fill: #06131f; }`. The spec introduces
   `--chart-on-tag` (`#fff` light / `#07130c` dark). Unless the material owner replaces that
   rule, the tag will not follow the theme; the dark value is nearly identical, the light value
   is not.
5. **`prefers-reduced-motion` is globally enforced already.** `styles.css:1217-1224` kills all
   animation/transition with `!important`; case 5 adds only the final-state pinning that the
   global rule does not provide.
