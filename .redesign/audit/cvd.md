# CVD audit

**Up vs down (filled vs hollow).** The shape cue survives every CVD type and achromatopsia, but it is not drawn today: `marketDesk.css` has `.desk-candle rect { fill: currentColor }`, which fills down candles too, so direction is color-only. Required: `.desk-candle.down rect { fill: none; stroke: currentColor; stroke-width: 1.5 }`. The spec body minimum is 3px (`clamp(3px, slot*0.6, 16px)`); a 1.5px stroke leaves no hollow interior below 5px, so candle mode needs `clamp(6px, slot*0.6, 16px)`.

**Series s1-s4.** Light: `#1f6b3a #a87d00 #6f5aa8 #3a6f9e`. Dark: `#6fcf97 #f5c542 #cda1f6 #84bbf2`.
- Collapses: **s3 vs s4 in every theme and almost every type** - deutan and protan map both to the same blue; achromatopsia luminance is 0.135 vs 0.147 (light) and 0.451 vs 0.469 (dark), 1.03-1.07:1.
- Weak: s1 vs s2, dark theme, protanopia (1.02:1).
- Survives: s2 vs s4 in all types.
Fix: per-series dash on swatch and line - s1 solid, s2 `4 2`, s3 `1 3`, s4 `6 2 1 2`. Hue nudge: light `--s3:#a3508f; --s4:#2d5b85`, dark `--s3:#f0a3d8; --s4:#5aa0e0`.

**Last-price capsule.** White on `#157a45` is 5.4:1, on `#b3372c` 6:1; dark `#07130c` on `#5fd394` is 10:1. Text survives, direction hue collapses. Add the sign and a glyph: `+1.2% ▲`.

**Change capsule.** 12% tint with same-hue text stays above 4.5:1, but direction is color-only. Add `▲/▼` and underline the down state.

**Forced colors.** No rules exist; capsule fills, grid tints and series hues all vanish, filled candles become CanvasText. Add:

```
@media (forced-colors: active) {
  .desk-candle.down rect { fill: Canvas; stroke: CanvasText; stroke-width: 2; }
  .desk-chart, .desk-axis line { border-color: CanvasText; stroke: CanvasText; }
}
```
