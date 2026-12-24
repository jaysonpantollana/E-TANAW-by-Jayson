# Chart critique

## A. Current app chart (navy terminal)

- `.desk-chart` (marketDesk.css:64–76) forks a second palette (`--s1..--s4`, `--chart-bg:#0b1a2c`) that ignores the app theme; `.desk-chart > svg` (78–87) paints it as an opaque slab with its own border and `.5rem` radius inside the frosted card. In light theme it is still a dark terminal: material and theme both break.
- `.desk-chart.is-candles .desk-line { opacity: .16 }` (107–109) leaves the ghost polyline behind the candles - the exact noise the user rejected (spec wants 0).
- `.desk-candle rect` (119–123) fills *and* strokes `currentColor` at .5px: every body is 1px fatter, edges soft, no wick/cap distinction.
- `--chart-up:#2ecc71`, `--chart-down:#ff5a5f` (74–75): neon trading-app pair, not calm/sunlit; hue-only encoding.
- Hard-coded colors escape the tokens: `.desk-last text { fill:#06131f }` (130–134) instead of `--chart-on-tag`; `.desk-ohlc strong.up { color:#137341 }` (162–164). No `desk-axis` baseline, no `desk-lastline`, no ticks; OHLC letters are 11.2px (`.7rem`), not 10, and the change is bare text.

## B. Comp chart

- `.plot` (~346–348) is `linear-gradient(180deg, var(--plot-top), var(--plot))` + 1px `--plot-line`: a clean, flat, opaque panel. Honest and legible, but zero glass - the generic "nice dashboard chart".
- Candles: `body = max(3, min(9, slot*.42))`, `rx 1.5`, cap `body+6` at .6 opacity (811–820, 442–446). The cap is a decorative tick at close, not a high-low wick; with one price per report there is no real range.
- The header promises range data the series lacks: `O ₱150.15 H ₱150.15 L ₱143.14 C ₱143.14` - H is O and L is C. Four letters, two facts: fake precision.
- Axis text is 12px (420), right-only, no baseline; ticks within 16px of the tag are *dropped* (774), leaving a hole in the scale.
- Tag: `rx 4`, h 18, `tagW = R-14` (825–826), no lastline. Hover `.cross circle { stroke: var(--plot) }` strokes the dot in the background color, so it nearly vanishes; `.tip` is pinned at `top: 8px` over the plot. No entrance motion, no reduced-motion handling.

## Keep / Kill

Keep: the neutral right-side scale, the restrained light pair `#157a45/#b3372c`, tabular numerals everywhere, the tooltip's date + `₱/kg` pairing, the tag as the one saturated mark.

Kill: the navy field and its sub-palette; the ghost polyline; blue-tinted grid/axis; `#06131f` and `#137341`; the svg's own background, border and `.5rem` radius; any H/L that merely restates O/C.

## Not glassmorphism slop

Slop is translucency as decoration. The glass is one *edge*, not a wash. Pane only: `backdrop-filter: blur(28px) saturate(150%)`, one white radial sheen top-left, one neutral bottom shade, `inset 0 1px 0 var(--glass-hi)` plus `0 12px 32px -28px #00000059`. No color blobs, glow, gradient text, or blurred orb behind data. Every data mark - candle, label, tag, crosshair - stays fully opaque above the glass; blur is never applied to the svg or its children. If the field reads as frosted, the candles must still read as ink.

## POV

- **Candle field:** one mark = one print. Body `clamp(3px, slot*.6, 12px)`, `rx = min(3, body/2)`, up filled, down hollow (1.5px stroke); 2px cap at close; uniform slots, ≥2px gap. It is a delta column, not an OHLC bar - name it that and the chart gets honest.
- **Axis:** right scale, 11px tabular `--chart-axis`, one unit (`PHP/kg`) in the header instead of `₱` on every tick, grid only at labeled ticks (`--chart-grid`, 1px), a `desk-axis` hairline at the plot floor, 4px ticks. Never delete a label to make room - move the tag.
- **OHLC header:** one line - `NCR` 600, date muted, then O/C at 10px letters / 13px tabular `--ink`; H/L at 70% ink only if they are window extremes. Change = capsule `color-mix(in srgb, var(--chart-up) 14%, transparent)` with sign and matching text.
- **Last-price tag:** pill (`rx = h/2`, h 20, 8px padding), 11px/650 tabular, fill up/down, text `--chart-on-tag`, locked to the scale column, with the dashed `desk-lastline` tying it back to the field.

## Risks

1. **Glass over glass kills the data.** Mitigation: blur only `.desk-chart`; keep marks at 100% opacity; cap surface at 45% light / 55% dark; assert ≥3:1 candle-edge contrast on the composited shots at 1440 and 375; `prefers-reduced-transparency` → solid `var(--surface)`, no blur.
2. **Tag/axis collision.** Mitigation: `R = Math.min(W*0.42, Math.max(48, labelW+18, tagW+26))`; clamp tag `y` to `[T+10, H-B-10]`; nudge a near tick ≤12px instead of dropping it; the tag never overlaps the plot.
3. **Hue-only up/down.** Mitigation: make down bodies hollow (`fill: none; stroke: currentColor; stroke-width: 1.5`) and keep up filled, plus a leading `+/−` in the tag and "Up/Down" in `desk-tip`; verify tag text ≥4.5:1.
