# Contrast audit - legend filter and candle field

Composite: light glass `#fdfdfd` (74% surface card on `#f7f7f5`, pane 45-62% on that);
dark glass `#151515` (`#121212` card on `#0a0a0a`). Text 4.5:1, non-text 3:1.

| Item | Light | Dark |
|---|---|---|
| Filter text, idle (muted) | 6.3 PASS | 7.7 PASS |
| Filter text, active (accent on 12% chip) | 5.4 PASS | 7.7 PASS |
| Swatch at 45% (accent / s2) | 2.1 / 1.7 FAIL | 2.9 FAIL |
| Up filled vs glass | 5.3 PASS | 9.8 PASS |
| Down hollow stroke vs glass | 5.9 PASS | 8.0 PASS |
| Up vs down | 1.11 FAIL | 1.22 FAIL |
| Last-price capsule text | 5.4-6.0 PASS | 8.3-10.1 PASS |
| Axis text | 6.3 PASS | 7.7 PASS |
| OHLC letters | 6.3 PASS | 7.7 PASS |
| OHLC values | 17.1 PASS | 16.3 PASS |
| Change capsule | up 4.49 FAIL, down 4.9 PASS | 7.8 / 6.6 PASS |
| Tooltip rows | 17.1 PASS | 16.3 PASS |
| Focus ring vs glass | 6.4 PASS | 9.6 PASS |

## Fixes

1. `.desk-filter .desk-swatch { opacity: 1; }` and dim the label instead:
   `.desk-filter[aria-pressed="false"] { color: var(--muted); }` (s2 at 45% is 1.7:1).
2. `.desk-chart { --chart-up: #1c9155; --chart-down: #631a14; }` - 3.9 / 12.2 vs glass, 3.1 between.
3. `:root[data-theme="dark"] .desk-chart { --chart-down: #ad4239; }` - 3.1 vs glass and vs `#5fd394`.
4. `.desk-ohlc strong.up { color: #126a3c; }` - capsule text 5.5:1.
