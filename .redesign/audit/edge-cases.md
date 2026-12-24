# Edge cases

Severity: H = crash or wrong output, M = degraded, L = cosmetic.

| # | Case | Expected vs actual | S | Guard |
|---|---|---|---|---|
| 1 | 1 series, 1 pt | Centered dot, tag, one label. Works: duration 0 centers x, area and candle skipped. | L | none; header stays empty |
| 2 | 1 series, 2 pts | One candle. Actual candle + area + line; CSS hides only `.desk-line`, dots remain. | L | wrap dots, hide in candle mode |
| 3 | Multi-series, active 1 pt | Active series as candles + header. Actual: `candleSeries = series.length === 1 ? series[0] : null`, so multi-series never candles; tag and OHLC always use `series[0]`. | H | derive candles, tag, OHLC from a clamped active index |
| 4 | Monthly gaps / non-aligned | Even spacing, one `.desk-line` per series. Actual: x is linear over the full span, so clusters collapse; `sequences` splits at >31d, so isolated points emit no `.desk-line` (tests count it); Jan 15→Feb 20 wrongly splits. | M | split on missing calendar month; emit a `.desk-line` or dot for 1-point runs |
| 5 | All share one date | Stacked dots, full tooltip. Works; no candle. | L | none |
| 6 | 320px, 6 labels | Readable plot. Actual: `R = max(48, len*7.2+18)`; long labels (~112px) leave ~196px, and at W=200 the plot can be ≤0 with grid `x2 < L`. | M | `R = Math.min(W*0.42, Math.max(48, labelW + 18, tagW + 26))`; thin ticks |
| 7 | Huge/tiny range | Sane ticks. Works: zero span falls back to `min*0.1` (0.04 floor), step always resolves. Only label width hurts (case 6). | L | none |
| 8 | Active filtered out | Clamped index, no crash. Actual: no index exists; if a series ends with 0 points, `primary.points.at(-1)!` is undefined and `.price` throws. | H | `active = Math.min(active, series.length-1)`; `const last = primary?.points.at(-1); if (last) …` |
| 9 | Filter then refresh | Key reset + focus restored. Actual: no state; once added, the index can point at another series, and `renderChart` never refocuses (fix in `keyboard-sr.md` #2). | M | `key = series.map(seriesName).join("|"); if (key !== lastKey) active = 0; lastKey = key;` |
| 10 | Tag at top/bottom | Inside plot. Actual: y±9 stays in the viewBox (T=16), but it covers the extreme price label. | L | skip the tick label within 10px of the tag |
| 11 | Labels under capsule | Tag replaces label. Actual: tag paints over it (drawn later); at R=48, "₱120.00" (~45px) overflows the 40px rect. | L | skip covered tick (the case 6 clamp already fits the tag) |
| 12 | No dates / empty points | Empty state. Actual: `[].reduce` throws at line 55; `dates[0].slice` would throw next; an empty primary throws at line 173. | H | `if (!prices.length) { target.innerHTML = ""; return; }` plus a dates and lastPoint guard |
