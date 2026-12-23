# Responsive audit

SVG width W (`clientWidth - 2×1rem`): 320→224, 375→279, 414→318, 768→666, 1024→909, 1440→936.
Plot width = W − L(12) − R(≥48, ≈68 with `₱120.50` labels).

| bp | filter | 44px | OHLC | axis/capsule | candles |
|----|--------|------|------|--------------|---------|
| 320 | wraps; 3rd item orphaned (~267 > 224) | fail | `.desk-ohlc dl` ~288 > 224: overflow | capsule text ~44 > R−16=32 | slot 3.9 at 38 dates → gap 0.9 |
| 375 | 1 row | fail | dl 288 > 279: overflow | capsule may hit a tick | ok |
| 414 | 1 row | fail | ok | capsule may hit a tick | ok |
| 768/1024/1440 | 1 row | fail | ok | ok | ok |

Fails: 320 and 375 (layout), plus the 44px target at every breakpoint: `.desk-filter` has no CSS yet (`.desk-legend li` is ~26px tall). Padding is doubled (card 16 + pane 16 = 64px of 288 at 320).

Fixes:

```css
/* marketDesk.css */
.desk-filter{display:inline-flex;align-items:center;gap:.5rem;
  min-height:2.75rem;padding:0 .5rem;margin-block:-.75rem;
  border:0;border-radius:.5rem;background:none;font:inherit;color:inherit}
@container (max-width:28rem){
  .desk-chart{padding:.75rem}          /* 320: W 224→240 */
  .desk-legend{gap:.25rem .5rem}
  .desk-ohlc{gap:.125rem .5rem}
  .desk-ohlc dl{flex:1 1 100%;justify-content:space-between}
  .desk-ohlc strong{margin-left:0}     /* capsule stops jumping */
}
```

`marketChart.ts`: `R = Math.max(52, …)`; clamp tag `y` to `[T+9, H-B-9]`; `body = Math.max(2, Math.min(16, slot-1))` so gaps stay ≥1px.
